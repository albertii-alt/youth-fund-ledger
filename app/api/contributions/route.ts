import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { requireSession } from '@/lib/requireSession';
import { isSunday } from '@/lib/dates';

export async function POST(req: NextRequest) {
  if (!await requireSession(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Batch allocate excess from a source contribution to other dates.
  // The source row is NEVER modified — it keeps its original amount.
  // Allocation only writes new rows on target Sundays.
  const { member_id, allocations } = await req.json() as {
    member_id: string;
    allocations: Array<{ contribution_date: string; amount: number; allocated_from_date: string }>;
  };

  if (!member_id || !Array.isArray(allocations) || allocations.length === 0) {
    return NextResponse.json({ error: 'member_id and allocations are required' }, { status: 400 });
  }

  // Validate member exists
  const { data: member, error: memberError } = await supabaseAdmin
    .from('members')
    .select('joined_date, left_date')
    .eq('id', member_id)
    .single();
  if (memberError || !member) {
    return NextResponse.json({ error: 'Member not found' }, { status: 404 });
  }

  // Validate and coerce each allocation row
  const rows: Array<{ member_id: string; contribution_date: string; amount: number; allocated_from_date: string; updated_at: string }> = [];
  for (const a of allocations) {
    if (!isSunday(a.contribution_date)) {
      return NextResponse.json({ error: `${a.contribution_date} is not a Sunday` }, { status: 400 });
    }
    if (a.contribution_date < member.joined_date) {
      return NextResponse.json({ error: `${a.contribution_date} is before this member's joined date` }, { status: 400 });
    }
    if (member.left_date && a.contribution_date > member.left_date) {
      return NextResponse.json({ error: `${a.contribution_date} is after this member's left date` }, { status: 400 });
    }
    const parsed = parseFloat(String(a.amount));
    if (isNaN(parsed) || parsed <= 0) {
      return NextResponse.json({ error: `Invalid amount for ${a.contribution_date}` }, { status: 400 });
    }
    if (!isSunday(a.allocated_from_date)) {
      return NextResponse.json({ error: `allocated_from_date ${a.allocated_from_date} is not a Sunday` }, { status: 400 });
    }
    rows.push({
      member_id,
      contribution_date: a.contribution_date,
      amount: parsed,
      allocated_from_date: a.allocated_from_date,
      updated_at: new Date().toISOString(),
    });
  }

  // For activity log: read existing amounts for allocated rows AND source row
  const allocDates = rows.map((r) => r.contribution_date);
  const sourceDate = rows[0].allocated_from_date; // all rows share the same source date

  const { data: existing } = await supabaseAdmin
    .from('contributions')
    .select('contribution_date, amount')
    .eq('member_id', member_id)
    .in('contribution_date', [...allocDates, sourceDate]);

  const existingMap: Record<string, number> = {};
  for (const e of existing ?? []) {
    existingMap[e.contribution_date] = Number(e.amount);
  }

  // Upsert allocated rows
  const { error: upsertError } = await supabaseAdmin
    .from('contributions')
    .upsert(rows);

  if (upsertError) return NextResponse.json({ error: upsertError.message }, { status: 500 });

  // Decrement the source row by the total amount allocated out of it.
  // This keeps the all-time total correct and makes the source month lock
  // once the excess has been fully distributed.
  const totalAllocated = rows.reduce((sum, r) => sum + r.amount, 0);
  const sourceCurrentAmount = existingMap[sourceDate] ?? 0;
  const sourceNewAmount = Math.max(0, sourceCurrentAmount - totalAllocated);

  const { error: sourceError } = await supabaseAdmin
    .from('contributions')
    .upsert({
      member_id,
      contribution_date: sourceDate,
      amount: sourceNewAmount,
      updated_at: new Date().toISOString(),
    });
  if (sourceError) return NextResponse.json({ error: sourceError.message }, { status: 500 });

  // Log source row change
  if (sourceNewAmount !== sourceCurrentAmount) {
    await supabaseAdmin.from('activity_log').insert({
      member_id,
      contribution_date: sourceDate,
      previous_amount: sourceCurrentAmount,
      new_amount: sourceNewAmount,
    });
  }

  // Log each allocation that changed an amount
  const logRows = rows
    .filter((r) => (existingMap[r.contribution_date] ?? 0) !== r.amount)
    .map((r) => ({
      member_id,
      contribution_date: r.contribution_date,
      previous_amount: existingMap[r.contribution_date] ?? 0,
      new_amount: r.amount,
    }));

  if (logRows.length > 0) {
    const { error: logError } = await supabaseAdmin.from('activity_log').insert(logRows);
    if (logError) return NextResponse.json({ error: 'Failed to write activity log' }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}

export async function PUT(req: NextRequest) {
  if (!await requireSession(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { member_id, contribution_date, amount, note, source_reset } = await req.json();

  if (!member_id || !contribution_date) {
    return NextResponse.json({ error: 'member_id and contribution_date are required' }, { status: 400 });
  }
  if (!isSunday(contribution_date)) {
    return NextResponse.json({ error: 'contribution_date must be a Sunday' }, { status: 400 });
  }

  // Enforce is_sunday_editable_for_member server-side — don't rely on UI alone
  const { data: member, error: memberError } = await supabaseAdmin
    .from('members')
    .select('joined_date, left_date')
    .eq('id', member_id)
    .single();
  if (memberError || !member) {
    return NextResponse.json({ error: 'Member not found' }, { status: 404 });
  }
  if (contribution_date < member.joined_date) {
    return NextResponse.json({ error: 'contribution_date is before this member\'s joined date' }, { status: 400 });
  }
  if (member.left_date && contribution_date > member.left_date) {
    return NextResponse.json({ error: 'contribution_date is after this member\'s left date' }, { status: 400 });
  }

  const parsed = parseFloat(amount);
  if (isNaN(parsed) || parsed < 0) {
    return NextResponse.json({ error: 'Amount must be a non-negative number' }, { status: 400 });
  }

  // Read previous amount + allocation linkage for the activity log and consistency rules
  const { data: existing } = await supabaseAdmin
    .from('contributions')
    .select('amount, allocated_from_date')
    .eq('member_id', member_id)
    .eq('contribution_date', contribution_date)
    .maybeSingle();

  const previousAmount = existing ? Number(existing.amount) : 0;
  const previousAllocatedFrom = existing?.allocated_from_date ?? null;

  // Validate note: must be a string if provided, max 500 chars
  const noteValue: string | null =
    note === undefined || note === null ? null
    : typeof note === 'string' ? (note.trim().slice(0, 500) || null)
    : null;

  // If this cell received allocated money and the amount is being reduced,
  // the difference goes back to the source Sunday — preserving the cash total.
  // If the amount drops to 0, the linkage is cleared (nothing allocated here anymore).
  const reduction = previousAllocatedFrom && parsed < previousAmount
    ? previousAmount - parsed
    : 0;

  // Source reset: the treasurer edited a SOURCE Sunday. The amount entered is
  // the FULL payment. Clear every row allocated from this date (zeroing amounts
  // and clearing linkage), then set the source to the full payment. The client
  // will re-run the excess allocation flow so the spread gets rebuilt.
  if (source_reset) {
    const { data: targetRows } = await supabaseAdmin
      .from('contributions')
      .select('contribution_date, amount')
      .eq('member_id', member_id)
      .eq('allocated_from_date', contribution_date)
      .gt('amount', 0);

    if (targetRows && targetRows.length > 0) {
      const clearRows = targetRows.map((r) => ({
        member_id,
        contribution_date: r.contribution_date,
        amount: 0,
        allocated_from_date: null,
        updated_at: new Date().toISOString(),
      }));
      const { error: clearError } = await supabaseAdmin.from('contributions').upsert(clearRows);
      if (clearError) return NextResponse.json({ error: clearError.message }, { status: 500 });

      const clearLogs = targetRows.map((r) => ({
        member_id,
        contribution_date: r.contribution_date,
        previous_amount: Number(r.amount),
        new_amount: 0,
      }));
      await supabaseAdmin.from('activity_log').insert(clearLogs);
    }
  }

  const upsertPayload: Record<string, unknown> = {
    member_id,
    contribution_date,
    amount: parsed,
    note: noteValue,
    updated_at: new Date().toISOString(),
  };
  if (previousAllocatedFrom && parsed === 0) {
    upsertPayload.allocated_from_date = null;
  }

  const { data, error } = await supabaseAdmin
    .from('contributions')
    .upsert(upsertPayload)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Restore the reduced amount to the source Sunday
  if (reduction > 0 && previousAllocatedFrom) {
    const { data: sourceRow } = await supabaseAdmin
      .from('contributions')
      .select('amount')
      .eq('member_id', member_id)
      .eq('contribution_date', previousAllocatedFrom)
      .maybeSingle();

    const sourceCurrent = sourceRow ? Number(sourceRow.amount) : 0;
    const sourceNew = sourceCurrent + reduction;

    await supabaseAdmin.from('contributions').upsert({
      member_id,
      contribution_date: previousAllocatedFrom,
      amount: sourceNew,
      updated_at: new Date().toISOString(),
    });

    await supabaseAdmin.from('activity_log').insert({
      member_id,
      contribution_date: previousAllocatedFrom,
      previous_amount: sourceCurrent,
      new_amount: sourceNew,
    });
  }

  // Log only if amount actually changed (FR-31: no-op saves must not log)
  if (parsed !== previousAmount) {
    const { error: logError } = await supabaseAdmin
      .from('activity_log')
      .insert({ member_id, contribution_date, previous_amount: previousAmount, new_amount: parsed });
    if (logError) return NextResponse.json({ error: 'Failed to write activity log' }, { status: 500 });
  }

  return NextResponse.json(data);
}

export async function DELETE(req: NextRequest) {
  if (!await requireSession(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Bulk-clear a list of contributions for one member by setting amount to 0
  // and clearing allocated_from_date.
  // Body: { member_id: string, dates: string[] }
  const { member_id, dates } = await req.json() as {
    member_id: string;
    dates: string[];
  };

  if (!member_id || !Array.isArray(dates) || dates.length === 0) {
    return NextResponse.json({ error: 'member_id and dates are required' }, { status: 400 });
  }

  // Read existing amounts for the activity log
  const { data: existing } = await supabaseAdmin
    .from('contributions')
    .select('contribution_date, amount')
    .eq('member_id', member_id)
    .in('contribution_date', dates);

  const existingMap: Record<string, number> = {};
  for (const e of existing ?? []) {
    existingMap[e.contribution_date] = Number(e.amount);
  }

  // Only process dates that actually have an amount > 0
  const datesToClear = dates.filter((d) => (existingMap[d] ?? 0) > 0);
  if (datesToClear.length === 0) {
    return NextResponse.json({ ok: true, cleared: 0 });
  }

  // For each allocated row being cleared, find the unique source dates so we can
  // restore those source rows (amount = source_amount, source_amount = null).
  const { data: allocatedRows } = await supabaseAdmin
    .from('contributions')
    .select('contribution_date, allocated_from_date')
    .eq('member_id', member_id)
    .in('contribution_date', datesToClear);

  const sourceDates = [...new Set(
    (allocatedRows ?? [])
      .map((r) => r.allocated_from_date)
      .filter((d): d is string => d != null)
  )];

  // Upsert each row to amount = 0 and clear allocated_from_date
  const rows = datesToClear.map((d) => ({
    member_id,
    contribution_date: d,
    amount: 0,
    allocated_from_date: null,
    updated_at: new Date().toISOString(),
  }));

  const { error: upsertError } = await supabaseAdmin
    .from('contributions')
    .upsert(rows);

  if (upsertError) return NextResponse.json({ error: upsertError.message }, { status: 500 });

  // Log each cleared contribution
  const logRows = datesToClear.map((d) => ({
    member_id,
    contribution_date: d,
    previous_amount: existingMap[d],
    new_amount: 0,
  }));

  const { error: logError } = await supabaseAdmin.from('activity_log').insert(logRows);
  if (logError) return NextResponse.json({ error: 'Failed to write activity log' }, { status: 500 });

  // Restore source rows: add the cleared amounts back to each source date.
  // The source date's amount was decremented when allocation was saved — reversing
  // that keeps the all-time total correct.
  if (sourceDates.length > 0) {
    // For each source date, sum up all the allocated amounts being cleared that
    // point back to it, then add that sum back to the source row.
    for (const sd of sourceDates) {
      const restoredAmount = (allocatedRows ?? [])
        .filter((r) => r.allocated_from_date === sd && datesToClear.includes(r.contribution_date))
        .reduce((sum, r) => sum + (existingMap[r.contribution_date] ?? 0), 0);

      if (restoredAmount === 0) continue;

      const { data: sourceRow } = await supabaseAdmin
        .from('contributions')
        .select('amount')
        .eq('member_id', member_id)
        .eq('contribution_date', sd)
        .maybeSingle();

      const currentSourceAmount = sourceRow ? Number(sourceRow.amount) : 0;
      const newSourceAmount = currentSourceAmount + restoredAmount;

      await supabaseAdmin.from('contributions').upsert({
        member_id,
        contribution_date: sd,
        amount: newSourceAmount,
        updated_at: new Date().toISOString(),
      });

      await supabaseAdmin.from('activity_log').insert({
        member_id,
        contribution_date: sd,
        previous_amount: currentSourceAmount,
        new_amount: newSourceAmount,
      });
    }
  }

  return NextResponse.json({ ok: true, cleared: datesToClear.length });
}
