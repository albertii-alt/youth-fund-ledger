'use client';

interface Props {
  memberName: string;
  contributionDate: string;
  currentAmount: number | null;
  allocatedFromDisplay: string;   // the source Sunday this money came from
  currentNote: string;
  onEditNote: () => void;
  onClose: () => void;
}

export default function AllocatedCellInfoModal({
  memberName,
  contributionDate,
  currentAmount,
  allocatedFromDisplay,
  currentNote,
  onEditNote,
  onClose,
}: Props) {
  const date = new Date(contributionDate + 'T00:00:00').toLocaleDateString('default', {
    month: 'long', day: 'numeric', year: 'numeric',
  });

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Allocated Amount</h2>
        <p className="modal-subtitle">{memberName} — {date}</p>

        <div className="alloc-source-banner">
          <strong>₱{Number(currentAmount ?? 0).toFixed(0)}</strong> on this Sunday was
          allocated from <strong>{allocatedFromDisplay}</strong>.
          The source Sunday was reduced by this amount when the allocation was saved.
        </div>

        <p style={{ fontSize: '0.8rem', color: '#5a4e3a', lineHeight: 1.5 }}>
          Allocated amounts can only be edited from their source Sunday
          ({allocatedFromDisplay}). Open that Sunday to re-segregate the payment.
        </p>

        {currentNote && (
          <div className="form-field" style={{ marginTop: '0.75rem' }}>
            <label>Note</label>
            <p style={{ fontSize: '0.82rem', color: '#2d2a24', whiteSpace: 'pre-wrap', background: '#f0ece2', borderRadius: 6, padding: '0.5rem 0.6rem' }}>
              {currentNote}
            </p>
          </div>
        )}

        <div className="modal-actions" style={{ flexDirection: 'column', gap: '0.5rem' }}>
          <button type="button" className="btn-primary" style={{ width: '100%' }} onClick={onEditNote}>
            Edit Note Only
          </button>
          <button type="button" className="btn-ghost" style={{ width: '100%' }} onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
