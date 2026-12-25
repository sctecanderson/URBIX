import 'expo-sqlite/localStorage/install';

import { createContext, type PropsWithChildren, useContext, useState } from 'react';
import { useColorScheme } from 'react-native';

const brand = { accent: '#FFD00A', onAccent: '#10141B' };

const dark = {
  ...brand,
  isDark: true,
  background: '#060B11',
  surface: '#0B121B',
  surface2: '#131C27',
  border: '#1F2A37',
  text: '#F4F6F9',
  textMuted: '#98A2B1',
  accentText: '#FFD00A',
  status: {
    active: { fg: '#4ADE50', bg: '#0D2417' },
    verifying: { fg: '#FFAB57', bg: '#38281A' },
    resolved: { fg: '#4FD69A', bg: '#14302A' },
    stale: { fg: '#AEB8C9', bg: '#232B39' },
  },
};

const light: typeof dark = {
  ...brand,
  isDark: false,
  background: '#F3F5F8',
  surface: '#FFFFFF',
  surface2: '#EDF0F5',
  border: '#DFE4EC',
  text: '#121A2B',
  textMuted: '#546077',
  accentText: '#7A5200',
  status: {
    active: { fg: '#0F7A2A', bg: '#E3F6E6' },
    verifying: { fg: '#8F4A00', bg: '#FFF0DC' },
    resolved: { fg: '#0C6B45', bg: '#E2F4EC' },
    stale: { fg: '#4A5468', bg: '#EBEEF3' },
  },
};

export const fonts = {
  regular: 'Onest_400Regular',
  medium: 'Onest_500Medium',
  semibold: 'Onest_600SemiBold',
  bold: 'Onest_700Bold',
  extrabold: 'Onest_800ExtraBold',
};

export type Theme = typeof dark;
export type ThemePreference = 'dark' | 'light' | 'auto';

const STORAGE_KEY = 'urbix.theme';

function readPreference(): ThemePreference {
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved === 'light' || saved === 'auto' ? saved : 'dark';
}

const ThemeContext = createContext({
  theme: dark,
  preference: 'dark' as ThemePreference,
  setPreference: (_: ThemePreference) => {},
});

export function AppThemeProvider({ children }: PropsWithChildren) {
  const system = useColorScheme();
  const [preference, setState] = useState<ThemePreference>(readPreference);
  const isLight = preference === 'light' || (preference === 'auto' && system === 'light');

  function setPreference(next: ThemePreference) {
    localStorage.setItem(STORAGE_KEY, next);
    setState(next);
  }

  return (
    <ThemeContext.Provider value={{ theme: isLight ? light : dark, preference, setPreference }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useThemeControls = () => useContext(ThemeContext);
export const useTheme = () => useContext(ThemeContext).theme;
