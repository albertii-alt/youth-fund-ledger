'use client';

import { useState } from 'react';

interface Props {
  fundBalance: number;        // allTimeCollected - allTimeTotalExpenses
  cashOnHand: number;
  gcashBalance: number;
  missingAmount: number;
  onSave: (cash: number, gcash: number, missing: number) => Promise<void>;
  onClose: () => void;
}

export default function FundBreakdownModal({
  fundBalance,
  cashOnHand,
  gcashBalance,
  missingAmount,
  onSave,
  onClose,
}: Props) {
  const [cash, setCash] = useState(String(cashOnHand));
  const [gcash, setGcash] = useState(String(gcashBalance));
  const [missing, setMissing] = useState(String(missingAmount));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const parsedCash = parseFloat(cash) || 0;
  const parsedGcash = parseFloat(gcash) || 0;
  const parsedMissing = parseFloat(missing) || 0;

  const accounted = parsedCash + parsedGcash;
  const unaccounted = fundBalance - accounted - parsedMissing;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (parsedCash < 0 || parsedGcash < 0 || parsedMissing < 0) {
      setError('All values must be 0 or more');
      return;
    }
    setSaving(true);
    try {
      await onSave(parsedCash, parsedGcash, parsedMissing);
    } catch {
      setError('Failed to save. Please try again.');
      setSaving(false);
    }
  }

  const unaccountedColor = Math.abs(unaccounted) < 0.01
    ? 'var(--green)'
    : 'var(--red)';

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Fund Breakdown</h2>
        <p className="modal-subtitle">
          Total fund balance: <strong>₱{fundBalance.toFixed(2)}</strong>
        </p>

        {/* Live summary */}
        <div className="fund-breakdown-summary">
          <div className="fbs-row">
            <span>Cash on hand</span>
            <span>₱{parsedCash.toFixed(2)}</span>
          </div>
          <div className="fbs-row">
            <span>GCash balance</span>
            <span>₱{parsedGcash.toFixed(2)}</span>
          </div>
          <div className="fbs-row fbs-row--total">
            <span>Accounted</span>
            <span>₱{accounted.toFixed(2)}</span>
          </div>
          {parsedMissing > 0 && (
            <div className="fbs-row" style={{ color: 'var(--red)' }}>
              <span>Missing / untracked</span>
              <span>−₱{parsedMissing.toFixed(2)}</span>
            </div>
          )}
          <div className="fbs-row fbs-row--balance" style={{ color: unaccountedColor }}>
            <span>{Math.abs(unaccounted) < 0.01 ? '✓ Fully reconciled' : unaccounted > 0 ? 'Unlocated surplus' : 'Shortfall'}</span>
            <span style={{ fontWeight: 'bold' }}>
              {Math.abs(unaccounted) < 0.01 ? '' : `${unaccounted > 0 ? '+' : ''}₱${unaccounted.toFixed(2)}`}
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-field">
            <label>Cash on hand (₱)</label>
            <div className="amount-input-wrap">
              <span className="amount-prefix">₱</span>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="0.00"
                value={cash}
                onChange={(e) => { setCash(e.target.value); setError(''); }}
                className="pin-input"
                autoFocus
              />
            </div>
          </div>
          <div className="form-field">
            <label>GCash balance (₱)</label>
            <div className="amount-input-wrap">
              <span className="amount-prefix">₱</span>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="0.00"
                value={gcash}
                onChange={(e) => { setGcash(e.target.value); setError(''); }}
                className="pin-input"
              />
            </div>
          </div>
          <div className="form-field">
            <label>Missing / untracked amount (₱)</label>
            <div className="amount-input-wrap">
              <span className="amount-prefix">₱</span>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="0.00"
                value={missing}
                onChange={(e) => { setMissing(e.target.value); setError(''); }}
                className="pin-input"
              />
            </div>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
              Money the system expects but can&apos;t be physically located
            </span>
          </div>

          {error && <p className="modal-error">{error}</p>}

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
