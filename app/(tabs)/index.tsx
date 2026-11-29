import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ScreenContainer } from '../../src/components/ScreenContainer';
import { NetWorthHeroCard } from '../../src/features/accounts/components/NetWorthHeroCard';
import { AccountCard } from '../../src/features/accounts/components/AccountCard';
import { TransactionListItem } from '../../src/features/transactions/components/TransactionListItem';
import { EmptyState } from '../../src/components/EmptyState';
import { Skeleton } from '../../src/components/Skeleton';
import { accountService } from '../../src/features/accounts/accountService';
import { transactionService } from '../../src/features/transactions/transactionService';
import { Account, Transaction } from '../../src/db/schema';
import { useAppTheme } from '../../src/theme/useAppTheme';
import { hapticFeedback } from '../../src/lib/haptics';

type EnrichedTransaction = Transaction & {
  accountName: string;
  toAccountName?: string;
  categoryName: string;
  categoryColor: string;
  categoryIcon: string;
};

export default function DashboardScreen() {
  const router = useRouter();
  const { colors, isDark } = useAppTheme();

  const [loading, setLoading] = useState(true);
  const [netWorthPaisa, setNetWorthPaisa] = useState(0);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [recentTransactions, setRecentTransactions] = useState<EnrichedTransaction[]>([]);
  const [totalTransactions, setTotalTransactions] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');

  const loadData = useCallback(() => {
    try {
      const activeAccounts = accountService.getAll(false);
      const nw = accountService.getTotalNetWorth();
      const txns = transactionService.getAll({
        limit: 15,
        search: searchQuery,
      });
      const total = transactionService.count({ search: searchQuery });

      setAccounts(activeAccounts);
      setNetWorthPaisa(nw);
      setRecentTransactions(txns);
      setTotalTransactions(total);
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    } finally {
      setLoading(false);
    }
  }, [searchQuery]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  return (
    <ScreenContainer scrollable>
      {/* Top Greeting Header */}
      <View style={styles.headerRow}>
        <View>
          <Text style={[styles.appName, { color: colors.primary }]}>PaisaTrack</Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>
            Personal Finance & Accounts
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => {
            hapticFeedback.light();
            router.push('/transaction/modal' as any);
          }}
          accessibilityRole="button"
          accessibilityLabel="Add transaction"
          style={[styles.quickAddHeaderBtn, { backgroundColor: colors.primary }]}
        >
          <MaterialCommunityIcons name="plus" size={22} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {/* Hero Net Worth Card */}
      {loading ? (
        <Skeleton height={180} borderRadius={24} style={{ marginVertical: 12 }} />
      ) : (
        <NetWorthHeroCard
          netWorthPaisa={netWorthPaisa}
          onAddIncome={() =>
            router.push({
              pathname: '/transaction/modal',
              params: { initialType: 'income' },
            } as any)
          }
          onAddExpense={() =>
            router.push({
              pathname: '/transaction/modal',
              params: { initialType: 'expense' },
            } as any)
          }
          onTransfer={() =>
            router.push({
              pathname: '/transaction/modal',
              params: { initialType: 'transfer' },
            } as any)
          }
        />
      )}

      {/* Horizontal Accounts List */}
      <View style={styles.sectionHeaderRow}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>My Accounts</Text>
        <TouchableOpacity
          onPress={() => router.push('/(tabs)/accounts')}
          accessibilityRole="button"
          accessibilityLabel="View all accounts"
        >
          <Text style={[styles.seeAllText, { color: colors.primary }]}>
            View All ({accounts.length})
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.horizontalSkeletonRow}>
          <Skeleton width={160} height={110} borderRadius={18} style={{ marginRight: 12 }} />
          <Skeleton width={160} height={110} borderRadius={18} />
        </View>
      ) : accounts.length === 0 ? (
        <EmptyState
          icon="bank-plus"
          title="No Accounts Yet"
          description="Add your first bank account or wallet (Easypaisa, JazzCash, Meezan, SadaPay...)"
          actionTitle="+ Add Account"
          onAction={() => router.push('/account/modal' as any)}
        />
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.horizontalAccountsList}
        >
          {accounts.map(acc => (
            <AccountCard
              key={acc.id}
              account={acc}
              variant="compact"
              onPress={() => router.push(`/account/${acc.id}` as any)}
            />
          ))}

          {/* Add Account shortcut card */}
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => {
              hapticFeedback.light();
              router.push('/account/modal' as any);
            }}
            style={[
              styles.addAccountCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={[styles.addIconCircle, { backgroundColor: colors.inputBg }]}>
              <MaterialCommunityIcons name="plus" size={24} color={colors.primary} />
            </View>
            <Text style={[styles.addAccountText, { color: colors.text }]}>Add Account</Text>
          </TouchableOpacity>
        </ScrollView>
      )}

      {/* Recent Transactions Section */}
      <View style={[styles.sectionHeaderRow, { marginTop: 24 }]}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Recent Activity</Text>
        {totalTransactions > 0 ? (
          <View style={styles.sectionHeaderRight}>
            <Text style={[styles.countBadge, { color: colors.textMuted }]}>
              {recentTransactions.length} of {totalTransactions}
            </Text>
            <TouchableOpacity
              onPress={() => {
                hapticFeedback.light();
                router.push({
                  pathname: '/transactions',
                  params: searchQuery ? { search: searchQuery } : {},
                } as any);
              }}
              accessibilityRole="button"
              accessibilityLabel="View all transactions"
              style={styles.viewAllButton}
            >
              <Text style={[styles.seeAllText, { color: colors.primary }]}>View All</Text>
              <MaterialCommunityIcons name="chevron-right" size={18} color={colors.primary} />
            </TouchableOpacity>
          </View>
        ) : null}
      </View>

      {/* Quick Search Bar */}
      <View
        style={[
          styles.searchBar,
          {
            backgroundColor: colors.inputBg,
            borderColor: isDark ? '#1E293B' : '#E2E8F0',
          },
        ]}
      >
        <MaterialCommunityIcons name="magnify" size={20} color={colors.textMuted} />
        <TextInput
          placeholder="Search by note, category or account..."
          placeholderTextColor={colors.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
          style={[styles.searchInput, { color: colors.text }]}
        />
        {searchQuery ? (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <MaterialCommunityIcons name="close-circle" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Transactions List */}
      {loading ? (
        <View>
          <Skeleton height={60} borderRadius={16} style={{ marginVertical: 4 }} />
          <Skeleton height={60} borderRadius={16} style={{ marginVertical: 4 }} />
          <Skeleton height={60} borderRadius={16} style={{ marginVertical: 4 }} />
        </View>
      ) : recentTransactions.length === 0 ? (
        <EmptyState
          icon="receipt-text-outline"
          title={searchQuery ? 'No matching transactions' : 'No transactions recorded'}
          description={
            searchQuery
              ? 'Try a different search keyword'
              : 'Tap "+ Income" or "- Expense" to record your first transaction.'
          }
          actionTitle={searchQuery ? undefined : '+ Record Transaction'}
          onAction={searchQuery ? undefined : () => router.push('/transaction/modal' as any)}
        />
      ) : (
        <View style={styles.transactionsContainer}>
          {recentTransactions.map(txn => (
            <TransactionListItem
              key={txn.id}
              transaction={txn}
              onPress={() => router.push(`/transaction/${txn.id}` as any)}
            />
          ))}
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
    marginBottom: 6,
  },
  appName: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '500',
  },
  quickAddHeaderBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 18,
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  seeAllText: {
    fontSize: 13,
    fontWeight: '600',
  },
  sectionHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  viewAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 10,
  },
  countBadge: {
    fontSize: 12,
  },
  horizontalAccountsList: {
    paddingVertical: 4,
  },
  horizontalSkeletonRow: {
    flexDirection: 'row',
    marginVertical: 8,
  },
  addAccountCard: {
    width: 140,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 124,
  },
  addIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  addAccountText: {
    fontSize: 13,
    fontWeight: '600',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 44,
    marginBottom: 10,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 14,
  },
  transactionsContainer: {
    paddingBottom: 20,
  },
});
