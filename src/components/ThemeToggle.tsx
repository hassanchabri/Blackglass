import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

function initialTheme(): 'dark' | 'light' {
  try { return window.localStorage.getItem('blackglass-theme') === 'light' ? 'light' : 'dark'; }
  catch { return 'dark'; }
}

export default function ThemeToggle() {
  const [theme, setTheme] = useState<'dark' | 'light'>(initialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { window.localStorage.setItem('blackglass-theme', theme); } catch { /* Theme still applies for this session. */ }
  }, [theme]);

  return <button className="theme-toggle" type="button" onClick={() => setTheme(current => current === 'dark' ? 'light' : 'dark')} aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'} title={theme === 'dark' ? 'Light theme' : 'Dark theme'}>
    {theme === 'dark' ? <Sun size={16}/> : <Moon size={16}/>}
  </button>;
}
