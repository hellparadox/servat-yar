import React, { useCallback, useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useRouter, Redirect } from "expo-router";
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { ArrowDownCircle, ArrowUpCircle, Check, ClipboardList, Landmark, X } from 'lucide-react-native';
import { useApp } from '@/providers/AppProvider';
import { borderRadius, colors, fontSize, spacing } from '@/constants/theme';
import { AccountPicker } from '@/components/AccountPicker';
import { categories } from '@/constants/mockData';
import { normalizeDigits, parseBankSms } from '@/lib/smsParser';
import { formatShamsiDate, getShamsiToday, shamsiToGregorian, toPersianDigits } from '@/utils/jalali';
import { dismissToRoot, useIsInitialRoute } from "@/lib/navigation";

function SmsBankScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    addTransaction,
    primaryAccountNumber,
    setPrimaryAccountNumber,
    initialBalance,
    setInitialBalance,
    accounts,
  } = useApp();

  const [accountNumber, setAccountNumber] = useState<string>(primaryAccountNumber);
  const [balance, setBalance] = useState<string>(initialBalance > 0 ? String(initialBalance) : '');
  const [smsText, setSmsText] = useState<string>('');
  const [savedNotice, setSavedNotice] = useState<string>('');

  const parsed = useMemo(() => parseBankSms(smsText, accountNumber), [smsText, accountNumber]);
  // Only a deposit the user marks as salary starts a new salary cycle.
  const [isSalaryDeposit, setIsSalaryDeposit] = useState<boolean>(false);
  const [pickedAccount, setPickedAccount] = useState<string | null>(null);
  const [error, setError] = useState<string>('');
  // Bank name inside the SMS (بلو / تجارت) preselects the account.
  const detected = useMemo(() => {
    const hits = accounts.filter(a => {
      const bank = a.name.replace('بانک', '').trim();
      return bank.length > 1 && smsText.includes(bank);
    });
    return hits.length === 1 ? hits[0].id : null;
  }, [accounts, smsText]);
  const accountId = pickedAccount ?? detected;
  const parsedCategory = parsed?.type === 'income' ? (isSalaryDeposit ? 'salary' : 'سایر') : 'other';
  const category = categories.find(item => item.id === parsedCategory);

  const saveAccount = useCallback(() => {
    const cleanBalance = Number(normalizeDigits(balance).replace(/,/g, '')) || 0;
    setPrimaryAccountNumber(accountNumber.trim());
    setInitialBalance(cleanBalance);
    setSavedNotice('اطلاعات حساب ذخیره شد');
    if (Platform.OS !== 'web') void Haptics.selectionAsync();
  }, [accountNumber, balance, setInitialBalance, setPrimaryAccountNumber]);

  const registerSmsTransaction = useCallback(() => {
    if (!parsed) {
      Alert.alert('پیامک قابل تشخیص نیست', 'لطفاً متن کامل پیامک بانکی را وارد کنید.');
      return;
    }

    if (accounts.length > 0 && !accountId) { setError('حساب را انتخاب کنید'); return; }

    const today = getShamsiToday();
    const now = new Date();
    let shamsiDate = formatShamsiDate(today.jy, today.jm, today.jd);
    let isoDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    // Trust the SMS's own Shamsi date when the message carries one.
    if (parsed.shamsiDate) {
      const [jy, jm, jd] = parsed.shamsiDate.split('/').map(Number);
      if (jy && jm && jd) {
        shamsiDate = toPersianDigits(`${jy}/${String(jm).padStart(2, '0')}/${String(jd).padStart(2, '0')}`);
        const g = shamsiToGregorian(jy, jm, jd);
        isoDate = `${g.gy}-${String(g.gm).padStart(2, '0')}-${String(g.gd).padStart(2, '0')}`;
      }
    }
    const accountLabel = parsed.accountNumber ?? accountNumber.trim();
    addTransaction({
      id: `sms-${Date.now()}`,
      type: parsed.type,
      amount: parsed.amount,
      currency: 'toman',
      category: parsedCategory,
      categoryIcon: category?.icon ?? 'MoreHorizontal',
      description: `${parsed.type === 'income' ? 'واریز بانکی' : 'برداشت بانکی'}${accountLabel ? ` - حساب ${accountLabel}` : ''}`,
      date: isoDate,
      shamsiDate,
      isRecurring: false,
      accountId: accountId ?? undefined,
    });

    setSmsText('');
    setPickedAccount(null);
    setIsSalaryDeposit(false);
    setError('');
    setSavedNotice('تراکنش از روی پیامک ثبت شد');
    if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [accountId, accountNumber, accounts.length, addTransaction, category?.icon, parsed, parsedCategory]);

  const parsedColor = parsed?.type === 'income' ? colors.profit : colors.loss;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => dismissToRoot()} style={styles.iconButton} testID="sms-bank-close">
            <X color={colors.text} size={24} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>حساب و پیامک بانکی</Text>
          <TouchableOpacity onPress={saveAccount} style={styles.saveButton} testID="sms-bank-save-account">
            <Check color={colors.background} size={20} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <View style={styles.heroCard}>
            <View style={styles.heroIcon}>
              <Landmark color={colors.gold} size={30} />
            </View>
            <Text style={styles.heroTitle}>ثبت هوشمند تراکنش از پیامک</Text>
            <Text style={styles.heroText}>شماره حساب و موجودی اولیه را وارد کن، بعد متن پیامک بانک را اینجا Paste کن تا برنامه مبلغ و نوع واریز یا برداشت را تشخیص دهد.</Text>
          </View>

          <Text style={styles.label}>شماره حساب یا کارت</Text>
          <TextInput
            value={accountNumber}
            onChangeText={setAccountNumber}
            placeholder="مثلاً 6037... یا شماره حساب"
            placeholderTextColor={colors.textMuted}
            keyboardType="number-pad"
            style={styles.input}
            textAlign="right"
            testID="account-number-input"
          />

          <Text style={styles.label}>موجودی اولیه</Text>
          <TextInput
            value={balance}
            onChangeText={setBalance}
            placeholder="مثلاً 25000000"
            placeholderTextColor={colors.textMuted}
            keyboardType="number-pad"
            style={styles.input}
            textAlign="right"
            testID="initial-balance-input"
          />

          <Text style={styles.label}>متن پیامک بانک</Text>
          <TextInput
            value={smsText}
            onChangeText={setSmsText}
            placeholder="نمونه: برداشت مبلغ ۲۵۰,۰۰۰ ریال از حساب..."
            placeholderTextColor={colors.textMuted}
            multiline
            style={styles.smsInput}
            textAlign="right"
            textAlignVertical="top"
            testID="bank-sms-input"
          />

          {parsed ? (
            <View style={[styles.resultCard, { borderColor: parsedColor + '80' }]} testID="sms-parse-result">
              {parsed.type === 'income' ? <ArrowUpCircle color={colors.profit} size={30} /> : <ArrowDownCircle color={colors.loss} size={30} />}
              <View style={styles.resultTextWrap}>
                <Text style={[styles.resultType, { color: parsedColor }]}>{parsed.type === 'income' ? 'واریز / درآمد' : 'برداشت / هزینه'}</Text>
                <Text style={styles.resultAmount}>{toPersianDigits(parsed.amount.toLocaleString('en-US'))} تومان</Text>
                {parsed.accountNumber || parsed.shamsiDate ? (
                  <Text style={styles.resultMeta}>
                    {[
                      parsed.accountNumber ? `حساب ${toPersianDigits(parsed.accountNumber)}` : null,
                      parsed.shamsiDate ? `تاریخ ${toPersianDigits(parsed.shamsiDate)}` : null,
                    ].filter(Boolean).join('  •  ')}
                  </Text>
                ) : null}
              </View>
            </View>
          ) : (
            <View style={styles.emptyParseCard}>
              <ClipboardList color={colors.textMuted} size={26} />
              <Text style={styles.emptyParseText}>بعد از وارد کردن پیامک، نتیجه تشخیص اینجا نمایش داده می‌شود.</Text>
            </View>
          )}

          {parsed ? (
            <View style={styles.accountBox}>
              <AccountPicker accounts={accounts} value={accountId} onChange={id => { setPickedAccount(id); setError(''); }} />
              {parsed.type === 'income' ? (
                <TouchableOpacity onPress={() => setIsSalaryDeposit(v => !v)} accessibilityRole="checkbox" accessibilityState={{ checked: isSalaryDeposit }}>
                  <Text style={styles.salaryToggle}>{isSalaryDeposit ? '☑' : '☐'} این واریز، حقوق است</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}

          {error ? <Text style={styles.error}>{error}</Text> : null}
          {savedNotice ? <Text style={styles.notice}>{savedNotice}</Text> : null}

          <TouchableOpacity onPress={registerSmsTransaction} style={[styles.primaryButton, !parsed && styles.primaryButtonDisabled]} testID="register-sms-transaction">
            <Text style={styles.primaryButtonText}>ثبت تراکنش از پیامک</Text>
          </TouchableOpacity>

          <View style={styles.warningBox}>
            <Text style={styles.warningText}>خواندن خودکار SMS در Expo Go پشتیبانی نمی‌شود؛ برای همین فعلاً متن پیامک را دستی وارد می‌کنی و ثبت بقیه مراحل خودکار انجام می‌شود.</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  headerTitle: { color: colors.text, fontSize: fontSize.xl, fontWeight: '800' as const },
  iconButton: { padding: spacing.sm },
  saveButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  content: { padding: spacing.lg, paddingBottom: 48 },
  heroCard: { backgroundColor: colors.card, borderRadius: borderRadius.xxl, padding: spacing.xl, borderWidth: 1, borderColor: colors.border, marginBottom: spacing.xl },
  heroIcon: { width: 58, height: 58, borderRadius: 29, backgroundColor: colors.gold + '18', alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-end', marginBottom: spacing.md },
  heroTitle: { color: colors.text, fontSize: fontSize.xxl, fontWeight: '900' as const, textAlign: 'right', marginBottom: spacing.sm },
  heroText: { color: colors.textSecondary, fontSize: fontSize.md, lineHeight: 24, textAlign: 'right' },
  label: { color: colors.textSecondary, fontSize: fontSize.md, fontWeight: '700' as const, textAlign: 'right', marginBottom: spacing.sm, marginTop: spacing.md },
  input: { backgroundColor: colors.inputBg, borderRadius: borderRadius.lg, borderWidth: 1, borderColor: colors.border, color: colors.text, padding: spacing.lg, fontSize: fontSize.lg },
  smsInput: { minHeight: 132, backgroundColor: colors.inputBg, borderRadius: borderRadius.lg, borderWidth: 1, borderColor: colors.border, color: colors.text, padding: spacing.lg, fontSize: fontSize.md, lineHeight: 24 },
  resultCard: { marginTop: spacing.xl, borderWidth: 1.5, borderRadius: borderRadius.xl, padding: spacing.lg, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  resultTextWrap: { flex: 1, alignItems: 'flex-end' },
  resultType: { fontSize: fontSize.lg, fontWeight: '900' as const, marginBottom: spacing.xs },
  resultAmount: { color: colors.text, fontSize: fontSize.xxl, fontWeight: '900' as const },
  resultMeta: { color: colors.textSecondary, fontSize: fontSize.sm, marginTop: spacing.xs },
  emptyParseCard: { marginTop: spacing.xl, borderRadius: borderRadius.xl, padding: spacing.lg, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  emptyParseText: { flex: 1, color: colors.textMuted, textAlign: 'right', lineHeight: 22 },
  accountBox: { marginTop: spacing.lg },
  salaryToggle: { color: colors.text, textAlign: 'right', fontSize: fontSize.md },
  error: { color: colors.loss, textAlign: 'center', marginTop: spacing.md },
  notice: { color: colors.profit, textAlign: 'center', marginTop: spacing.lg, fontWeight: '700' as const },
  primaryButton: { backgroundColor: colors.gold, borderRadius: borderRadius.xl, paddingVertical: spacing.lg, alignItems: 'center', marginTop: spacing.xl },
  primaryButtonDisabled: { opacity: 0.45 },
  primaryButtonText: { color: colors.background, fontSize: fontSize.lg, fontWeight: '900' as const },
  warningBox: { marginTop: spacing.lg, backgroundColor: colors.orange + '18', borderColor: colors.orange + '55', borderWidth: 1, borderRadius: borderRadius.lg, padding: spacing.md },
  warningText: { color: colors.textSecondary, textAlign: 'right', lineHeight: 22, fontSize: fontSize.sm },
});


// NoHistoryGuard: a direct mount (deep link, notification, Expo Go relaunch)
// has no history — go to the dashboard immediately instead of dead-ending.
// X itself never uses RESET or replace: with history present it always
// dismisses back to where the user came from (dismissToRoot / router.back).
export default function SmsBankScreenGuarded() {
  // State-based direct-mount guard: the imperative router is unavailable
  // during the first render (router.canGoBack() would throw on a cold launch
  // at this screen), so the decision reads the root navigation state instead.
  const isInitialRoute = useIsInitialRoute('sms-bank');
  if (isInitialRoute) return <Redirect href="/" />;
  return <SmsBankScreen />;
}
