import { useColorScheme } from 'react-native';
import { useSettingsStore } from '../features/settings/settingsStore';
import { THEME_COLORS } from './tokens';

export function useAppTheme() {
  const systemScheme = useColorScheme();
  const themeMode = useSettingsStore(state => state.themeMode);

  const isDark = themeMode === 'dark' || (themeMode === 'system' && systemScheme === 'dark');

  const colors = isDark ? THEME_COLORS.dark : THEME_COLORS.light;

  return {
    isDark,
    themeMode,
    colors,
  };
}
