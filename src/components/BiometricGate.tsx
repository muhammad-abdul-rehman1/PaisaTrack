import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSettingsStore } from '../features/settings/settingsStore';
import { biometrics } from '../lib/biometrics';
import { useAppTheme } from '../theme/useAppTheme';
import { Button } from './Button';
import { hapticFeedback } from '../lib/haptics';

export const BiometricGate: React.FC<{ children: React.ReactNode; active?: boolean }> = ({
  children,
  active = true,
}) => {
  const { colors } = useAppTheme();
  const { biometricsEnabled, isUnlocked, setUnlocked, isInitialized } = useSettingsStore();

  const handleUnlock = React.useCallback(async () => {
    const success = await biometrics.authenticate('Unlock PaisaTrack');
    if (success) {
      hapticFeedback.success();
      setUnlocked(true);
    } else {
      hapticFeedback.error();
    }
  }, [setUnlocked]);

  useEffect(() => {
    if (active && isInitialized && biometricsEnabled && !isUnlocked) {
      handleUnlock();
    }
  }, [active, isInitialized, biometricsEnabled, isUnlocked, handleUnlock]);

  // If biometrics not enabled or already unlocked, render app
  if (!biometricsEnabled || isUnlocked) {
    return <>{children}</>;
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.iconCircle,
          { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 },
        ]}
      >
        <MaterialCommunityIcons name="fingerprint" size={64} color={colors.primary} />
      </View>
      <Text style={[styles.title, { color: colors.text }]}>PaisaTrack Locked</Text>
      <Text style={[styles.subtitle, { color: colors.textMuted }]}>
        Biometric authentication is required to access your financial data.
      </Text>
      <Button
        title="Authenticate"
        onPress={handleUnlock}
        variant="primary"
        size="lg"
        icon={<MaterialCommunityIcons name="shield-lock-outline" size={20} color="#FFFFFF" />}
        style={styles.button}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 9999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  iconCircle: {
    width: 108,
    height: 108,
    borderRadius: 54,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 32,
  },
  button: {
    width: '100%',
    maxWidth: 280,
  },
});
