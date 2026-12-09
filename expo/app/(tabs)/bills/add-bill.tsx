import React, { useState, useCallback, useMemo } from 'react';
import { router, Redirect } from 'expo-router';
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

type BillType = 'electricity' | 'gas' | 'water' | 'phone' | 'internet' | 'insurance' | 'rent' | 'custom';

export default function AddBillScreen() {
  const insets = useSafeAreaInsets();
  const { addBill } = useApp();

  // Directly-mounted guard (deep link, notification, Expo Go relaunch): this
  // screen is nested in the bills tab stack, so a normal entry ALWAYS has
  // history. If there is none, we are the initial screen — go to "/"
  // immediately, before the user can even press X. Never RESET/replace on X:
  // with history present, back() lands where the user came from (dashboard or
  // the bills tab) with the tab bar underneath.
  if (!router.canGoBack()) {
    return <Redirect href="/" />;
  }

  const [name, setName] = useState('');
  const [billType, setBillType] = useState<BillType>('electricity');
  const [amount, setAmount] = useState('');
  const [reminderDays, setReminderDays] = useState('1');

  const billTypes = useMemo<{ key: BillType; label: string }[]>(() => [
    { key: 'electricity', label: 'برق' },
    { key: 'gas', label: 'گاز' },
    { key: 'water', label: 'آب' },
    { key: 'phone', label: 'تلفن' },
    { key: 'internet', label: 'اینترنت' },
    { key: 'insurance', label: 'بیمه' },
    { key: 'rent', label: 'اجاره' },
    { key: 'custom', label: 'سایر' },
  ], []);

  const handleSave = useCallback(() => {
    const parsedAmount = parseFloat(amount);
    if (!parsedAmount) return;

    if (Platform.OS !== 'web') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }

    const today = getShamsiToday();
    const shamsiDate = formatShamsiDate(today.jy, today.jm, today.jd);
    const now = new Date();
    const billName = name.trim() || billTypes.find(b => b.key === billType)?.label || 'قبض';

    addBill({
      id: Date.now().toString(),
      name: billName,
      type: billType,
      amount: parsedAmount,
      dueDate: now.toISOString().split('T')[0],
      shamsiDueDate: shamsiDate,
      isPaid: false,
      isRecurring: true,
      reminderDays: parseInt(reminderDays) || 1,
    });

    router.back();
  }, [name, billType, amount, reminderDays, addBill, billTypes]);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.closeBtn}>
            <X color={colors.text} size={24} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>قبض جدید</Text>
          <TouchableOpacity onPress={handleSave} style={styles.saveBtn}>
            <Check color={colors.background} size={20} />
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <Text style={styles.label}>نوع قبض</Text>
          <View style={styles.typeGrid}>
            {billTypes.map(bt => (
              <TouchableOpacity
                key={bt.key}
                style={[styles.typeChip, billType === bt.key && styles.typeChipActive]}
                onPress={() => setBillType(bt.key)}
              >
                <Text style={[styles.typeChipText, billType === bt.key && styles.typeChipTextActive]}>
                  {bt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>نام (اختیاری)</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="نام سفارشی"
            placeholderTextColor={colors.textMuted}
            textAlign="right"
          />

          <Text style={styles.label}>مبلغ (تومان)</Text>
          <TextInput
            style={styles.input}
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder="مثال: 500000"
            placeholderTextColor={colors.textMuted}
          />
          {parseFloat(amount) > 0 && (
            <Text style={styles.amountPreview}>{formatNumber(parseFloat(amount))} تومان</Text>
          )}

          <Text style={styles.label}>یادآوری چند روز قبل</Text>
          <TextInput
            style={styles.input}
            value={reminderDays}
            onChangeText={setReminderDays}
            keyboardType="number-pad"
            placeholder="1"
            placeholderTextColor={colors.textMuted}
          />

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
  typeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  typeChip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  typeChipActive: {
    backgroundColor: colors.gold + '20',
    borderColor: colors.gold,
  },
  typeChipText: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
    fontWeight: '600' as const,
  },
  typeChipTextActive: {
    color: colors.gold,
  },
  amountPreview: {
    fontSize: fontSize.sm,
    color: colors.gold,
    textAlign: 'center',
    marginTop: 4,
  },
});
