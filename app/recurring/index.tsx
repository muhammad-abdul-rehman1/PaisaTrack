import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Switch, Alert } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ScreenContainer } from '../../src/components/ScreenContainer';
import { Card } from '../../src/components/Card';
import { Button } from '../../src/components/Button';
import { Skeleton } from '../../src/components/Skeleton';
import { EmptyState } from '../../src/components/EmptyState';
import {
  recurringService,
  RecurringRuleWithDetails,
} from '../../src/features/recurring/recurringService';
import { formatPaisa } from '../../src/lib/money';
import { useAppTheme } from '../../src/theme/useAppTheme';
import { useSettingsStore } from '../../src/features/settings/settingsStore';
import { hapticFeedback } from '../../src/lib/haptics';

export default function RecurringScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { currencySymbol } = useSettingsStore();

  const [rules, setRules] = useState<RecurringRuleWithDetails[]>([]);
  const [loading, setLoading] = useState(true);

  const loadRules = useCallback(() => {
    try {
      const list = recurringService.getAll();
      setRules(list);
    } catch (err) {
      console.error('Failed to load recurring rules:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadRules();
    }, [loadRules]),
  );

  const handleToggleActive = (id: string, currentStatus: number) => {
    recurringService.toggleActive(id, !currentStatus);
    hapticFeedback.light();
    loadRules();
  };

  const handleDelete = (id: string) => {
    Alert.alert('Delete Rule?', 'This recurring rule will be removed.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          recurringService.delete(id);
          hapticFeedback.success();
          loadRules();
        },
      },
    ]);
  };

  const handleProcessDueNow = () => {
    const count = recurringService.processDueRules();
    hapticFeedback.success();
    Alert.alert(
      'Rules Processed',
      count > 0
        ? `Successfully auto-generated ${count} transaction(s)!`
        : 'All recurring rules are currently up-to-date.',
    );
    loadRules();
  };

  return (
    <ScreenContainer scrollable>
      {/* Header with Process Due and New Rule button */}
      <View style={styles.topActions}>
        <Button
          title="Process Due Now"
          onPress={handleProcessDueNow}
          variant="outline"
          size="sm"
          icon={<MaterialCommunityIcons name="lightning-bolt" size={16} color={colors.primary} />}
        />
        <Button
          title="+ New Rule"
          onPress={() => router.push('/recurring/modal' as any)}
          variant="primary"
          size="sm"
        />
      </View>

      {loading ? (
        <View style={{ marginTop: 12 }}>
          <Skeleton height={90} borderRadius={16} style={{ marginVertical: 6 }} />
          <Skeleton height={90} borderRadius={16} style={{ marginVertical: 6 }} />
        </View>
      ) : rules.length === 0 ? (
        <EmptyState
          icon="autorenew"
          title="No Recurring Rules"
          description="Set up automatic rules for monthly bills, rent, or salary to auto-generate transactions on due dates."
          actionTitle="+ Create Recurring Rule"
          onAction={() => router.push('/recurring/modal' as any)}
        />
      ) : (
        <View style={styles.list}>
          {rules.map(rule => {
            const nextDateStr = new Date(rule.nextRunDate).toLocaleDateString('en-PK', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            });

            const isIncome = rule.type === 'income';
            const amountColor = isIncome ? colors.income : colors.expense;

            return (
              <Card key={rule.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={styles.cardHeaderLeft}>
                    <View
                      style={[styles.iconCircle, { backgroundColor: `${rule.categoryColor}20` }]}
                    >
                      <MaterialCommunityIcons
                        name="autorenew"
                        size={20}
                        color={rule.categoryColor}
                      />
                    </View>
                    <View>
                      <Text style={[styles.title, { color: colors.text }]}>
                        {rule.note || rule.categoryName}
                      </Text>
                      <Text style={[styles.sub, { color: colors.textMuted }]}>
                        {rule.accountName} • {rule.frequency.toUpperCase()}
                      </Text>
                    </View>
                  </View>

                  <Switch
                    value={Boolean(rule.isActive)}
                    onValueChange={() => handleToggleActive(rule.id, rule.isActive)}
                    thumbColor={rule.isActive ? colors.primary : '#FFFFFF'}
                    trackColor={{ false: '#94A3B840', true: `${colors.primary}80` }}
                  />
                </View>

                <View style={[styles.divider, { backgroundColor: colors.border }]} />

                <View style={styles.footerRow}>
                  <View>
                    <Text style={[styles.amount, { color: amountColor }]}>
                      {formatPaisa(rule.amount, { symbol: currencySymbol })}
                    </Text>
                    <Text style={[styles.nextRun, { color: colors.textMuted }]}>
                      Next run: {nextDateStr}
                    </Text>
                  </View>

                  <TouchableOpacity onPress={() => handleDelete(rule.id)} style={styles.deleteBtn}>
                    <MaterialCommunityIcons
                      name="trash-can-outline"
                      size={20}
                      color={colors.expense}
                    />
                  </TouchableOpacity>
                </View>
              </Card>
            );
          })}
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  list: {
    paddingBottom: 24,
  },
  card: {
    padding: 14,
    marginVertical: 6,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardHeaderLeft: {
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
  title: {
    fontSize: 15,
    fontWeight: '700',
  },
  sub: {
    fontSize: 12,
    marginTop: 2,
  },
  divider: {
    height: 1,
    marginVertical: 8,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  amount: {
    fontSize: 16,
    fontWeight: '700',
  },
  nextRun: {
    fontSize: 11,
    marginTop: 2,
  },
  deleteBtn: {
    padding: 6,
  },
});
