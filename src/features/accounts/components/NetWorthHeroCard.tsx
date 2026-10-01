import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { formatPaisa } from '../../../lib/money';
import { useSettingsStore } from '../../settings/settingsStore';
import { useAppTheme } from '../../../theme/useAppTheme';
import { hapticFeedback } from '../../../lib/haptics';

interface NetWorthHeroCardProps {
  netWorthPaisa: number;
  onAddIncome: () => void;
  onAddExpense: () => void;
  onTransfer: () => void;
}

export const NetWorthHeroCard: React.FC<NetWorthHeroCardProps> = ({
  netWorthPaisa,
  onAddIncome,
  onAddExpense,
  onTransfer,
}) => {
  const { isDark } = useAppTheme();
  const { currencySymbol, hideBalances, toggleHideBalances } = useSettingsStore();

  const handleToggle = () => {
    hapticFeedback.light();
    toggleHideBalances();
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: isDark ? '#0F1E29' : '#0F766E',
          borderColor: isDark ? '#1E3A4C' : '#115E59',
        },
      ]}
    >
      {/* Header with Title and Eye Toggle */}
      <View style={styles.topRow}>
        <View style={styles.titleWithIcon}>
          <MaterialCommunityIcons name="wallet-outline" size={18} color="#99F6E4" />
          <Text style={styles.label}>TOTAL NET WORTH</Text>
        </View>
        <TouchableOpacity
          onPress={handleToggle}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          accessibilityRole="button"
          accessibilityLabel="Toggle balance visibility"
          style={styles.eyeButton}
        >
          <MaterialCommunityIcons
            name={hideBalances ? 'eye-off-outline' : 'eye-outline'}
            size={22}
            color="#CCFBF1"
          />
        </TouchableOpacity>
      </View>

      {/* Main Net Worth Amount */}
      <Text style={styles.amount}>
        {formatPaisa(netWorthPaisa, {
          symbol: currencySymbol,
          hideAmount: hideBalances,
        })}
      </Text>

      {/* Quick Action Buttons */}
      <View style={styles.actionsRow}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => {
            hapticFeedback.light();
            onAddIncome();
          }}
          style={styles.actionBtn}
        >
          <View style={[styles.actionIconCircle, { backgroundColor: '#10B98130' }]}>
            <MaterialCommunityIcons name="plus" size={20} color="#34D399" />
          </View>
          <Text style={styles.actionText}>Income</Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => {
            hapticFeedback.light();
            onAddExpense();
          }}
          style={styles.actionBtn}
        >
          <View style={[styles.actionIconCircle, { backgroundColor: '#EF444430' }]}>
            <MaterialCommunityIcons name="minus" size={20} color="#F87171" />
          </View>
          <Text style={styles.actionText}>Expense</Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => {
            hapticFeedback.light();
            onTransfer();
          }}
          style={styles.actionBtn}
        >
          <View style={[styles.actionIconCircle, { backgroundColor: '#38BDF830' }]}>
            <MaterialCommunityIcons name="swap-horizontal" size={20} color="#38BDF8" />
          </View>
          <Text style={styles.actionText}>Transfer</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 24,
    padding: 20,
    marginVertical: 12,
    borderWidth: 1,
    shadowColor: '#0F766E',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 6,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  titleWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#99F6E4',
    letterSpacing: 0.8,
  },
  eyeButton: {
    padding: 4,
  },
  amount: {
    fontSize: 32,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.5,
    marginVertical: 8,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 14,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#FFFFFF18',
  },
  actionBtn: {
    alignItems: 'center',
    gap: 6,
  },
  actionIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#E6FFFA',
  },
});
