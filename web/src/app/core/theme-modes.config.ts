import { ThemeMode } from './models/theme.model';

/** The modes to pick from, in the order they are offered. */
export const THEME_MODES: { value: ThemeMode; label: string; icon: string }[] = [
  { value: 'system', label: 'theme.system', icon: 'iconoirComputer' },
  { value: 'light', label: 'theme.light', icon: 'iconoirSunLight' },
  { value: 'dark', label: 'theme.dark', icon: 'iconoirHalfMoon' },
];
