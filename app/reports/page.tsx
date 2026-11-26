'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { IconDownload, IconSpinner } from '@/components/Icons';
import ReportPreview from '@/components/reports/ReportPreview';

const MONTH_NAMES = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];

type ReportType = 'monthly' | 'summary' | 'balance' | 'expenses';

interface Member { id: string; name: string; joined_date: string; left_date: string | null }
interface Contribution { member_id: string; contribution_date: string; amount: number; allocated_from_date?: string | null; source_amount?: number | null }
interface AggRow { member_id: string; year: number; month: number; actual: number; expected: number }
interface Expense { id: string; amount: number; description: string; expense_date: string }
interface Settings { church_name: string; expected_weekly_amount: number }

function phtToday() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });
}

function currentYM() {
  return phtToday().slice(0, 7);
}

function ymToLabel(ym: string) {
  const [y, m] = ym.split('-').map(Number);
  return `${MONTH_NAMES[m - 1]} ${y}`;
}

// Generate list of YYYY-MM strings from joinedDate month up to current month
function monthRange(fromYm: string, toYm: string): string[] {
  const result: string[] = [];
  let [y, m] = fromYm.split('-').map(Number);
  const [ey, em] = toYm.split('-').map(Number);
  while (y < ey || (y === ey && m <= em)) {
    result.push(`${y}-${String(m).padStart(2, '0')}`);
    m++; if (m > 12) { m = 1; y++; }
  }
  return result;
}

