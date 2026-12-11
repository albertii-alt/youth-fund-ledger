'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import StatsBar from '@/components/StatsBar';
import YearMonthPicker from '@/components/YearMonthPicker';
import LedgerTable from '@/components/LedgerTable';
import AllTimeTable from '@/components/AllTimeTable';
import AmountEditModal from '@/components/AmountEditModal';
import LockedCellWarningModal from '@/components/LockedCellWarningModal';
import AllocatedCellInfoModal from '@/components/AllocatedCellInfoModal';
import MemberForm from '@/components/MemberForm';
import EditMemberModal from '@/components/EditMemberModal';
import MemberSearch from '@/components/MemberSearch';
import ViewerCount from '@/components/ViewerCount';
import CollectionProgressBar from '@/components/CollectionProgressBar';
import HamburgerMenu from '@/components/HamburgerMenu';
import Toast from '@/components/Toast';
import AllocateExcessModal from '@/components/AllocateExcessModal';
import FundBreakdownModal from '@/components/FundBreakdownModal';
import { IconInfo } from '@/components/Icons';
import { sundaysInMonth, toDateString } from '@/lib/dates';

interface Settings { church_name: string; expected_weekly_amount: number }
interface Member { id: string; name: string; joined_date: string; left_date: string | null }
interface Contribution { member_id: string; contribution_date: string; amount: number; allocated_from_date?: string | null }
interface AggRow { member_id: string; year: number; month: number; actual: number; expected: number }
interface MonthData { settings: Settings; members: Member[]; sundays: string[]; contributions: Contribution[]; prevMonthCollected: number | null; membersContributed: number; sources?: Array<{ member_id: string; source_date: string }> }
interface AllData { settings: Settings; members: Member[]; months: string[]; rows: AggRow[]; prevMonthCollected: null; membersContributed: number }
interface EditTarget { memberId: string; date: string; memberName: string; current: number | null; currentNote: string; noteOnly?: boolean; allocatedFrom?: string | null; isSource?: boolean; sourceAllocations?: Array<{ contribution_date: string; amount: number }>; initialAmount?: number | null }
interface LockWarning { memberId: string; date: string; memberName: string; current: number | null; currentNote: string; allocatedFrom: string | null; monthExpected: number }
interface AllocatedInfo { memberId: string; date: string; memberName: string; current: number | null; currentNote: string; allocatedFrom: string }
interface NoteEntry { member_id: string; contribution_date: string; note: string }

