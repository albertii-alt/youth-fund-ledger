'use client';

interface Props {
  collected: number;
  expectedCollectibles: number;
  memberCount: number;
  prevMonthCollected: number | null;
  membersContributed: number;
  allTime: boolean;
  allTimeTotalExpenses: number;
  allTimeCollected: number;
  // Fund breakdown (treasurer-only, null when not logged in)
  loggedIn?: boolean;
  cashOnHand?: number;
  gcashBalance?: number;
  missingAmount?: number;
  onEditFundBreakdown?: () => void;
}

export default function StatsBar({
  collected,
  expectedCollectibles,
  memberCount,
  prevMonthCollected,
  membersContributed,
  allTime,
  allTimeTotalExpenses,
  allTimeCollected,
  loggedIn,
  cashOnHand,
  gcashBalance,
  missingAmount,
  onEditFundBreakdown,
}: Props) {
  const outstanding = Math.max(0, expectedCollectibles - collected);
  const collectedPct = expectedCollectibles > 0 ? Math.round((collected / expectedCollectibles) * 100) : null;

  const showPctChange = !allTime && prevMonthCollected !== null && prevMonthCollected > 0;
  const pctChange = showPctChange
    ? (((collected - prevMonthCollected!) / prevMonthCollected!) * 100).toFixed(1)
    : null;
  const pctUp = pctChange !== null && Number(pctChange) >= 0;

  const balance = allTimeCollected - allTimeTotalExpenses;
  const tint = balance > 0 ? ' stat-card--balance-positive' : balance < 0 ? ' stat-card--balance-negative' : '';

  const accounted = (cashOnHand ?? 0) + (gcashBalance ?? 0);
  const unaccounted = balance - accounted - (missingAmount ?? 0);
  const hasBreakdown = loggedIn && (cashOnHand !== undefined);
  const isReconciled = hasBreakdown && Math.abs(unaccounted) < 0.01;

  return (
    <div className="stats-bar">
      <div className="stat-card">
        <span className="stat-card-label">Total Collected</span>
        <span className="stat-card-value">₱{collected.toFixed(2)}</span>
        {pctChange !== null && (
          <span className={`stat-card-secondary ${pctUp ? 'stat-trend-up' : 'stat-trend-down'}`}>
            {pctUp ? '↑' : '↓'} {Math.abs(Number(pctChange))}% vs prev month
          </span>
        )}
      </div>

      <div className="stat-card">
        <span className="stat-card-label">Expected Collectibles</span>
        <span className="stat-card-value">₱{expectedCollectibles.toFixed(2)}</span>
        {collectedPct !== null && (
          <span className="stat-card-secondary">{collectedPct}% collected</span>
        )}
      </div>

      <div className={`stat-card${outstanding === 0 && expectedCollectibles > 0 ? ' stat-card--complete' : ''}`}>
        <span className="stat-card-label">Outstanding</span>
        <span className="stat-card-value">₱{outstanding.toFixed(2)}</span>
        <span className="stat-card-secondary">remaining this period</span>
      </div>

      <div className="stat-card">
        <span className="stat-card-label">Members</span>
        <span className="stat-card-value">{memberCount}</span>
        <span className="stat-card-secondary">
          {allTime
            ? `${membersContributed} contributed at least once`
            : `${membersContributed} contributed`}
        </span>
      </div>

      <div
        className={`stat-card${tint}${loggedIn && onEditFundBreakdown ? ' stat-card--clickable' : ''}`}
        onClick={loggedIn ? onEditFundBreakdown : undefined}
        title={loggedIn ? 'Click to update cash/GCash breakdown' : undefined}
      >
        <span className="stat-card-label">Fund Balance</span>
        <span className="stat-card-value">₱{balance.toFixed(2)}</span>
        {hasBreakdown ? (
          <>
            <span className="stat-card-secondary">
              Cash ₱{(cashOnHand ?? 0).toFixed(0)} · GCash ₱{(gcashBalance ?? 0).toFixed(0)}
            </span>
            {(missingAmount ?? 0) > 0 && (
              <span className="stat-card-secondary" style={{ color: 'var(--red-dark)' }}>
                Missing ₱{(missingAmount ?? 0).toFixed(0)}
              </span>
            )}
            <span className="stat-card-secondary" style={{ color: isReconciled ? 'var(--green-glow)' : 'var(--red-dark)', fontWeight: 'bold' }}>
              {isReconciled ? '✓ Reconciled' : `Unlocated ₱${Math.abs(unaccounted).toFixed(0)}`}
            </span>
          </>
        ) : (
          <span className="stat-card-secondary">after ₱{allTimeTotalExpenses.toFixed(2)} in expenses</span>
        )}
      </div>
    </div>
  );
}
