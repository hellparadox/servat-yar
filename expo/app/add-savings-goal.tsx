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
import { formatNumber } from '@/utils/formatters';

const goalCategories = [
  { key: 'emergency', label: 'صندوق اضطراری', icon: 'Shield' },
  { key: 'travel', label: 'سفر', icon: 'Plane' },
  { key: 'car', label: 'خودرو', icon: 'Car' },
  { key: 'house', label: 'مسکن', icon: 'Home' },
  { key: 'wedding', label: 'عروسی', icon: 'Heart' },
  { key: 'education', label: 'تحصیل', icon: 'BookOpen' },
  { key: 'retirement', label: 'بازنشستگی', icon: 'Sunset' },
  { key: 'custom', label: 'سفارشی', icon: 'Target' },
];

function AddSavingsGoalScreen() {
  const insets = useSafeAreaInsets();
  const { addSavingsGoal } = useApp();

  const [name, setName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [currentAmount, setCurrentAmount] = useState('0');
  const [category, setCategory] = useState('travel');
  const [deadlineMonth, setDeadlineMonth] = useState('4');
  const [deadlineYear, setDeadlineYear] = useState('1405');

  const handleSave = useCallback(() => {
    const target = parseFloat(targetAmount);
    if (!target || !name.trim()) return;

    if (Platform.OS !== 'web') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }

    const cat = goalCategories.find(c => c.key === category);

    addSavingsGoal({
      id: Date.now().toString(),
      name: name.trim(),
      targetAmount: target,
      currentAmount: parseFloat(currentAmount) || 0,
      deadline: '',
      shamsiDeadline: `${deadlineYear}/${deadlineMonth.padStart(2, '0')}/01`,
      category,
      icon: cat?.icon ?? 'Target',
    });

    dismissToRoot();
  }, [name, targetAmount, currentAmount, category, deadlineMonth, deadlineYear, addSavingsGoal]);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => dismissToRoot()} style={styles.closeBtn}>
            <X color={colors.text} size={24} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>هدف پس‌انداز جدید</Text>
          <TouchableOpacity onPress={handleSave} style={styles.saveBtn}>
            <Check color={colors.background} size={20} />
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <Text style={styles.label}>نام هدف</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="مثال: سفر استانبول"
            placeholderTextColor={colors.textMuted}
            textAlign="right"
          />

          <Text style={styles.label}>دسته‌بندی</Text>
          <View style={styles.categoryGrid}>
            {goalCategories.map(cat => (
              <TouchableOpacity
                key={cat.key}
                style={[styles.categoryChip, category === cat.key && styles.categoryChipActive]}
                onPress={() => setCategory(cat.key)}
              >
                <Text style={[styles.categoryText, category === cat.key && styles.categoryTextActive]}>
                  {cat.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>مبلغ هدف (تومان)</Text>
          <TextInput
            style={styles.input}
            value={targetAmount}
            onChangeText={setTargetAmount}
            keyboardType="decimal-pad"
            placeholder="مثال: 80000000"
            placeholderTextColor={colors.textMuted}
          />
          {parseFloat(targetAmount) > 0 && (
            <Text style={styles.amountPreview}>{formatNumber(parseFloat(targetAmount))} تومان</Text>
          )}

          <Text style={styles.label}>مبلغ فعلی پس‌انداز شده (تومان)</Text>
          <TextInput
            style={styles.input}
            value={currentAmount}
            onChangeText={setCurrentAmount}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor={colors.textMuted}
          />

          <Text style={styles.label}>مهلت (شمسی)</Text>
          <View style={styles.dateRow}>
            <View style={styles.halfInput}>
              <TextInput
                style={styles.input}
                value={deadlineYear}
                onChangeText={setDeadlineYear}
                keyboardType="number-pad"
                placeholder="۱۴۰۵"
                placeholderTextColor={colors.textMuted}
              />
              <Text style={styles.dateHint}>سال</Text>
            </View>
            <View style={styles.halfInput}>
              <TextInput
                style={styles.input}
                value={deadlineMonth}
                onChangeText={setDeadlineMonth}
                keyboardType="number-pad"
                placeholder="۴"
                placeholderTextColor={colors.textMuted}
              />
              <Text style={styles.dateHint}>ماه</Text>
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
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  categoryChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  categoryChipActive: {
    backgroundColor: colors.gold + '20',
    borderColor: colors.gold,
  },
  categoryText: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
    fontWeight: '500' as const,
  },
  categoryTextActive: {
    color: colors.gold,
  },
  dateRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  halfInput: {
    flex: 1,
  },
  dateHint: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 4,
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
export default function AddSavingsGoalScreenGuarded() {
  // State-based direct-mount guard: the imperative router is unavailable
  // during the first render (router.canGoBack() would throw on a cold launch
  // at this screen), so the decision reads the root navigation state instead.
  const isInitialRoute = useIsInitialRoute('add-savings-goal');
  if (isInitialRoute) return <Redirect href="/" />;
  return <AddSavingsGoalScreen />;
}
