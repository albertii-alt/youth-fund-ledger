'use client';

import { useEffect, useState } from 'react';

export type Theme = 'light' | 'dark';

const STORAGE_KEY = 'gpm-theme';

export function useTheme(): [Theme, () => void] {
  const [theme, setTheme] = useState<Theme>('light');

  // On mount, read persisted preference (or system preference as fallback)
  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY) as Theme | null;
    if (stored === 'dark' || stored === 'light') {
      apply(stored);
      setTheme(stored);
    } else if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
      apply('dark');
      setTheme('dark');
    }
  }, []);

  function apply(t: Theme) {
    document.documentElement.setAttribute('data-theme', t);
  }

  function toggle() {
    setTheme((prev) => {
      const next: Theme = prev === 'light' ? 'dark' : 'light';
      apply(next);
      localStorage.setItem(STORAGE_KEY, next);
      return next;
    });
  }

  return [theme, toggle];
}
