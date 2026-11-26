import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { requireSession } from '@/lib/requireSession';
import { isSunday } from '@/lib/dates';

export async function POST(req: NextRequest) {
  if (!await requireSession(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Batch allocate excess from a source contribution to other dates.
  // source_date: the Sunday where the large payment was made.
  // source_original_amount: the full amount the member actually paid that day.
  // After saving, the source row is rewritten to amount = expectedWeekly,
  // with the original stored in source_amount for treasurer reference.
  const { member_id, allocations, source_date, source_original_amount } = await req.json() as {
    member_id: string;
    allocations: Array<{ contribution_date: string; amount: number; allocated_from_date: string }>;
    source_date?: string;
    source_original_amount?: number;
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

  // Fetch expected_weekly_amount from settings (needed to rewrite the source row)
  const { data: settings, error: settingsError } = await supabaseAdmin
    .from('settings')
    .select('expected_weekly_amount')
    .single();
  if (settingsError || !settings) {
    return NextResponse.json({ error: 'Could not load settings' }, { status: 500 });
  }
  const expectedWeekly = Number(settings.expected_weekly_amount);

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

  // For activity log: read existing amounts for allocated rows first
  const allocDates = rows.map((r) => r.contribution_date);
  const { data: existing } = await supabaseAdmin
    .from('contributions')
    .select('contribution_date, amount')
    .eq('member_id', member_id)
    .in('contribution_date', allocDates);

  const existingMap: Record<string, number> = {};
  for (const e of existing ?? []) {
    existingMap[e.contribution_date] = Number(e.amount);
  }

  // Upsert allocated rows
  const { error: upsertError } = await supabaseAdmin
    .from('contributions')
    .upsert(rows);

  if (upsertError) return NextResponse.json({ error: upsertError.message }, { status: 500 });

  // Rewrite source row: amount = expectedWeekly, source_amount = original paid amount
  if (source_date && source_original_amount !== undefined) {
    if (!isSunday(source_date)) {
      return NextResponse.json({ error: `source_date ${source_date} is not a Sunday` }, { status: 400 });
    }
    const parsedOriginal = parseFloat(String(source_original_amount));
    if (isNaN(parsedOriginal) || parsedOriginal <= 0) {
      return NextResponse.json({ error: 'Invalid source_original_amount' }, { status: 400 });
    }
    const { error: sourceError } = await supabaseAdmin
      .from('contributions')
      .upsert({
        member_id,
        contribution_date: source_date,
        amount: expectedWeekly,
        source_amount: parsedOriginal,
        updated_at: new Date().toISOString(),
      });
    if (sourceError) return NextResponse.json({ error: sourceError.message }, { status: 500 });

    // Log the source row rewrite
    const { data: existingSource } = await supabaseAdmin
      .from('contributions')
      .select('amount')
      .eq('member_id', member_id)
      .eq('contribution_date', source_date)
      .maybeSingle();
    const prevSourceAmount = existingSource ? Number(existingSource.amount) : parsedOriginal;
    if (prevSourceAmount !== expectedWeekly) {
      await supabaseAdmin.from('activity_log').insert({
        member_id,
        contribution_date: source_date,
        previous_amount: prevSourceAmount,
        new_amount: expectedWeekly,
      });
    }
  }

  // Log each allocated row that changed an amount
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

  const { member_id, contribution_date, amount, note } = await req.json();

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

  // Read previous amount for activity log (no-op check)
  const { data: existing } = await supabaseAdmin
    .from('contributions')
    .select('amount')
    .eq('member_id', member_id)
    .eq('contribution_date', contribution_date)
    .maybeSingle();

  const previousAmount = existing ? Number(existing.amount) : 0;

  // Validate note: must be a string if provided, max 500 chars
  const noteValue: string | null =
    note === undefined || note === null ? null
    : typeof note === 'string' ? (note.trim().slice(0, 500) || null)
    : null;

  const { data, error } = await supabaseAdmin
    .from('contributions')
    .upsert({ member_id, contribution_date, amount: parsed, note: noteValue, updated_at: new Date().toISOString() })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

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

  // Restore each source row: set amount back to source_amount, clear source_amount
  if (sourceDates.length > 0) {
    const { data: sourceRows } = await supabaseAdmin
      .from('contributions')
      .select('contribution_date, source_amount')
      .eq('member_id', member_id)
      .in('contribution_date', sourceDates);

    const sourceRestores = (sourceRows ?? [])
      .filter((r) => r.source_amount != null)
      .map((r) => ({
        member_id,
        contribution_date: r.contribution_date,
        amount: Number(r.source_amount),
        source_amount: null,
        updated_at: new Date().toISOString(),
      }));

    if (sourceRestores.length > 0) {
      await supabaseAdmin.from('contributions').upsert(sourceRestores);
    }
  }

  return NextResponse.json({ ok: true, cleared: datesToClear.length });
}
