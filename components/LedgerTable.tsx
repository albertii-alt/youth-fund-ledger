'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { IconEdit, IconUndo, IconUserMinus, IconCheck, IconHalfCircle, IconMinus } from '@/components/Icons';

interface Member { id: string; name: string; joined_date: string; left_date: string | null }
interface Contribution { member_id: string; contribution_date: string; amount: number; allocated_from_date?: string | null }

interface Props {
  members: Member[];
  sundays: string[];
  contributions: Contribution[];
  expectedWeeklyAmount: number;
  loggedIn?: boolean;
  notes?: Record<string, string>;
  sources?: Array<{ member_id: string; source_date: string }>; // Sundays in this month feeding allocated rows
  onEditAmount?: (memberId: string, date: string, current: number | null) => void;
  onEditLocked?: (memberId: string, date: string, current: number | null) => void;
  onEditSource?: (memberId: string, date: string, current: number | null) => void;
  onAllocatedInfo?: (memberId: string, date: string, current: number | null) => void;
  onMarkAsLeft?: (member: Member) => void;
  onReactivate?: (member: Member) => void;
  onEditMember?: (member: Member) => void;
  onClearAllocations?: (member: Member, dates: string[]) => void;
}

function MemberActionMenu({
  member,
  allocatedDates,
  onEditMember,
  onMarkAsLeft,
  onReactivate,
  onClearAllocations,
}: {
  member: Member;
  allocatedDates: string[];
  onEditMember?: (m: Member) => void;
  onMarkAsLeft?: (m: Member) => void;
  onReactivate?: (m: Member) => void;
  onClearAllocations?: (m: Member, dates: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const hasLeft = member.left_date != null;

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  return (
    <div className="member-action-wrap" ref={wrapRef}>
      <button
        className="member-action-trigger"
        onClick={() => setOpen((v) => !v)}
        aria-label="Member actions"
        aria-expanded={open}
      >
        <svg width="4" height="18" viewBox="0 0 4 18" fill="currentColor" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <circle cx="2" cy="2"  r="2" />
          <circle cx="2" cy="9"  r="2" />
          <circle cx="2" cy="16" r="2" />
        </svg>
      </button>
      {open && (
        <div className="member-action-menu" role="menu">
          <button
            className="member-action-item"
            role="menuitem"
            onClick={() => { setOpen(false); onEditMember?.(member); }}
          >
            <IconEdit size={13} /> Edit member
          </button>
          {hasLeft ? (
            <button
              className="member-action-item"
              role="menuitem"
              onClick={() => { setOpen(false); onReactivate?.(member); }}
            >
              <IconUndo size={13} /> Reactivate
            </button>
          ) : (
            <button
              className="member-action-item member-action-item--danger"
              role="menuitem"
              onClick={() => { setOpen(false); onMarkAsLeft?.(member); }}
            >
              <IconUserMinus size={13} /> Mark as left
            </button>
          )}
          {allocatedDates.length > 0 && (
            <button
              className="member-action-item member-action-item--danger"
              role="menuitem"
              onClick={() => { setOpen(false); onClearAllocations?.(member, allocatedDates); }}
            >
              <IconMinus size={13} /> Clear allocations ({allocatedDates.length})
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function LedgerTable({
  members, sundays, contributions, expectedWeeklyAmount,
  loggedIn, notes, sources, onEditAmount, onEditLocked, onEditSource, onAllocatedInfo,
  onMarkAsLeft, onReactivate, onEditMember, onClearAllocations,
}: Props) {
  const getAmount = (memberId: string, date: string) =>
    contributions.find((c) => c.member_id === memberId && c.contribution_date === date)?.amount ?? null;

  const getAllocatedFrom = (memberId: string, date: string) =>
    contributions.find((c) => c.member_id === memberId && c.contribution_date === date)?.allocated_from_date ?? null;

  const getNote = (memberId: string, date: string) =>
    notes?.[`${memberId}_${date}`] ?? '';

  const memberActual = (memberId: string) =>
    contributions
      .filter((c) => c.member_id === memberId && sundays.includes(c.contribution_date))
      .reduce((sum, c) => sum + Number(c.amount), 0);

  const memberExpected = (member: Member) =>
    sundays.filter(
      (s) => s >= member.joined_date && (member.left_date == null || s <= member.left_date)
    ).length * expectedWeeklyAmount;

  // Lock the month only when the member's total equals the monthly expected exactly.
  // If total > expected, there is unhandled excess — keep unlocked.
  const isMonthSatisfied = (member: Member) => {
    const expected = memberExpected(member);
    if (expected === 0) return false;
    return memberActual(member.id) === expected;
  };

  if (members.length === 0) return <p className="empty-state">No members yet.</p>;
  if (sundays.length === 0) return <p className="empty-state">No Sundays recorded for this period.</p>;

  return (
    <div className="table-scroll-wrap">
      <div className="table-wrapper">
        <table className="ledger-table">
        <thead>
          <tr>
            <th className="col-name">Member</th>
            {sundays.map((s) => (
              <th key={s} className="col-sunday">
                {new Date(s + 'T00:00:00').toLocaleDateString('default', { month: 'short', day: 'numeric' })}
              </th>
            ))}
            <th className="col-progress">Progress</th>
            {loggedIn && <th className="col-action"></th>}
          </tr>
        </thead>
        <tbody>
          {members.map((m) => {
            const actual = memberActual(m.id);
            const expected = memberExpected(m);
            const completed = actual >= expected && expected > 0;
            const hasLeft = m.left_date != null;
            const monthSatisfied = isMonthSatisfied(m);
            return (
              <tr key={m.id}>
                <td className="col-name">
                  <Link href={`/members/${m.id}`} className="member-name-link">{m.name}</Link>
                  {hasLeft && <span className="left-badge"> (left)</span>}
                </td>
                {sundays.map((s) => {
                  const amount = getAmount(m.id, s);
                  const hasNote = loggedIn && !!getNote(m.id, s);
                  const allocatedFrom = getAllocatedFrom(m.id, s);
                  const allocatedFromDisplay = allocatedFrom
                    ? new Date(allocatedFrom + 'T00:00:00').toLocaleDateString('default', { month: 'short', day: 'numeric' })
                    : null;
                  const editable = s >= m.joined_date && (m.left_date == null || s <= m.left_date);
                  if (!editable) {
                    return (
                      <td key={s} className="col-sunday">
                        <span className="stamp-na">N/A</span>
                      </td>
                    );
                  }

                  // Routing priority:
                  // 1. Allocated cell (money moved here from a source) → locked, info modal only
                  // 2. Source cell (feeds allocated rows elsewhere) → always editable, allocation spread shown
                  // 3. Month satisfied → locked with warning modal (note-only or guarded amount edit)
                  // 4. Otherwise → normal editing
                  const isAllocated = allocatedFrom != null && amount !== null && Number(amount) > 0;
                  const isSource = !isAllocated
                    && (sources ?? []).some((x) => x.member_id === m.id && x.source_date === s);
                  const sourceFeedCount = (sources ?? [])
                    .filter((x) => x.member_id === m.id && x.source_date === s)
                    .length;
                  const cellLocked = loggedIn && monthSatisfied && !isAllocated && !isSource;

                  // Highlight cells where the month total exceeds expected — needs allocation.
                  const hasExcess = loggedIn && !isAllocated
                    && amount !== null && Number(amount) > 0
                    && actual > expected;

                  return (
                    <td key={s} className="col-sunday">
                      {loggedIn ? (
                        <div className="cell-inner">
                          <div className="stamp-wrap">
                            {isAllocated ? (
                              // Locked: allocated money — edited only from its source
                              <button
                                className="stamp stamp-locked stamp-locked-btn stamp-allocated"
                                onClick={() => onAllocatedInfo?.(m.id, s, amount)}
                                title={`₱${Number(amount).toFixed(0)} allocated from ${allocatedFromDisplay}${hasNote ? ' · Note: ' + getNote(m.id, s) : ''} — edited from its source Sunday`}
                              >
                                ₱{Number(amount).toFixed(0)}
                              </button>
                            ) : cellLocked ? (
                              // Month is satisfied — clicking opens the warning modal
                              <button
                                className={amount !== null && amount > 0 ? 'stamp stamp-locked stamp-locked-btn' : 'stamp-empty stamp-locked-empty stamp-locked-btn'}
                                onClick={() => onEditLocked?.(m.id, s, amount)}
                                title={
                                  `Month complete${hasNote ? ' · Note: ' + getNote(m.id, s) : ''} — click to add a note or edit`
                                }
                              >
                                {amount !== null && amount > 0 ? `₱${Number(amount).toFixed(0)}` : ''}
                              </button>
                            ) : (
                              <button
                                className={
                                  amount !== null && amount > 0
                                    ? `stamp stamp-btn${hasExcess ? ' stamp-excess' : ''}`
                                    : 'stamp-empty stamp-empty-btn'
                                }
                                onClick={() => isSource ? onEditSource?.(m.id, s, amount) : onEditAmount?.(m.id, s, amount)}
                                title={
                                  isSource
                                    ? `Allocation source (feeds ${sourceFeedCount} Sunday${sourceFeedCount > 1 ? 's' : ''})${hasNote ? ' · Note: ' + getNote(m.id, s) : ''} — click to edit and re-segregate`
                                    : hasExcess
                                    ? `Excess — month total ₱${actual} exceeds expected ₱${expected}. Click to allocate.`
                                    : allocatedFromDisplay
                                    ? `Allocated from ${allocatedFromDisplay}${hasNote ? ' · ' + getNote(m.id, s) : ''}`
                                    : hasNote ? getNote(m.id, s) : undefined
                                }
                              >
                                {amount !== null && amount > 0 ? `₱${Number(amount).toFixed(0)}` : ''}
                              </button>
                            )}
                            {allocatedFrom && amount !== null && amount > 0 && (
                              <span className="alloc-badge" aria-label={`Allocated from ${allocatedFromDisplay}`} title={`Allocated from ${allocatedFromDisplay}`}>↗</span>
                            )}
                            {isSource && (
                              <span className="source-badge" aria-label={`Feeds ${sourceFeedCount} allocated Sundays`} title={`Allocation source — ${sourceFeedCount} allocated Sunday${sourceFeedCount > 1 ? 's' : ''}`}>↘{sourceFeedCount}</span>
                            )}
                            {hasNote && !allocatedFrom && <span className="note-badge-dot" aria-label="has note" />}
                          </div>
                        </div>
                      ) : amount !== null && amount > 0 ? (
                        <div className="stamp-wrap">
                          <span
                            className="stamp"
                            title={allocatedFromDisplay ? `Allocated from ${allocatedFromDisplay}` : undefined}
                          >
                            ₱{Number(amount).toFixed(0)}
                          </span>
                          {allocatedFrom && (
                            <span className="alloc-badge" aria-label={`Allocated from ${allocatedFromDisplay}`} title={`Allocated from ${allocatedFromDisplay}`}>↗</span>
                          )}
                        </div>
                      ) : (
                        <span className="stamp-empty" />
                      )}
                    </td>
                  );
                })}
                <td className="col-progress">
                  {completed
                    ? <span className="status-completed"><IconCheck size={13} /> Completed</span>
                    : actual > 0
                      ? <span className="status-partial"><IconHalfCircle size={13} /> ₱{actual.toFixed(0)} of ₱{expected.toFixed(0)}</span>
                      : <span className="status-not-yet"><IconMinus size={13} /> not yet</span>
                  }
                </td>
                {loggedIn && (
                  <td className="col-action">
                    <MemberActionMenu
                      member={m}
                      allocatedDates={contributions
                        .filter((c) => c.member_id === m.id && sundays.includes(c.contribution_date) && !!c.allocated_from_date && Number(c.amount) > 0)
                        .map((c) => c.contribution_date)}
                      onEditMember={onEditMember}
                      onMarkAsLeft={onMarkAsLeft}
                      onReactivate={onReactivate}
                      onClearAllocations={onClearAllocations}
                    />
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
        </table>
      </div>
    </div>
  );
}
