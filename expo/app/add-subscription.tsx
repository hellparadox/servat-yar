import { Redirect } from "expo-router";
import React, { useState, useCallback } from 'react';
import { dismissToRoot, useIsInitialRoute } from "@/lib/navigation";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Platform, KeyboardAvoidingView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { X, Check } from 'lucide-react-native';
import { useApp } from '@/providers/AppProvider';
import { colors, spacing, borderRadius, fontSize } from '@/constants/theme';
import { getShamsiToday, formatShamsiDate } from '@/utils/jalali';
import { formatNumber } from '@/utils/formatters';

function AddSubscriptionScreen() {
  const insets = useSafeAreaInsets();
  const { addSubscription } = useApp();

  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');

  const handleSave = useCallback(() => {
    const parsedAmount = parseFloat(amount);
    if (!parsedAmount || !name.trim()) return;

    if (Platform.OS !== 'web') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }

    const today = getShamsiToday();
    const nextMonth = today.jm < 12 ? today.jm + 1 : 1;
    const nextYear = today.jm < 12 ? today.jy : today.jy + 1;
    const shamsiNext = formatShamsiDate(nextYear, nextMonth, today.jd > 29 ? 29 : today.jd);
    const now = new Date();
    const nextDate = new Date(now);
    if (billingCycle === 'monthly') {
      nextDate.setMonth(nextDate.getMonth() + 1);
    } else {
      nextDate.setFullYear(nextDate.getFullYear() + 1);
    }

    addSubscription({
      id: Date.now().toString(),
      name: name.trim(),
      amount: parsedAmount,
      billingCycle,
      nextPaymentDate: nextDate.toISOString().split('T')[0],
      shamsiNextPaymentDate: shamsiNext,
      isActive: true,
    });

    dismissToRoot();
  }, [name, amount, billingCycle, addSubscription]);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => dismissToRoot()} style={styles.closeBtn}>
            <X color={colors.text} size={24} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>اشتراک جدید</Text>
          <TouchableOpacity onPress={handleSave} style={styles.saveBtn}>
            <Check color={colors.background} size={20} />
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <Text style={styles.label}>نام سرویس</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="مثال: نتفلیکس، اسپاتیفای"
            placeholderTextColor={colors.textMuted}
            textAlign="right"
          />

          <Text style={styles.label}>مبلغ (تومان)</Text>
          <TextInput
            style={styles.input}
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder="مثال: 200000"
            placeholderTextColor={colors.textMuted}
          />
          {parseFloat(amount) > 0 && (
            <Text style={styles.amountPreview}>{formatNumber(parseFloat(amount))} تومان</Text>
          )}

          <Text style={styles.label}>دوره پرداخت</Text>
          <View style={styles.cycleRow}>
            <TouchableOpacity
              style={[styles.cycleBtn, billingCycle === 'monthly' && styles.cycleBtnActive]}
              onPress={() => setBillingCycle('monthly')}
            >
              <Text style={[styles.cycleText, billingCycle === 'monthly' && styles.cycleTextActive]}>ماهانه</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.cycleBtn, billingCycle === 'yearly' && styles.cycleBtnActive]}
              onPress={() => setBillingCycle('yearly')}
            >
              <Text style={[styles.cycleText, billingCycle === 'yearly' && styles.cycleTextActive]}>سالانه</Text>
            </TouchableOpacity>
          </View>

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
  cycleRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  cycleBtn: {
    flex: 1,
    paddingVertical: spacing.lg,
    alignItems: 'center',
    borderRadius: borderRadius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cycleBtnActive: {
    backgroundColor: colors.gold + '15',
    borderColor: colors.gold,
  },
  cycleText: {
    fontSize: fontSize.lg,
    color: colors.textMuted,
    fontWeight: '600' as const,
  },
  cycleTextActive: {
    color: colors.gold,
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
export default function AddSubscriptionScreenGuarded() {
  // State-based direct-mount guard: the imperative router is unavailable
  // during the first render (router.canGoBack() would throw on a cold launch
  // at this screen), so the decision reads the root navigation state instead.
  const isInitialRoute = useIsInitialRoute('add-subscription');
  if (isInitialRoute) return <Redirect href="/" />;
  return <AddSubscriptionScreen />;
}
