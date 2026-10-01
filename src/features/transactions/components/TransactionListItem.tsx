import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { formatPaisa } from '../../../lib/money';
import { useSettingsStore } from '../../settings/settingsStore';
import { useAppTheme } from '../../../theme/useAppTheme';

interface TransactionItemProps {
  transaction: {
    id: string;
    type: string;
    amount: number;
    fee?: number;
    note?: string | null;
    date: number;
    accountName: string;
    toAccountName?: string | null;
    categoryName: string;
    categoryColor: string;
    categoryIcon: string;
  };
  onPress: () => void;
}

export const TransactionListItem: React.FC<TransactionItemProps> = ({ transaction, onPress }) => {
  const { colors, isDark } = useAppTheme();
  const { currencySymbol, hideBalances } = useSettingsStore();

  const isIncome = transaction.type === 'income';
  const isExpense = transaction.type === 'expense';
  const isTransfer = transaction.type === 'transfer';

  const amountColor = isIncome ? colors.income : isExpense ? colors.expense : colors.transfer;

  const prefixSign = isIncome ? '+' : isExpense ? '-' : '⇄ ';

  // Date formatting
  const dateObj = new Date(transaction.date);
  const now = new Date();
  const isToday =
    dateObj.getDate() === now.getDate() &&
    dateObj.getMonth() === now.getMonth() &&
    dateObj.getFullYear() === now.getFullYear();

  const formattedDate = isToday
    ? 'Today'
    : dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={onPress}
      style={[
        styles.container,
        {
          backgroundColor: colors.card,
          borderColor: isDark ? '#1E293B' : '#F1F5F9',
        },
      ]}
    >
      <View
        style={[
          styles.iconCircle,
          {
            backgroundColor: `${transaction.categoryColor}18`,
          },
        ]}
      >
        <MaterialCommunityIcons
          name={
            (transaction.categoryIcon as keyof typeof MaterialCommunityIcons.glyphMap) || 'cash'
          }
          size={22}
          color={transaction.categoryColor}
        />
      </View>

      <View style={styles.middle}>
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
          {transaction.note?.trim() ? transaction.note : transaction.categoryName}
        </Text>
        <View style={styles.subRow}>
          {isTransfer ? (
            <Text style={[styles.accountTag, { color: colors.textMuted }]} numberOfLines={1}>
              {transaction.accountName} ➔ {transaction.toAccountName || 'Unknown'}
            </Text>
          ) : (
            <Text style={[styles.accountTag, { color: colors.textMuted }]} numberOfLines={1}>
              {transaction.accountName} • {transaction.categoryName}
            </Text>
          )}
        </View>
      </View>

      <View style={styles.right}>
        <Text style={[styles.amount, { color: amountColor }]}>
          {hideBalances
            ? '••••••'
            : `${prefixSign}${formatPaisa(transaction.amount, {
                symbol: currencySymbol,
              })}`}
        </Text>
        <Text style={[styles.date, { color: colors.textMuted }]}>{formattedDate}</Text>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 16,
    marginVertical: 4,
    borderWidth: 1,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  middle: {
    flex: 1,
    marginRight: 8,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 2,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  accountTag: {
    fontSize: 12,
  },
  right: {
    alignItems: 'flex-end',
  },
  amount: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 2,
  },
  date: {
    fontSize: 12,
  },
});
