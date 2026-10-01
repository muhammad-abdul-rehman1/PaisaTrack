import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ScreenContainer } from '../../src/components/ScreenContainer';
import { Card } from '../../src/components/Card';
import { Badge } from '../../src/components/Badge';
import { Button } from '../../src/components/Button';
import { Skeleton } from '../../src/components/Skeleton';
import { transactionService } from '../../src/features/transactions/transactionService';
import { formatPaisa } from '../../src/lib/money';
import { useAppTheme } from '../../src/theme/useAppTheme';
import { useSettingsStore } from '../../src/features/settings/settingsStore';
import { hapticFeedback } from '../../src/lib/haptics';

export default function TransactionDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();
  const { currencySymbol, hideBalances } = useSettingsStore();

  const [transaction, setTransaction] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (id) {
      const txn = transactionService.getById(id);
      setTransaction(txn);
      setLoading(false);
    }
  }, [id]);

  const handleDelete = () => {
    Alert.alert(
      'Delete Transaction?',
      'This will remove the transaction and automatically revert account balances.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            if (id) {
              transactionService.delete(id);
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
        <Skeleton height={200} borderRadius={20} style={{ marginVertical: 16 }} />
      </ScreenContainer>
    );
  }

  if (!transaction) {
    return (
      <ScreenContainer>
        <Text style={{ color: colors.text, textAlign: 'center', marginTop: 40 }}>
          Transaction not found
        </Text>
      </ScreenContainer>
    );
  }

  const isIncome = transaction.type === 'income';
  const isExpense = transaction.type === 'expense';
  const isTransfer = transaction.type === 'transfer';

  const amountColor = isIncome ? colors.income : isExpense ? colors.expense : colors.transfer;
  const prefixSign = isIncome ? '+' : isExpense ? '-' : '⇄ ';
  const dateStr = new Date(transaction.date).toLocaleString('en-PK', {
    dateStyle: 'full',
    timeStyle: 'short',
  });

  return (
    <ScreenContainer scrollable>
      {/* Top Amount Hero Card */}
      <Card style={styles.heroCard}>
        <View style={[styles.iconCircle, { backgroundColor: `${transaction.categoryColor}25` }]}>
          <MaterialCommunityIcons
            name={transaction.categoryIcon || 'cash'}
            size={36}
            color={transaction.categoryColor}
          />
        </View>

        <Text style={[styles.amount, { color: amountColor }]}>
          {hideBalances
            ? '••••••'
            : `${prefixSign}${formatPaisa(transaction.amount, { symbol: currencySymbol })}`}
        </Text>

        <Badge
          label={transaction.type.toUpperCase()}
          backgroundColor={isIncome ? '#10B98120' : isExpense ? '#EF444420' : '#3B82F620'}
          textColor={amountColor}
          size="md"
        />

        {transaction.note ? (
          <Text style={[styles.noteText, { color: colors.text }]}>{`"${transaction.note}"`}</Text>
        ) : null}
      </Card>

      {/* Details List */}
      <Card style={styles.detailsCard}>
        <View style={styles.detailRow}>
          <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Category</Text>
          <Text style={[styles.detailValue, { color: colors.text }]}>
            {transaction.categoryName}
          </Text>
        </View>

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        <View style={styles.detailRow}>
          <Text style={[styles.detailLabel, { color: colors.textMuted }]}>
            {isTransfer ? 'From Account' : 'Account'}
          </Text>
          <Text style={[styles.detailValue, { color: colors.text }]}>
            {transaction.accountName}
          </Text>
        </View>

        {isTransfer && transaction.toAccountName ? (
          <>
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.textMuted }]}>To Account</Text>
              <Text style={[styles.detailValue, { color: colors.text }]}>
                {transaction.toAccountName}
              </Text>
            </View>
          </>
        ) : null}

        {transaction.fee > 0 ? (
          <>
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Transfer Fee</Text>
              <Text style={[styles.detailValue, { color: colors.expense }]}>
                {formatPaisa(transaction.fee, { symbol: currencySymbol })}
              </Text>
            </View>
          </>
        ) : null}

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        <View style={styles.detailRow}>
          <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Date & Time</Text>
          <Text style={[styles.detailValue, { color: colors.text }]}>{dateStr}</Text>
        </View>
      </Card>

      {/* Delete Action */}
      <Button
        title="Delete Transaction"
        onPress={handleDelete}
        variant="danger"
        size="lg"
        style={{ marginTop: 24, marginBottom: 32 }}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    alignItems: 'center',
    paddingVertical: 28,
    marginVertical: 12,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  amount: {
    fontSize: 32,
    fontWeight: '800',
    marginBottom: 8,
  },
  noteText: {
    fontSize: 15,
    fontStyle: 'italic',
    marginTop: 12,
    textAlign: 'center',
    paddingHorizontal: 16,
  },
  detailsCard: {
    padding: 16,
    marginVertical: 8,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
  detailLabel: {
    fontSize: 14,
  },
  detailValue: {
    fontSize: 15,
    fontWeight: '600',
  },
  divider: {
    height: 1,
  },
});
