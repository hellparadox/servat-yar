import { Redirect } from "expo-router";
import React, { useState, useCallback } from 'react';
import { dismissToRoot, useIsInitialRoute } from "@/lib/navigation";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Platform, KeyboardAvoidingView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { X, Check, TrendingUp, TrendingDown } from 'lucide-react-native';
import { useApp } from '@/providers/AppProvider';
import { colors, spacing, borderRadius, fontSize } from '@/constants/theme';
import { formatNumber } from '@/utils/formatters';

const assetOptions = [
  { key: 'طلای ۱۸ عیار', id: 'mp3' },
  { key: 'سکه تمام', id: 'mp4' },
  { key: 'نقره', id: 'mp5' },
  { key: 'دلار', id: 'mp1' },
  { key: 'یورو', id: 'mp2' },
  { key: 'بیت‌کوین', id: 'mp6' },
  { key: 'اتریوم', id: 'mp7' },
  { key: 'تتر', id: 'mp8' },
];

function AddPriceAlertScreen() {
  const insets = useSafeAreaInsets();
  const { addPriceAlert, marketPrices } = useApp();

  const [selectedAsset, setSelectedAsset] = useState('طلای ۱۸ عیار');
  const [targetPrice, setTargetPrice] = useState('');
  const [condition, setCondition] = useState<'above' | 'below'>('above');

  const currentPrice = marketPrices.find(
    p => p.id === assetOptions.find(a => a.key === selectedAsset)?.id
  )?.price ?? 0;

  const handleSave = useCallback(() => {
    const price = parseFloat(targetPrice);
    if (!price) return;

    if (Platform.OS !== 'web') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }

    addPriceAlert({
      id: Date.now().toString(),
      asset: selectedAsset,
      targetPrice: price,
      condition,
      isActive: true,
    });

    dismissToRoot();
  }, [selectedAsset, targetPrice, condition, addPriceAlert]);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => dismissToRoot()} style={styles.closeBtn}>
            <X color={colors.text} size={24} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>هشدار قیمت</Text>
          <TouchableOpacity onPress={handleSave} style={styles.saveBtn}>
            <Check color={colors.background} size={20} />
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <Text style={styles.label}>دارایی</Text>
          <View style={styles.assetGrid}>
            {assetOptions.map(asset => (
              <TouchableOpacity
                key={asset.key}
                style={[styles.assetChip, selectedAsset === asset.key && styles.assetChipActive]}
                onPress={() => setSelectedAsset(asset.key)}
              >
                <Text style={[styles.assetText, selectedAsset === asset.key && styles.assetTextActive]}>
                  {asset.key}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {currentPrice > 0 && (
            <View style={styles.currentPriceCard}>
              <Text style={styles.currentPriceLabel}>قیمت فعلی:</Text>
              <Text style={styles.currentPriceValue}>{formatNumber(currentPrice)} تومان</Text>
            </View>
          )}

          <Text style={styles.label}>شرط</Text>
          <View style={styles.conditionRow}>
            <TouchableOpacity
              style={[styles.conditionBtn, condition === 'above' && styles.conditionBtnActiveUp]}
              onPress={() => setCondition('above')}
            >
              <TrendingUp color={condition === 'above' ? colors.profit : colors.textMuted} size={20} />
              <Text style={[styles.conditionText, condition === 'above' && styles.conditionTextActiveUp]}>
                بالاتر از
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.conditionBtn, condition === 'below' && styles.conditionBtnActiveDown]}
              onPress={() => setCondition('below')}
            >
              <TrendingDown color={condition === 'below' ? colors.loss : colors.textMuted} size={20} />
              <Text style={[styles.conditionText, condition === 'below' && styles.conditionTextActiveDown]}>
                پایین‌تر از
              </Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.label}>قیمت هدف (تومان)</Text>
          <TextInput
            style={styles.input}
            value={targetPrice}
            onChangeText={setTargetPrice}
            keyboardType="decimal-pad"
            placeholder="مثال: 4500000"
            placeholderTextColor={colors.textMuted}
          />
          {parseFloat(targetPrice) > 0 && (
            <Text style={styles.amountPreview}>{formatNumber(parseFloat(targetPrice))} تومان</Text>
          )}

          <View style={{ height: 50 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  headerTitle: {
    fontSize: fontSize.xl,
    fontWeight: '700' as const,
    color: colors.text,
  },
  closeBtn: {
    padding: spacing.sm,
  },
  saveBtn: {
    backgroundColor: colors.gold,
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    padding: spacing.lg,
  },
  label: {
    fontSize: fontSize.md,
    fontWeight: '600' as const,
    color: colors.textSecondary,
    textAlign: 'right',
    marginBottom: spacing.sm,
    marginTop: spacing.md,
  },
  input: {
    backgroundColor: colors.inputBg,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    color: colors.text,
    fontSize: fontSize.lg,
    borderWidth: 1,
    borderColor: colors.border,
    textAlign: 'right',
  },
  assetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  assetChip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  assetChipActive: {
    backgroundColor: colors.gold + '15',
    borderColor: colors.gold,
  },
  assetText: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
    fontWeight: '600' as const,
  },
  assetTextActive: {
    color: colors.gold,
  },
  currentPriceCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginTop: spacing.md,
  },
  currentPriceLabel: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  currentPriceValue: {
    fontSize: fontSize.md,
    fontWeight: '700' as const,
    color: colors.gold,
  },
  conditionRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  conditionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  conditionBtnActiveUp: {
    backgroundColor: colors.profit + '15',
    borderColor: colors.profit,
  },
  conditionBtnActiveDown: {
    backgroundColor: colors.loss + '15',
    borderColor: colors.loss,
  },
  conditionText: {
    fontSize: fontSize.md,
    color: colors.textMuted,
    fontWeight: '600' as const,
  },
  conditionTextActiveUp: {
    color: colors.profit,
  },
  conditionTextActiveDown: {
    color: colors.loss,
  },
  amountPreview: {
    fontSize: fontSize.sm,
    color: colors.gold,
    textAlign: 'center',
    marginTop: 4,
  },
});


// NoHistoryGuard: a direct mount (deep link, notification, Expo Go relaunch)
// has no history — go to the dashboard immediately instead of dead-ending.
// X itself never uses RESET or replace: with history present it always
// dismisses back to where the user came from (dismissToRoot / router.back).
export default function AddPriceAlertScreenGuarded() {
  // State-based direct-mount guard: the imperative router is unavailable
  // during the first render (router.canGoBack() would throw on a cold launch
  // at this screen), so the decision reads the root navigation state instead.
  const isInitialRoute = useIsInitialRoute('add-price-alert');
  if (isInitialRoute) return <Redirect href="/" />;
  return <AddPriceAlertScreen />;
}
