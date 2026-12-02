'use client';

interface Props {
  memberName: string;
  contributionDate: string;
  currentAmount: number | null;
  monthExpected: number;
  allocatedFromDisplay: string | null; // set when this cell received allocated money
  onNoteOnly: () => void;
  onEditAmount: () => void;
  onClose: () => void;
}

export default function LockedCellWarningModal({
  memberName,
  contributionDate,
  currentAmount,
  monthExpected,
  allocatedFromDisplay,
  onNoteOnly,
  onEditAmount,
  onClose,
}: Props) {
  const date = new Date(contributionDate + 'T00:00:00').toLocaleDateString('default', {
    month: 'long', day: 'numeric', year: 'numeric',
  });

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Month Already Complete</h2>
        <p className="modal-subtitle">{memberName} — {date}</p>

        <div className="locked-warning-banner">
          <p>
            This member's contribution for this month is already complete
            (₱{monthExpected.toFixed(0)} of ₱{monthExpected.toFixed(0)}).
            {currentAmount !== null && Number(currentAmount) > 0 && (
              <> This cell holds <strong>₱{Number(currentAmount).toFixed(0)}</strong>.</>
            )}
          </p>
          {allocatedFromDisplay && (
            <p style={{ marginTop: '0.5rem' }}>
              ⚠ This cell received money allocated from <strong>{allocatedFromDisplay}</strong>.
              The source Sunday was already reduced by that amount — changing this cell's amount
              affects the recorded cash total.
            </p>
          )}
        </div>

        <p style={{ fontSize: '0.8rem', color: '#5a4e3a', lineHeight: 1.5 }}>
          You can safely add or edit a note without affecting totals. Editing the amount
          is possible but changes the month's completion status — if the month goes over
          expected, the excess can be allocated afterwards.
        </p>

        <div className="modal-actions" style={{ flexDirection: 'column', gap: '0.5rem' }}>
          <button type="button" className="btn-primary" style={{ width: '100%' }} onClick={onNoteOnly}>
            Add / Edit Note Only
          </button>
          <button type="button" className="btn-secondary" style={{ width: '100%' }} onClick={onEditAmount}>
            Edit Amount (changes totals)
          </button>
          <button type="button" className="btn-ghost" style={{ width: '100%' }} onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
