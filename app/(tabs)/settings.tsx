import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Switch,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ScreenContainer } from '../../src/components/ScreenContainer';
import { Card } from '../../src/components/Card';
import {
  useSettingsStore,
  ThemeMode,
  CurrencySymbol,
} from '../../src/features/settings/settingsStore';
import { exportService } from '../../src/features/settings/exportService';
import { seedDemoData } from '../../src/features/settings/seedData';
import { transactionService } from '../../src/features/transactions/transactionService';
import { biometrics } from '../../src/lib/biometrics';
import { useAppTheme } from '../../src/theme/useAppTheme';
import { hapticFeedback } from '../../src/lib/haptics';

export default function SettingsScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const {
    themeMode,
    setThemeMode,
    currencySymbol,
    setCurrencySymbol,
    biometricsEnabled,
    setBiometricsEnabled,
  } = useSettingsStore();

  const [loadingExport, setLoadingExport] = useState(false);
  const [loadingRestore, setLoadingRestore] = useState(false);

  const handleBiometricsToggle = async (val: boolean) => {
    if (val) {
      const available = await biometrics.isAvailable();
      if (!available) {
        Alert.alert(
          'Biometrics Not Available',
          'Biometric hardware or device PIN enrollment is not available on this device.',
        );
        return;
      }
      const success = await biometrics.authenticate('Confirm biometrics setup');
      if (success) {
        hapticFeedback.success();
        await setBiometricsEnabled(true);
      }
    } else {
      hapticFeedback.light();
      await setBiometricsEnabled(false);
    }
  };

  const handleExportCSV = async () => {
    try {
      setLoadingExport(true);
      hapticFeedback.light();
      await exportService.exportTransactionsToCSV();
      hapticFeedback.success();
    } catch (err: any) {
      Alert.alert('Export Failed', err?.message || 'Could not export CSV');
    } finally {
      setLoadingExport(false);
    }
  };

  const handleExportJSON = async () => {
    try {
      setLoadingExport(true);
      hapticFeedback.light();
      await exportService.exportFullBackupJSON();
      hapticFeedback.success();
    } catch (err: any) {
      Alert.alert('Backup Failed', err?.message || 'Could not create JSON backup');
    } finally {
      setLoadingExport(false);
    }
  };

  const handleRestoreJSON = async () => {
    Alert.alert(
      'Restore Backup?',
      'Restoring from a backup will replace your current local accounts and transactions with the backup file.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Proceed & Pick File',
          style: 'destructive',
          onPress: async () => {
            try {
              setLoadingRestore(true);
              const res = await exportService.restoreBackupFromJSON();
              if (res.success) {
                hapticFeedback.success();
                Alert.alert('Success', res.message);
              }
            } catch (err: any) {
              Alert.alert('Restore Failed', err?.message || 'Invalid backup file');
            } finally {
              setLoadingRestore(false);
            }
          },
        },
      ],
    );
  };

  const handleSeedData = () => {
    Alert.alert(
      'Load Demo Data?',
      'This dev action will load realistic Pakistani demo data: Meezan, HBL, SadaPay, Easypaisa, Cash, with 45 days of transactions, budgets, and savings goals.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Load Demo Data',
          onPress: () => {
            seedDemoData();
            hapticFeedback.success();
            Alert.alert('Success', 'Demo financial data loaded successfully!');
          },
        },
      ],
    );
  };

  const handleRecalculateBalances = () => {
    transactionService.recalculateAllBalances();
    hapticFeedback.success();
    Alert.alert('Success', 'All account balances verified and recalculated from transaction logs.');
  };

  return (
    <ScreenContainer scrollable>
      {/* Title */}
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: colors.text }]}>Settings & Security</Text>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>
          Preferences, backup, and app protection
        </Text>
      </View>

      {/* Security Section */}
      <Text style={[styles.sectionHeading, { color: colors.textMuted }]}>SECURITY</Text>
      <Card style={styles.card}>
        <View style={styles.row}>
          <View style={styles.rowLeft}>
            <View style={[styles.iconCircle, { backgroundColor: '#3B82F620' }]}>
              <MaterialCommunityIcons name="fingerprint" size={22} color="#3B82F6" />
            </View>
            <View>
              <Text style={[styles.rowTitle, { color: colors.text }]}>Biometric / PIN Lock</Text>
              <Text style={[styles.rowSub, { color: colors.textMuted }]}>
                Require biometric authentication on open
              </Text>
            </View>
          </View>
          <Switch
            value={biometricsEnabled}
            onValueChange={handleBiometricsToggle}
            thumbColor={biometricsEnabled ? colors.primary : '#FFFFFF'}
            trackColor={{ false: '#94A3B840', true: `${colors.primary}80` }}
          />
        </View>
      </Card>

      {/* Appearance Section */}
      <Text style={[styles.sectionHeading, { color: colors.textMuted }]}>PREFERENCES</Text>
      <Card style={styles.card}>
        {/* Theme Mode */}
        <View style={styles.row}>
          <View style={styles.rowLeft}>
            <View style={[styles.iconCircle, { backgroundColor: '#8B5CF620' }]}>
              <MaterialCommunityIcons name="theme-light-dark" size={22} color="#8B5CF6" />
            </View>
            <View>
              <Text style={[styles.rowTitle, { color: colors.text }]}>App Theme</Text>
              <Text style={[styles.rowSub, { color: colors.textMuted }]}>
                {themeMode.charAt(0).toUpperCase() + themeMode.slice(1)}
              </Text>
            </View>
          </View>
          <View style={[styles.segmented, { backgroundColor: colors.inputBg }]}>
            {(['system', 'light', 'dark'] as ThemeMode[]).map(mode => (
              <TouchableOpacity
                key={mode}
                onPress={() => {
                  hapticFeedback.light();
                  setThemeMode(mode);
                }}
                style={[styles.segmentItem, themeMode === mode && { backgroundColor: colors.card }]}
              >
                <Text
                  style={[
                    styles.segmentItemText,
                    {
                      color: themeMode === mode ? colors.primary : colors.textMuted,
                      fontWeight: themeMode === mode ? '700' : '500',
                    },
                  ]}
                >
                  {mode === 'system' ? 'Auto' : mode.charAt(0).toUpperCase() + mode.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        {/* Currency Symbol */}
        <View style={styles.row}>
          <View style={styles.rowLeft}>
            <View style={[styles.iconCircle, { backgroundColor: '#10B98120' }]}>
              <MaterialCommunityIcons name="currency-usd" size={22} color="#10B981" />
            </View>
            <View>
              <Text style={[styles.rowTitle, { color: colors.text }]}>Currency Symbol</Text>
              <Text style={[styles.rowSub, { color: colors.textMuted }]}>
                Used across all balances & amounts
              </Text>
            </View>
          </View>
          <View style={[styles.segmented, { backgroundColor: colors.inputBg }]}>
            {(['Rs', 'PKR'] as CurrencySymbol[]).map(sym => (
              <TouchableOpacity
                key={sym}
                onPress={() => {
                  hapticFeedback.light();
                  setCurrencySymbol(sym);
                }}
                style={[
                  styles.segmentItem,
                  currencySymbol === sym && { backgroundColor: colors.card },
                ]}
              >
                <Text
                  style={[
                    styles.segmentItemText,
                    {
                      color: currencySymbol === sym ? colors.primary : colors.textMuted,
                      fontWeight: currencySymbol === sym ? '700' : '500',
                    },
                  ]}
                >
                  {sym}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        {/* Recurring Transactions Link */}
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => router.push('/recurring/' as any)}
          style={styles.row}
        >
          <View style={styles.rowLeft}>
            <View style={[styles.iconCircle, { backgroundColor: '#F59E0B20' }]}>
              <MaterialCommunityIcons name="autorenew" size={22} color="#F59E0B" />
            </View>
            <View>
              <Text style={[styles.rowTitle, { color: colors.text }]}>Recurring Rules</Text>
              <Text style={[styles.rowSub, { color: colors.textMuted }]}>
                Auto-generate monthly rent, bills, salary
              </Text>
            </View>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={22} color={colors.textMuted} />
        </TouchableOpacity>
      </Card>

      {/* Backup and Data Management */}
      <Text style={[styles.sectionHeading, { color: colors.textMuted }]}>DATA & EXPORT</Text>
      <Card style={styles.card}>
        {/* Export CSV */}
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={handleExportCSV}
          disabled={loadingExport}
          style={styles.row}
        >
          <View style={styles.rowLeft}>
            <View style={[styles.iconCircle, { backgroundColor: '#0284C720' }]}>
              <MaterialCommunityIcons name="file-delimited-outline" size={22} color="#0284C7" />
            </View>
            <View>
              <Text style={[styles.rowTitle, { color: colors.text }]}>Export CSV</Text>
              <Text style={[styles.rowSub, { color: colors.textMuted }]}>
                Spreadsheet with all transactions & dates
              </Text>
            </View>
          </View>
          {loadingExport ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <MaterialCommunityIcons name="share-variant-outline" size={20} color={colors.primary} />
          )}
        </TouchableOpacity>

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        {/* Full JSON Backup */}
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={handleExportJSON}
          disabled={loadingExport}
          style={styles.row}
        >
          <View style={styles.rowLeft}>
            <View style={[styles.iconCircle, { backgroundColor: '#10B98120' }]}>
              <MaterialCommunityIcons name="cloud-download-outline" size={22} color="#10B981" />
            </View>
            <View>
              <Text style={[styles.rowTitle, { color: colors.text }]}>Full JSON Backup</Text>
              <Text style={[styles.rowSub, { color: colors.textMuted }]}>
                Complete export of accounts, budgets & rules
              </Text>
            </View>
          </View>
          <MaterialCommunityIcons name="download" size={20} color={colors.primary} />
        </TouchableOpacity>

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        {/* Restore Backup */}
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={handleRestoreJSON}
          disabled={loadingRestore}
          style={styles.row}
        >
          <View style={styles.rowLeft}>
            <View style={[styles.iconCircle, { backgroundColor: '#EF444420' }]}>
              <MaterialCommunityIcons name="backup-restore" size={22} color="#EF4444" />
            </View>
            <View>
              <Text style={[styles.rowTitle, { color: colors.text }]}>Restore from JSON</Text>
              <Text style={[styles.rowSub, { color: colors.textMuted }]}>
                Import and recover your saved backup file
              </Text>
            </View>
          </View>
          {loadingRestore ? (
            <ActivityIndicator size="small" color={colors.expense} />
          ) : (
            <MaterialCommunityIcons name="upload" size={20} color={colors.expense} />
          )}
        </TouchableOpacity>

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        {/* Verify and Recalculate Balances */}
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={handleRecalculateBalances}
          style={styles.row}
        >
          <View style={styles.rowLeft}>
            <View style={[styles.iconCircle, { backgroundColor: '#6366F120' }]}>
              <MaterialCommunityIcons name="calculator-variant-outline" size={22} color="#6366F1" />
            </View>
            <View>
              <Text style={[styles.rowTitle, { color: colors.text }]}>Verify Balances</Text>
              <Text style={[styles.rowSub, { color: colors.textMuted }]}>
                Recalculate all balances from raw transactions
              </Text>
            </View>
          </View>
          <MaterialCommunityIcons name="check-all" size={20} color={colors.primary} />
        </TouchableOpacity>
      </Card>

      {/* Developer / Demo Section */}
      <Text style={[styles.sectionHeading, { color: colors.textMuted }]}>DEVELOPER UTILITIES</Text>
      <Card style={styles.card}>
        <TouchableOpacity activeOpacity={0.7} onPress={handleSeedData} style={styles.row}>
          <View style={styles.rowLeft}>
            <View style={[styles.iconCircle, { backgroundColor: '#F9731620' }]}>
              <MaterialCommunityIcons name="database-arrow-up-outline" size={22} color="#F97316" />
            </View>
            <View>
              <Text style={[styles.rowTitle, { color: colors.text }]}>
                Load Pakistani Demo Data
              </Text>
              <Text style={[styles.rowSub, { color: colors.textMuted }]}>
                Populates Easypaisa, JazzCash, Meezan, SadaPay & sample transactions
              </Text>
            </View>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={22} color={colors.textMuted} />
        </TouchableOpacity>
      </Card>

      <View style={styles.appFooter}>
        <Text style={[styles.footerBrand, { color: colors.primary }]}>PaisaTrack v1.0.0</Text>
        <Text style={[styles.footerPrivacy, { color: colors.textMuted }]}>
          100% Offline-First • All financial data stored securely on-device
        </Text>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    marginBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  sectionHeading: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginTop: 18,
    marginBottom: 8,
    marginLeft: 4,
  },
  card: {
    padding: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 10,
    minHeight: 52,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  rowSub: {
    fontSize: 12,
    marginTop: 2,
  },
  segmented: {
    flexDirection: 'row',
    borderRadius: 10,
    padding: 2,
  },
  segmentItem: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  segmentItemText: {
    fontSize: 12,
  },
  divider: {
    height: 1,
    marginHorizontal: 10,
  },
  appFooter: {
    alignItems: 'center',
    marginVertical: 24,
  },
  footerBrand: {
    fontSize: 14,
    fontWeight: '700',
  },
  footerPrivacy: {
    fontSize: 12,
    marginTop: 4,
    textAlign: 'center',
  },
});
