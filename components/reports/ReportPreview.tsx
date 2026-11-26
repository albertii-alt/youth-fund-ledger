'use client';

import { forwardRef } from 'react';

const MONTH_NAMES = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];
const MONTH_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

type ReportType = 'monthly' | 'summary' | 'balance' | 'expenses';

interface Member { id: string; name: string; joined_date: string; left_date: string | null }
interface Contribution { member_id: string; contribution_date: string; amount: number }
interface AggRow { member_id: string; year: number; month: number; actual: number; expected: number }
interface Expense { id: string; amount: number; description: string; expense_date: string }

interface Props {
  reportType: ReportType;
  churchName: string;
  expectedWeekly: number;
  // monthly
  monthlyYear: number;
  monthlyMonth: number;
  monthlyData: { sundays: string[]; contributions: Contribution[]; members: Member[] } | null;
  // summary
  summaryFrom: string;
  summaryTo: string;
  summaryData: { members: Member[]; rows: AggRow[] } | null;
  // balance
  balanceFrom: string;
  balanceTo: string;
  balanceData: { members: Member[]; rows: AggRow[] } | null;
  // expenses
  expFrom: string;
  expTo: string;
  expensesData: Expense[] | null;
}

function fmt(d: string) {
  const dt = new Date(d + 'T00:00:00');
  return `${MONTH_SHORT[dt.getMonth()]} ${dt.getDate()}`;
}

function fmtDate(d: string) {
  const dt = new Date(d + 'T00:00:00');
  return dt.toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' });
}

