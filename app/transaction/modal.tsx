import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ScreenContainer } from '../../src/components/ScreenContainer';
import { Input } from '../../src/components/Input';
import { Button } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { accountService } from '../../src/features/accounts/accountService';
import { categoryService } from '../../src/features/categories/categoryService';
import { transactionService } from '../../src/features/transactions/transactionService';
import { Account, Category } from '../../src/db/schema';
import { pkrToPaisa } from '../../src/lib/money';
import { useAppTheme } from '../../src/theme/useAppTheme';
import { useSettingsStore } from '../../src/features/settings/settingsStore';
import { hapticFeedback } from '../../src/lib/haptics';

export default function TransactionModal() {
  const router = useRouter();
  const params = useLocalSearchParams<{ initialType?: string; defaultAccountId?: string }>();
  const { colors } = useAppTheme();
  const { currencySymbol } = useSettingsStore();

  const [type, setType] = useState<'income' | 'expense' | 'transfer'>(
    (params.initialType as 'income' | 'expense' | 'transfer') || 'expense',
  );
  const [amountStr, setAmountStr] = useState('');
  const [feeStr, setFeeStr] = useState('');
  const [note, setNote] = useState('');
  const [tagsStr, setTagsStr] = useState('');

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [selectedToAccountId, setSelectedToAccountId] = useState<string>('');

  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');

  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const accList = accountService.getAll(false);
    setAccounts(accList);
    if (accList.length > 0) {
      const defAcc = params.defaultAccountId
        ? accList.find(a => a.id === params.defaultAccountId) || accList[0]
        : accList[0];
      setSelectedAccountId(defAcc.id);
      if (accList.length > 1) {
        setSelectedToAccountId(accList[1].id);
      }
    }

    const catList = categoryService.getAll();
    setCategories(catList);
    const initialCat = catList.find(c => c.type === (type === 'income' ? 'income' : 'expense'));
    if (initialCat) {
      setSelectedCategoryId(initialCat.id);
    }
  }, [type, params.defaultAccountId]);

  // Filter categories by type
  const availableCategories = categories.filter(c => {
    if (type === 'income') return c.type === 'income';
    return c.type === 'expense';
  });

  const handleSave = () => {
    const amountPaisa = pkrToPaisa(amountStr);
    if (amountPaisa <= 0) {
      Alert.alert('Invalid Amount', 'Please enter an amount greater than 0');
      return;
    }

    if (!selectedAccountId) {
      Alert.alert('Account Required', 'Please select an account.');
      return;
    }

    if (type === 'transfer') {
      if (!selectedToAccountId) {
        Alert.alert(
          'Destination Required',
          'Please select a destination account for the transfer.',
        );
        return;
      }
      if (selectedAccountId === selectedToAccountId) {
        Alert.alert('Invalid Transfer', 'Source and destination accounts must be different.');
        return;
      }
    }

    const feePaisa = feeStr.trim() ? pkrToPaisa(feeStr) : 0;
    const tags = tagsStr
      .split(',')
      .map(t => t.trim().toLowerCase())
      .filter(Boolean);

    try {
      setSubmitting(true);
      transactionService.create({
        type,
        amount: amountPaisa,
        accountId: selectedAccountId,
        toAccountId: type === 'transfer' ? selectedToAccountId : null,
        categoryId: selectedCategoryId || availableCategories[0]?.id || 'cat-expense-other',
        fee: feePaisa,
        note: note.trim() || null,
        date: Date.now(),
        tags,
      });

      hapticFeedback.success();
      router.back();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to save transaction');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer scrollable>
      {/* Type Selector (Expense / Income / Transfer) */}
      <View style={[styles.typeSwitcher, { backgroundColor: colors.inputBg }]}>
        {(['expense', 'income', 'transfer'] as const).map(t => {
          const isSelected = type === t;
          const label = t === 'expense' ? 'Expense' : t === 'income' ? 'Income' : 'Transfer';
          const activeBg =
            t === 'expense' ? colors.expense : t === 'income' ? colors.income : colors.transfer;

          return (
            <TouchableOpacity
              key={t}
              onPress={() => {
                hapticFeedback.light();
                setType(t);
              }}
              style={[styles.typeBtn, isSelected && { backgroundColor: activeBg }]}
            >
              <Text
                style={[
                  styles.typeBtnText,
                  {
                    color: isSelected ? '#FFFFFF' : colors.textMuted,
                    fontWeight: isSelected ? '700' : '600',
                  },
                ]}
              >
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Main Amount Input */}
      <Card style={styles.amountCard}>
        <Text style={[styles.amountLabel, { color: colors.textMuted }]}>
          AMOUNT ({currencySymbol})
        </Text>
        <View style={styles.amountInputRow}>
          <Text style={[styles.currencyPrefix, { color: colors.primary }]}>{currencySymbol}</Text>
          <Input
            value={amountStr}
            onChangeText={setAmountStr}
            placeholder="0"
            keyboardType="numeric"
            autoFocus
            style={styles.amountInput}
            containerStyle={{ marginVertical: 0 }}
          />
        </View>
      </Card>

      {/* Accounts Selection */}
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          {type === 'transfer' ? 'From Account' : 'Account'}
        </Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.accountChips}
      >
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
                styles.chip,
                {
                  backgroundColor: isSelected ? acc.color : colors.card,
                  borderColor: isSelected ? acc.color : colors.border,
                },
              ]}
            >
              <MaterialCommunityIcons
                name={(acc.icon as keyof typeof MaterialCommunityIcons.glyphMap) || 'wallet'}
                size={16}
                color={isSelected ? '#FFFFFF' : acc.color}
              />
              <Text style={[styles.chipText, { color: isSelected ? '#FFFFFF' : colors.text }]}>
                {acc.name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* If Transfer: Destination Account & Fee */}
      {type === 'transfer' && (
        <View style={{ marginTop: 12 }}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              To Account (Destination)
            </Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.accountChips}
          >
            {accounts.map(acc => {
              const isSelected = selectedToAccountId === acc.id;
              const isSource = selectedAccountId === acc.id;
              if (isSource) return null; // Don't allow transferring to the same account

              return (
                <TouchableOpacity
                  key={acc.id}
                  onPress={() => {
                    hapticFeedback.light();
                    setSelectedToAccountId(acc.id);
                  }}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: isSelected ? acc.color : colors.card,
                      borderColor: isSelected ? acc.color : colors.border,
                    },
                  ]}
                >
                  <MaterialCommunityIcons
                    name={(acc.icon as keyof typeof MaterialCommunityIcons.glyphMap) || 'wallet'}
                    size={16}
                    color={isSelected ? '#FFFFFF' : acc.color}
                  />
                  <Text style={[styles.chipText, { color: isSelected ? '#FFFFFF' : colors.text }]}>
                    {acc.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Optional Transfer Fee (e.g., 1Link or Easypaisa Fee) */}
          <Input
            label="Transfer Fee (PKR, optional)"
            placeholder="e.g. 50"
            keyboardType="numeric"
            value={feeStr}
            onChangeText={setFeeStr}
            prefix={currencySymbol}
          />
        </View>
      )}

      {/* Categories (for Income & Expense) */}
      {type !== 'transfer' && (
        <View style={{ marginTop: 12 }}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Category</Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.accountChips}
          >
            {availableCategories.map(cat => {
              const isSelected = selectedCategoryId === cat.id;
              return (
                <TouchableOpacity
                  key={cat.id}
                  onPress={() => {
                    hapticFeedback.light();
                    setSelectedCategoryId(cat.id);
                  }}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: isSelected ? cat.color : colors.card,
                      borderColor: isSelected ? cat.color : colors.border,
                    },
                  ]}
                >
                  <MaterialCommunityIcons
                    name={(cat.icon as keyof typeof MaterialCommunityIcons.glyphMap) || 'tag'}
                    size={16}
                    color={isSelected ? '#FFFFFF' : cat.color}
                  />
                  <Text style={[styles.chipText, { color: isSelected ? '#FFFFFF' : colors.text }]}>
                    {cat.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Note & Tags */}
      <Input
        label="Note / Description"
        placeholder="e.g. Nayatel bill, Savour Foods, Upwork payout"
        value={note}
        onChangeText={setNote}
      />

      <Input
        label="Tags (comma-separated, optional)"
        placeholder="e.g. personal, monthly, tech"
        value={tagsStr}
        onChangeText={setTagsStr}
      />

      {/* Submit Button */}
      <Button
        title={type === 'transfer' ? 'Execute Atomic Transfer' : 'Save Transaction'}
        onPress={handleSave}
        loading={submitting}
        size="lg"
        style={{ marginTop: 16, marginBottom: 32 }}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  typeSwitcher: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 3,
    marginBottom: 16,
  },
  typeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeBtnText: {
    fontSize: 14,
  },
  amountCard: {
    padding: 16,
    alignItems: 'center',
    marginBottom: 12,
  },
  amountLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  amountInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    justifyContent: 'center',
  },
  currencyPrefix: {
    fontSize: 28,
    fontWeight: '700',
    marginRight: 8,
  },
  amountInput: {
    fontSize: 32,
    fontWeight: '800',
    textAlign: 'center',
    minWidth: 150,
  },
  sectionHeader: {
    marginVertical: 6,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  accountChips: {
    paddingVertical: 6,
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1.5,
    gap: 6,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
