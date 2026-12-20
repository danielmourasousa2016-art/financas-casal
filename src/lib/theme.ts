export type Theme = 'sistema' | 'claro' | 'escuro';

export function getTheme(): Theme {
  return (localStorage.getItem('tema') as Theme) || 'sistema';
}

export function applyTheme(theme: Theme) {
  localStorage.setItem('tema', theme);
  const dark = theme === 'escuro' || (theme === 'sistema' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
}
