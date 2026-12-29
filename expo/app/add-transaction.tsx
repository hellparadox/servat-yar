import { Redirect } from "expo-router";
import { useIsInitialRoute } from "@/lib/navigation";
import React, { useState, useCallback } from 'react';
import { dismissToRoot } from "@/lib/navigation";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Platform, KeyboardAvoidingView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { X, Check } from 'lucide-react-native';
import { useApp } from '@/providers/AppProvider';
import { colors, spacing, borderRadius, fontSize } from '@/constants/theme';
import { AccountPicker } from '@/components/AccountPicker';
import { categories } from '@/constants/mockData';
import { getShamsiToday, formatShamsiDate, toPersianDigits } from '@/utils/jalali';
import type { TransactionType, CurrencyType } from '@/types';

function AddTransactionScreen() {
  const insets = useSafeAreaInsets();
  const { addTransaction, accounts, transferMoney } = useApp();
  const [accountId, setAccountId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const [type, setType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<CurrencyType>('toman');
  const [category, setCategory] = useState('food');
  const [description, setDescription] = useState('');
  const [isRecurring, setIsRecurring] = useState(false);

  const filteredCategories = categories.filter(c => c.type === type || type === 'transfer');

  const handleSave = useCallback(async () => {
    if (saving) return;
    const parsedAmount = parseFloat(amount);
    if (!parsedAmount || parsedAmount <= 0) { setError('مبلغ را وارد کنید'); return; }
    if (accounts.length > 0 && !accountId) { setError('حساب را انتخاب کنید'); return; }

    if (Platform.OS !== 'web') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }

    const today = getShamsiToday();
    const shamsiDate = formatShamsiDate(today.jy, today.jm, today.jd);
    const now = new Date();
    // Local calendar day, so it always matches the Shamsi date above.
    const isoDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    if (type === 'transfer') {
      const destination = accounts.find(a => a.id !== accountId);
      if (!accountId || !destination) { setError('برای انتقال دو حساب لازم است'); return; }
      setSaving(true);
      const result = await transferMoney({
        fromAccountId: accountId, toAccountId: destination.id, amount: parsedAmount,
        date: isoDate, shamsiDate, note: description,
      });
      if (!result.ok) { setSaving(false); setError(result.error ?? 'انتقال انجام نشد'); return; }
      dismissToRoot();
      return;
    }
    const cat = categories.find(c => c.id === category);

    addTransaction({
      id: Date.now().toString(),
      type,
      amount: parsedAmount,
      currency,
      category,
      categoryIcon: cat?.icon ?? 'MoreHorizontal',
      description: description || (cat?.name ?? ''),
      date: isoDate,
      accountId: accountId ?? undefined,
      shamsiDate,
      isRecurring,
    });

    dismissToRoot();
  }, [saving, amount, type, currency, category, description, isRecurring, accountId, accounts, addTransaction, transferMoney]);

  const currencies: { key: CurrencyType; label: string }[] = [
    { key: 'toman', label: 'تومان' },
    { key: 'usd', label: 'دلار' },
    { key: 'gold_gram', label: 'طلا (گرم)' },
    { key: 'btc', label: 'BTC' },
    { key: 'eth', label: 'ETH' },
    { key: 'usdt', label: 'USDT' },
  ];

  const today = getShamsiToday();
  const todayStr = `${toPersianDigits(today.jd)} ${['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'][today.jm - 1]} ${toPersianDigits(today.jy)}`;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => dismissToRoot()} style={styles.closeBtn}>
            <X color={colors.text} size={24} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>تراکنش جدید</Text>
          <TouchableOpacity onPress={() => void handleSave()} style={styles.saveBtn} testID="save-transaction">
            <Check color={colors.background} size={20} />
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <Text style={styles.dateDisplay}>{todayStr}</Text>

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
              testID="amount-input"
            />
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}
          <AccountPicker
            accounts={accounts}
            value={accountId}
            onChange={id => { setAccountId(id); setError(''); }}
            label={type === 'transfer' ? 'از حساب' : 'حساب'}
          />
          {type === 'transfer' && accountId ? (
            <Text style={styles.transferHint}>به: {accounts.find(a => a.id !== accountId)?.name ?? 'حساب دیگری وجود ندارد'}</Text>
          ) : null}

          {type !== 'transfer' && (<>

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

          </>)}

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

          {type !== 'transfer' && <TouchableOpacity
            style={styles.recurringRow}
            onPress={() => setIsRecurring(!isRecurring)}
          >
            <View style={[styles.checkbox, isRecurring && styles.checkboxChecked]}>
              {isRecurring && <Check color="#fff" size={14} />}
            </View>
            <Text style={styles.recurringText}>تراکنش تکراری</Text>
          </TouchableOpacity>}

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
  error: { color: colors.loss, textAlign: 'center', marginBottom: spacing.md, fontSize: fontSize.md },
  transferHint: { color: colors.textSecondary, textAlign: 'right', marginTop: -spacing.md, marginBottom: spacing.xl },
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
});


// NoHistoryGuard: a direct mount (deep link, notification, Expo Go relaunch)
// has no history — go to the dashboard immediately instead of dead-ending.
// X itself never uses RESET or replace: with history present it always
// dismisses back to where the user came from (dismissToRoot / router.back).
export default function AddTransactionScreenGuarded() {
  // State-based direct-mount guard: the imperative router is unavailable
  // during the first render (router.canGoBack() would throw on a cold launch
  // at this screen), so the decision reads the root navigation state instead.
  const isInitialRoute = useIsInitialRoute('add-transaction');
  if (isInitialRoute) return <Redirect href="/" />;
  return <AddTransactionScreen />;
}
