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

function AddInstallmentScreen() {
  const insets = useSafeAreaInsets();
  const { addInstallment } = useApp();

  const [lenderName, setLenderName] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [monthlyPayment, setMonthlyPayment] = useState('');
  const [totalInstallments, setTotalInstallments] = useState('');
  const [paidInstallments, setPaidInstallments] = useState('0');
  const [dueDay, setDueDay] = useState('15');
  const [interestRate, setInterestRate] = useState('');
  const [notes, setNotes] = useState('');

  const handleSave = useCallback(() => {
    const total = parseFloat(totalAmount);
    const monthly = parseFloat(monthlyPayment);
    const totalInst = parseInt(totalInstallments);
    if (!total || !monthly || !totalInst || !lenderName.trim()) return;

    if (Platform.OS !== 'web') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }

    const today = getShamsiToday();
    const shamsiDate = formatShamsiDate(today.jy, today.jm, today.jd);
    const now = new Date();

    addInstallment({
      id: Date.now().toString(),
      lenderName: lenderName.trim(),
      totalAmount: total,
      monthlyPayment: monthly,
      totalInstallments: totalInst,
      paidInstallments: parseInt(paidInstallments) || 0,
      dueDay: parseInt(dueDay) || 15,
      interestRate: interestRate ? parseFloat(interestRate) : undefined,
      notes,
      startDate: now.toISOString().split('T')[0],
      shamsiStartDate: shamsiDate,
    });

    dismissToRoot();
  }, [lenderName, totalAmount, monthlyPayment, totalInstallments, paidInstallments, dueDay, interestRate, notes, addInstallment]);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => dismissToRoot()} style={styles.closeBtn}>
            <X color={colors.text} size={24} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>قسط جدید</Text>
          <TouchableOpacity onPress={handleSave} style={styles.saveBtn}>
            <Check color={colors.background} size={20} />
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <Text style={styles.label}>نام وام‌دهنده / بانک</Text>
          <TextInput
            style={styles.input}
            value={lenderName}
            onChangeText={setLenderName}
            placeholder="مثال: بانک ملت — وام خودرو"
            placeholderTextColor={colors.textMuted}
            textAlign="right"
          />

          <Text style={styles.label}>مبلغ کل وام (تومان)</Text>
          <TextInput
            style={styles.input}
            value={totalAmount}
            onChangeText={setTotalAmount}
            keyboardType="decimal-pad"
            placeholder="مثال: 100000000"
            placeholderTextColor={colors.textMuted}
          />
          {parseFloat(totalAmount) > 0 && (
            <Text style={styles.amountPreview}>{formatNumber(parseFloat(totalAmount))} تومان</Text>
          )}

          <Text style={styles.label}>مبلغ هر قسط (تومان)</Text>
          <TextInput
            style={styles.input}
            value={monthlyPayment}
            onChangeText={setMonthlyPayment}
            keyboardType="decimal-pad"
            placeholder="مثال: 5000000"
            placeholderTextColor={colors.textMuted}
          />
          {parseFloat(monthlyPayment) > 0 && (
            <Text style={styles.amountPreview}>{formatNumber(parseFloat(monthlyPayment))} تومان</Text>
          )}

          <View style={styles.row}>
            <View style={styles.halfInput}>
              <Text style={styles.label}>تعداد کل اقساط</Text>
              <TextInput
                style={styles.input}
                value={totalInstallments}
                onChangeText={setTotalInstallments}
                keyboardType="number-pad"
                placeholder="24"
                placeholderTextColor={colors.textMuted}
              />
            </View>
            <View style={styles.halfInput}>
              <Text style={styles.label}>اقساط پرداخت شده</Text>
              <TextInput
                style={styles.input}
                value={paidInstallments}
                onChangeText={setPaidInstallments}
                keyboardType="number-pad"
                placeholder="0"
                placeholderTextColor={colors.textMuted}
              />
            </View>
          </View>

          <View style={styles.row}>
            <View style={styles.halfInput}>
              <Text style={styles.label}>روز سررسید (ماهانه)</Text>
              <TextInput
                style={styles.input}
                value={dueDay}
                onChangeText={setDueDay}
                keyboardType="number-pad"
                placeholder="15"
                placeholderTextColor={colors.textMuted}
              />
            </View>
            <View style={styles.halfInput}>
              <Text style={styles.label}>نرخ بهره (٪)</Text>
              <TextInput
                style={styles.input}
                value={interestRate}
                onChangeText={setInterestRate}
                keyboardType="decimal-pad"
                placeholder="اختیاری"
                placeholderTextColor={colors.textMuted}
              />
            </View>
          </View>

          <Text style={styles.label}>یادداشت</Text>
          <TextInput
            style={[styles.input, { minHeight: 80, textAlignVertical: 'top' }]}
            value={notes}
            onChangeText={setNotes}
            placeholder="توضیحات اضافی (اختیاری)"
            placeholderTextColor={colors.textMuted}
            multiline
            textAlign="right"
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
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  halfInput: {
    flex: 1,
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
export default function AddInstallmentScreenGuarded() {
  // State-based direct-mount guard: the imperative router is unavailable
  // during the first render (router.canGoBack() would throw on a cold launch
  // at this screen), so the decision reads the root navigation state instead.
  const isInitialRoute = useIsInitialRoute('add-installment');
  if (isInitialRoute) return <Redirect href="/" />;
  return <AddInstallmentScreen />;
}
