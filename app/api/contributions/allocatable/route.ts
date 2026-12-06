import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { requireSession } from '@/lib/requireSession';
import { sundaysInMonth, toDateString } from '@/lib/dates';

export const dynamic = 'force-dynamic';

// GET /api/contributions/allocatable?member_id=<uuid>&source_date=<YYYY-MM-DD>
//
// Returns every Sunday the member is active on, grouped by month, with:
//   - current: amount already recorded (0 if none)
//   - room: how much more can be allocated (expectedWeekly - current), 0 if full
//
// Scan range:
//   - Starts at the member's joined_date month
//   - Extends through EVERY month up to 24 months beyond today — the treasurer
//     chooses freely where to allocate (near or far future), so there is no
//     early stop once accumulated room covers the excess.
//   - Satisfied months are skipped entirely (no room by definition).
//   - The source_date Sunday is excluded entirely.

export async function GET(req: NextRequest) {
  if (!await requireSession(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = req.nextUrl;
  const memberId = searchParams.get('member_id');
  const sourceDate = searchParams.get('source_date');

  if (!memberId || !sourceDate) {
    return NextResponse.json({ error: 'member_id and source_date are required' }, { status: 400 });
  }

  const [memberRes, settingsRes, contributionsRes] = await Promise.all([
    supabaseAdmin.from('members').select('joined_date, left_date').eq('id', memberId).single(),
    supabaseAdmin.from('settings').select('expected_weekly_amount').single(),
    supabaseAdmin.from('contributions')
      .select('contribution_date, amount')
      .eq('member_id', memberId),
  ]);

  if (memberRes.error || !memberRes.data) {
    return NextResponse.json({ error: 'Member not found' }, { status: 404 });
  }

  const member = memberRes.data;
  const expectedWeekly = Number(settingsRes.data?.expected_weekly_amount ?? 20);
  const contributions = contributionsRes.data ?? [];

  // Build a map of existing amounts
  const amountMap: Record<string, number> = {};
  for (const c of contributions) {
    amountMap[c.contribution_date] = Number(c.amount);
  }

  // Scan start: member's joined_date month
  const startYm = member.joined_date.slice(0, 7);

  // Scan ceiling: left_date month if set, otherwise up to 24 months beyond today
  const phtNow = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });
  const [phtY, phtM] = phtNow.slice(0, 7).split('-').map(Number);

  // 24 months ahead of today
  const futureCapM = ((phtM - 1 + 24) % 12) + 1;
  const futureCapY = phtY + Math.floor((phtM - 1 + 24) / 12);
  const futureCap = `${futureCapY}-${String(futureCapM).padStart(2, '0')}`;

  // If member has a left_date, don't scan past that month
  const memberCeiling = member.left_date ? member.left_date.slice(0, 7) : futureCap;
  const endYm = memberCeiling < futureCap ? memberCeiling : futureCap;

  interface SundayEntry { date: string; current: number; room: number }
  interface MonthGroup { ym: string; label: string; debt: number; sundays: SundayEntry[] }
  const groups: MonthGroup[] = [];

  let [sy, sm] = startYm.split('-').map(Number);
  const [ey, em] = endYm.split('-').map(Number);

  const sourceYm = sourceDate.slice(0, 7);

  while (sy < ey || (sy === ey && sm <= em)) {
    const sundays = sundaysInMonth(sy, sm).map(toDateString);
    const activeSundays = sundays.filter(
      (s) => s >= member.joined_date &&
             (member.left_date == null || s <= member.left_date) &&
             s !== sourceDate
    );

    if (activeSundays.length > 0) {
      const ym = `${sy}-${String(sm).padStart(2, '0')}`;

      // Compute this month's total and expected (all active Sundays in this month).
      const allMonthSundays = sundays.filter(
        (s) => s >= member.joined_date && (member.left_date == null || s <= member.left_date)
      );
      const monthExpected = allMonthSundays.length * expectedWeekly;
      const monthTotal = allMonthSundays.reduce((sum, s) => sum + (amountMap[s] ?? 0), 0);

      // The month's true debt: what it still needs to be satisfied. A month with
      // overpaid Sundays has empty-Sunday room but NOT debt — filling that room
      // would overpay the month (money that belongs elsewhere).
      const monthDebt = Math.max(0, monthExpected - monthTotal);

      if (monthDebt > 0) {
        const label = new Date(sy, sm - 1, 1).toLocaleDateString('default', {
          month: 'long', year: 'numeric',
        });

        const sundayEntries: SundayEntry[] = activeSundays.map((s) => {
          const current = amountMap[s] ?? 0;
          const room = Math.max(0, expectedWeekly - current);
          return { date: s, current, room };
        });

        groups.push({ ym, label, debt: monthDebt, sundays: sundayEntries });
      }
    }

    sm++;
    if (sm > 12) { sm = 1; sy++; }
  }

  // Past debt: total debt of months strictly before the source Sunday's month.
  // This is what "settle past months first" fills before anything else.
  const pastDebt = groups
    .filter((g) => g.ym < sourceYm)
    .reduce((sum, g) => sum + g.debt, 0);

  return NextResponse.json({ groups, expectedWeekly, pastDebt });
}
