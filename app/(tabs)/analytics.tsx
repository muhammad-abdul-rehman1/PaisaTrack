import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  useWindowDimensions,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LineChart, PieChart, BarChart } from 'react-native-gifted-charts';
import { ScreenContainer } from '../../src/components/ScreenContainer';
import { Card } from '../../src/components/Card';
import { Skeleton } from '../../src/components/Skeleton';
import { EmptyState } from '../../src/components/EmptyState';
import {
  analyticsService,
  TimeRange,
  ChartDataPoint,
  BarGroupDataPoint,
  DonutDataPoint,
} from '../../src/features/analytics/analyticsService';
import { CategorySpendItem, KPIStats } from '../../src/features/analytics/analyticsEngine';
import { accountService } from '../../src/features/accounts/accountService';
import { Account } from '../../src/db/schema';
import { formatPaisa } from '../../src/lib/money';
import { useAppTheme } from '../../src/theme/useAppTheme';
import { useSettingsStore } from '../../src/features/settings/settingsStore';
import { hapticFeedback } from '../../src/lib/haptics';

const RANGES: TimeRange[] = ['1W', '1M', '3M', '1Y', 'ALL'];

export default function AnalyticsScreen() {
  const { width } = useWindowDimensions();
  const { colors } = useAppTheme();
  const { currencySymbol, hideBalances } = useSettingsStore();

  const [loading, setLoading] = useState(true);
  const [selectedRange, setSelectedRange] = useState<TimeRange>('1M');
  const [selectedAccountId, setSelectedAccountId] = useState<string | undefined>(undefined);
  const [accounts, setAccounts] = useState<Account[]>([]);

  // Analytics states
  const [netWorthPoints, setNetWorthPoints] = useState<ChartDataPoint[]>([]);
  const [balanceDonut, setBalanceDonut] = useState<DonutDataPoint[]>([]);
  const [monthlyBars, setMonthlyBars] = useState<BarGroupDataPoint[]>([]);
  const [categorySpend, setCategorySpend] = useState<{
    ranked: CategorySpendItem[];
    totalPaisa: number;
    donutData: DonutDataPoint[];
  }>({ ranked: [], totalPaisa: 0, donutData: [] });
  const [kpis, setKpis] = useState<KPIStats>({
    totalIncomePaisa: 0,
    totalExpensePaisa: 0,
    savingsRate: 0,
    averageDailySpendPaisa: 0,
    biggestTransactionPaisa: 0,
    momExpenseChangePercent: 0,
  });

  const chartWidth = Math.max(260, width - 64);

  const loadAnalytics = useCallback(() => {
    try {
      const accs = accountService.getAll(false);
      setAccounts(accs);

      const nw = analyticsService.getNetWorthOverTime(selectedRange, selectedAccountId);
      const dist = analyticsService.getBalanceDistribution();
      const monthly = analyticsService.getMonthlyIncomeVsExpense(selectedAccountId);
      const cat = analyticsService.getCategorySpend(selectedRange, selectedAccountId);
      const stats = analyticsService.getKPIStats(selectedRange, selectedAccountId);

      setNetWorthPoints(nw);
      setBalanceDonut(dist);
      setMonthlyBars(monthly.barData);
      setCategorySpend(cat);
      setKpis(stats);
    } catch (err) {
      console.error('Failed to load analytics:', err);
    } finally {
      setLoading(false);
    }
  }, [selectedRange, selectedAccountId]);

  useFocusEffect(
    useCallback(() => {
      loadAnalytics();
    }, [loadAnalytics]),
  );

  return (
    <ScreenContainer scrollable>
      {/* Title */}
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: colors.text }]}>Financial Analytics</Text>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>
          Insights across your Pakistani accounts
        </Text>
      </View>

      {/* Time Range Filter Pills */}
      <View style={[styles.rangeRow, { backgroundColor: colors.inputBg }]}>
        {RANGES.map(range => {
          const isSelected = selectedRange === range;
          return (
            <TouchableOpacity
              key={range}
              onPress={() => {
                hapticFeedback.light();
                setSelectedRange(range);
              }}
              style={[
                styles.rangePill,
                isSelected && {
                  backgroundColor: colors.card,
                  shadowColor: '#000',
                  shadowOpacity: 0.08,
                  shadowRadius: 4,
                  elevation: 2,
                },
              ]}
            >
              <Text
                style={[
                  styles.rangeText,
                  {
                    color: isSelected ? colors.primary : colors.textMuted,
                    fontWeight: isSelected ? '700' : '500',
                  },
                ]}
              >
                {range}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Account Selector Filter */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.accountFilterScroll}
      >
        <TouchableOpacity
          onPress={() => {
            hapticFeedback.light();
            setSelectedAccountId(undefined);
          }}
          style={[
            styles.accountChip,
            {
              backgroundColor: !selectedAccountId ? colors.primary : colors.card,
              borderColor: colors.border,
            },
          ]}
        >
          <Text
            style={[
              styles.accountChipText,
              { color: !selectedAccountId ? '#FFFFFF' : colors.text },
            ]}
          >
            All Accounts
          </Text>
        </TouchableOpacity>

        {accounts.map(acc => {
          const isSelected = selectedAccountId === acc.id;
          return (
            <TouchableOpacity
              key={acc.id}
              onPress={() => {
                hapticFeedback.light();
                setSelectedAccountId(acc.id);
              }}
              style={[
                styles.accountChip,
                {
                  backgroundColor: isSelected ? colors.primary : colors.card,
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={[styles.dot, { backgroundColor: acc.color }]} />
              <Text
                style={[styles.accountChipText, { color: isSelected ? '#FFFFFF' : colors.text }]}
              >
                {acc.name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Top KPI Cards Grid */}
      {loading ? (
        <View style={styles.kpiGrid}>
          <Skeleton height={80} width="48%" borderRadius={16} />
          <Skeleton height={80} width="48%" borderRadius={16} />
          <Skeleton height={80} width="48%" borderRadius={16} />
          <Skeleton height={80} width="48%" borderRadius={16} />
        </View>
      ) : (
        <View style={styles.kpiGrid}>
          {/* Savings Rate */}
          <Card style={styles.kpiCard}>
            <View style={styles.kpiHeader}>
              <MaterialCommunityIcons name="piggy-bank" size={18} color={colors.primary} />
              <Text style={[styles.kpiLabel, { color: colors.textMuted }]}>Savings Rate</Text>
            </View>
            <Text style={[styles.kpiValue, { color: colors.income }]}>{kpis.savingsRate}%</Text>
            <Text style={[styles.kpiSub, { color: colors.textMuted }]}>of total income</Text>
          </Card>

          {/* Average Daily Spend */}
          <Card style={styles.kpiCard}>
            <View style={styles.kpiHeader}>
              <MaterialCommunityIcons name="calendar-clock" size={18} color="#F59E0B" />
              <Text style={[styles.kpiLabel, { color: colors.textMuted }]}>Daily Spend</Text>
            </View>
            <Text style={[styles.kpiValue, { color: colors.text }]}>
              {formatPaisa(kpis.averageDailySpendPaisa, {
                symbol: currencySymbol,
                hideAmount: hideBalances,
              })}
            </Text>
            <Text style={[styles.kpiSub, { color: colors.textMuted }]}>daily average</Text>
          </Card>

          {/* Biggest Transaction */}
          <Card style={styles.kpiCard}>
            <View style={styles.kpiHeader}>
              <MaterialCommunityIcons name="arrow-up-bold-box" size={18} color="#8B5CF6" />
              <Text style={[styles.kpiLabel, { color: colors.textMuted }]}>Peak Txn</Text>
            </View>
            <Text style={[styles.kpiValue, { color: colors.text }]}>
              {formatPaisa(kpis.biggestTransactionPaisa, {
                symbol: currencySymbol,
                hideAmount: hideBalances,
              })}
            </Text>
            <Text style={[styles.kpiSub, { color: colors.textMuted }]}>largest recorded</Text>
          </Card>

          {/* Month over Month Change */}
          <Card style={styles.kpiCard}>
            <View style={styles.kpiHeader}>
              <MaterialCommunityIcons
                name={kpis.momExpenseChangePercent > 0 ? 'trending-up' : 'trending-down'}
                size={18}
                color={kpis.momExpenseChangePercent > 0 ? colors.expense : colors.income}
              />
              <Text style={[styles.kpiLabel, { color: colors.textMuted }]}>MoM Spend</Text>
            </View>
            <Text
              style={[
                styles.kpiValue,
                { color: kpis.momExpenseChangePercent > 0 ? colors.expense : colors.income },
              ]}
            >
              {kpis.momExpenseChangePercent > 0 ? '+' : ''}
              {kpis.momExpenseChangePercent}%
            </Text>
            <Text style={[styles.kpiSub, { color: colors.textMuted }]}>vs last month</Text>
          </Card>
        </View>
      )}

      {/* 1. Net Worth Over Time Chart */}
      <Card style={styles.chartCard}>
        <View style={styles.chartTitleRow}>
          <Text style={[styles.chartTitle, { color: colors.text }]}>Net Worth Trajectory</Text>
          <Text style={[styles.chartRangeBadge, { color: colors.primary }]}>{selectedRange}</Text>
        </View>
        <Text style={[styles.chartSub, { color: colors.textMuted }]}>
          Derived dynamically from transaction history
        </Text>

        {loading ? (
          <Skeleton height={180} borderRadius={16} style={{ marginTop: 12 }} />
        ) : netWorthPoints.length < 2 ? (
          <EmptyState
            icon="chart-line"
            title="Not Enough Data"
            description="Record more transactions to see your balance timeline."
          />
        ) : (
          <View style={styles.chartWrapper}>
            <LineChart
              data={netWorthPoints}
              width={chartWidth}
              height={180}
              color={colors.primary}
              thickness={3}
              startFillColor={`${colors.primary}40`}
              endFillColor={`${colors.primary}05`}
              startOpacity={0.7}
              endOpacity={0.1}
              areaChart
              curved
              isAnimated
              noOfSections={4}
              yAxisTextStyle={{ color: colors.textMuted, fontSize: 10 }}
              xAxisLabelTextStyle={{ color: colors.textMuted, fontSize: 10 }}
              dataPointsColor={colors.primary}
              dataPointsRadius={4}
              hideRules
            />
          </View>
        )}
      </Card>

      {/* 2. Monthly Income vs Expense Grouped Bar Chart */}
      <Card style={styles.chartCard}>
        <View style={styles.chartTitleRow}>
          <Text style={[styles.chartTitle, { color: colors.text }]}>Monthly Cash Flow</Text>
          <View style={styles.legendRow}>
            <View style={[styles.legendDot, { backgroundColor: '#10B981' }]} />
            <Text style={[styles.legendLabel, { color: colors.textMuted }]}>Income</Text>
            <View style={[styles.legendDot, { backgroundColor: '#EF4444', marginLeft: 8 }]} />
            <Text style={[styles.legendLabel, { color: colors.textMuted }]}>Expense</Text>
          </View>
        </View>

        {loading ? (
          <Skeleton height={180} borderRadius={16} style={{ marginTop: 12 }} />
        ) : monthlyBars.length === 0 ? (
          <EmptyState
            icon="chart-bar"
            title="No Monthly Records"
            description="Monthly income and expense bars will appear as you record transactions."
          />
        ) : (
          <View style={styles.chartWrapper}>
            <BarChart
              data={monthlyBars}
              width={chartWidth}
              height={180}
              barWidth={16}
              spacing={16}
              roundedTop
              roundedBottom
              hideRules
              yAxisTextStyle={{ color: colors.textMuted, fontSize: 10 }}
              xAxisLabelTextStyle={{ color: colors.textMuted, fontSize: 10 }}
              isAnimated
            />
          </View>
        )}
      </Card>

      {/* 3. Balance Distribution Across Accounts (Donut Chart) */}
      {!selectedAccountId && (
        <Card style={styles.chartCard}>
          <Text style={[styles.chartTitle, { color: colors.text }]}>Balance Distribution</Text>
          <Text style={[styles.chartSub, { color: colors.textMuted }]}>
            How your money is allocated across bank accounts & wallets
          </Text>

          {loading ? (
            <Skeleton height={180} borderRadius={16} style={{ marginTop: 12 }} />
          ) : balanceDonut.length === 0 ? (
            <EmptyState
              icon="chart-donut"
              title="No Active Balances"
              description="Add positive balance to your accounts to view asset distribution."
            />
          ) : (
            <View style={styles.pieContainer}>
              <PieChart
                data={balanceDonut}
                donut
                radius={80}
                innerRadius={50}
                centerLabelComponent={() => (
                  <View style={{ alignItems: 'center' }}>
                    <Text style={{ fontSize: 12, color: colors.textMuted, fontWeight: '600' }}>
                      Allocated
                    </Text>
                  </View>
                )}
              />
              <View style={styles.donutLegends}>
                {balanceDonut.map((item, idx) => (
                  <View key={idx} style={styles.donutLegendRow}>
                    <View style={[styles.legendDot, { backgroundColor: item.color }]} />
                    <Text
                      style={[styles.donutLegendText, { color: colors.text }]}
                      numberOfLines={1}
                    >
                      {item.name}
                    </Text>
                    <Text style={[styles.donutLegendPct, { color: colors.textMuted }]}>
                      {item.text}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}
        </Card>
      )}

      {/* 4. Spending by Category (Donut + Ranked List) */}
      <Card style={styles.chartCard}>
        <View style={styles.chartTitleRow}>
          <Text style={[styles.chartTitle, { color: colors.text }]}>Spending by Category</Text>
          <Text style={[styles.chartRangeBadge, { color: colors.expense }]}>
            Total:{' '}
            {formatPaisa(categorySpend.totalPaisa, {
              symbol: currencySymbol,
              hideAmount: hideBalances,
            })}
          </Text>
        </View>

        {loading ? (
          <Skeleton height={180} borderRadius={16} style={{ marginTop: 12 }} />
        ) : categorySpend.ranked.length === 0 ? (
          <EmptyState
            icon="tag-outline"
            title="No Expenses in Period"
            description="Expenses recorded in this time range will be categorized here."
          />
        ) : (
          <View>
            <View style={styles.pieContainer}>
              <PieChart
                data={categorySpend.donutData}
                donut
                radius={80}
                innerRadius={50}
                centerLabelComponent={() => (
                  <View style={{ alignItems: 'center' }}>
                    <Text style={{ fontSize: 11, color: colors.textMuted, fontWeight: '600' }}>
                      Expenses
                    </Text>
                  </View>
                )}
              />
            </View>

            {/* Ranked List */}
            <View style={styles.rankedList}>
              {categorySpend.ranked.map((cat, index) => (
                <View key={cat.categoryId} style={styles.rankedRow}>
                  <View style={styles.rankedLeft}>
                    <View
                      style={[styles.catIconCircle, { backgroundColor: `${cat.categoryColor}20` }]}
                    >
                      <MaterialCommunityIcons
                        name={
                          (cat.categoryIcon as keyof typeof MaterialCommunityIcons.glyphMap) ||
                          'tag'
                        }
                        size={18}
                        color={cat.categoryColor}
                      />
                    </View>
                    <View>
                      <Text style={[styles.rankedName, { color: colors.text }]}>
                        {cat.categoryName}
                      </Text>
                      <Text style={[styles.rankedPct, { color: colors.textMuted }]}>
                        {cat.percentage}% of spending
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.rankedAmount, { color: colors.text }]}>
                    {formatPaisa(cat.totalPaisa, {
                      symbol: currencySymbol,
                      hideAmount: hideBalances,
                    })}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    marginBottom: 12,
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
  rangeRow: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 3,
    marginBottom: 12,
  },
  rangePill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rangeText: {
    fontSize: 12,
  },
  accountFilterScroll: {
    paddingBottom: 10,
    gap: 8,
  },
  accountChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
  },
  accountChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  kpiCard: {
    width: '48%',
    padding: 12,
  },
  kpiHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  kpiValue: {
    fontSize: 18,
    fontWeight: '800',
    marginVertical: 2,
  },
  kpiSub: {
    fontSize: 11,
  },
  chartCard: {
    padding: 16,
    marginVertical: 8,
  },
  chartTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  chartTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  chartRangeBadge: {
    fontSize: 12,
    fontWeight: '700',
  },
  chartSub: {
    fontSize: 12,
    marginTop: 2,
    marginBottom: 12,
  },
  chartWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 8,
    overflow: 'hidden',
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 4,
  },
  legendLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  pieContainer: {
    alignItems: 'center',
    marginVertical: 12,
  },
  donutLegends: {
    width: '100%',
    marginTop: 16,
    gap: 8,
  },
  donutLegendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  donutLegendText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 8,
  },
  donutLegendPct: {
    fontSize: 13,
    fontWeight: '700',
  },
  rankedList: {
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#FFFFFF10',
    paddingTop: 8,
  },
  rankedRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  rankedLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  catIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  rankedName: {
    fontSize: 14,
    fontWeight: '600',
  },
  rankedPct: {
    fontSize: 11,
    marginTop: 1,
  },
  rankedAmount: {
    fontSize: 14,
    fontWeight: '700',
  },
});
