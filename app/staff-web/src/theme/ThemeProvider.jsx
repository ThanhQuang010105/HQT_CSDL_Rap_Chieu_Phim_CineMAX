import React, { createContext, useContext, useEffect, useState } from 'react';

export const THEME_STORAGE_KEY = 'cinemax.staff.theme';
const ThemeContext = createContext(null);
const validModes = new Set(['light', 'dark', 'system']);

function readMode() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return validModes.has(saved) ? saved : 'light';
  } catch {
    return 'light';
  }
}

function prefersDark() {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
}

export function ThemeProvider({ children }) {
  const [mode, setMode] = useState(readMode);
  const [systemDark, setSystemDark] = useState(prefersDark);
  const effectiveTheme = mode === 'system' ? (systemDark ? 'dark' : 'light') : mode;

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = event => setSystemDark(event.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = effectiveTheme;
    document.documentElement.dataset.themeMode = mode;
  }, [effectiveTheme, mode]);

  useEffect(() => {
    const onStorage = event => {
      if (event.key === THEME_STORAGE_KEY) setMode(readMode());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  function changeMode(nextMode) {
    if (!validModes.has(nextMode)) return;
    const nextEffective = nextMode === 'system' ? (prefersDark() ? 'dark' : 'light') : nextMode;
    document.documentElement.dataset.theme = nextEffective;
    document.documentElement.dataset.themeMode = nextMode;
    setMode(nextMode);
    try { localStorage.setItem(THEME_STORAGE_KEY, nextMode); }
    catch { /* The choice still works for this session. */ }
  }

  return <ThemeContext.Provider value={{ mode, effectiveTheme, changeMode }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within ThemeProvider');
  return context;
}
