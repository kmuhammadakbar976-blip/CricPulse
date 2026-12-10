import { createContext, useContext, useEffect, useState } from 'react';
const STORAGE_KEY = 'cricpulse-theme';
const ThemeContext = createContext({ theme: 'dark', toggleTheme: () => {}, setTheme: () => {} });
export function getInitialTheme() { try { const s = window.localStorage.getItem(STORAGE_KEY); if (s === 'dark' || s === 'light') return s; } catch {} return 'dark'; }
export function ThemeProvider({ children }) { const [theme, setThemeState] = useState(getInitialTheme); const setTheme = (next) => { const r = next === 'light' ? 'light' : 'dark'; setThemeState(r); try { window.localStorage.setItem(STORAGE_KEY, r); } catch {} }; const toggleTheme = () => setTheme(theme === 'dark' ? 'light' : 'dark'); useEffect(() => { document.documentElement.setAttribute('data-theme', theme); }, [theme]); return <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>{children}</ThemeContext.Provider>; }
export function useTheme() { return useContext(ThemeContext); }