export default function ReportsPage() {
  const router = useRouter();
  const previewRef = useRef<HTMLDivElement | null>(null);

  const [authChecked, setAuthChecked] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [members, setMembers] = useState<Member[]>([]);

  // Report type
  const [reportType, setReportType] = useState<ReportType>('monthly');

  // Filters — monthly
  const today = phtToday();
  const [monthlyYear, setMonthlyYear] = useState(Number(today.slice(0, 4)));
  const [monthlyMonth, setMonthlyMonth] = useState(Number(today.slice(5, 7)));

  // Filters — summary
  const [summaryFrom, setSummaryFrom] = useState(currentYM());
  const [summaryTo, setSummaryTo] = useState(currentYM());

  // Filters — balance
  const [balanceFrom, setBalanceFrom] = useState(currentYM());
  const [balanceTo, setBalanceTo] = useState(currentYM());

  // Filters — expenses
  const [expFrom, setExpFrom] = useState(today.slice(0, 7) + '-01');
  const [expTo, setExpTo] = useState(today);

  // Report data
  const [monthlyData, setMonthlyData] = useState<{ sundays: string[]; contributions: Contribution[]; members: Member[] } | null>(null);
  const [summaryData, setSummaryData] = useState<{ members: Member[]; rows: AggRow[] } | null>(null);
  const [balanceData, setBalanceData] = useState<{ members: Member[]; rows: AggRow[] } | null>(null);
  const [expensesData, setExpensesData] = useState<Expense[] | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState('');

  // Export
  const [exporting, setExporting] = useState(false);

  // Auth check
  useEffect(() => {
    fetch('/api/auth/me').then(r => r.json()).then(d => {
      setLoggedIn(d.loggedIn);
      setAuthChecked(true);
      if (!d.loggedIn) router.replace('/');
    });
  }, [router]);

  // Load settings + members once
  useEffect(() => {
    if (!loggedIn) return;
    fetch('/api/ledger?all=true').then(r => r.json()).then(d => {
      if (d.settings) setSettings(d.settings);
      if (d.members) setMembers(d.members);
    });
  }, [loggedIn]);

  const loadReport = useCallback(async () => {
    if (!loggedIn) return;
    setLoadingData(true);
    setDataError('');
    try {
      if (reportType === 'monthly') {
        const r = await fetch(`/api/ledger?year=${monthlyYear}&month=${monthlyMonth}`);
        const d = await r.json();
        if (d.sundays && d.contributions && d.members) {
          setMonthlyData({ sundays: d.sundays, contributions: d.contributions, members: d.members });
        } else {
          setDataError('Failed to load monthly data');
        }
      } else if (reportType === 'summary') {
        const r = await fetch(`/api/reports/contributions?from=${summaryFrom}&to=${summaryTo}`);
        const d = await r.json();
        if (d.members && d.rows) {
          setSummaryData({ members: d.members, rows: d.rows });
        } else {
          setDataError(d.error ?? 'Failed to load summary data');
        }
      } else if (reportType === 'balance') {
        const r = await fetch(`/api/reports/contributions?from=${balanceFrom}&to=${balanceTo}`);
        const d = await r.json();
        if (d.members && d.rows) {
          setBalanceData({ members: d.members, rows: d.rows });
        } else {
          setDataError(d.error ?? 'Failed to load balance data');
        }
      } else if (reportType === 'expenses') {
        const r = await fetch(`/api/expenses?from=${expFrom}&to=${expTo}`);
        const d = await r.json();
        if (Array.isArray(d)) {
          setExpensesData(d.filter((e: Expense) => e.expense_date >= expFrom && e.expense_date <= expTo));
        } else {
          setDataError('Failed to load expenses');
        }
      }
    } catch {
      setDataError('Network error — please try again');
    } finally {
      setLoadingData(false);
    }
  }, [loggedIn, reportType, monthlyYear, monthlyMonth, summaryFrom, summaryTo, balanceFrom, balanceTo, expFrom, expTo]);

  // Auto-load on filter changes
  useEffect(() => {
    setMonthlyData(null); setSummaryData(null); setBalanceData(null); setExpensesData(null);
  }, [reportType]);

  async function handleExport() {
    if (!previewRef.current || exporting) return;
    setExporting(true);
    try {
      const html2canvas = (await import('html2canvas')).default;
      const el = previewRef.current;
      const canvas = await html2canvas(el, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#fffdf7',
        logging: false,
        windowWidth: el.scrollWidth,
        windowHeight: el.scrollHeight,
      });
      const link = document.createElement('a');
      const label = reportType === 'monthly'
        ? `contributions-${monthlyYear}-${String(monthlyMonth).padStart(2, '0')}`
        : reportType === 'summary'
        ? `member-summary-${summaryFrom}-to-${summaryTo}`
        : reportType === 'balance'
        ? `balance-${balanceFrom}-to-${balanceTo}`
        : `expenses-${expFrom}-to-${expTo}`;
      link.download = `report-${label}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } finally {
      setExporting(false);
    }
  }

  const hasData = reportType === 'monthly' ? !!monthlyData
    : reportType === 'summary' ? !!summaryData
    : reportType === 'balance' ? !!balanceData
    : !!expensesData;

  const availableYears = (() => {
    const cur = Number(today.slice(0, 4));
    const years = new Set<number>([cur]);
    members.forEach(m => years.add(Number(m.joined_date.slice(0, 4))));
    return Array.from(years).sort();
  })();

  // Available YYYY-MM options (from earliest member join to current month)
  const earliestYm = members.length > 0
    ? members.map(m => m.joined_date.slice(0, 7)).sort()[0]
    : currentYM();
  const ymOptions = monthRange(earliestYm, currentYM());

  if (!authChecked) return null;
  if (!loggedIn) return null;

  return (
    <main className="main">
      <div className="al-page-header">
        <Link href="/" className="al-back-link">← Back</Link>
        <h1 className="al-page-title">Reports</h1>
      </div>

      <div className="rpt-layout">
        {/* ── Left panel: controls ── */}
        <div className="rpt-controls">
          {/* Report type selector */}
          <div className="rpt-section">
            <p className="rpt-section-label">Report Type</p>
            <div className="rpt-type-tabs">
              {(['monthly', 'summary', 'balance', 'expenses'] as ReportType[]).map(t => (
                <button
                  key={t}
                  className={`rpt-type-tab${reportType === t ? ' rpt-type-tab--active' : ''}`}
                  onClick={() => setReportType(t)}
                >
                  {t === 'monthly' ? 'Monthly Sheet'
                    : t === 'summary' ? 'Member Summary'
                    : t === 'balance' ? 'Balance Due'
                    : 'Expenses'}
                </button>
              ))}
            </div>
          </div>

          {/* Filters */}
          <div className="rpt-section">
            <p className="rpt-section-label">Filters</p>

            {reportType === 'monthly' && (
              <div className="rpt-filter-grid">
                <div className="form-field">
                  <label>Year</label>
                  <select
                    className="ymp-select"
                    value={monthlyYear}
                    onChange={e => setMonthlyYear(Number(e.target.value))}
                  >
                    {availableYears.map(y => <option key={y} value={y}>{y}</option>)}
                  </select>
                </div>
                <div className="form-field">
                  <label>Month</label>
                  <select
                    className="ymp-select"
                    value={monthlyMonth}
                    onChange={e => setMonthlyMonth(Number(e.target.value))}
                  >
                    {MONTH_NAMES.map((name, i) => {
                      const ym = `${monthlyYear}-${String(i + 1).padStart(2, '0')}`;
                      const disabled = ym > currentYM();
                      return <option key={i + 1} value={i + 1} disabled={disabled}>{name}</option>;
                    })}
                  </select>
                </div>
              </div>
            )}

            {reportType === 'summary' && (
              <div className="rpt-filter-grid">
                <div className="form-field">
                  <label>From</label>
                  <select className="ymp-select" value={summaryFrom} onChange={e => setSummaryFrom(e.target.value)}>
                    {ymOptions.map(ym => <option key={ym} value={ym}>{ymToLabel(ym)}</option>)}
                  </select>
                </div>
                <div className="form-field">
                  <label>To</label>
                  <select className="ymp-select" value={summaryTo} onChange={e => setSummaryTo(e.target.value)}>
                    {ymOptions.filter(ym => ym >= summaryFrom).map(ym => <option key={ym} value={ym}>{ymToLabel(ym)}</option>)}
                  </select>
                </div>
              </div>
            )}

            {reportType === 'balance' && (
              <div className="rpt-filter-grid">
                <div className="form-field">
                  <label>From</label>
                  <select className="ymp-select" value={balanceFrom} onChange={e => setBalanceFrom(e.target.value)}>
                    {ymOptions.map(ym => <option key={ym} value={ym}>{ymToLabel(ym)}</option>)}
                  </select>
                </div>
                <div className="form-field">
                  <label>To</label>
                  <select className="ymp-select" value={balanceTo} onChange={e => setBalanceTo(e.target.value)}>
                    {ymOptions.filter(ym => ym >= balanceFrom).map(ym => <option key={ym} value={ym}>{ymToLabel(ym)}</option>)}
                  </select>
                </div>
              </div>
            )}

            {reportType === 'expenses' && (
              <div className="rpt-filter-grid">
                <div className="form-field">
                  <label>From</label>
                  <input
                    type="date"
                    className="pin-input"
                    value={expFrom}
                    max={expTo}
                    onChange={e => setExpFrom(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label>To</label>
                  <input
                    type="date"
                    className="pin-input"
                    value={expTo}
                    max={today}
                    min={expFrom}
                    onChange={e => setExpTo(e.target.value)}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Generate button */}
          <button className="btn-primary rpt-generate-btn" onClick={loadReport} disabled={loadingData}>
            {loadingData ? <><IconSpinner size={14} /> Generating…</> : 'Generate Report'}
          </button>

          {dataError && <p className="modal-error" style={{ marginTop: '0.5rem' }}>{dataError}</p>}

          {/* Export button — only shown when report is ready */}
          {hasData && (
            <button className="btn-export rpt-export-btn" onClick={handleExport} disabled={exporting}>
              {exporting ? <><IconSpinner size={14} /> Exporting…</> : <><IconDownload size={14} /> Export PNG</>}
            </button>
          )}
        </div>

        {/* ── Right panel: preview ── */}
        <div className="rpt-preview-wrap">
          {!hasData && !loadingData && (
            <div className="rpt-empty">
              <p>Select filters and click <strong>Generate Report</strong> to preview.</p>
            </div>
          )}
          {loadingData && (
            <div className="rpt-empty">
              <IconSpinner size={20} />
              <p style={{ marginTop: '0.5rem' }}>Loading…</p>
            </div>
          )}
          {hasData && settings && (
            <ReportPreview
              ref={previewRef}
              reportType={reportType}
              churchName={settings.church_name}
              expectedWeekly={Number(settings.expected_weekly_amount)}
              // monthly
              monthlyYear={monthlyYear}
              monthlyMonth={monthlyMonth}
              monthlyData={monthlyData}
              // summary
              summaryFrom={summaryFrom}
              summaryTo={summaryTo}
              summaryData={summaryData}
              // balance
              balanceFrom={balanceFrom}
              balanceTo={balanceTo}
              balanceData={balanceData}
              // expenses
              expFrom={expFrom}
              expTo={expTo}
              expensesData={expensesData}
            />
          )}
        </div>
      </div>
    </main>
  );
}
