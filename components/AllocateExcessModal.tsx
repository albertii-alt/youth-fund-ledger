'use client';

import { useState, useEffect } from 'react';
import { IconInfo, IconSpinner } from '@/components/Icons';

interface SundayEntry { date: string; current: number; room: number }
interface MonthGroup { ym: string; label: string; debt: number; sundays: SundayEntry[] }

interface Props {
  memberName: string;
  memberId: string;
  sourceDate: string;
  sourceAmount: number;
  excessAmount: number;
  expectedWeekly: number;
  onSave: (allocations: Array<{ date: string; amount: number }>) => Promise<void>;
  onSkip: () => void;
}

export default function AllocateExcessModal({
  memberName,
  memberId,
  sourceDate,
  sourceAmount,
  excessAmount,
  expectedWeekly,
  onSave,
  onSkip,
}: Props) {
  const [groups, setGroups] = useState<MonthGroup[]>([]);
  const [fetching, setFetching] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [allocations, setAllocations] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [monthFilter, setMonthFilter] = useState('all');
  const [distribute, setDistribute] = useState(excessAmount);
  const [pastDebt, setPastDebt] = useState(0);

  // Load all allocatable Sundays for this member
  useEffect(() => {
    setFetching(true);
    setMonthFilter('all');
    setAllocations({});
    fetch(`/api/contributions/allocatable?member_id=${memberId}&source_date=${sourceDate}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.groups) {
          setGroups(d.groups);
          const pd = Number(d.pastDebt ?? 0);
          setPastDebt(pd);
          // Default distribution: settle past debt first, else the strict excess.
          // Never more than the payment itself.
          const suggested = Math.max(excessAmount, Math.min(pd, sourceAmount));
          setDistribute(Math.min(suggested, sourceAmount));
        } else {
          setFetchError('Could not load Sundays');
        }
        setFetching(false);
      })
      .catch(() => {
        setFetchError('Could not load Sundays');
        setFetching(false);
      });
  }, [memberId, sourceDate, excessAmount, sourceAmount]);

  // Groups visible under the current month filter
  const visibleGroups = monthFilter === 'all' ? groups : groups.filter((g) => g.ym === monthFilter);

  // All Sundays that still have room (room > 0) — across ALL months,
  // not just the filtered view (allocations may span months)
  const allAvailable = groups.flatMap((g) => g.sundays.filter((s) => s.room > 0));

  // Total allocatable = sum of month debts (NOT per-Sunday rooms — a month
  // with an overpaid Sunday has room it doesn't need)
  const totalRoomAvailable = groups.reduce((sum, g) => sum + g.debt, 0);

  // Total allocated so far (clamped to room per cell)
  const totalAllocated = Object.entries(allocations).reduce((sum, [date, raw]) => {
    const parsed = parseFloat(raw);
    if (isNaN(parsed) || parsed <= 0) return sum;
    const entry = groups.flatMap((g) => g.sundays).find((s) => s.date === date);
    const room = entry?.room ?? 0;
    return sum + Math.min(parsed, room);
  }, 0);

  const remaining = distribute - totalAllocated;
  const sourceKeeps = sourceAmount - totalAllocated;

  function getRoom(date: string) {
    return groups.flatMap((g) => g.sundays).find((s) => s.date === date)?.room ?? 0;
  }

  function handleInputChange(date: string, raw: string) {
    const room = getRoom(date);
    const parsed = parseFloat(raw);
    if (!isNaN(parsed) && parsed > room) {
      setAllocations((prev) => ({ ...prev, [date]: String(room) }));
    } else {
      setAllocations((prev) => ({ ...prev, [date]: raw }));
    }
    setSaveError('');
  }

  // Fill: settle past months first (earliest month, up to its debt), then
  // continue into future months. Within a month, fill Sundays in order,
  // never exceeding the month's debt.
  function handleFill() {
    if (groups.length === 0) return;
    let leftover = distribute;
    const result: Record<string, string> = {};

    for (const g of groups) {
      if (leftover <= 0) break;
      let monthGive = Math.min(leftover, g.debt);
      for (const s of g.sundays) {
        if (monthGive <= 0) break;
        if (s.room <= 0) continue;
        const amt = Math.min(s.room, monthGive);
        result[s.date] = String(amt);
        monthGive -= amt;
      }
      leftover -= Math.min(leftover, g.debt);
    }

    setAllocations(result);
    setSaveError('');
  }

  async function handleSave() {
    const allocArray = Object.entries(allocations)
      .map(([date, raw]) => {
        const parsed = parseFloat(raw);
        const room = getRoom(date);
        return { date, amount: isNaN(parsed) || parsed <= 0 ? 0 : Math.min(parsed, room) };
      })
      .filter((a) => a.amount > 0);

    setSaving(true);
    try {
      await onSave(allocArray);
    } catch {
      setSaveError('Failed to save. Please try again.');
      setSaving(false);
    }
  }

  const sourceDateDisplay = new Date(sourceDate + 'T00:00:00').toLocaleDateString('default', {
    month: 'long', day: 'numeric', year: 'numeric',
  });
  const sourceDateShort = new Date(sourceDate + 'T00:00:00').toLocaleDateString('default', {
    month: 'short', day: 'numeric',
  });

  const noCapacityLeft = !fetching && remaining > 0 && totalAllocated >= totalRoomAvailable && totalRoomAvailable < distribute;

  const remainingColor = remaining < 0
    ? '#b5362a'
    : remaining === 0
      ? '#1e4a2d'
      : noCapacityLeft
        ? '#b5362a'
        : '#7a4f00';
  const remainingBg = remaining < 0
    ? '#fdecea'
    : remaining === 0
      ? '#d4edda'
      : noCapacityLeft
        ? '#fdecea'
        : '#fef3cd';

  const distributeMax = Math.min(sourceAmount, Math.max(totalRoomAvailable, distribute));

  return (
    <div className="modal-overlay" onClick={onSkip}>
      <div className="modal modal-alloc" onClick={(e) => e.stopPropagation()}>
        <h2>Allocate Payment</h2>
        <p className="modal-subtitle">
          {memberName} — ₱{sourceAmount.toFixed(0)} recorded on {sourceDateDisplay}
        </p>

        {pastDebt > 0 && (
          <div style={{ background: '#eef4ef', border: '1px solid #b8d4be', borderRadius: 6, padding: '0.6rem 0.75rem', fontSize: '0.8rem', color: '#2d4a36', marginTop: '0.75rem', lineHeight: 1.5 }}>
            Past months still owe <strong>₱{pastDebt.toFixed(0)}</strong>. Filling settles them first —
            the rest stays on {sourceDateShort}.
          </div>
        )}

        {/* Amount to distribute */}
        <div className="form-field" style={{ marginTop: '0.75rem' }}>
          <label htmlFor="distribute-amount">Amount to distribute</label>
          <div className="amount-input-wrap">
            <span className="amount-prefix">₱</span>
            <input
              id="distribute-amount"
              type="number"
              min="0"
              max={distributeMax}
              step="0.01"
              value={String(distribute)}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                setDistribute(isNaN(v) || v < 0 ? 0 : v);
                setSaveError('');
              }}
              className="pin-input"
            />
          </div>
          <span style={{ fontSize: '0.72rem', color: '#7a6f5e' }}>
            ₱{sourceAmount.toFixed(0)} payment — ₱{sourceKeeps.toFixed(0)} stays on {sourceDateShort} ·
            {' '}past debt ₱{pastDebt.toFixed(0)} · monthly excess ₱{excessAmount.toFixed(0)}
          </span>
        </div>

        {/* Remaining tracker */}
        <div style={{ background: remainingBg, padding: '0.65rem 0.85rem', borderRadius: '6px', marginTop: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <IconInfo size={14} />
            <span style={{ fontSize: '0.85rem', fontWeight: 'bold', color: remainingColor }}>
              {remaining === 0
                ? `✓ All ₱${distribute.toFixed(0)} allocated`
                : remaining < 0
                  ? `Over-allocated by ₱${Math.abs(remaining).toFixed(2)}`
                  : noCapacityLeft
                    ? `₱${remaining.toFixed(0)} unallocated — no more month capacity`
                    : `Remaining to allocate: ₱${remaining.toFixed(2)}`}
            </span>
          </div>
          <p style={{ fontSize: '0.72rem', color: '#5a4e3a', marginTop: '0.2rem', paddingLeft: '1.5rem' }}>
            {noCapacityLeft
              ? `All months are satisfied. ₱${remaining.toFixed(0)} will stay on ${sourceDateShort}.`
              : `Each month fills only up to what it still owes. Max ₱${expectedWeekly} per Sunday.`}
          </p>
        </div>

        {/* Quick-fill + month filter */}
        {!fetching && allAvailable.length > 0 && (
          <div style={{ marginTop: '0.75rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <button className="btn-secondary" style={{ fontSize: '0.78rem' }} onClick={handleFill}>
              Fill — settle past first
            </button>
            <select
              className="ymp-select"
              style={{ fontSize: '0.78rem', minHeight: 36, flex: 1, minWidth: 140 }}
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              aria-label="Filter months"
            >
              <option value="all">All months ({groups.length})</option>
              {groups.map((g) => (
                <option key={g.ym} value={g.ym}>{g.label}</option>
              ))}
            </select>
          </div>
        )}

        {/* Sunday list grouped by month */}
        <div style={{ marginTop: '0.75rem', maxHeight: '340px', overflowY: 'auto' }}>
          {fetching ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', padding: '1.5rem', color: '#7a6f5e', fontSize: '0.85rem' }}>
              <IconSpinner size={16} /> Loading Sundays…
            </div>
          ) : fetchError ? (
            <p className="modal-error">{fetchError}</p>
          ) : groups.length === 0 ? (
            <p style={{ fontSize: '0.85rem', color: '#7a6f5e', textAlign: 'center', padding: '1rem' }}>
              No months need payment — everything up to {sourceDateShort} is settled.
            </p>
          ) : visibleGroups.length === 0 ? (
            <p style={{ fontSize: '0.85rem', color: '#7a6f5e', textAlign: 'center', padding: '1rem' }}>
              No Sundays with room in this month.
            </p>
          ) : (
            visibleGroups.map((group) => (
              <div key={group.ym} style={{ marginBottom: '0.75rem' }}>
                <div style={{
                  fontSize: '0.72rem',
                  fontWeight: 'bold',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  color: '#7a6f5e',
                  padding: '0.3rem 0',
                  borderBottom: '1px solid #d4c9b0',
                  marginBottom: '0.25rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                }}>
                  <span>{group.label}</span>
                  <span style={{ color: '#b5862a' }}>owes ₱{group.debt.toFixed(0)}</span>
                </div>
                {group.sundays.map((s) => {
                  const dateDisplay = new Date(s.date + 'T00:00:00').toLocaleDateString('default', {
                    month: 'short', day: 'numeric',
                  });
                  const isLocked = s.room === 0;
                  const rawVal = allocations[s.date] ?? '';
                  const parsed = parseFloat(rawVal);
                  const allocatedHere = !isNaN(parsed) && parsed > 0 ? Math.min(parsed, s.room) : 0;
                  const willTotal = s.current + allocatedHere;

                  return (
                    <div key={s.date} style={{
                      display: 'grid',
                      gridTemplateColumns: '80px 1fr auto',
                      alignItems: 'center',
                      gap: '0.5rem',
                      padding: '0.35rem 0',
                      borderBottom: '1px solid #f0ece2',
                      opacity: isLocked ? 0.45 : 1,
                    }}>
                      {/* Date */}
                      <span style={{ fontSize: '0.82rem' }}>{dateDisplay}</span>

                      {/* Progress bar: current + allocated */}
                      <div style={{ position: 'relative', height: '20px' }}>
                        <div style={{
                          position: 'absolute',
                          inset: 0,
                          background: '#e8e0d0',
                          borderRadius: '999px',
                          overflow: 'hidden',
                        }}>
                          <div style={{
                            position: 'absolute',
                            left: 0, top: 0, bottom: 0,
                            width: `${Math.min(100, (s.current / expectedWeekly) * 100)}%`,
                            background: '#b5862a',
                            borderRadius: '999px',
                            transition: 'width 0.15s',
                          }} />
                          {allocatedHere > 0 && (
                            <div style={{
                              position: 'absolute',
                              left: `${Math.min(100, (s.current / expectedWeekly) * 100)}%`,
                              top: 0, bottom: 0,
                              width: `${Math.min(100 - (s.current / expectedWeekly) * 100, (allocatedHere / expectedWeekly) * 100)}%`,
                              background: '#2d5a3d',
                              transition: 'width 0.15s',
                            }} />
                          )}
                        </div>
                        <span style={{
                          position: 'absolute',
                          inset: 0,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '0.68rem',
                          fontWeight: 'bold',
                          color: willTotal > 0 ? '#fff' : '#9a8f7e',
                          textShadow: willTotal > 0 ? '0 1px 2px rgba(0,0,0,0.3)' : 'none',
                        }}>
                          {isLocked ? `₱${s.current} / ₱${expectedWeekly} ✓` : `₱${willTotal} / ₱${expectedWeekly}`}
                        </span>
                      </div>

                      {/* Input */}
                      {isLocked ? (
                        <span style={{ fontSize: '0.72rem', color: '#9a8f7e', width: '70px', textAlign: 'right' }}>Full</span>
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
                          <span style={{ fontSize: '0.78rem', color: '#5a4e3a' }}>+₱</span>
                          <input
                            type="number"
                            min="0"
                            max={s.room}
                            step="0.01"
                            placeholder="0"
                            value={rawVal}
                            onChange={(e) => handleInputChange(s.date, e.target.value)}
                            style={{
                              width: '56px',
                              padding: '0.25rem 0.4rem',
                              border: allocatedHere > 0 ? '1px solid #2d5a3d' : '1px solid #d4c9b0',
                              borderRadius: '4px',
                              fontSize: '0.82rem',
                              textAlign: 'right',
                              fontFamily: 'Space Mono, monospace',
                              background: allocatedHere > 0 ? '#f0faf4' : '#fff',
                            }}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {saveError && <p className="modal-error" style={{ marginTop: '0.5rem' }}>{saveError}</p>}

        <div className="modal-actions" style={{ marginTop: '0.75rem' }}>
          <button type="button" className="btn-secondary" onClick={onSkip} disabled={saving}>
            Skip
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={handleSave}
            disabled={saving || fetching || totalAllocated === 0}
          >
            {saving
              ? 'Saving…'
              : totalAllocated > 0
                ? `Save ₱${totalAllocated.toFixed(0)} to ${Object.values(allocations).filter(v => parseFloat(v) > 0).length} Sundays`
                : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
}
