import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Account } from '../../../db/schema';
import { formatPaisa } from '../../../lib/money';
import { useSettingsStore } from '../../settings/settingsStore';
import { useAppTheme } from '../../../theme/useAppTheme';
import { PROVIDER_PRESETS } from '../../../theme/tokens';
import { Badge } from '../../../components/Badge';

interface AccountCardProps {
  account: Account;
  onPress: () => void;
  variant?: 'compact' | 'full';
}

export const AccountCard: React.FC<AccountCardProps> = ({
  account,
  onPress,
  variant = 'compact',
}) => {
  const { colors, isDark } = useAppTheme();
  const { currencySymbol, hideBalances } = useSettingsStore();

  const preset = PROVIDER_PRESETS[account.provider] || PROVIDER_PRESETS.custom;

  if (variant === 'compact') {
    return (
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={onPress}
        style={[
          styles.compactCard,
          {
            backgroundColor: colors.card,
            borderColor: isDark ? '#1E293B' : '#E2E8F0',
          },
        ]}
      >
        <View style={styles.compactHeader}>
          <View style={[styles.iconCircle, { backgroundColor: account.color }]}>
            <MaterialCommunityIcons
              name={(account.icon as keyof typeof MaterialCommunityIcons.glyphMap) || 'wallet'}
              size={18}
              color="#FFFFFF"
            />
          </View>
          <Badge
            label={preset.name}
            backgroundColor={preset.badgeBg}
            textColor={preset.badgeText}
            size="sm"
          />
        </View>

        <Text style={[styles.accountName, { color: colors.text }]} numberOfLines={1}>
          {account.name}
        </Text>

        <Text style={[styles.balance, { color: colors.text }]}>
          {formatPaisa(account.currentBalance, {
            symbol: currencySymbol,
            hideAmount: hideBalances,
          })}
        </Text>
      </TouchableOpacity>
    );
  }

  // Full variant for Accounts tab
  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      style={[
        styles.fullCard,
        {
          backgroundColor: colors.card,
          borderColor: isDark ? '#1E293B' : '#E2E8F0',
        },
      ]}
    >
      <View style={styles.fullRow}>
        <View style={[styles.fullIconCircle, { backgroundColor: account.color }]}>
          <MaterialCommunityIcons
            name={(account.icon as keyof typeof MaterialCommunityIcons.glyphMap) || 'wallet'}
            size={24}
            color="#FFFFFF"
          />
        </View>

        <View style={styles.fullDetails}>
          <View style={styles.nameRow}>
            <Text style={[styles.fullName, { color: colors.text }]} numberOfLines={1}>
              {account.name}
            </Text>
            {account.isArchived ? (
              <Badge label="Archived" backgroundColor="#94A3B820" textColor="#94A3B8" size="sm" />
            ) : null}
          </View>
          <Text style={[styles.fullSubtitle, { color: colors.textMuted }]}>
            {preset.name} • {account.type.replace('_', ' ')}
          </Text>
        </View>

        <View style={styles.fullBalanceContainer}>
          <Text style={[styles.fullBalance, { color: colors.text }]}>
            {formatPaisa(account.currentBalance, {
              symbol: currencySymbol,
              hideAmount: hideBalances,
            })}
          </Text>
          <MaterialCommunityIcons
            name="chevron-right"
            size={20}
            color={colors.textMuted}
            style={styles.chevron}
          />
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  compactCard: {
    width: 175,
    borderRadius: 18,
    padding: 14,
    marginRight: 12,
    borderWidth: 1,
    justifyContent: 'space-between',
    minHeight: 124,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  compactHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountName: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  balance: {
    fontSize: 16,
    fontWeight: '700',
  },
  fullCard: {
    borderRadius: 16,
    padding: 14,
    marginVertical: 6,
    borderWidth: 1,
  },
  fullRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  fullIconCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  fullDetails: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  fullName: {
    fontSize: 16,
    fontWeight: '600',
  },
  fullSubtitle: {
    fontSize: 13,
    marginTop: 2,
    textTransform: 'capitalize',
  },
  fullBalanceContainer: {
    alignItems: 'flex-end',
    flexDirection: 'row',
  },
  fullBalance: {
    fontSize: 16,
    fontWeight: '700',
  },
  chevron: {
    marginLeft: 4,
  },
});