export default function Home() {
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth() + 1);
  const [allTime, setAllTime] = useState(false);
  const [monthData, setMonthData] = useState<MonthData | null>(null);
  const [allData, setAllData] = useState<AllData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loggedIn, setLoggedIn] = useState(false);
  const [pinSet, setPinSet] = useState(false);
  const [allTimeTotalExpenses, setAllTimeTotalExpenses] = useState(0);
  const monthCache = useRef<Record<string, MonthData>>({});
  const allTimeCache = useRef<AllData | null>(null);
  const [showMemberForm, setShowMemberForm] = useState(false);
  const [editMember, setEditMember] = useState<Member | null>(null);
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null);
  const [lockWarning, setLockWarning] = useState<LockWarning | null>(null);
  const [allocatedInfo, setAllocatedInfo] = useState<AllocatedInfo | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [showRecordNotice, setShowRecordNotice] = useState(false);
  const recordNoticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'neutral' } | null>(null);
  const [allocationTarget, setAllocationTarget] = useState<{ memberId: string; sourceDate: string; sourceAmount: number; excess: number } | null>(null);
  const [showFundBreakdown, setShowFundBreakdown] = useState(false);
  const [cashOnHand, setCashOnHand] = useState<number>(0);
  const [gcashBalance, setGcashBalance] = useState<number>(0);
  const [missingAmount, setMissingAmount] = useState<number>(0);
  const [fundBreakdownLoaded, setFundBreakdownLoaded] = useState(false);



  useEffect(() => {
    fetch('/api/auth/me').then((r) => r.json())
      .then((d) => { setLoggedIn(d.loggedIn); setPinSet(d.pinSet); });
    fetch('/api/expenses/total').then((r) => r.json())
      .then((d) => { if (typeof d.total === 'number') setAllTimeTotalExpenses(d.total); });
  }, []);

  // Load fund breakdown whenever the treasurer is logged in
  useEffect(() => {
    if (!loggedIn || fundBreakdownLoaded) return;
    fetch('/api/settings').then((r) => r.json()).then((d) => {
      if (typeof d.cash_on_hand === 'number') setCashOnHand(d.cash_on_hand);
      if (typeof d.gcash_balance === 'number') setGcashBalance(d.gcash_balance);
      if (typeof d.missing_amount === 'number') setMissingAmount(d.missing_amount);
      setFundBreakdownLoaded(true);
    });
  }, [loggedIn, fundBreakdownLoaded]);

  const fetchMonth = useCallback(() => {
    const key = `${year}-${month}`;
    if (monthCache.current[key]) {
      setMonthData(monthCache.current[key]);
      setLoading(false);
      return;
    }
    setLoading(true);
    fetch(`/api/ledger?year=${year}&month=${month}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.settings && d.members) {
          monthCache.current[key] = d;
          setMonthData(d);
        }
        setLoading(false);
      });
  }, [year, month]);

  const fetchAllTime = useCallback(() => {
    if (allTimeCache.current) {
      setAllData(allTimeCache.current);
      setLoading(false);
      return;
    }
    setLoading(true);
    fetch('/api/ledger?all=true')
      .then((r) => r.json())
      .then((d) => {
        if (d.settings && d.members) {
          allTimeCache.current = d;
          setAllData(d);
        }
        setLoading(false);
      });
  }, []);

  useEffect(() => { if (allTime) { setMonthData(null); fetchAllTime(); } }, [allTime, fetchAllTime]);
  useEffect(() => { if (!allTime) fetchMonth(); }, [allTime, fetchMonth]);

  // Fetch treasurer-only notes whenever logged in and the month view changes
  useEffect(() => {
    if (!loggedIn || allTime) { setNotes({}); return; }
    fetch(`/api/contributions/notes?year=${year}&month=${month}`)
      .then((r) => r.json())
      .then((d: { notes?: NoteEntry[] }) => {
        if (!d.notes) return;
        const map: Record<string, string> = {};
        for (const n of d.notes) {
          map[`${n.member_id}_${n.contribution_date}`] = n.note;
        }
        setNotes(map);
      });
  }, [loggedIn, allTime, year, month]);

  const refresh = () => {
    // Always bust the all-time cache so Fund Balance stays current after any change.
    allTimeCache.current = null;
    if (allTime) {
      fetchAllTime();
    } else {
      delete monthCache.current[`${year}-${month}`];
      fetchMonth();
      // Re-fetch all-time data in the background so Fund Balance updates immediately.
      fetch('/api/ledger?all=true').then((r) => r.json()).then((d) => {
        if (d.settings && d.members) {
          allTimeCache.current = d;
          setAllData(d);
        }
      });
    }
  };

  const settings = allTime ? allData?.settings : monthData?.settings;
  const members = allTime ? (allData?.members ?? []) : (monthData?.members ?? []);
  const phtToday = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });
  const activeMembers = members.filter((m) => m.left_date == null || m.left_date >= phtToday);
  const expectedWeekly = Number(settings?.expected_weekly_amount ?? 20);
  const prevMonthCollected: number | null = (!allTime && monthData?.prevMonthCollected !== undefined)
    ? monthData.prevMonthCollected
    : null;
  const membersContributed: number = (allTime ? allData?.membersContributed : monthData?.membersContributed) ?? 0;

  let collected = 0;
  let expectedCollectibles = 0;

  if (allTime && allData) {
    collected = allData.rows.reduce((sum, r) => sum + r.actual, 0);
    expectedCollectibles = allData.rows.reduce((sum, r) => sum + r.expected, 0);
  } else if (!allTime && monthData) {
    const sundays = monthData.sundays;
    collected = monthData.contributions.reduce((sum, c) => sum + Number(c.amount), 0);
    expectedCollectibles = members.reduce((sum, m) => {
      return sum + sundays.filter(
        (s) => s >= m.joined_date && (m.left_date == null || s <= m.left_date)
      ).length * expectedWeekly;
    }, 0);
  }

  const allTimeCollected = allData ? allData.rows.reduce((sum, r) => sum + r.actual, 0) : 0;
  const availableYears = Array.from(new Set([
    ...(allData?.rows ?? []).map((r) => r.year),
    ...(allData?.members ?? []).map((m) => Number(m.joined_date.slice(0, 4))),
    Number(phtToday.slice(0, 4)),
  ])).sort();

  const isFutureMonth = !allTime &&
    (year > today.getFullYear() || (year === today.getFullYear() && month > today.getMonth() + 1));

  useEffect(() => {
    fetch('/api/ledger?all=true').then((r) => r.json())
      .then((d) => {
        if (d.settings && d.members) {
          allTimeCache.current = d;
          setAllData(d);
        }
      });
  }, []);

  async function handleAddMember(name: string, joined_date: string) {
    await fetch('/api/members', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, joined_date }),
    });
    setShowMemberForm(false);
    refresh();
  }

  async function handleEditMember(id: string, name: string, joined_date: string, left_date: string | null) {
    await fetch(`/api/members/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, joined_date, left_date }),
    });
    setEditMember(null);
    refresh();
  }

  async function handleMarkAsLeft(member: Member) {
    const date = prompt(`Set left date for "${member.name}":`, new Date().toISOString().slice(0, 10));
    if (!date) return;
    await fetch(`/api/members/${member.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ left_date: date }),
    });
    refresh();
  }

  async function handleReactivate(member: Member) {
    if (!confirm(`Reactivate "${member.name}"? This will clear their left date.`)) return;
    await fetch(`/api/members/${member.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ left_date: null }),
    });
    refresh();
  }

  function openEditModal(memberId: string, date: string, current: number | null) {
    const member = monthData?.members.find((m) => m.id === memberId);
    if (!member) return;
    const currentNote = notes[`${memberId}_${date}`] ?? '';
    const contrib = monthData?.contributions.find(
      (c) => c.member_id === memberId && c.contribution_date === date
    );
    setEditTarget({
      memberId, date, memberName: member.name, current, currentNote,
      noteOnly: false,
      allocatedFrom: contrib?.allocated_from_date ?? null,
    });
  }

  // Clicking a locked cell — show the warning modal first.
  function openEditLocked(memberId: string, date: string, current: number | null) {
    const member = monthData?.members.find((m) => m.id === memberId);
    if (!member) return;
    const currentNote = notes[`${memberId}_${date}`] ?? '';
    const contrib = monthData?.contributions.find(
      (c) => c.member_id === memberId && c.contribution_date === date
    );
    const monthExpected = (monthData?.sundays ?? currentSundays).filter(
      (s) => s >= member.joined_date && (member.left_date == null || s <= member.left_date)
    ).length * expectedWeekly;
    setLockWarning({
      memberId, date, memberName: member.name, current, currentNote,
      allocatedFrom: contrib?.allocated_from_date ?? null,
      monthExpected,
    });
  }

  // Clicking an allocated cell — info modal, note-only editing.
  function openAllocatedInfo(memberId: string, date: string, current: number | null) {
    const member = monthData?.members.find((m) => m.id === memberId);
    if (!member) return;
    const currentNote = notes[`${memberId}_${date}`] ?? '';
    const contrib = monthData?.contributions.find(
      (c) => c.member_id === memberId && c.contribution_date === date
    );
    if (!contrib?.allocated_from_date) return;
    setAllocatedInfo({
      memberId, date, memberName: member.name, current, currentNote,
      allocatedFrom: contrib.allocated_from_date,
    });
  }

  // Clicking a source Sunday — fetch its allocation spread, then open the
  // edit modal with the FULL payment (stored + allocated out).
  async function openEditSource(memberId: string, date: string, current: number | null) {
    const member = monthData?.members.find((m) => m.id === memberId);
    if (!member) return;
    const currentNote = notes[`${memberId}_${date}`] ?? '';

    let sourceAllocations: Array<{ contribution_date: string; amount: number }> = [];
    try {
      const res = await fetch(`/api/contributions/allocations?member_id=${memberId}&source_date=${date}`);
      const d = await res.json();
      if (Array.isArray(d.allocations)) sourceAllocations = d.allocations;
    } catch {
      // fall through with empty spread — the modal still works
    }

    const allocatedTotal = sourceAllocations.reduce((sum, a) => sum + Number(a.amount), 0);
    const fullAmount = (current ?? 0) + allocatedTotal;

    setEditTarget({
      memberId, date, memberName: member.name, current, currentNote,
      isSource: true,
      sourceAllocations,
      initialAmount: fullAmount,
    });
  }

  async function handleSaveAmount(amount: number, note: string) {
    if (!editTarget) return;
    await fetch('/api/contributions', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        member_id: editTarget.memberId,
        contribution_date: editTarget.date,
        amount,
        note,
        ...(editTarget.isSource ? { source_reset: true } : {}),
      }),
    });
    // Update local notes map so the indicator reflects immediately without a refetch
    const key = `${editTarget.memberId}_${editTarget.date}`;
    setNotes((prev) => {
      const next = { ...prev };
      if (note.trim()) {
        next[key] = note.trim();
      } else {
        delete next[key];
      }
      return next;
    });
    setEditTarget(null);
    refresh();
  }

  // Note-only save: never sends source_reset, never triggers excess flow.
  // The amount in the DB is unchanged — only the note column is updated.
  async function handleSaveNoteOnly(note: string) {
    if (!editTarget) return;
    // Send the stored amount unchanged so the PUT treats it as a no-op for
    // the amount column but still writes the note.
    const storedAmount = editTarget.current ?? 0;
    await fetch('/api/contributions', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        member_id: editTarget.memberId,
        contribution_date: editTarget.date,
        amount: storedAmount,
        note,
        // explicitly no source_reset
      }),
    });
    const key = `${editTarget.memberId}_${editTarget.date}`;
    setNotes((prev) => {
      const next = { ...prev };
      if (note.trim()) {
        next[key] = note.trim();
      } else {
        delete next[key];
      }
      return next;
    });
    setEditTarget(null);
    refresh();
  }

  async function handleSaveAllocations(allocations: Array<{ date: string; amount: number }>) {
    if (!allocationTarget) return;
    const res = await fetch('/api/contributions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        member_id: allocationTarget.memberId,
        allocations: allocations.map((a) => ({
          contribution_date: a.date,
          amount: a.amount,
          allocated_from_date: allocationTarget.sourceDate,
        })),
      }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      console.error('[handleSaveAllocations] POST failed', res.status, body);
      throw new Error(body.error ?? 'Save failed');
    }
    setAllocationTarget(null);
    refresh();
  }

  async function handleClearAllocations(member: Member, dates: string[]) {
    if (!confirm(`Clear ${dates.length} allocated contribution${dates.length > 1 ? 's' : ''} for "${member.name}"? This cannot be undone.`)) return;
    const res = await fetch('/api/contributions', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ member_id: member.id, dates }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      alert(body.error ?? 'Failed to clear allocations');
      return;
    }
    refresh();
  }

  const currentSundays = monthData?.sundays ?? sundaysInMonth(year, month).map(toDateString);

  async function handleSaveFundBreakdown(cash: number, gcash: number, missing: number) {
    const res = await fetch('/api/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cash_on_hand: cash, gcash_balance: gcash, missing_amount: missing }),
    });
    if (!res.ok) throw new Error('Save failed');
    setCashOnHand(cash);
    setGcashBalance(gcash);
    setMissingAmount(missing);
    setShowFundBreakdown(false);
    setToast({ message: 'Fund breakdown saved', type: 'success' });
  }

  return (
    <main className="main">
      <header className="header">
        <button className="info-icon-btn" onClick={() => {
            if (recordNoticeTimer.current) clearTimeout(recordNoticeTimer.current);
            setShowRecordNotice((v) => {
              if (!v) recordNoticeTimer.current = setTimeout(() => setShowRecordNotice(false), 3500);
              return !v;
            });
          }} title="About this ledger">
          <IconInfo size={18} />
          {showRecordNotice && (
            <span className="record-notice-popover">Contribution records started June 2026</span>
          )}
        </button>
        <h1>{settings?.church_name ?? 'Youth Ministry'}</h1>
        <p className="subtitle">Contribution Ledger</p>
        <HamburgerMenu
          loggedIn={loggedIn}
          pinSet={pinSet}
          onLoginSuccess={() => { setLoggedIn(true); setPinSet(true); }}
          onLogout={() => setLoggedIn(false)}
          onToast={(message, type) => setToast({ message, type })}
        />
      </header>

      <ViewerCount />

      <MemberSearch />

      <StatsBar
        collected={collected}
        expectedCollectibles={expectedCollectibles}
        memberCount={activeMembers.length}
        prevMonthCollected={prevMonthCollected}
        membersContributed={membersContributed}
        allTime={allTime}
        allTimeTotalExpenses={allTimeTotalExpenses}
        allTimeCollected={allTimeCollected}
        loggedIn={loggedIn}
        cashOnHand={loggedIn ? cashOnHand : undefined}
        gcashBalance={loggedIn ? gcashBalance : undefined}
        missingAmount={loggedIn ? missingAmount : undefined}
        onEditFundBreakdown={() => setShowFundBreakdown(true)}
      />

      <CollectionProgressBar collected={collected} expected={expectedCollectibles} />

      {loggedIn && (
        <div className="admin-bar">
          <button className="btn-primary" onClick={() => setShowMemberForm(true)}>+ Add Member</button>
        </div>
      )}

      <YearMonthPicker
        year={year}
        month={month}
        allTime={allTime}
        years={availableYears}
        loggedIn={loggedIn}
        onChange={(y, m) => { setYear(y); setMonth(m); setAllTime(false); }}
        onAllTime={() => setAllTime(true)}
      />

      {loading ? (
        <div className="table-wrapper">
          <div style={{ marginBottom: '1.25rem' }}>
            <div className="skel" style={{ width: '100%', height: 10, borderRadius: 999 }} />
            <div className="skel skel-text" style={{ width: 260, margin: '0.4rem auto 0' }} />
          </div>
          <table className="ledger-table" style={{ width: '100%' }}>
            <thead>
              <tr>
                <th className="col-name">Member</th>
                {Array.from({ length: 4 }).map((_, i) => <th key={i}>&nbsp;</th>)}
                <th className="col-progress">Progress</th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 8 }).map((_, i) => (
                <tr key={i}>
                  <td className="col-name"><div className="skel skel-text" style={{ width: 90 }} /></td>
                  {Array.from({ length: 4 }).map((_, j) => (
                    <td key={j}><div className="skel skel-text" style={{ width: 32, margin: '0 auto' }} /></td>
                  ))}
                  <td className="col-progress"><div className="skel skel-text" style={{ width: 80, margin: '0 auto' }} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : isFutureMonth && !loggedIn ? (
        <p className="empty-state">This month hasn&apos;t happened yet.</p>
      ) : allTime && allData ? (
        <AllTimeTable
          members={allData.members}
          months={allData.months}
          rows={allData.rows}
        />
      ) : monthData ? (
        <LedgerTable
          members={monthData.members}
          sundays={currentSundays}
          contributions={monthData.contributions}
          expectedWeeklyAmount={expectedWeekly}
          loggedIn={loggedIn}
          notes={notes}
          sources={monthData.sources}
          onEditAmount={openEditModal}
          onEditLocked={openEditLocked}
          onEditSource={openEditSource}
          onAllocatedInfo={openAllocatedInfo}
          onMarkAsLeft={handleMarkAsLeft}
          onReactivate={handleReactivate}
          onEditMember={setEditMember}
          onClearAllocations={handleClearAllocations}
        />
      ) : (
        <p className="empty-state">Failed to load data.</p>
      )}

      {showMemberForm && (
        <MemberForm onSave={handleAddMember} onClose={() => setShowMemberForm(false)} />
      )}
      {editMember && (
        <EditMemberModal
          member={editMember}
          onSave={handleEditMember}
          onClose={() => setEditMember(null)}
        />
      )}
      {lockWarning && (
        <LockedCellWarningModal
          memberName={lockWarning.memberName}
          contributionDate={lockWarning.date}
          currentAmount={lockWarning.current}
          monthExpected={lockWarning.monthExpected}
          allocatedFromDisplay={lockWarning.allocatedFrom
            ? new Date(lockWarning.allocatedFrom + 'T00:00:00').toLocaleDateString('default', { month: 'short', day: 'numeric' })
            : null}
          onNoteOnly={() => {
            setEditTarget({
              memberId: lockWarning.memberId,
              date: lockWarning.date,
              memberName: lockWarning.memberName,
              current: lockWarning.current,
              currentNote: lockWarning.currentNote,
              noteOnly: true,
              allocatedFrom: lockWarning.allocatedFrom,
            });
            setLockWarning(null);
          }}
          onEditAmount={() => {
            setEditTarget({
              memberId: lockWarning.memberId,
              date: lockWarning.date,
              memberName: lockWarning.memberName,
              current: lockWarning.current,
              currentNote: lockWarning.currentNote,
              noteOnly: false,
              allocatedFrom: lockWarning.allocatedFrom,
            });
            setLockWarning(null);
          }}
          onClose={() => setLockWarning(null)}
        />
      )}

      {allocatedInfo && (
        <AllocatedCellInfoModal
          memberName={allocatedInfo.memberName}
          contributionDate={allocatedInfo.date}
          currentAmount={allocatedInfo.current}
          allocatedFromDisplay={new Date(allocatedInfo.allocatedFrom + 'T00:00:00').toLocaleDateString('default', { month: 'short', day: 'numeric', year: 'numeric' })}
          currentNote={allocatedInfo.currentNote}
          onEditNote={() => {
            setEditTarget({
              memberId: allocatedInfo.memberId,
              date: allocatedInfo.date,
              memberName: allocatedInfo.memberName,
              current: allocatedInfo.current,
              currentNote: allocatedInfo.currentNote,
              noteOnly: true,
              allocatedFrom: allocatedInfo.allocatedFrom,
            });
            setAllocatedInfo(null);
          }}
          onClose={() => setAllocatedInfo(null)}
        />
      )}

      {editTarget && (
        <AmountEditModal
          memberName={editTarget.memberName}
          contributionDate={editTarget.date}
          currentAmount={editTarget.current}
          currentNote={editTarget.currentNote}
          expectedWeekly={expectedWeekly}
          noteOnly={editTarget.noteOnly}
          isSource={editTarget.isSource}
          sourceAllocations={editTarget.sourceAllocations}
          initialAmount={editTarget.initialAmount}
          allocatedFromDisplay={editTarget.allocatedFrom
            ? new Date(editTarget.allocatedFrom + 'T00:00:00').toLocaleDateString('default', { month: 'short', day: 'numeric' })
            : null}
          monthExpected={(() => {
            const member = monthData?.members.find((m) => m.id === editTarget.memberId);
            if (!member) return expectedWeekly;
            return currentSundays.filter(
              (s) => s >= member.joined_date && (member.left_date == null || s <= member.left_date)
            ).length * expectedWeekly;
          })()}
          monthActual={(() => {
            const oldCellAmount = editTarget.current ?? 0;
            const total = (monthData?.contributions ?? [])
              .filter((c) => c.member_id === editTarget.memberId && currentSundays.includes(c.contribution_date))
              .reduce((sum, c) => sum + Number(c.amount), 0);
            return total - oldCellAmount;
          })()}
          onSave={handleSaveAmount}
          onSaveNoteOnly={handleSaveNoteOnly}
          onClose={() => setEditTarget(null)}
          onExcess={(savedAmount, excess) => {
            setAllocationTarget({
              memberId: editTarget.memberId,
              sourceDate: editTarget.date,
              sourceAmount: savedAmount,
              excess,
            });
            setEditTarget(null);
          }}
        />
      )}

      {allocationTarget && monthData && (() => {
        const member = monthData.members.find((m) => m.id === allocationTarget.memberId);
        return (
          <AllocateExcessModal
            memberName={member?.name ?? ''}
            memberId={allocationTarget.memberId}
            sourceDate={allocationTarget.sourceDate}
            sourceAmount={allocationTarget.sourceAmount}
            excessAmount={allocationTarget.excess}
            expectedWeekly={expectedWeekly}
            onSave={handleSaveAllocations}
            onSkip={() => setAllocationTarget(null)}
          />
        );
      })()}

      {showFundBreakdown && loggedIn && (
        <FundBreakdownModal
          fundBalance={allTimeCollected - allTimeTotalExpenses}
          cashOnHand={cashOnHand}
          gcashBalance={gcashBalance}
          missingAmount={missingAmount}
          onSave={handleSaveFundBreakdown}
          onClose={() => setShowFundBreakdown(false)}
        />
      )}

      {toast && (
        <Toast message={toast.message} type={toast.type} onDone={() => setToast(null)} />
      )}
    </main>
  );
}
