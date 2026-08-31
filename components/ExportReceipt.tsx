'use client';

import { forwardRef } from 'react';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

interface Member { id: string; name: string; joined_date: string; left_date: string | null }
interface Contribution { member_id: string; contribution_date: string; amount: number }
interface AggRow { member_id: string; year: number; month: number; actual: number; expected: number }
interface Expense { id: string; amount: number; description: string; expense_date: string }

interface Props {
  churchName: string;
  // current view context
  allTime: boolean;
  year: number;
  month: number;
  // monthly view data
  members: Member[];
  sundays: string[];
  contributions: Contribution[];
  expectedWeekly: number;
  // all-time view data
  allTimeMonths: string[];
  allTimeRows: AggRow[];
  // fund summary (always all-time)
  allTimeCollected: number;
  allTimeTotalExpenses: number;
  expenses: Expense[];
  // generation timestamp
  generatedAt: string;
}

const ExportReceipt = forwardRef<HTMLDivElement, Props>(function ExportReceipt(
  {
    churchName, allTime, year, month,
    members, sundays, contributions, expectedWeekly,
    allTimeMonths, allTimeRows,
    allTimeCollected, allTimeTotalExpenses, expenses,
    generatedAt,
  },
  ref
) {
  const fundBalance = allTimeCollected - allTimeTotalExpenses;
  const periodLabel = allTime ? 'All Time' : `${MONTH_NAMES[month - 1]} ${year}`;

  // ── Monthly contribution table helpers ──────────────────────────────────
  const getAmount = (memberId: string, date: string) =>
    contributions.find((c) => c.member_id === memberId && c.contribution_date === date)?.amount ?? null;

  const memberActual = (memberId: string) =>
    contributions
      .filter((c) => c.member_id === memberId && sundays.includes(c.contribution_date))
      .reduce((sum, c) => sum + Number(c.amount), 0);

  const memberExpected = (m: Member) =>
    sundays.filter(
      (s) => s >= m.joined_date && (m.left_date == null || s <= m.left_date)
    ).length * expectedWeekly;

  const monthCollected = contributions.reduce((sum, c) => sum + Number(c.amount), 0);

  // ── All-time summary helpers ─────────────────────────────────────────────
  const MONTH_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

  const getMemberAllTimeSummary = (memberId: string) => {
    const memberRows = allTimeRows.filter((r) => r.member_id === memberId);
    const actual = memberRows.reduce((s, r) => s + r.actual, 0);
    const expected = memberRows.reduce((s, r) => s + r.expected, 0);
    return { actual, expected };
  };

  // ── Sun label ────────────────────────────────────────────────────────────
  const sundayLabel = (dateStr: string) => {
    const d = new Date(dateStr + 'T00:00:00');
    return `${MONTH_SHORT[d.getMonth()]} ${d.getDate()}`;
  };

  return (
    <div ref={ref} className="receipt-root">
      {/* ── Header ── */}
      <div className="receipt-header">
        <div className="receipt-church">{churchName}</div>
        <div className="receipt-title">Contribution Report</div>
        <div className="receipt-period">{periodLabel}</div>
      </div>

      {/* ── Summary stats ── */}
      <div className="receipt-stats">
        {!allTime && (
          <div className="receipt-stat">
            <span className="receipt-stat-label">Month Collected</span>
            <span className="receipt-stat-value">₱{monthCollected.toFixed(2)}</span>
          </div>
        )}
        <div className="receipt-stat">
          <span className="receipt-stat-label">All-Time Collected</span>
          <span className="receipt-stat-value">₱{allTimeCollected.toFixed(2)}</span>
        </div>
        <div className="receipt-stat">
          <span className="receipt-stat-label">Total Expenses</span>
          <span className="receipt-stat-value receipt-stat-expense">₱{allTimeTotalExpenses.toFixed(2)}</span>
        </div>
        <div className={`receipt-stat receipt-stat-balance${fundBalance >= 0 ? ' receipt-stat-balance--pos' : ' receipt-stat-balance--neg'}`}>
          <span className="receipt-stat-label">Fund Balance</span>
          <span className="receipt-stat-value">₱{fundBalance.toFixed(2)}</span>
        </div>
      </div>

      <div className="receipt-divider" />

      {/* ── Contribution table (monthly) ── */}
      {!allTime && members.length > 0 && sundays.length > 0 && (
        <>
          <div className="receipt-section-title">Contributions</div>
          <table className="receipt-table">
            <thead>
              <tr>
                <th className="receipt-th receipt-th-name">Member</th>
                {sundays.map((s) => (
                  <th key={s} className="receipt-th">{sundayLabel(s)}</th>
                ))}
                <th className="receipt-th">Total</th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => {
                const actual = memberActual(m.id);
                const expected = memberExpected(m);
                const completed = actual >= expected && expected > 0;
                return (
                  <tr key={m.id}>
                    <td className="receipt-td receipt-td-name">{m.name}</td>
                    {sundays.map((s) => {
                      const editable = s >= m.joined_date && (m.left_date == null || s <= m.left_date);
                      if (!editable) return <td key={s} className="receipt-td receipt-td-na">—</td>;
                      const amt = getAmount(m.id, s);
                      return (
                        <td key={s} className="receipt-td">
                          {amt !== null && Number(amt) > 0 ? `₱${Number(amt).toFixed(0)}` : ''}
                        </td>
                      );
                    })}
                    <td className={`receipt-td receipt-td-total${completed ? ' receipt-td-complete' : ''}`}>
                      ₱{actual.toFixed(0)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </>
      )}

      {/* ── All-time member summary ── */}
      {allTime && members.length > 0 && (
        <>
          <div className="receipt-section-title">Member Summary</div>
          <table className="receipt-table">
            <thead>
              <tr>
                <th className="receipt-th receipt-th-name">Member</th>
                <th className="receipt-th">Contributed</th>
                <th className="receipt-th">Expected</th>
                <th className="receipt-th">Status</th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => {
                const { actual, expected } = getMemberAllTimeSummary(m.id);
                const completed = expected > 0 && actual >= expected;
                return (
                  <tr key={m.id}>
                    <td className="receipt-td receipt-td-name">{m.name}</td>
                    <td className="receipt-td">₱{actual.toFixed(0)}</td>
                    <td className="receipt-td">₱{expected.toFixed(0)}</td>
                    <td className={`receipt-td${completed ? ' receipt-td-complete' : ''}`}>
                      {completed ? 'Done' : actual > 0 ? 'Partial' : 'None'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </>
      )}

      {/* ── Expenses list ── */}
      {expenses.length > 0 && (
        <>
          <div className="receipt-divider" />
          <div className="receipt-section-title">Expenses</div>
          <table className="receipt-table">
            <thead>
              <tr>
                <th className="receipt-th">Date</th>
                <th className="receipt-th receipt-th-name">Description</th>
                <th className="receipt-th">Amount</th>
              </tr>
            </thead>
            <tbody>
              {expenses.map((e) => (
                <tr key={e.id}>
                  <td className="receipt-td receipt-td-date">{e.expense_date}</td>
                  <td className="receipt-td receipt-td-name">{e.description}</td>
                  <td className="receipt-td receipt-td-expense">₱{Number(e.amount).toFixed(2)}</td>
                </tr>
              ))}
              <tr className="receipt-total-row">
                <td className="receipt-td" colSpan={2}>Total Expenses</td>
                <td className="receipt-td receipt-td-expense">₱{allTimeTotalExpenses.toFixed(2)}</td>
              </tr>
            </tbody>
          </table>
        </>
      )}

      {/* ── Footer ── */}
      <div className="receipt-divider" />
      <div className="receipt-footer">
        Generated {generatedAt}
      </div>
    </div>
  );
});

export default ExportReceipt;