const ReportPreview = forwardRef<HTMLDivElement, Props>(function ReportPreview(props, ref) {
  const {
    reportType, churchName, expectedWeekly,
    monthlyYear, monthlyMonth, monthlyData,
    summaryFrom, summaryTo, summaryData,
    balanceFrom, balanceTo, balanceData,
    expFrom, expTo, expensesData,
  } = props;

  const generatedAt = new Date().toLocaleString('en-PH', {
    timeZone: 'Asia/Manila',
    year: 'numeric', month: 'long', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });

  // ── Monthly helpers ──
  const getAmount = (memberId: string, date: string) =>
    monthlyData?.contributions.find(c => c.member_id === memberId && c.contribution_date === date)?.amount ?? null;

  const memberMonthlyActual = (memberId: string) =>
    (monthlyData?.contributions ?? [])
      .filter(c => c.member_id === memberId)
      .reduce((s, c) => s + Number(c.amount), 0);

  const memberMonthlyExpected = (m: Member) =>
    (monthlyData?.sundays ?? []).filter(
      s => s >= m.joined_date && (m.left_date == null || s <= m.left_date)
    ).length * expectedWeekly;

  // ── Summary helpers ──
  const getMemberSummary = (memberId: string) => {
    const rows = (summaryData?.rows ?? []).filter(r => r.member_id === memberId);
    return {
      actual: rows.reduce((s, r) => s + r.actual, 0),
      expected: rows.reduce((s, r) => s + r.expected, 0),
    };
  };

  // ── Balance helpers ──
  // Returns per-month balance rows for a member, only months where there's a shortfall
  const getMemberBalanceRows = (memberId: string) =>
    (balanceData?.rows ?? [])
      .filter(r => r.member_id === memberId && r.expected > 0)
      .map(r => ({ ...r, balance: Math.max(0, r.expected - r.actual) }));

  // Build the unique month list from balanceData rows that have expected > 0
  const balanceMonths = Array.from(
    new Set(
      (balanceData?.rows ?? [])
        .filter(r => r.expected > 0)
        .map(r => `${r.year}-${String(r.month).padStart(2, '0')}`)
    )
  ).sort();

  // ── Period label ──
  function ymLabel(ym: string) {
    const [y, mo] = ym.split('-').map(Number);
    return `${MONTH_NAMES[mo - 1]} ${y}`;
  }

  const periodLabel = reportType === 'monthly'
    ? `${MONTH_NAMES[monthlyMonth - 1]} ${monthlyYear}`
    : reportType === 'summary'
    ? summaryFrom === summaryTo ? ymLabel(summaryFrom) : `${ymLabel(summaryFrom)} – ${ymLabel(summaryTo)}`
    : reportType === 'balance'
    ? balanceFrom === balanceTo ? ymLabel(balanceFrom) : `${ymLabel(balanceFrom)} – ${ymLabel(balanceTo)}`
    : `${fmtDate(expFrom)} – ${fmtDate(expTo)}`;

  const reportTitle = reportType === 'monthly'
    ? 'Monthly Contribution Sheet'
    : reportType === 'summary'
    ? 'Member Collection Summary'
    : reportType === 'balance'
    ? 'Balance Due Report'
    : 'Expenses Report';

  return (
    <div ref={ref} className="rpt-receipt">
      {/* Header */}
      <div className="rpt-receipt-header">
        <div className="rpt-receipt-church">{churchName}</div>
        <div className="rpt-receipt-title">{reportTitle}</div>
        <div className="rpt-receipt-period">{periodLabel}</div>
      </div>

      <div className="rpt-receipt-divider" />

      {/* ── Monthly Contribution Sheet ── */}
      {reportType === 'monthly' && monthlyData && (
        <>
          {/* Summary row */}
          <div className="rpt-receipt-stats">
            <div className="rpt-receipt-stat">
              <span className="rpt-receipt-stat-label">Total Collected</span>
              <span className="rpt-receipt-stat-value">
                ₱{monthlyData.contributions.reduce((s, c) => s + Number(c.amount), 0).toFixed(2)}
              </span>
            </div>
            <div className="rpt-receipt-stat">
              <span className="rpt-receipt-stat-label">Members</span>
              <span className="rpt-receipt-stat-value">{monthlyData.members.length}</span>
            </div>
            <div className="rpt-receipt-stat">
              <span className="rpt-receipt-stat-label">Sundays</span>
              <span className="rpt-receipt-stat-value">{monthlyData.sundays.length}</span>
            </div>
          </div>

          <div className="rpt-receipt-divider" />

          <table className="rpt-table">
            <thead>
              <tr>
                <th className="rpt-th rpt-th-name">Member</th>
                {monthlyData.sundays.map(s => (
                  <th key={s} className="rpt-th">{fmt(s)}</th>
                ))}
                <th className="rpt-th">Total</th>
                <th className="rpt-th">Expected</th>
              </tr>
            </thead>
            <tbody>
              {monthlyData.members.map(m => {
                const actual = memberMonthlyActual(m.id);
                const expected = memberMonthlyExpected(m);
                const done = expected > 0 && actual >= expected;
                return (
                  <tr key={m.id}>
                    <td className="rpt-td rpt-td-name">{m.name}</td>
                    {monthlyData.sundays.map(s => {
                      const editable = s >= m.joined_date && (m.left_date == null || s <= m.left_date);
                      if (!editable) return <td key={s} className="rpt-td rpt-td-na">—</td>;
                      const amt = getAmount(m.id, s);
                      return (
                        <td key={s} className="rpt-td">
                          {amt !== null && Number(amt) > 0 ? `₱${Number(amt).toFixed(0)}` : ''}
                        </td>
                      );
                    })}
                    <td className={`rpt-td rpt-td-bold${done ? ' rpt-td-green' : ''}`}>
                      ₱{actual.toFixed(0)}
                    </td>
                    <td className="rpt-td rpt-td-muted">₱{expected.toFixed(0)}</td>
                  </tr>
                );
              })}
              {/* Totals row */}
              <tr className="rpt-total-row">
                <td className="rpt-td rpt-td-name">Total</td>
                {monthlyData.sundays.map(s => {
                  const col = monthlyData.contributions
                    .filter(c => c.contribution_date === s)
                    .reduce((sum, c) => sum + Number(c.amount), 0);
                  return <td key={s} className="rpt-td rpt-td-bold">{col > 0 ? `₱${col.toFixed(0)}` : ''}</td>;
                })}
                <td className="rpt-td rpt-td-bold">
                  ₱{monthlyData.contributions.reduce((s, c) => s + Number(c.amount), 0).toFixed(0)}
                </td>
                <td className="rpt-td rpt-td-bold">
                  ₱{monthlyData.members.reduce((s, m) => s + memberMonthlyExpected(m), 0).toFixed(0)}
                </td>
              </tr>
            </tbody>
          </table>
        </>
      )}

      {/* ── Member Collection Summary ── */}
      {reportType === 'summary' && summaryData && (
        <>
          <div className="rpt-receipt-stats">
            <div className="rpt-receipt-stat">
              <span className="rpt-receipt-stat-label">Total Collected</span>
              <span className="rpt-receipt-stat-value">
                ₱{summaryData.members.reduce((s, m) => s + getMemberSummary(m.id).actual, 0).toFixed(2)}
              </span>
            </div>
            <div className="rpt-receipt-stat">
              <span className="rpt-receipt-stat-label">Total Expected</span>
              <span className="rpt-receipt-stat-value">
                ₱{summaryData.members.reduce((s, m) => s + getMemberSummary(m.id).expected, 0).toFixed(2)}
              </span>
            </div>
            <div className="rpt-receipt-stat">
              <span className="rpt-receipt-stat-label">Members</span>
              <span className="rpt-receipt-stat-value">{summaryData.members.length}</span>
            </div>
          </div>

          <div className="rpt-receipt-divider" />

          <table className="rpt-table">
            <thead>
              <tr>
                <th className="rpt-th rpt-th-name">Member</th>
                <th className="rpt-th">Contributed</th>
                <th className="rpt-th">Expected</th>
                <th className="rpt-th">Gap</th>
                <th className="rpt-th">Status</th>
              </tr>
            </thead>
            <tbody>
              {summaryData.members.map(m => {
                const { actual, expected } = getMemberSummary(m.id);
                const gap = expected - actual;
                const done = expected > 0 && actual >= expected;
                const partial = !done && actual > 0;
                return (
                  <tr key={m.id}>
                    <td className="rpt-td rpt-td-name">{m.name}</td>
                    <td className="rpt-td rpt-td-bold">₱{actual.toFixed(0)}</td>
                    <td className="rpt-td rpt-td-muted">₱{expected.toFixed(0)}</td>
                    <td className={`rpt-td${gap > 0 ? ' rpt-td-warn' : ' rpt-td-green'}`}>
                      {gap > 0 ? `-₱${gap.toFixed(0)}` : '—'}
                    </td>
                    <td className={`rpt-td rpt-td-bold${done ? ' rpt-td-green' : partial ? ' rpt-td-warn' : ' rpt-td-muted'}`}>
                      {done ? 'Complete' : partial ? 'Partial' : 'None'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </>
      )}

      {/* ── Balance Due Report ── */}
      {reportType === 'balance' && balanceData && (() => {
        // Total outstanding across all members
        const totalBalance = (balanceData.members ?? []).reduce((sum, m) => {
          return sum + getMemberBalanceRows(m.id).reduce((s, r) => s + r.balance, 0);
        }, 0);
        const totalExpected = (balanceData.members ?? []).reduce((sum, m) => {
          return sum + getMemberBalanceRows(m.id).reduce((s, r) => s + r.expected, 0);
        }, 0);
        const totalPaid = totalExpected - totalBalance;
        // Members with any outstanding balance
        const membersWithBalance = (balanceData.members ?? []).filter(m =>
          getMemberBalanceRows(m.id).some(r => r.balance > 0)
        );

        return (
          <>
            <div className="rpt-receipt-stats">
              <div className="rpt-receipt-stat">
                <span className="rpt-receipt-stat-label">Total Outstanding</span>
                <span className="rpt-receipt-stat-value rpt-receipt-stat-expense">
                  ₱{totalBalance.toFixed(2)}
                </span>
              </div>
              <div className="rpt-receipt-stat">
                <span className="rpt-receipt-stat-label">Total Paid</span>
                <span className="rpt-receipt-stat-value" style={{ color: '#1e4a2d' }}>
                  ₱{totalPaid.toFixed(2)}
                </span>
              </div>
              <div className="rpt-receipt-stat">
                <span className="rpt-receipt-stat-label">Members w/ Balance</span>
                <span className="rpt-receipt-stat-value">{membersWithBalance.length}</span>
              </div>
            </div>

            <div className="rpt-receipt-divider" />

            {balanceMonths.length === 1 ? (
              /* ── Single-month layout: flat member list ── */
              <table className="rpt-table">
                <thead>
                  <tr>
                    <th className="rpt-th rpt-th-name">Member</th>
                    <th className="rpt-th">Paid</th>
                    <th className="rpt-th">Expected</th>
                    <th className="rpt-th">Balance Due</th>
                  </tr>
                </thead>
                <tbody>
                  {(balanceData.members ?? []).map(m => {
                    const rows = getMemberBalanceRows(m.id);
                    if (rows.length === 0) return null;
                    const r = rows[0];
                    const cleared = r.balance === 0;
                    return (
                      <tr key={m.id}>
                        <td className="rpt-td rpt-td-name">{m.name}</td>
                        <td className="rpt-td rpt-td-bold" style={{ color: '#1e4a2d' }}>₱{r.actual.toFixed(0)}</td>
                        <td className="rpt-td rpt-td-muted">₱{r.expected.toFixed(0)}</td>
                        <td className={`rpt-td rpt-td-bold${cleared ? ' rpt-td-green' : ' rpt-td-warn'}`}>
                          {cleared ? '✓ Cleared' : `₱${r.balance.toFixed(0)}`}
                        </td>
                      </tr>
                    );
                  })}
                  <tr className="rpt-total-row">
                    <td className="rpt-td rpt-td-name">Total</td>
                    <td className="rpt-td rpt-td-bold" style={{ color: '#1e4a2d' }}>₱{totalPaid.toFixed(0)}</td>
                    <td className="rpt-td rpt-td-bold">₱{totalExpected.toFixed(0)}</td>
                    <td className="rpt-td rpt-td-bold rpt-td-warn">₱{totalBalance.toFixed(0)}</td>
                  </tr>
                </tbody>
              </table>
            ) : (
              /* ── Multi-month layout: member rows × month columns ── */
              <table className="rpt-table">
                <thead>
                  <tr>
                    <th className="rpt-th rpt-th-name">Member</th>
                    {balanceMonths.map(ym => {
                      const [y, mo] = ym.split('-').map(Number);
                      return (
                        <th key={ym} className="rpt-th">
                          {MONTH_SHORT[mo - 1]}<br />
                          <span style={{ fontWeight: 'normal', fontSize: '8px' }}>{y}</span>
                        </th>
                      );
                    })}
                    <th className="rpt-th">Total Due</th>
                  </tr>
                </thead>
                <tbody>
                  {(balanceData.members ?? []).map(m => {
                    const allRows = getMemberBalanceRows(m.id);
                    const memberTotal = allRows.reduce((s, r) => s + r.balance, 0);
                    // Skip members with no expected contributions in this range
                    if (allRows.length === 0) return null;
                    return (
                      <tr key={m.id}>
                        <td className="rpt-td rpt-td-name">{m.name}</td>
                        {balanceMonths.map(ym => {
                          const [y, mo] = ym.split('-').map(Number);
                          const row = allRows.find(r => r.year === y && r.month === mo);
                          if (!row) return <td key={ym} className="rpt-td rpt-td-na">—</td>;
                          const cleared = row.balance === 0;
                          return (
                            <td key={ym} className={`rpt-td${cleared ? ' rpt-td-green' : ' rpt-td-warn'}`}>
                              {cleared ? '✓' : `₱${row.balance.toFixed(0)}`}
                            </td>
                          );
                        })}
                        <td className={`rpt-td rpt-td-bold${memberTotal === 0 ? ' rpt-td-green' : ' rpt-td-warn'}`}>
                          {memberTotal === 0 ? '✓ Cleared' : `₱${memberTotal.toFixed(0)}`}
                        </td>
                      </tr>
                    );
                  })}
                  {/* Column totals row */}
                  <tr className="rpt-total-row">
                    <td className="rpt-td rpt-td-name">Total Due</td>
                    {balanceMonths.map(ym => {
                      const [y, mo] = ym.split('-').map(Number);
                      const colTotal = (balanceData.members ?? []).reduce((sum, m) => {
                        const row = getMemberBalanceRows(m.id).find(r => r.year === y && r.month === mo);
                        return sum + (row?.balance ?? 0);
                      }, 0);
                      return (
                        <td key={ym} className={`rpt-td rpt-td-bold${colTotal === 0 ? ' rpt-td-green' : ' rpt-td-warn'}`}>
                          {colTotal === 0 ? '✓' : `₱${colTotal.toFixed(0)}`}
                        </td>
                      );
                    })}
                    <td className="rpt-td rpt-td-bold rpt-td-warn">₱{totalBalance.toFixed(0)}</td>
                  </tr>
                </tbody>
              </table>
            )}
          </>
        );
      })()}

      {/* ── Expenses Report ── */}
      {reportType === 'expenses' && expensesData && (
        <>
          <div className="rpt-receipt-stats">
            <div className="rpt-receipt-stat">
              <span className="rpt-receipt-stat-label">Total Expenses</span>
              <span className="rpt-receipt-stat-value rpt-receipt-stat-expense">
                ₱{expensesData.reduce((s, e) => s + Number(e.amount), 0).toFixed(2)}
              </span>
            </div>
            <div className="rpt-receipt-stat">
              <span className="rpt-receipt-stat-label">Entries</span>
              <span className="rpt-receipt-stat-value">{expensesData.length}</span>
            </div>
          </div>

          <div className="rpt-receipt-divider" />

          {expensesData.length === 0 ? (
            <p style={{ textAlign: 'center', color: '#7a6f5e', fontSize: '11px', padding: '12px 0' }}>
              No expenses in this date range.
            </p>
          ) : (
            <table className="rpt-table">
              <thead>
                <tr>
                  <th className="rpt-th rpt-th-date">Date</th>
                  <th className="rpt-th rpt-th-name">Description</th>
                  <th className="rpt-th">Amount</th>
                </tr>
              </thead>
              <tbody>
                {expensesData.map(e => (
                  <tr key={e.id}>
                    <td className="rpt-td rpt-td-muted rpt-td-date">{fmtDate(e.expense_date)}</td>
                    <td className="rpt-td rpt-td-name">{e.description}</td>
                    <td className="rpt-td rpt-td-bold rpt-td-warn">₱{Number(e.amount).toFixed(2)}</td>
                  </tr>
                ))}
                <tr className="rpt-total-row">
                  <td className="rpt-td" colSpan={2}>Total</td>
                  <td className="rpt-td rpt-td-bold rpt-td-warn">
                    ₱{expensesData.reduce((s, e) => s + Number(e.amount), 0).toFixed(2)}
                  </td>
                </tr>
              </tbody>
            </table>
          )}
        </>
      )}

      <div className="rpt-receipt-divider" />
      <div className="rpt-receipt-footer">Generated {generatedAt}</div>
    </div>
  );
});

export default ReportPreview;
