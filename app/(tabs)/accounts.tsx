import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ScreenContainer } from '../../src/components/ScreenContainer';
import { AccountCard } from '../../src/features/accounts/components/AccountCard';
import { EmptyState } from '../../src/components/EmptyState';
import { Skeleton } from '../../src/components/Skeleton';
import { accountService } from '../../src/features/accounts/accountService';
import { Account } from '../../src/db/schema';
import { useAppTheme } from '../../src/theme/useAppTheme';
import { formatPaisa } from '../../src/lib/money';
import { useSettingsStore } from '../../src/features/settings/settingsStore';
import { hapticFeedback } from '../../src/lib/haptics';

export default function AccountsScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { currencySymbol, hideBalances } = useSettingsStore();

  const [loading, setLoading] = useState(true);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [showArchived, setShowArchived] = useState(false);

  const loadData = useCallback(() => {
    try {
      const list = accountService.getAll(showArchived);
      setAccounts(list);
    } catch (err) {
      console.error('Failed to load accounts:', err);
    } finally {
      setLoading(false);
    }
  }, [showArchived]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  // Group accounts by type
  const wallets = accounts.filter(a => a.type === 'mobile_wallet');
  const banks = accounts.filter(a => a.type === 'bank');
  const cashAccounts = accounts.filter(a => a.type === 'cash');
  const others = accounts.filter(a => a.type === 'other');

  const renderSection = (
    title: string,
    icon: keyof typeof MaterialCommunityIcons.glyphMap,
    items: Account[],
  ) => {
    if (items.length === 0) return null;
    const subtotal = items.reduce((sum, a) => sum + a.currentBalance, 0);

    return (
      <View style={styles.sectionContainer}>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleRow}>
            <MaterialCommunityIcons name={icon} size={20} color={colors.primary} />
            <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
            <Text
              style={[
                styles.badgeCount,
                { backgroundColor: colors.inputBg, color: colors.textMuted },
              ]}
            >
              {items.length}
            </Text>
          </View>
          <Text style={[styles.subtotal, { color: colors.textMuted }]}>
            {formatPaisa(subtotal, { symbol: currencySymbol, hideAmount: hideBalances })}
          </Text>
        </View>

        {items.map(acc => (
          <AccountCard
            key={acc.id}
            account={acc}
            variant="full"
            onPress={() => router.push(`/account/${acc.id}` as any)}
          />
        ))}
      </View>
    );
  };

  return (
    <ScreenContainer scrollable>
      {/* Header */}
      <View style={styles.headerRow}>
        <View>
          <Text style={[styles.title, { color: colors.text }]}>Accounts & Wallets</Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>
            {accounts.length} {showArchived ? 'total' : 'active'} accounts
          </Text>
        </View>

        <View style={styles.headerActions}>
          <TouchableOpacity
            onPress={() => {
              hapticFeedback.light();
              setShowArchived(!showArchived);
            }}
            style={[
              styles.filterBtn,
              {
                backgroundColor: showArchived ? colors.primary : colors.inputBg,
                borderColor: colors.border,
              },
            ]}
          >
            <MaterialCommunityIcons
              name={showArchived ? 'archive-check' : 'archive-outline'}
              size={18}
              color={showArchived ? '#FFFFFF' : colors.textMuted}
            />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              hapticFeedback.light();
              router.push('/account/modal' as any);
            }}
            accessibilityRole="button"
            accessibilityLabel="Add new account"
            style={[styles.addBtn, { backgroundColor: colors.primary }]}
          >
            <MaterialCommunityIcons name="plus" size={20} color="#FFFFFF" />
            <Text style={styles.addBtnText}>Add</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Account Groups */}
      {loading ? (
        <View style={{ marginTop: 12 }}>
          <Skeleton height={70} borderRadius={16} style={{ marginVertical: 6 }} />
          <Skeleton height={70} borderRadius={16} style={{ marginVertical: 6 }} />
          <Skeleton height={70} borderRadius={16} style={{ marginVertical: 6 }} />
        </View>
      ) : accounts.length === 0 ? (
        <EmptyState
          icon="bank-plus"
          title="No Accounts Found"
          description="Create your first bank, wallet (Easypaisa/JazzCash), or cash account to track your money."
          actionTitle="+ Add Account"
          onAction={() => router.push('/account/modal' as any)}
        />
      ) : (
        <View style={styles.listContainer}>
          {renderSection('Mobile Wallets', 'cellphone-wireless', wallets)}
          {renderSection('Bank Accounts', 'bank', banks)}
          {renderSection('Cash in Hand', 'cash', cashAccounts)}
          {renderSection('Other Accounts', 'wallet', others)}
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '500',
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  filterBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    height: 40,
    borderRadius: 20,
    gap: 4,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  },
  sectionContainer: {
    marginBottom: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  badgeCount: {
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
    overflow: 'hidden',
  },
  subtotal: {
    fontSize: 14,
    fontWeight: '600',
  },
  listContainer: {
    paddingBottom: 24,
  },
});
