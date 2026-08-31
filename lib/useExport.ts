'use client';

import { useRef, useState, useCallback } from 'react';

interface Expense { id: string; amount: number; description: string; expense_date: string }

interface UseExportReturn {
  receiptRef: React.RefObject<HTMLDivElement | null>;
  exporting: boolean;
  expenses: Expense[];
  generatedAt: string;
  triggerExport: (filename: string) => Promise<void>;
}

export function useExport(): UseExportReturn {
  const receiptRef = useRef<HTMLDivElement | null>(null);
  const [exporting, setExporting] = useState(false);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [generatedAt, setGeneratedAt] = useState('');

  const triggerExport = useCallback(async (filename: string) => {
    if (exporting) return;
    setExporting(true);

    try {
      // 1. Fetch full expense list (only the total is cached on the main page)
      const res = await fetch('/api/expenses');
      const data: Expense[] = await res.json();
      setExpenses(data);

      // 2. Stamp generation time in Philippine time
      const now = new Date().toLocaleString('en-PH', {
        timeZone: 'Asia/Manila',
        year: 'numeric', month: 'long', day: 'numeric',
        hour: '2-digit', minute: '2-digit',
      });
      setGeneratedAt(now);

      // 3. Wait a tick for React to flush the updated props into the receipt DOM
      await new Promise<void>((resolve) => setTimeout(resolve, 80));

      // 4. Capture
      const el = receiptRef.current;
      if (!el) return;

      const html2canvas = (await import('html2canvas')).default;
      const canvas = await html2canvas(el, {
        scale: 2,           // 2× for crisp retina-quality output
        useCORS: true,
        backgroundColor: '#fffdf7',
        logging: false,
        // Capture at the element's natural width regardless of viewport
        windowWidth: el.scrollWidth,
        windowHeight: el.scrollHeight,
      });

      // 5. Download as PNG
      const link = document.createElement('a');
      link.download = `${filename}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } finally {
      setExporting(false);
    }
  }, [exporting]);

  return { receiptRef, exporting, expenses, generatedAt, triggerExport };
}
