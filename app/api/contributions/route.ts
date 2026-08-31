import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { requireSession } from '@/lib/requireSession';
import { isSunday, isInUnstartedMonth } from '@/lib/dates';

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
  if (isInUnstartedMonth(contribution_date)) {
    return NextResponse.json({ error: 'contribution_date cannot be in a month that has not started yet' }, { status: 400 });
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
