import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ScreenContainer } from '../../src/components/ScreenContainer';
import { Input } from '../../src/components/Input';
import { Button } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { accountService } from '../../src/features/accounts/accountService';
import { PROVIDER_PRESETS } from '../../src/theme/tokens';
import { pkrToPaisa, paisaToPkr } from '../../src/lib/money';
import { useAppTheme } from '../../src/theme/useAppTheme';
import { useSettingsStore } from '../../src/features/settings/settingsStore';
import { hapticFeedback } from '../../src/lib/haptics';

export default function AccountModal() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { colors } = useAppTheme();
  const { currencySymbol } = useSettingsStore();

  const isEditing = Boolean(id);

  const [selectedProvider, setSelectedProvider] = useState<string>('easypaisa');
  const [name, setName] = useState('Easypaisa');
  const [type, setType] = useState<'mobile_wallet' | 'bank' | 'cash' | 'other'>('mobile_wallet');
  const [openingBalanceStr, setOpeningBalanceStr] = useState('0');
  const [color, setColor] = useState(PROVIDER_PRESETS.easypaisa.color);
  const [icon, setIcon] = useState(PROVIDER_PRESETS.easypaisa.icon);

  useEffect(() => {
    if (id) {
      const existing = accountService.getById(id);
      if (existing) {
        setSelectedProvider(existing.provider);
        setName(existing.name);
        setType(existing.type as any);
        setOpeningBalanceStr(String(paisaToPkr(existing.openingBalance)));
        setColor(existing.color);
        setIcon(existing.icon);
      }
    }
  }, [id]);

  const handleSelectProvider = (key: string) => {
    hapticFeedback.light();
    setSelectedProvider(key);
    const preset = PROVIDER_PRESETS[key];
    if (preset) {
      setName(preset.name);
      setType(preset.type);
      setColor(preset.color);
      setIcon(preset.icon);
    }
  };

  const handleSave = () => {
    if (!name.trim()) {
      Alert.alert('Required', 'Please enter an account name.');
      return;
    }

    const openingPaisa = pkrToPaisa(openingBalanceStr);

    try {
      if (isEditing && id) {
        accountService.update(id, {
          name: name.trim(),
          type,
          provider: selectedProvider,
          openingBalance: openingPaisa,
          color,
          icon,
        });
      } else {
        accountService.create({
          name: name.trim(),
          type,
          provider: selectedProvider,
          openingBalance: openingPaisa,
          color,
          icon,
        });
      }

      hapticFeedback.success();
      router.back();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to save account');
    }
  };

  return (
    <ScreenContainer scrollable>
      {/* Preset Selector */}
      <Text style={[styles.sectionHeading, { color: colors.text }]}>Choose Provider Preset</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.presetsList}
      >
        {Object.entries(PROVIDER_PRESETS).map(([key, preset]) => {
          const isSelected = selectedProvider === key;
          return (
            <TouchableOpacity
              key={key}
              onPress={() => handleSelectProvider(key)}
              style={[
                styles.presetCard,
                {
                  backgroundColor: colors.card,
                  borderColor: isSelected ? preset.color : colors.border,
                  borderWidth: isSelected ? 2 : 1,
                },
              ]}
            >
              <View style={[styles.presetIconCircle, { backgroundColor: preset.color }]}>
                <MaterialCommunityIcons
                  name={(preset.icon as keyof typeof MaterialCommunityIcons.glyphMap) || 'wallet'}
                  size={20}
                  color="#FFFFFF"
                />
              </View>
              <Text style={[styles.presetName, { color: colors.text }]} numberOfLines={1}>
                {preset.name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Account Details Form */}
      <Card style={styles.formCard}>
        <Input
          label="Account Name"
          value={name}
          onChangeText={setName}
          placeholder="e.g. Easypaisa Daily, Meezan Salary"
        />

        <Input
          label="Opening Balance"
          value={openingBalanceStr}
          onChangeText={setOpeningBalanceStr}
          keyboardType="numeric"
          prefix={currencySymbol}
          placeholder="0"
        />

        {/* Account Type Selector */}
        <Text style={[styles.label, { color: colors.textMuted }]}>Account Type</Text>
        <View style={[styles.typeSegmented, { backgroundColor: colors.inputBg }]}>
          {(
            [
              { key: 'mobile_wallet', label: 'Wallet' },
              { key: 'bank', label: 'Bank' },
              { key: 'cash', label: 'Cash' },
              { key: 'other', label: 'Other' },
            ] as const
          ).map(t => {
            const isSelected = type === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                onPress={() => {
                  hapticFeedback.light();
                  setType(t.key);
                }}
                style={[styles.typeSegmentItem, isSelected && { backgroundColor: colors.card }]}
              >
                <Text
                  style={[
                    styles.typeSegmentText,
                    {
                      color: isSelected ? colors.primary : colors.textMuted,
                      fontWeight: isSelected ? '700' : '500',
                    },
                  ]}
                >
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </Card>

      {/* Save Button */}
      <Button
        title={isEditing ? 'Save Changes' : 'Create Account'}
        onPress={handleSave}
        size="lg"
        style={{ marginTop: 16, marginBottom: 32 }}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  sectionHeading: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 10,
  },
  presetsList: {
    paddingVertical: 6,
    gap: 10,
    marginBottom: 12,
  },
  presetCard: {
    width: 105,
    borderRadius: 16,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  presetName: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  formCard: {
    padding: 16,
    marginVertical: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
    marginTop: 8,
    marginBottom: 6,
  },
  typeSegmented: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 3,
    marginTop: 4,
  },
  typeSegmentItem: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeSegmentText: {
    fontSize: 12,
  },
});
