import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, useWindowDimensions } from 'react-native';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LineChart } from 'react-native-gifted-charts';
import { ScreenContainer } from '../../src/components/ScreenContainer';
import { Card } from '../../src/components/Card';
import { Badge } from '../../src/components/Badge';
import { Button } from '../../src/components/Button';
import { Skeleton } from '../../src/components/Skeleton';
import { EmptyState } from '../../src/components/EmptyState';
import { TransactionListItem } from '../../src/features/transactions/components/TransactionListItem';
import { accountService } from '../../src/features/accounts/accountService';
import { transactionService } from '../../src/features/transactions/transactionService';
import { analyticsService, ChartDataPoint } from '../../src/features/analytics/analyticsService';
import { Account, Transaction } from '../../src/db/schema';
import { formatPaisa } from '../../src/lib/money';
import { PROVIDER_PRESETS } from '../../src/theme/tokens';
import { useAppTheme } from '../../src/theme/useAppTheme';
import { useSettingsStore } from '../../src/features/settings/settingsStore';
import { hapticFeedback } from '../../src/lib/haptics';

type EnrichedTransaction = Transaction & {
  accountName: string;
  toAccountName?: string;
  categoryName: string;
  categoryColor: string;
  categoryIcon: string;
};

export default function AccountDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width } = useWindowDimensions();
  const { colors } = useAppTheme();
  const { currencySymbol, hideBalances } = useSettingsStore();

  const [account, setAccount] = useState<Account | null>(null);
  const [transactions, setTransactions] = useState<EnrichedTransaction[]>([]);
  const [totalTransactions, setTotalTransactions] = useState(0);
  const [chartPoints, setChartPoints] = useState<ChartDataPoint[]>([]);
  const [loading, setLoading] = useState(true);

  const chartWidth = Math.max(260, width - 64);

  const loadAccountData = useCallback(() => {
    if (!id) return;
    try {
      const acc = accountService.getById(id);
      setAccount(acc);

      const txns = transactionService.getAll({
        accountId: id,
        limit: 50,
      });
      setTransactions(txns);
      setTotalTransactions(transactionService.count({ accountId: id }));

      const points = analyticsService.getNetWorthOverTime('1M', id);
      setChartPoints(points);
    } catch (err) {
      console.error('Failed to load account:', err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      loadAccountData();
    }, [loadAccountData]),
  );

  const handleToggleArchive = () => {
    if (!account) return;
    const willArchive = !account.isArchived;
    accountService.archive(account.id, willArchive);
    hapticFeedback.light();
    loadAccountData();
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account?',
      `Are you sure you want to delete ${account?.name}? All its transaction history will also be permanently deleted.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            if (account) {
              accountService.delete(account.id);
              hapticFeedback.success();
              router.back();
            }
          },
        },
      ],
    );
  };

  if (loading) {
    return (
      <ScreenContainer scrollable>
        <Skeleton height={180} borderRadius={20} style={{ marginVertical: 12 }} />
        <Skeleton height={200} borderRadius={20} style={{ marginVertical: 12 }} />
      </ScreenContainer>
    );
  }

  if (!account) {
    return (
      <ScreenContainer>
        <Text style={{ color: colors.text, textAlign: 'center', marginTop: 40 }}>
          Account not found
        </Text>
      </ScreenContainer>
    );
  }

  const preset = PROVIDER_PRESETS[account.provider] || PROVIDER_PRESETS.custom;

  return (
    <ScreenContainer scrollable>
      {/* Account Balance Hero Card */}
      <Card
        style={[
          styles.heroCard,
          {
            backgroundColor: colors.card,
            borderColor: account.color,
            borderWidth: 1.5,
          },
        ]}
      >
        <View style={styles.heroTop}>
          <View style={[styles.iconCircle, { backgroundColor: account.color }]}>
            <MaterialCommunityIcons
              name={(account.icon as keyof typeof MaterialCommunityIcons.glyphMap) || 'wallet'}
              size={28}
              color="#FFFFFF"
            />
          </View>
          <View style={styles.badgeGroup}>
            <Badge
              label={preset.name}
              backgroundColor={preset.badgeBg}
              textColor={preset.badgeText}
              size="sm"
            />
            {account.isArchived ? (
              <Badge label="Archived" backgroundColor="#94A3B830" textColor="#94A3B8" size="sm" />
            ) : null}
          </View>
        </View>

        <Text style={[styles.accountName, { color: colors.text }]}>{account.name}</Text>
        <Text style={[styles.balanceLabel, { color: colors.textMuted }]}>CURRENT BALANCE</Text>
        <Text style={[styles.balanceAmount, { color: colors.text }]}>
          {formatPaisa(account.currentBalance, {
            symbol: currencySymbol,
            hideAmount: hideBalances,
          })}
        </Text>

        {/* Action Buttons */}
        <View style={styles.actionButtonsRow}>
          <Button
            title="+ Transaction"
            onPress={() =>
              router.push({
                pathname: '/transaction/modal',
                params: { defaultAccountId: account.id },
              } as any)
            }
            variant="primary"
            size="sm"
            style={{ flex: 1, marginRight: 8 }}
          />

          <Button
            title="Edit"
            onPress={() =>
              router.push({
                pathname: '/account/modal',
                params: { id: account.id },
              } as any)
            }
            variant="secondary"
            size="sm"
            style={{ paddingHorizontal: 16 }}
          />

          <TouchableOpacity
            onPress={handleToggleArchive}
            style={[styles.archiveBtn, { backgroundColor: colors.inputBg }]}
          >
            <MaterialCommunityIcons
              name={account.isArchived ? 'archive-arrow-up-outline' : 'archive-arrow-down-outline'}
              size={20}
              color={colors.textMuted}
            />
          </TouchableOpacity>
        </View>
      </Card>

      {/* Balance Over Time Line Chart */}
      <Card style={styles.chartCard}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Balance Trajectory (30 Days)
        </Text>
        <Text style={[styles.chartSub, { color: colors.textMuted }]}>
          Historical balance progression
        </Text>

        {chartPoints.length < 2 ? (
          <EmptyState
            icon="chart-line"
            title="No Balance History"
            description="Balance points will appear as you record transactions."
          />
        ) : (
          <View style={styles.chartWrapper}>
            <LineChart
              data={chartPoints}
              width={chartWidth}
              height={160}
              color={account.color}
              thickness={3}
              startFillColor={`${account.color}40`}
              endFillColor={`${account.color}05`}
              startOpacity={0.6}
              endOpacity={0.05}
              areaChart
              curved
              isAnimated
              noOfSections={3}
              yAxisTextStyle={{ color: colors.textMuted, fontSize: 10 }}
              xAxisLabelTextStyle={{ color: colors.textMuted, fontSize: 10 }}
              dataPointsColor={account.color}
              dataPointsRadius={4}
              hideRules
            />
          </View>
        )}
      </Card>

      {/* Transaction History for this Account */}
      <View style={styles.historyHeader}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Account History</Text>
        {totalTransactions > 0 ? (
          <View style={styles.historyHeaderRight}>
            <Text style={[styles.countBadge, { color: colors.textMuted }]}>
              {transactions.length} of {totalTransactions}
            </Text>
            <TouchableOpacity
              onPress={() => {
                hapticFeedback.light();
                router.push({
                  pathname: '/transactions',
                  params: { accountId: account.id },
                } as any);
              }}
              accessibilityRole="button"
              accessibilityLabel="View all account transactions"
              style={styles.viewAllButton}
            >
              <Text style={[styles.viewAllText, { color: colors.primary }]}>View All</Text>
              <MaterialCommunityIcons name="chevron-right" size={18} color={colors.primary} />
            </TouchableOpacity>
          </View>
        ) : null}
      </View>

      {transactions.length === 0 ? (
        <EmptyState
          icon="receipt-text-outline"
          title="No Transactions"
          description="Transactions involving this account will be listed here."
          actionTitle="+ Add Transaction"
          onAction={() =>
            router.push({
              pathname: '/transaction/modal',
              params: { defaultAccountId: account.id },
            } as any)
          }
        />
      ) : (
        <View style={{ paddingBottom: 24 }}>
          {transactions.map(t => (
            <TransactionListItem
              key={t.id}
              transaction={t}
              onPress={() => router.push(`/transaction/${t.id}` as any)}
            />
          ))}
        </View>
      )}

      {/* Delete Account */}
      <Button
        title="Delete Account"
        onPress={handleDeleteAccount}
        variant="ghost"
        textStyle={{ color: colors.expense }}
        style={{ marginBottom: 32 }}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    padding: 20,
    marginVertical: 10,
  },
  heroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeGroup: {
    flexDirection: 'row',
    gap: 6,
  },
  accountName: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 4,
  },
  balanceLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  balanceAmount: {
    fontSize: 30,
    fontWeight: '800',
    marginVertical: 6,
  },
  actionButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
  },
  archiveBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  chartCard: {
    padding: 16,
    marginVertical: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  chartSub: {
    fontSize: 12,
    marginTop: 2,
    marginBottom: 10,
  },
  chartWrapper: {
    alignItems: 'center',
    marginVertical: 6,
    overflow: 'hidden',
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  countBadge: {
    fontSize: 12,
  },
  historyHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  viewAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 10,
  },
  viewAllText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
