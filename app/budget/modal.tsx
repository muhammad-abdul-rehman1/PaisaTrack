import React, { useState, useEffect } from 'react';
import { Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ScreenContainer } from '../../src/components/ScreenContainer';
import { Input } from '../../src/components/Input';
import { Button } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { categoryService } from '../../src/features/categories/categoryService';
import { budgetService } from '../../src/features/budgets/budgetService';
import { Category } from '../../src/db/schema';
import { pkrToPaisa, paisaToPkr } from '../../src/lib/money';
import { useAppTheme } from '../../src/theme/useAppTheme';
import { useSettingsStore } from '../../src/features/settings/settingsStore';
import { hapticFeedback } from '../../src/lib/haptics';

export default function BudgetModal() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; categoryId?: string; amount?: string }>();
  const { colors } = useAppTheme();
  const { currencySymbol } = useSettingsStore();

  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCatId, setSelectedCatId] = useState<string>('');
  const [amountStr, setAmountStr] = useState('');

  const curMonth = budgetService.getCurrentMonth();

  useEffect(() => {
    const list = categoryService.getAll('expense');
    setCategories(list);
    if (params.categoryId) {
      setSelectedCatId(params.categoryId);
    } else if (list.length > 0) {
      setSelectedCatId(list[0].id);
    }

    if (params.amount) {
      const parsedPkr = paisaToPkr(parseInt(params.amount, 10));
      setAmountStr(String(parsedPkr));
    }
  }, [params.categoryId, params.amount]);

  const handleSave = () => {
    const paisa = pkrToPaisa(amountStr);
    if (paisa <= 0) {
      Alert.alert('Invalid Amount', 'Please specify a monthly budget limit greater than 0.');
      return;
    }

    if (!selectedCatId) {
      Alert.alert('Required', 'Please select an expense category.');
      return;
    }

    try {
      budgetService.upsert(selectedCatId, paisa, curMonth);
      hapticFeedback.success();
      router.back();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to save budget');
    }
  };

  const handleDelete = () => {
    if (params.id) {
      budgetService.delete(params.id);
      hapticFeedback.success();
      router.back();
    }
  };

  return (
    <ScreenContainer scrollable>
      <Text style={[styles.title, { color: colors.text }]}>Monthly Budget Limit</Text>
      <Text style={[styles.subtitle, { color: colors.textMuted }]}>
        Set threshold for {curMonth}
      </Text>

      {/* Amount Card */}
      <Card style={styles.card}>
        <Input
          label="Budget Limit (PKR)"
          value={amountStr}
          onChangeText={setAmountStr}
          keyboardType="numeric"
          placeholder="e.g. 35000"
          prefix={currencySymbol}
          autoFocus
        />
      </Card>

      {/* Category Picker */}
      <Text style={[styles.sectionHeading, { color: colors.text }]}>Select Expense Category</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.catChips}
      >
        {categories.map(cat => {
          const isSelected = selectedCatId === cat.id;
          return (
            <TouchableOpacity
              key={cat.id}
              onPress={() => {
                hapticFeedback.light();
                setSelectedCatId(cat.id);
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

      {/* Save Button */}
      <Button
        title="Set Budget"
        onPress={handleSave}
        size="lg"
        style={{ marginTop: 24, marginBottom: 12 }}
      />

      {params.id ? (
        <Button title="Remove Budget" onPress={handleDelete} variant="danger" size="md" />
      ) : null}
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
  card: {
    padding: 16,
    marginBottom: 16,
  },
  sectionHeading: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 8,
  },
  catChips: {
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
