'use client';

import { useState } from 'react';

interface Props {
  memberName: string;
  contributionDate: string;
  currentAmount: number | null;
  currentNote: string;
  expectedWeekly: number;
  monthExpected: number;
  monthActual: number;
  noteOnly?: boolean;
  allocatedFromDisplay?: string | null;
  isSource?: boolean;                 // this Sunday feeds allocated rows elsewhere
  sourceAllocations?: Array<{ contribution_date: string; amount: number }>; // the spread
  initialAmount?: number | null;      // override for the input's starting value (full payment for sources)
  onSave: (amount: number, note: string) => Promise<void>;
  onClose: () => void;
  onExcess?: (savedAmount: number, excess: number) => void;
}

export default function AmountEditModal({
  memberName,
  contributionDate,
  currentAmount,
  currentNote,
  expectedWeekly,
  monthExpected,
  monthActual,
  noteOnly,
  allocatedFromDisplay,
  isSource,
  sourceAllocations,
  initialAmount,
  onSave,
  onClose,
  onExcess,
}: Props) {
  const [value, setValue] = useState(
    initialAmount != null ? String(initialAmount)
    : currentAmount !== null ? String(currentAmount)
    : ''
  );
  const [note, setNote] = useState(currentNote);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = parseFloat(value);
    if (isNaN(parsed) || parsed < 0) { setError('Enter a valid amount (0 or more)'); return; }
    if (parsed > 100000) { setError('Amount seems too large'); return; }
    setLoading(true);
    await onSave(parsed, note);
    setLoading(false);

    // Note-only saves never change the amount, so the month total is unchanged —
    // no excess flow. Amount edits compute the monthly excess as before.
    if (noteOnly) return;

    // Excess = how much the whole month total exceeds the monthly expected.
    // monthActual excludes this cell's old value, so new month total = monthActual + parsed.
    const newMonthTotal = monthActual + parsed;
    const excess = newMonthTotal - monthExpected;
    if (excess > 0 && onExcess) {
      onExcess(parsed, excess);
    }
  }

  const date = new Date(contributionDate + 'T00:00:00').toLocaleDateString('default', {
    month: 'long', day: 'numeric', year: 'numeric',
  });

  const parsedValue = parseFloat(value);
  const previewMonthTotal = !isNaN(parsedValue) ? monthActual + parsedValue : monthActual;
  const previewExcess = previewMonthTotal - monthExpected;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>{noteOnly ? 'Edit Note' : 'Record Contribution'}</h2>
        <p className="modal-subtitle">{memberName} — {date}</p>

        {isSource && sourceAllocations && sourceAllocations.length > 0 && (
          <div className="alloc-source-banner">
            <strong>Allocation source.</strong> This Sunday currently feeds
            {' '}{sourceAllocations.length} allocated Sunday{sourceAllocations.length > 1 ? 's' : ''}:
            <ul className="alloc-spread-list">
              {sourceAllocations.map((a) => (
                <li key={a.contribution_date}>
                  {new Date(a.contribution_date + 'T00:00:00').toLocaleDateString('default', { month: 'short', day: 'numeric', year: 'numeric' })}
                  {' '}— ₱{Number(a.amount).toFixed(0)}
                </li>
              ))}
            </ul>
            <p style={{ marginTop: '0.4rem' }}>
              Enter the <strong>total amount paid</strong> on this Sunday. Saving clears the
              spread above and re-opens allocation so the excess is segregated again.
            </p>
          </div>
        )}

        {allocatedFromDisplay && !isSource && (
          <div className="alloc-source-banner">
            This cell received money <strong>allocated from {allocatedFromDisplay}</strong>.
            The source Sunday was already reduced by that amount.
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-field">
            <label>{isSource ? 'Total paid on this Sunday' : 'Amount'}</label>
            <div className="amount-input-wrap">
              <span className="amount-prefix">₱</span>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="0.00"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                autoFocus={!noteOnly}
                disabled={noteOnly}
                className="pin-input"
              />
            </div>
          </div>

          {noteOnly && (
            <p style={{ fontSize: '0.75rem', color: '#7a6f5e', marginTop: '0.35rem' }}>
              Amount is read-only — this month is already complete. Only the note will change.
            </p>
          )}

          {!noteOnly && previewExcess > 0 && (
            <p style={{ fontSize: '0.78rem', color: '#7a4f00', marginTop: '0.4rem' }}>
              Month total will be ₱{previewMonthTotal.toFixed(0)} — ₱{previewExcess.toFixed(0)} above
              the monthly expected (₱{monthExpected.toFixed(0)}). You can allocate the excess after saving.
            </p>
          )}

          {error && <p className="modal-error">{error}</p>}
          <div className="form-field" style={{ marginTop: '0.75rem' }}>
            <label htmlFor="contribution-note">Treasurer note (private)</label>
            <textarea
              id="contribution-note"
              className="note-textarea"
              placeholder="Optional — only visible to you"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={500}
              rows={3}
            />
            <span className="note-char-count">{note.length}/500</span>
          </div>
          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
