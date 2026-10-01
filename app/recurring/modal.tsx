import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ScreenContainer } from '../../src/components/ScreenContainer';
import { Input } from '../../src/components/Input';
import { Button } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { accountService } from '../../src/features/accounts/accountService';
import { categoryService } from '../../src/features/categories/categoryService';
import { recurringService } from '../../src/features/recurring/recurringService';
import { Account, Category } from '../../src/db/schema';
import { pkrToPaisa } from '../../src/lib/money';
import { useAppTheme } from '../../src/theme/useAppTheme';
import { useSettingsStore } from '../../src/features/settings/settingsStore';
import { hapticFeedback } from '../../src/lib/haptics';

export default function RecurringModal() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { currencySymbol } = useSettingsStore();

  const [type, setType] = useState<'income' | 'expense' | 'transfer'>('expense');
  const [amountStr, setAmountStr] = useState('');
  const [frequency, setFrequency] = useState<'daily' | 'weekly' | 'monthly' | 'yearly'>('monthly');
  const [note, setNote] = useState('');

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');

  useEffect(() => {
    const accList = accountService.getAll(false);
    setAccounts(accList);
    if (accList.length > 0) {
      setSelectedAccountId(accList[0].id);
    }

    const catList = categoryService.getAll();
    setCategories(catList);
    const initialCat = catList.find(c => c.type === (type === 'income' ? 'income' : 'expense'));
    if (initialCat) {
      setSelectedCategoryId(initialCat.id);
    }
  }, [type]);

  const availableCategories = categories.filter(c => {
    if (type === 'income') return c.type === 'income';
    return c.type === 'expense';
  });

  const handleSave = () => {
    const paisa = pkrToPaisa(amountStr);
    if (paisa <= 0) {
      Alert.alert('Invalid Amount', 'Please specify an amount greater than 0.');
      return;
    }

    if (!selectedAccountId) {
      Alert.alert('Account Required', 'Please select an account.');
      return;
    }

    try {
      recurringService.create({
        type,
        amount: paisa,
        accountId: selectedAccountId,
        categoryId: selectedCategoryId || availableCategories[0]?.id || 'cat-expense-other',
        frequency,
        startDate: Date.now(),
        note: note.trim() || null,
      });

      hapticFeedback.success();
      router.back();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to save recurring rule');
    }
  };

  return (
    <ScreenContainer scrollable>
      <Text style={[styles.title, { color: colors.text }]}>New Recurring Rule</Text>
      <Text style={[styles.subtitle, { color: colors.textMuted }]}>
        Automatically generates on scheduled intervals
      </Text>

      {/* Type Switcher */}
      <View style={[styles.typeSwitcher, { backgroundColor: colors.inputBg }]}>
        {(['expense', 'income'] as const).map(t => {
          const isSelected = type === t;
          const activeBg = t === 'expense' ? colors.expense : colors.income;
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
                {t === 'expense' ? 'Recurring Expense' : 'Recurring Income'}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Amount Card */}
      <Card style={styles.card}>
        <Input
          label="Recurring Amount"
          value={amountStr}
          onChangeText={setAmountStr}
          keyboardType="numeric"
          placeholder="0"
          prefix={currencySymbol}
          autoFocus
        />

        <Input
          label="Description / Purpose"
          value={note}
          onChangeText={setNote}
          placeholder="e.g. Monthly House Rent, Fiber Internet, Salary"
        />

        {/* Frequency selector */}
        <Text style={[styles.label, { color: colors.textMuted }]}>Frequency</Text>
        <View style={[styles.frequencyRow, { backgroundColor: colors.inputBg }]}>
          {(['daily', 'weekly', 'monthly', 'yearly'] as const).map(f => {
            const isSelected = frequency === f;
            return (
              <TouchableOpacity
                key={f}
                onPress={() => {
                  hapticFeedback.light();
                  setFrequency(f);
                }}
                style={[styles.frequencyPill, isSelected && { backgroundColor: colors.card }]}
              >
                <Text
                  style={[
                    styles.frequencyText,
                    {
                      color: isSelected ? colors.primary : colors.textMuted,
                      fontWeight: isSelected ? '700' : '500',
                    },
                  ]}
                >
                  {f.charAt(0).toUpperCase() + f.slice(1)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </Card>

      {/* Account Picker */}
      <Text style={[styles.sectionHeading, { color: colors.text }]}>Target Account</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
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

      {/* Category Picker */}
      <Text style={[styles.sectionHeading, { color: colors.text }]}>Category</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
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

      <Button
        title="Create Recurring Rule"
        onPress={handleSave}
        size="lg"
        style={{ marginTop: 24, marginBottom: 32 }}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 13,
    marginTop: 2,
    marginBottom: 16,
  },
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
    fontSize: 13,
  },
  card: {
    padding: 16,
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
    marginTop: 8,
    marginBottom: 6,
  },
  frequencyRow: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 3,
    marginTop: 4,
  },
  frequencyPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frequencyText: {
    fontSize: 12,
  },
  sectionHeading: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 8,
  },
  chips: {
    paddingVertical: 6,
    gap: 8,
    marginBottom: 12,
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
