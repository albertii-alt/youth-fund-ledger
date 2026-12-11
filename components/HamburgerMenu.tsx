'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { IconMenu, IconLock, IconKey, IconClipboard, IconExpenses, IconDownload } from '@/components/Icons';
import { useTheme } from '@/lib/useTheme';

interface Props {
  loggedIn: boolean;
  pinSet: boolean;
  onLoginSuccess: () => void;
  onLogout: () => void;
  onToast: (message: string, type: 'success' | 'neutral') => void;
}

export default function HamburgerMenu({ loggedIn, pinSet, onLoginSuccess, onLogout, onToast }: Props) {
  const [open, setOpen] = useState(false);
  const [showPin, setShowPin] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const [theme, toggleTheme] = useTheme();

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
        setShowPin(false);
        setPin('');
        setError('');
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  async function handlePinSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    const endpoint = pinSet ? '/api/auth/login' : '/api/auth/set-pin';
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin }),
    });
    const data = await res.json();
    setLoading(false);
    if (res.ok) {
      setPin('');
      setShowPin(false);
      setOpen(false);
      onLoginSuccess();
      onToast('Welcome back, Treasurer!', 'success');
    } else {
      setError(data.error ?? 'Something went wrong');
    }
  }

  async function handleLock() {
    await fetch('/api/auth/logout', { method: 'POST' });
    setOpen(false);
    onLogout();
    onToast('Signed out successfully', 'neutral');
  }

  return (
    <div className="hamburger-wrap" ref={ref}>
      <button
        className="hamburger-btn"
        onClick={() => { setOpen((v) => !v); setShowPin(false); setPin(''); setError(''); }}
        aria-label="Menu"
        aria-expanded={open}
      >
        <IconMenu size={18} />
      </button>

      {open && (
        <div className="hamburger-dropdown">
          {/* Treasurer section */}
          <div className="hd-section">
            {loggedIn ? (
              <>
                <Link href="/reports" className="hd-item hd-item--link" onClick={() => setOpen(false)}>
                  <IconDownload size={14} /> Reports
                </Link>
                <button className="hd-item hd-item--brass" onClick={handleLock}>
                  <IconLock size={14} /> Lock / Logout
                </button>
              </>
            ) : showPin ? (
              <form onSubmit={handlePinSubmit} className="hd-pin-form">
                <p className="hd-pin-label">{pinSet ? 'Enter PIN' : 'Set a PIN'}</p>
                <input
                  type="password"
                  inputMode="numeric"
                  placeholder="PIN"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  autoFocus
                  className="hd-pin-input"
                />
                {error && <p className="hd-pin-error">{error}</p>}
                <div className="hd-pin-actions">
                  <button type="button" className="btn-secondary btn-sm" onClick={() => { setShowPin(false); setPin(''); setError(''); }}>
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary btn-sm" disabled={loading}>
                    {loading ? 'Checking…' : pinSet ? 'Login' : 'Set PIN'}
                  </button>
                </div>
              </form>
            ) : (
              <button className="hd-item" onClick={() => setShowPin(true)}>
                <IconKey size={14} /> Treasurer Login
              </button>
            )}
          </div>

          <div className="hd-divider" />

          {/* Public section */}
          <div className="hd-section">
            <Link href="/activity-log" className="hd-item hd-item--link" onClick={() => setOpen(false)}>
              <IconClipboard size={14} /> Activity Log
            </Link>
            <Link href="/expenses" className="hd-item hd-item--link" onClick={() => setOpen(false)}>
              <IconExpenses size={14} /> Expenses
            </Link>
            <button
              className="hd-item"
              onClick={() => { toggleTheme(); setOpen(false); }}
            >
              {theme === 'dark' ? '☀️' : '🌙'} {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
