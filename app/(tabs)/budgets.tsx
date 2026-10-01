import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ScreenContainer } from '../../src/components/ScreenContainer';
import { Card } from '../../src/components/Card';
import { Badge } from '../../src/components/Badge';
import { Button } from '../../src/components/Button';
import { Skeleton } from '../../src/components/Skeleton';
import { EmptyState } from '../../src/components/EmptyState';
import { budgetService, BudgetWithProgress } from '../../src/features/budgets/budgetService';
import { goalService, GoalWithProgress } from '../../src/features/goals/goalService';
import { formatPaisa } from '../../src/lib/money';
import { useAppTheme } from '../../src/theme/useAppTheme';
import { useSettingsStore } from '../../src/features/settings/settingsStore';
import { hapticFeedback } from '../../src/lib/haptics';

export default function BudgetsScreen() {
  const router = useRouter();
  const { colors, isDark } = useAppTheme();
  const { currencySymbol, hideBalances } = useSettingsStore();

  const [activeTab, setActiveTab] = useState<'budgets' | 'goals'>('budgets');
  const [loading, setLoading] = useState(true);
  const [budgets, setBudgets] = useState<BudgetWithProgress[]>([]);
  const [goals, setGoals] = useState<GoalWithProgress[]>([]);

  const curMonth = budgetService.getCurrentMonth();

  const loadData = useCallback(() => {
    try {
      const bList = budgetService.getBudgetsForMonth(curMonth);
      const gList = goalService.getAll();
      setBudgets(bList);
      setGoals(gList);
    } catch (err) {
      console.error('Failed to load budgets/goals:', err);
    } finally {
      setLoading(false);
    }
  }, [curMonth]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  const handleAddGoalFunds = (goal: GoalWithProgress) => {
    if (typeof Alert.prompt === 'function') {
      Alert.prompt(
        'Add Savings',
        `Enter PKR to deposit toward "${goal.name}":`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Deposit',
            onPress: (val?: string) => {
              const num = parseFloat(val || '0');
              if (num > 0) {
                goalService.addFunds(goal.id, Math.round(num * 100));
                hapticFeedback.success();
                loadData();
              }
            },
          },
        ],
        'plain-text',
        '',
        'numeric',
      );
    } else {
      // Fallback quick deposit of 10,000 PKR if Alert.prompt is unavailable
      goalService.addFunds(goal.id, 1000000);
      hapticFeedback.success();
      loadData();
    }
  };

  return (
    <ScreenContainer scrollable>
      {/* Top Header */}
      <View style={styles.headerRow}>
        <View>
          <Text style={[styles.title, { color: colors.text }]}>Budgets & Goals</Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>
            Stay on track and save for your targets
          </Text>
        </View>

        <TouchableOpacity
          onPress={() => {
            hapticFeedback.light();
            if (activeTab === 'budgets') {
              router.push('/budget/modal' as any);
            } else {
              router.push('/goal/modal' as any);
            }
          }}
          accessibilityRole="button"
          accessibilityLabel="Add new budget or goal"
          style={[styles.addBtn, { backgroundColor: colors.primary }]}
        >
          <MaterialCommunityIcons name="plus" size={20} color="#FFFFFF" />
          <Text style={styles.addBtnText}>New</Text>
        </TouchableOpacity>
      </View>

      {/* Segment Switcher */}
      <View style={[styles.segmentContainer, { backgroundColor: colors.inputBg }]}>
        <TouchableOpacity
          onPress={() => {
            hapticFeedback.light();
            setActiveTab('budgets');
          }}
          style={[
            styles.segmentBtn,
            activeTab === 'budgets' && {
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
              styles.segmentText,
              {
                color: activeTab === 'budgets' ? colors.primary : colors.textMuted,
                fontWeight: activeTab === 'budgets' ? '700' : '500',
              },
            ]}
          >
            Monthly Budgets ({budgets.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => {
            hapticFeedback.light();
            setActiveTab('goals');
          }}
          style={[
            styles.segmentBtn,
            activeTab === 'goals' && {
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
              styles.segmentText,
              {
                color: activeTab === 'goals' ? colors.primary : colors.textMuted,
                fontWeight: activeTab === 'goals' ? '700' : '500',
              },
            ]}
          >
            Savings Goals ({goals.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Content based on Active Tab */}
      {activeTab === 'budgets' ? (
        <View style={styles.listContainer}>
          {loading ? (
            <View>
              <Skeleton height={100} borderRadius={18} style={{ marginVertical: 6 }} />
              <Skeleton height={100} borderRadius={18} style={{ marginVertical: 6 }} />
            </View>
          ) : budgets.length === 0 ? (
            <EmptyState
              icon="piggy-bank-outline"
              title="No Monthly Budgets"
              description="Set spending limits for Food, Fuel, Shopping or Rent to receive alerts when nearing limits."
              actionTitle="+ Set Category Budget"
              onAction={() => router.push('/budget/modal' as any)}
            />
          ) : (
            budgets.map(b => {
              const isWarning = b.progress.status === 'warning';
              const isExceeded = b.progress.status === 'exceeded';
              const barColor = isExceeded
                ? colors.expense
                : isWarning
                  ? colors.warning
                  : colors.income;

              return (
                <Card key={b.id} style={styles.itemCard}>
                  {/* Category Header */}
                  <View style={styles.itemHeader}>
                    <View style={styles.itemHeaderLeft}>
                      <View
                        style={[styles.iconCircle, { backgroundColor: `${b.categoryColor}20` }]}
                      >
                        <MaterialCommunityIcons
                          name={
                            (b.categoryIcon as keyof typeof MaterialCommunityIcons.glyphMap) ||
                            'tag'
                          }
                          size={20}
                          color={b.categoryColor}
                        />
                      </View>
                      <View>
                        <Text style={[styles.categoryTitle, { color: colors.text }]}>
                          {b.categoryName}
                        </Text>
                        <Text style={[styles.budgetLimitText, { color: colors.textMuted }]}>
                          Limit:{' '}
                          {formatPaisa(b.amount, {
                            symbol: currencySymbol,
                            hideAmount: hideBalances,
                          })}
                        </Text>
                      </View>
                    </View>

                    {/* Warning / Status Badge */}
                    {isExceeded ? (
                      <Badge
                        label="Exceeded 100%"
                        backgroundColor="#EF444425"
                        textColor="#EF4444"
                        size="sm"
                      />
                    ) : isWarning ? (
                      <Badge
                        label="Warning 80%"
                        backgroundColor="#F59E0B25"
                        textColor="#D97706"
                        size="sm"
                      />
                    ) : (
                      <Badge
                        label="On Track"
                        backgroundColor="#10B98125"
                        textColor="#059669"
                        size="sm"
                      />
                    )}
                  </View>

                  {/* Progress Bar */}
                  <View
                    style={[
                      styles.progressBarTrack,
                      { backgroundColor: isDark ? '#1E293B' : '#E2E8F0' },
                    ]}
                  >
                    <View
                      style={[
                        styles.progressBarFill,
                        {
                          width: `${Math.min(100, b.progress.percent)}%`,
                          backgroundColor: barColor,
                        },
                      ]}
                    />
                  </View>

                  {/* Spent vs Remaining Info */}
                  <View style={styles.budgetFooter}>
                    <Text style={[styles.footerText, { color: colors.text }]}>
                      Spent:{' '}
                      {formatPaisa(b.spentPaisa, {
                        symbol: currencySymbol,
                        hideAmount: hideBalances,
                      })}{' '}
                      ({b.progress.percent}%)
                    </Text>
                    <Text
                      style={[
                        styles.footerText,
                        {
                          color: b.progress.remainingPaisa >= 0 ? colors.income : colors.expense,
                          fontWeight: '700',
                        },
                      ]}
                    >
                      {b.progress.remainingPaisa >= 0 ? 'Remaining: ' : 'Over by: '}
                      {formatPaisa(Math.abs(b.progress.remainingPaisa), {
                        symbol: currencySymbol,
                        hideAmount: hideBalances,
                      })}
                    </Text>
                  </View>
                </Card>
              );
            })
          )}
        </View>
      ) : (
        /* Goals Tab */
        <View style={styles.listContainer}>
          {loading ? (
            <View>
              <Skeleton height={120} borderRadius={18} style={{ marginVertical: 6 }} />
              <Skeleton height={120} borderRadius={18} style={{ marginVertical: 6 }} />
            </View>
          ) : goals.length === 0 ? (
            <EmptyState
              icon="flag-outline"
              title="No Savings Goals Yet"
              description="Set targets for Umrah, gadgets, home, or emergency funds with custom deadlines."
              actionTitle="+ Create Savings Goal"
              onAction={() => router.push('/goal/modal' as any)}
            />
          ) : (
            goals.map(goal => {
              const targetDateStr = new Date(goal.targetDate).toLocaleDateString('en-PK', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              });

              return (
                <Card key={goal.id} style={styles.itemCard}>
                  <View style={styles.itemHeader}>
                    <View style={styles.itemHeaderLeft}>
                      <View style={[styles.iconCircle, { backgroundColor: `${goal.color}20` }]}>
                        <MaterialCommunityIcons
                          name={
                            (goal.icon as keyof typeof MaterialCommunityIcons.glyphMap) || 'flag'
                          }
                          size={20}
                          color={goal.color}
                        />
                      </View>
                      <View>
                        <Text style={[styles.categoryTitle, { color: colors.text }]}>
                          {goal.name}
                        </Text>
                        <Text style={[styles.budgetLimitText, { color: colors.textMuted }]}>
                          Target: {targetDateStr} ({goal.progress.daysRemaining} days left)
                        </Text>
                      </View>
                    </View>

                    {goal.isCompleted ? (
                      <Badge
                        label="Completed!"
                        backgroundColor="#10B98125"
                        textColor="#059669"
                        size="sm"
                      />
                    ) : (
                      <Badge
                        label={`${goal.progress.percent}%`}
                        backgroundColor={`${goal.color}20`}
                        textColor={goal.color}
                        size="sm"
                      />
                    )}
                  </View>

                  {/* Progress Bar */}
                  <View
                    style={[
                      styles.progressBarTrack,
                      { backgroundColor: isDark ? '#1E293B' : '#E2E8F0' },
                    ]}
                  >
                    <View
                      style={[
                        styles.progressBarFill,
                        {
                          width: `${Math.min(100, goal.progress.percent)}%`,
                          backgroundColor: goal.color,
                        },
                      ]}
                    />
                  </View>

                  <View style={styles.goalFooter}>
                    <View>
                      <Text style={[styles.savedAmount, { color: colors.text }]}>
                        {formatPaisa(goal.currentAmount, {
                          symbol: currencySymbol,
                          hideAmount: hideBalances,
                        })}
                        <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: '500' }}>
                          {' '}
                          of{' '}
                          {formatPaisa(goal.targetAmount, {
                            symbol: currencySymbol,
                            hideAmount: hideBalances,
                          })}
                        </Text>
                      </Text>
                    </View>

                    <Button
                      title="+ Save Money"
                      onPress={() => handleAddGoalFunds(goal)}
                      variant="outline"
                      size="sm"
                    />
                  </View>
                </Card>
              );
            })
          )}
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
    marginBottom: 14,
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
  segmentContainer: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 3,
    marginBottom: 16,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    fontSize: 13,
  },
  listContainer: {
    paddingBottom: 24,
  },
  itemCard: {
    padding: 16,
    marginVertical: 6,
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  itemHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  categoryTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  budgetLimitText: {
    fontSize: 12,
    marginTop: 2,
  },
  progressBarTrack: {
    height: 10,
    borderRadius: 5,
    overflow: 'hidden',
    marginBottom: 10,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 5,
  },
  budgetFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  footerText: {
    fontSize: 12,
    fontWeight: '600',
  },
  goalFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  savedAmount: {
    fontSize: 15,
    fontWeight: '700',
  },
});
