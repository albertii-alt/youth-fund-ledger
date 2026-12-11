import { notFound } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';
import { sundaysInMonth, toDateString } from '@/lib/dates';
import CollectionProgressBar from '@/components/CollectionProgressBar';
import { IconCheck, IconHalfCircle, IconMinus } from '@/components/Icons';

const MONTH_LABELS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

function fmtDate(iso: string) {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-PH', {
    month: 'long', day: 'numeric', year: 'numeric',
  });
}

interface BreakdownRow { year: number; month: number; actual: number; expected: number }
interface Member { id: string; name: string; joined_date: string; left_date: string | null }

async function getProfile(id: string) {
  const [memberRes, settingsRes, contributionsRes] = await Promise.all([
    supabase.from('members').select('*').eq('id', id).single(),
    supabase.from('settings').select('expected_weekly_amount').single(),
    supabase.from('contributions').select('*').eq('member_id', id),
  ]);

  if (memberRes.error || !memberRes.data) return null;

  const member: Member = memberRes.data;
  const expectedWeekly = Number(settingsRes.data?.expected_weekly_amount ?? 20);
  const contributions = contributionsRes.data ?? [];

  const phtNow = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });
  const ceiling = member.left_date ?? phtNow;

  // Build a COMPLETE contiguous month range from joined_date to ceiling.
  // Never rely on contribution rows to populate the range — a month with zero
  // contributions still needs to appear so the member can see they owe it.
  const months: string[] = [];
  let [sy, sm] = member.joined_date.slice(0, 7).split('-').map(Number);
  const [ey, em] = ceiling.slice(0, 7).split('-').map(Number);
  while (sy < ey || (sy === ey && sm <= em)) {
    months.push(`${sy}-${String(sm).padStart(2, '0')}`);
    sm++; if (sm > 12) { sm = 1; sy++; }
  }

  const breakdown: BreakdownRow[] = months.map((ym) => {
    const [y, mo] = ym.split('-').map(Number);
    const sundays = sundaysInMonth(y, mo).map(toDateString);
    const activeSundays = sundays.filter(
      (s) => s >= member.joined_date && (member.left_date == null || s <= member.left_date)
    );
    const actual = contributions
      .filter((c) => sundays.includes(c.contribution_date))
      .reduce((sum, c) => sum + Number(c.amount), 0);
    const expected = activeSundays.length * expectedWeekly;
    return { year: y, month: mo, actual, expected };
  });

  const allTimeActual = breakdown.reduce((sum, r) => sum + r.actual, 0);
  const allTimeExpected = breakdown.reduce((sum, r) => sum + r.expected, 0);
  const allTimeBalance = Math.max(0, allTimeExpected - allTimeActual);
  const monthsWithExpected = breakdown.filter((r) => r.expected > 0);
  const monthsCompleted = monthsWithExpected.filter((r) => r.actual >= r.expected).length;

  return { member, breakdown, allTimeActual, allTimeExpected, allTimeBalance, monthsCompleted, monthsTotal: monthsWithExpected.length };
}

export default async function MemberProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getProfile(id);
  if (!data) notFound();

  const { member, breakdown, allTimeActual, allTimeExpected, allTimeBalance, monthsCompleted, monthsTotal } = data;

  return (
    <main className="main">
      <a href="/" className="mp-back">← Back to Ledger</a>
      <header className="header">
        <h1>{member.name}</h1>
        <p className="subtitle">Contribution Record</p>
        <p className="subtitle">Joined {fmtDate(member.joined_date)}</p>
        {member.left_date && (
          <span className="mp-left-banner">Left the program on {fmtDate(member.left_date)}</span>
        )}
      </header>

      <div className="mp-stats-bar">
        <div className="stat-card">
          <span className="stat-card-label">All-Time Collected</span>
          <span className="stat-card-value mp-mono">₱{allTimeActual.toFixed(2)}</span>
          <span className="stat-card-secondary">{allTimeExpected > 0 ? Math.round((allTimeActual / allTimeExpected) * 100) : 0}% of expected</span>
        </div>
        <div className="stat-card">
          <span className="stat-card-label">All-Time Expected</span>
          <span className="stat-card-value mp-mono">₱{allTimeExpected.toFixed(2)}</span>
          <span className="stat-card-secondary">total obligation</span>
        </div>
        <div className={`stat-card${allTimeBalance === 0 && allTimeExpected > 0 ? ' stat-card--complete' : allTimeBalance > 0 ? ' stat-card--balance-negative' : ''}`}>
          <span className="stat-card-label">Balance Due</span>
          <span className="stat-card-value mp-mono">
            {allTimeBalance === 0 ? '₱0.00' : `₱${allTimeBalance.toFixed(2)}`}
          </span>
          <span className="stat-card-secondary">
            {allTimeBalance === 0 ? 'fully settled ✓' : 'still outstanding'}
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-card-label">Months Completed</span>
          <span className="stat-card-value">{monthsCompleted} / {monthsTotal}</span>
          <span className="stat-card-secondary">
            {monthsTotal > 0 ? Math.round((monthsCompleted / monthsTotal) * 100) : 0}% completion rate
          </span>
        </div>
      </div>

      <CollectionProgressBar collected={allTimeActual} expected={allTimeExpected} />

      <div className="table-wrapper">
        <table className="ledger-table">
          <thead>
            <tr>
              <th className="col-name">Month</th>
              <th>Contributed</th>
              <th>Expected</th>
              <th>Balance</th>
              <th className="col-progress">Status</th>
            </tr>
          </thead>
          <tbody>
            {breakdown.map((row) => {
              if (row.expected === 0) return null;
              const completed = row.actual >= row.expected;
              const balance = row.expected - row.actual;
              return (
                <tr key={`${row.year}-${row.month}`}>
                  <td className="col-name">{MONTH_LABELS[row.month - 1]} {row.year}</td>
                  <td className="mp-mono">
                    {row.actual > 0 ? `₱${row.actual.toFixed(2)}` : '—'}
                  </td>
                  <td className="mp-mono" style={{ color: 'var(--text-muted)' }}>
                    ₱{row.expected.toFixed(2)}
                  </td>
                  <td className="mp-mono" style={{
                    color: balance <= 0 ? 'var(--green)' : 'var(--red)',
                    fontWeight: balance > 0 ? 'bold' : 'normal',
                  }}>
                    {balance <= 0 ? '—' : `₱${balance.toFixed(2)}`}
                  </td>
                  <td className="col-progress">
                    {completed
                      ? <span className="status-completed"><IconCheck size={13} /> Completed</span>
                      : row.actual > 0
                        ? <span className="status-partial"><IconHalfCircle size={13} /> ₱{row.actual.toFixed(2)} of ₱{row.expected.toFixed(2)}</span>
                        : <span className="status-not-yet"><IconMinus size={13} /> not yet</span>
                    }
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

    </main>
  );
}
