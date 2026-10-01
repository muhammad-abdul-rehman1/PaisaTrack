import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';

export type ThemeMode = 'system' | 'light' | 'dark';
export type CurrencySymbol = 'Rs' | 'PKR';

interface SettingsState {
  themeMode: ThemeMode;
  currencySymbol: CurrencySymbol;
  hideBalances: boolean;
  biometricsEnabled: boolean;
  isUnlocked: boolean;
  isInitialized: boolean;

  setThemeMode: (mode: ThemeMode) => Promise<void>;
  setCurrencySymbol: (symbol: CurrencySymbol) => Promise<void>;
  toggleHideBalances: () => void;
  setBiometricsEnabled: (enabled: boolean) => Promise<void>;
  setUnlocked: (unlocked: boolean) => void;
  loadSettings: () => Promise<void>;
}

const STORAGE_KEYS = {
  THEME_MODE: 'paisatrack_theme_mode',
  CURRENCY_SYMBOL: 'paisatrack_currency_symbol',
  BIOMETRICS_ENABLED: 'paisatrack_biometrics_enabled',
};

export const useSettingsStore = create<SettingsState>((set, get) => ({
  themeMode: 'system',
  currencySymbol: 'Rs',
  hideBalances: false,
  biometricsEnabled: false,
  isUnlocked: false,
  isInitialized: false,

  setThemeMode: async (mode: ThemeMode) => {
    set({ themeMode: mode });
    try {
      await SecureStore.setItemAsync(STORAGE_KEYS.THEME_MODE, mode);
    } catch (e) {
      console.error('Failed to save theme mode:', e);
    }
  },

  setCurrencySymbol: async (symbol: CurrencySymbol) => {
    set({ currencySymbol: symbol });
    try {
      await SecureStore.setItemAsync(STORAGE_KEYS.CURRENCY_SYMBOL, symbol);
    } catch (e) {
      console.error('Failed to save currency symbol:', e);
    }
  },

  toggleHideBalances: () => {
    set({ hideBalances: !get().hideBalances });
  },

  setBiometricsEnabled: async (enabled: boolean) => {
    set({ biometricsEnabled: enabled });
    try {
      await SecureStore.setItemAsync(STORAGE_KEYS.BIOMETRICS_ENABLED, enabled ? 'true' : 'false');
    } catch (e) {
      console.error('Failed to save biometrics setting:', e);
    }
  },

  setUnlocked: (unlocked: boolean) => {
    set({ isUnlocked: unlocked });
  },

  loadSettings: async () => {
    try {
      const theme = await SecureStore.getItemAsync(STORAGE_KEYS.THEME_MODE);
      const currency = await SecureStore.getItemAsync(STORAGE_KEYS.CURRENCY_SYMBOL);
      const biometrics = await SecureStore.getItemAsync(STORAGE_KEYS.BIOMETRICS_ENABLED);

      set({
        themeMode: (theme as ThemeMode) || 'system',
        currencySymbol: (currency as CurrencySymbol) || 'Rs',
        biometricsEnabled: biometrics === 'true',
        // If biometrics not enabled, app starts unlocked
        isUnlocked: biometrics !== 'true',
        isInitialized: true,
      });
    } catch (e) {
      console.error('Failed to load settings:', e);
      set({ isInitialized: true, isUnlocked: true });
    }
  },
}));
