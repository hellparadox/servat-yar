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

function AddDebtScreen() {
  const insets = useSafeAreaInsets();
  const { addDebt } = useApp();

  const [personName, setPersonName] = useState('');
  const [amount, setAmount] = useState('');
  const [type, setType] = useState<'owed' | 'receivable'>('owed');
  const [dueDateMonth, setDueDateMonth] = useState('');
  const [dueDateYear, setDueDateYear] = useState('');

  const handleSave = useCallback(() => {
    const parsedAmount = parseFloat(amount);
    if (!parsedAmount || !personName.trim()) return;

    if (Platform.OS !== 'web') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }

    const today = getShamsiToday();
    const shamsiDate = formatShamsiDate(today.jy, today.jm, today.jd);
    const now = new Date();

    const hasDueDate = dueDateMonth && dueDateYear;

    addDebt({
      id: Date.now().toString(),
      personName: personName.trim(),
      amount: parsedAmount,
      paidAmount: 0,
      type,
      date: now.toISOString().split('T')[0],
      shamsiDate,
      dueDate: hasDueDate ? '' : undefined,
      shamsiDueDate: hasDueDate ? `${dueDateYear}/${dueDateMonth.padStart(2, '0')}/01` : undefined,
      isSettled: false,
    });

    dismissToRoot();
  }, [personName, amount, type, dueDateMonth, dueDateYear, addDebt]);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => dismissToRoot()} style={styles.closeBtn}>
            <X color={colors.text} size={24} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>ثبت بدهی</Text>
          <TouchableOpacity onPress={handleSave} style={styles.saveBtn}>
            <Check color={colors.background} size={20} />
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <Text style={styles.label}>نوع</Text>
          <View style={styles.typeRow}>
            <TouchableOpacity
              style={[styles.typeBtn, type === 'owed' && styles.typeBtnActiveOwed]}
              onPress={() => setType('owed')}
            >
              <Text style={[styles.typeText, type === 'owed' && styles.typeTextActiveOwed]}>بدهکارم</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.typeBtn, type === 'receivable' && styles.typeBtnActiveReceivable]}
              onPress={() => setType('receivable')}
            >
              <Text style={[styles.typeText, type === 'receivable' && styles.typeTextActiveReceivable]}>طلبکارم</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.label}>نام شخص</Text>
          <TextInput
            style={styles.input}
            value={personName}
            onChangeText={setPersonName}
            placeholder="مثال: علی احمدی"
            placeholderTextColor={colors.textMuted}
            textAlign="right"
          />

          <Text style={styles.label}>مبلغ (تومان)</Text>
          <TextInput
            style={styles.input}
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder="مثال: 5000000"
            placeholderTextColor={colors.textMuted}
          />
          {parseFloat(amount) > 0 && (
            <Text style={styles.amountPreview}>{formatNumber(parseFloat(amount))} تومان</Text>
          )}

          <Text style={styles.label}>مهلت بازپرداخت (اختیاری)</Text>
          <View style={styles.dateRow}>
            <View style={styles.halfInput}>
              <TextInput
                style={styles.input}
                value={dueDateYear}
                onChangeText={setDueDateYear}
                keyboardType="number-pad"
                placeholder="سال"
                placeholderTextColor={colors.textMuted}
              />
            </View>
            <View style={styles.halfInput}>
              <TextInput
                style={styles.input}
                value={dueDateMonth}
                onChangeText={setDueDateMonth}
                keyboardType="number-pad"
                placeholder="ماه"
                placeholderTextColor={colors.textMuted}
              />
            </View>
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
  typeRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  typeBtn: {
    flex: 1,
    paddingVertical: spacing.lg,
    alignItems: 'center',
    borderRadius: borderRadius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  typeBtnActiveOwed: {
    backgroundColor: colors.loss + '15',
    borderColor: colors.loss,
  },
  typeBtnActiveReceivable: {
    backgroundColor: colors.profit + '15',
    borderColor: colors.profit,
  },
  typeText: {
    fontSize: fontSize.lg,
    color: colors.textMuted,
    fontWeight: '600' as const,
  },
  typeTextActiveOwed: {
    color: colors.loss,
  },
  typeTextActiveReceivable: {
    color: colors.profit,
  },
  dateRow: {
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
export default function AddDebtScreenGuarded() {
  // State-based direct-mount guard: the imperative router is unavailable
  // during the first render (router.canGoBack() would throw on a cold launch
  // at this screen), so the decision reads the root navigation state instead.
  const isInitialRoute = useIsInitialRoute('add-debt');
  if (isInitialRoute) return <Redirect href="/" />;
  return <AddDebtScreen />;
}
