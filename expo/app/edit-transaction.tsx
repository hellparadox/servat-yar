import React, { useState, useCallback, useMemo } from 'react';
import { dismissToRoot, useIsInitialRoute } from "@/lib/navigation";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Platform, KeyboardAvoidingView, Alert,
} from 'react-native';
import { useLocalSearchParams, Redirect } from "expo-router";
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { X, Check, Trash2 } from 'lucide-react-native';
import { useApp } from '@/providers/AppProvider';
import { colors, spacing, borderRadius, fontSize } from '@/constants/theme';
import { AccountPicker } from '@/components/AccountPicker';
import { categories } from '@/constants/mockData';
import type { TransactionType, CurrencyType } from '@/types';

function EditTransactionScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { transactions, updateTransaction, deleteTransaction, accounts } = useApp();

  const transaction = useMemo(() => transactions.find(t => t.id === id), [transactions, id]);

  const [type, setType] = useState<TransactionType>(transaction?.type ?? 'expense');
  const [amount, setAmount] = useState(transaction?.amount?.toString() ?? '');
  const [currency, setCurrency] = useState<CurrencyType>(transaction?.currency ?? 'toman');
  const [category, setCategory] = useState(transaction?.category ?? 'food');
  const [description, setDescription] = useState(transaction?.description ?? '');
  const [isRecurring, setIsRecurring] = useState(transaction?.isRecurring ?? false);

  const [accountId, setAccountId] = useState<string | null>(transaction?.accountId ?? null);

  const filteredCategories = categories.filter(c => c.type === type || type === 'transfer');

  const handleSave = useCallback(() => {
    if (!id || !transaction) return;
    const parsedAmount = parseFloat(amount);
    if (!parsedAmount || parsedAmount <= 0) return;

    if (Platform.OS !== 'web') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }

    const cat = categories.find(c => c.id === category);

    updateTransaction(id, {
      type,
      amount: parsedAmount,
      currency,
      category,
      categoryIcon: cat?.icon ?? 'MoreHorizontal',
      description: description || (cat?.name ?? ''),
      isRecurring,
      ...(accountId ? { accountId } : {}),
    });

    dismissToRoot();
  }, [id, transaction, amount, type, currency, category, description, isRecurring, accountId, updateTransaction]);

  const handleDelete = useCallback(() => {
    if (!id) return;
    Alert.alert('حذف', 'آیا از حذف این تراکنش مطمئنید؟', [{ text: 'خیر', style: 'cancel' }, {
        text: 'بله', style: 'destructive', onPress: () => {
          deleteTransaction(id);
          if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          dismissToRoot();
        }
      }]);
  }, [id, deleteTransaction]);

  if (!transaction) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => dismissToRoot()} style={styles.closeBtn}>
            <X color={colors.text} size={24} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>ویرایش تراکنش</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>تراکنش یافت نشد</Text>
        </View>
      </View>
    );
  }

  const currencies: { key: CurrencyType; label: string }[] = [
    { key: 'toman', label: 'تومان' },
    { key: 'usd', label: 'دلار' },
    { key: 'gold_gram', label: 'طلا (گرم)' },
    { key: 'btc', label: 'BTC' },
    { key: 'eth', label: 'ETH' },
    { key: 'usdt', label: 'USDT' },
  ];

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => dismissToRoot()} style={styles.closeBtn}>
            <X color={colors.text} size={24} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>ویرایش تراکنش</Text>
          <TouchableOpacity onPress={handleSave} style={styles.saveBtn}>
            <Check color={colors.background} size={20} />
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <Text style={styles.dateDisplay}>{transaction.shamsiDate}</Text>

          <View style={styles.typeRow}>
            {([{ key: 'income' as TransactionType, label: 'درآمد', color: colors.profit }, { key: 'expense' as TransactionType, label: 'هزینه', color: colors.loss }, { key: 'transfer' as TransactionType, label: 'انتقال', color: colors.accent }]).map(t => (
              <TouchableOpacity
                key={t.key}
                style={[styles.typeBtn, type === t.key && { backgroundColor: t.color + '20', borderColor: t.color }]}
                onPress={() => setType(t.key)}
              >
                <Text style={[styles.typeText, type === t.key && { color: t.color }]}>{t.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.amountContainer}>
            <TextInput
              style={styles.amountInput}
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
              placeholder="0"
              placeholderTextColor={colors.textMuted}
            />
          </View>

          <AccountPicker accounts={accounts} value={accountId} onChange={setAccountId} />

          <Text style={styles.sectionLabel}>ارز</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.currencyScroll}>
            {currencies.map(c => (
              <TouchableOpacity
                key={c.key}
                style={[styles.currencyChip, currency === c.key && styles.currencyChipActive]}
                onPress={() => setCurrency(c.key)}
              >
                <Text style={[styles.currencyChipText, currency === c.key && styles.currencyChipTextActive]}>
                  {c.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <Text style={styles.sectionLabel}>دسته‌بندی</Text>
          <View style={styles.categoryGrid}>
            {filteredCategories.map(cat => (
              <TouchableOpacity
                key={cat.id}
                style={[styles.categoryChip, category === cat.id && { backgroundColor: cat.color + '20', borderColor: cat.color }]}
                onPress={() => setCategory(cat.id)}
              >
                <Text style={[styles.categoryText, category === cat.id && { color: cat.color }]}>
                  {cat.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.sectionLabel}>توضیحات</Text>
          <TextInput
            style={styles.descInput}
            value={description}
            onChangeText={setDescription}
            placeholder="توضیحات (اختیاری)"
            placeholderTextColor={colors.textMuted}
            multiline
            textAlign="right"
          />

          <TouchableOpacity
            style={styles.recurringRow}
            onPress={() => setIsRecurring(!isRecurring)}
          >
            <View style={[styles.checkbox, isRecurring && styles.checkboxChecked]}>
              {isRecurring && <Check color="#fff" size={14} />}
            </View>
            <Text style={styles.recurringText}>تراکنش تکراری</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.deleteBtn} onPress={handleDelete}>
            <Trash2 color={colors.loss} size={18} />
            <Text style={styles.deleteText}>حذف تراکنش</Text>
          </TouchableOpacity>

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
  dateDisplay: {
    fontSize: fontSize.md,
    color: colors.gold,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  typeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  typeBtn: {
    flex: 1,
    paddingVertical: spacing.md,
    alignItems: 'center',
    borderRadius: borderRadius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  typeText: {
    fontSize: fontSize.md,
    color: colors.textMuted,
    fontWeight: '600' as const,
  },
  amountContainer: {
    marginBottom: spacing.xl,
    alignItems: 'center',
  },
  amountInput: {
    fontSize: 48,
    fontWeight: '800' as const,
    color: colors.text,
    textAlign: 'center',
    minWidth: 200,
    paddingVertical: spacing.lg,
  },
  sectionLabel: {
    fontSize: fontSize.md,
    fontWeight: '600' as const,
    color: colors.textSecondary,
    textAlign: 'right',
    marginBottom: spacing.sm,
  },
  currencyScroll: {
    marginBottom: spacing.xl,
  },
  currencyChip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: spacing.sm,
  },
  currencyChipActive: {
    backgroundColor: colors.gold + '20',
    borderColor: colors.gold,
  },
  currencyChipText: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
    fontWeight: '600' as const,
  },
  currencyChipTextActive: {
    color: colors.gold,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  categoryChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  categoryText: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
    fontWeight: '500' as const,
  },
  descInput: {
    backgroundColor: colors.inputBg,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    color: colors.text,
    fontSize: fontSize.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.xl,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  recurringRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    justifyContent: 'flex-end',
    marginBottom: spacing.xl,
  },
  recurringText: {
    fontSize: fontSize.md,
    color: colors.text,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.textMuted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxChecked: {
    backgroundColor: colors.gold,
    borderColor: colors.gold,
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.loss + '15',
    borderWidth: 1,
    borderColor: colors.loss + '30',
  },
  deleteText: {
    fontSize: fontSize.md,
    color: colors.loss,
    fontWeight: '600' as const,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: fontSize.lg,
    color: colors.textMuted,
  },
});


// NoHistoryGuard: a direct mount (deep link, notification, Expo Go relaunch)
// has no history — go to the dashboard immediately instead of dead-ending.
// X itself never uses RESET or replace: with history present it always
// dismisses back to where the user came from (dismissToRoot / router.back).
export default function EditTransactionScreenGuarded() {
  // State-based direct-mount guard: the imperative router is unavailable
  // during the first render (router.canGoBack() would throw on a cold launch
  // at this screen), so the decision reads the root navigation state instead.
  const isInitialRoute = useIsInitialRoute('edit-transaction');
  if (isInitialRoute) return <Redirect href="/" />;
  return <EditTransactionScreen />;
}
