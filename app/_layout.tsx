import { useEffect } from 'react';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import 'react-native-reanimated';
import { initializeDatabase } from '../src/db/client';
import { recurringService } from '../src/features/recurring/recurringService';
import { useSettingsStore } from '../src/features/settings/settingsStore';
import { BiometricGate } from '../src/components/BiometricGate';
import { useAppTheme } from '../src/theme/useAppTheme';

export { ErrorBoundary } from 'expo-router';

export const unstable_settings = {
  initialRouteName: '(tabs)',
};

// Prevent splash screen auto-hiding until ready
SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const loadSettings = useSettingsStore(s => s.loadSettings);

  useEffect(() => {
    try {
      // 1. Initialize SQLite tables, WAL mode, default categories
      initializeDatabase();
      // 2. Process due recurring rules
      recurringService.processDueRules();
      // 3. Load user settings
      loadSettings();
    } catch (err) {
      console.error('Initialization error:', err);
    } finally {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [loadSettings]);

  return (
    <BiometricGate>
      <RootLayoutNav />
    </BiometricGate>
  );
}

function RootLayoutNav() {
  const { colors } = useAppTheme();

  return (
    <Stack
      screenOptions={{
        headerStyle: {
          backgroundColor: colors.card,
        },
        headerTintColor: colors.text,
        headerTitleStyle: {
          fontWeight: '700',
        },
        contentStyle: {
          backgroundColor: colors.background,
        },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="account/modal"
        options={{
          presentation: 'modal',
          title: 'Account',
          headerShown: true,
        }}
      />
      <Stack.Screen
        name="account/[id]"
        options={{
          title: 'Account Details',
          headerShown: true,
        }}
      />
      <Stack.Screen
        name="transaction/modal"
        options={{
          presentation: 'modal',
          title: 'Transaction',
          headerShown: true,
        }}
      />
      <Stack.Screen
        name="transaction/[id]"
        options={{
          title: 'Transaction Details',
          headerShown: true,
        }}
      />
      <Stack.Screen
        name="budget/modal"
        options={{
          presentation: 'modal',
          title: 'Category Budget',
          headerShown: true,
        }}
      />
      <Stack.Screen
        name="goal/modal"
        options={{
          presentation: 'modal',
          title: 'Savings Goal',
          headerShown: true,
        }}
      />
      <Stack.Screen
        name="recurring/index"
        options={{
          title: 'Recurring Rules',
          headerShown: true,
        }}
      />
      <Stack.Screen
        name="recurring/modal"
        options={{
          presentation: 'modal',
          title: 'New Recurring Rule',
          headerShown: true,
        }}
      />
    </Stack>
  );
}
