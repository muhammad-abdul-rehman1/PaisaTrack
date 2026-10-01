import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ScreenContainer } from '../../src/components/ScreenContainer';
import { Input } from '../../src/components/Input';
import { Button } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { goalService } from '../../src/features/goals/goalService';
import { pkrToPaisa } from '../../src/lib/money';
import { useAppTheme } from '../../src/theme/useAppTheme';
import { useSettingsStore } from '../../src/features/settings/settingsStore';
import { hapticFeedback } from '../../src/lib/haptics';

const ICONS = ['flag', 'airplane', 'laptop', 'shield-check', 'home', 'car', 'ring', 'gift'];
const COLORS = ['#10B981', '#3B82F6', '#8B5CF6', '#EC4899', '#F59E0B', '#06B6D4'];

export default function GoalModal() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { currencySymbol } = useSettingsStore();

  const [name, setName] = useState('');
  const [targetAmountStr, setTargetAmountStr] = useState('');
  const [initialAmountStr, setInitialAmountStr] = useState('0');
  const [targetMonths, setTargetMonths] = useState(6);
  const [selectedIcon, setSelectedIcon] = useState('flag');
  const [selectedColor, setSelectedColor] = useState('#10B981');

  const handleSave = () => {
    if (!name.trim()) {
      Alert.alert('Required', 'Please enter a goal name.');
      return;
    }

    const targetPaisa = pkrToPaisa(targetAmountStr);
    if (targetPaisa <= 0) {
      Alert.alert('Invalid Target', 'Please specify a target amount greater than 0.');
      return;
    }

    const initialPaisa = pkrToPaisa(initialAmountStr);
    const targetDate = Date.now() + targetMonths * 30 * 24 * 3600 * 1000;

    try {
      goalService.create(
        name.trim(),
        targetPaisa,
        initialPaisa,
        targetDate,
        selectedColor,
        selectedIcon,
      );
      hapticFeedback.success();
      router.back();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to create goal');
    }
  };

  return (
    <ScreenContainer scrollable>
      <Text style={[styles.title, { color: colors.text }]}>New Savings Goal</Text>
      <Text style={[styles.subtitle, { color: colors.textMuted }]}>
        Track progress toward your aspirations
      </Text>

      <Card style={styles.card}>
        <Input
          label="Goal Name"
          value={name}
          onChangeText={setName}
          placeholder="e.g. Umrah Fund, MacBook M3, Emergency Fund"
          autoFocus
        />

        <Input
          label="Target Amount (PKR)"
          value={targetAmountStr}
          onChangeText={setTargetAmountStr}
          keyboardType="numeric"
          prefix={currencySymbol}
          placeholder="e.g. 450000"
        />

        <Input
          label="Initial Saved Amount (PKR, optional)"
          value={initialAmountStr}
          onChangeText={setInitialAmountStr}
          keyboardType="numeric"
          prefix={currencySymbol}
          placeholder="0"
        />

        {/* Target Timeline Picker */}
        <Text style={[styles.label, { color: colors.textMuted }]}>Target Timeline</Text>
        <View style={[styles.durationRow, { backgroundColor: colors.inputBg }]}>
          {[1, 3, 6, 12, 24].map(m => {
            const isSelected = targetMonths === m;
            return (
              <TouchableOpacity
                key={m}
                onPress={() => {
                  hapticFeedback.light();
                  setTargetMonths(m);
                }}
                style={[styles.durationPill, isSelected && { backgroundColor: colors.card }]}
              >
                <Text
                  style={[
                    styles.durationText,
                    {
                      color: isSelected ? colors.primary : colors.textMuted,
                      fontWeight: isSelected ? '700' : '500',
                    },
                  ]}
                >
                  {m < 12 ? `${m}m` : `${m / 12}y`}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </Card>

      {/* Icon & Color Customization */}
      <Text style={[styles.sectionHeading, { color: colors.text }]}>Choose Icon</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.horizontalIcons}
      >
        {ICONS.map(ic => {
          const isSelected = selectedIcon === ic;
          return (
            <TouchableOpacity
              key={ic}
              onPress={() => {
                hapticFeedback.light();
                setSelectedIcon(ic);
              }}
              style={[
                styles.iconBtn,
                {
                  backgroundColor: isSelected ? selectedColor : colors.card,
                  borderColor: isSelected ? selectedColor : colors.border,
                },
              ]}
            >
              <MaterialCommunityIcons
                name={ic as any}
                size={22}
                color={isSelected ? '#FFFFFF' : colors.text}
              />
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <Text style={[styles.sectionHeading, { color: colors.text }]}>Choose Accent Color</Text>
      <View style={styles.colorRow}>
        {COLORS.map(c => {
          const isSelected = selectedColor === c;
          return (
            <TouchableOpacity
              key={c}
              onPress={() => {
                hapticFeedback.light();
                setSelectedColor(c);
              }}
              style={[
                styles.colorCircle,
                { backgroundColor: c },
                isSelected && { borderWidth: 3, borderColor: '#FFFFFF' },
              ]}
            />
          );
        })}
      </View>

      <Button
        title="Create Savings Goal"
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
  durationRow: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 3,
    marginTop: 4,
  },
  durationPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  durationText: {
    fontSize: 13,
  },
  sectionHeading: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 8,
  },
  horizontalIcons: {
    paddingVertical: 6,
    gap: 10,
    marginBottom: 16,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  colorRow: {
    flexDirection: 'row',
    gap: 14,
    marginBottom: 16,
  },
  colorCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
});
