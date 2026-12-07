import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../theme/ThemeContext.jsx';

export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const isLight = theme === 'light';
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isLight}
      aria-label={isLight ? 'Light theme on. Switch to dark theme' : 'Dark theme on. Switch to light theme'}
      title={isLight ? 'Switch to dark theme' : 'Switch to light theme'}
      className="theme-toggle"
      onClick={toggleTheme}
    >
      <Moon size={14} className="tt-moon" aria-hidden="true" />
      <Sun size={14} className="tt-sun" aria-hidden="true" />
      <span className="tt-knob" aria-hidden="true" />
    </button>
  );
}
