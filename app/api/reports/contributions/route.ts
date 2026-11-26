import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { requireSession } from '@/lib/requireSession';
import { sundaysInMonth, toDateString } from '@/lib/dates';

// GET /api/reports/contributions?from=YYYY-MM&to=YYYY-MM
// Returns per-member-per-month aggregated rows for the given inclusive range.
// Treasurer-only.

export async function GET(req: NextRequest) {
  if (!await requireSession(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = req.nextUrl;
  const from = searchParams.get('from'); // YYYY-MM
  const to = searchParams.get('to');     // YYYY-MM

  if (!from || !to || !/^\d{4}-\d{2}$/.test(from) || !/^\d{4}-\d{2}$/.test(to) || from > to) {
    return NextResponse.json({ error: 'from and to must be valid YYYY-MM values with from ≤ to' }, { status: 400 });
  }

  const [settingsRes, membersRes, contributionsRes] = await Promise.all([
    supabaseAdmin.from('settings').select('expected_weekly_amount').single(),
    supabaseAdmin.from('members').select('*').order('name'),
    supabaseAdmin.from('contributions').select('member_id, contribution_date, amount'),
  ]);

  if (settingsRes.error || membersRes.error || contributionsRes.error) {
    return NextResponse.json({ error: 'Failed to fetch data' }, { status: 500 });
  }

  const expectedWeekly = Number(settingsRes.data.expected_weekly_amount);
  const members = membersRes.data;
  const allContribs = contributionsRes.data;

  // Build month list
  const months: string[] = [];
  let [y, m] = from.split('-').map(Number);
  const [ey, em] = to.split('-').map(Number);
  while (y < ey || (y === ey && m <= em)) {
    months.push(`${y}-${String(m).padStart(2, '0')}`);
    m++; if (m > 12) { m = 1; y++; }
  }

  // Build contrib lookup
  const contribByMember: Record<string, typeof allContribs> = {};
  for (const c of allContribs) {
    if (!contribByMember[c.member_id]) contribByMember[c.member_id] = [];
    contribByMember[c.member_id].push(c);
  }

  const rows: { member_id: string; year: number; month: number; actual: number; expected: number }[] = [];

  for (const ym of months) {
    const [yr, mo] = ym.split('-').map(Number);
    const sundays = sundaysInMonth(yr, mo).map(toDateString);
    for (const mem of members) {
      const actual = (contribByMember[mem.id] ?? [])
        .filter(c => sundays.includes(c.contribution_date))
        .reduce((s, c) => s + Number(c.amount), 0);
      const expected = sundays.filter(
        s => s >= mem.joined_date && (mem.left_date == null || s <= mem.left_date)
      ).length * expectedWeekly;
      rows.push({ member_id: mem.id, year: yr, month: mo, actual, expected });
    }
  }

  return NextResponse.json({ members, rows });
}
