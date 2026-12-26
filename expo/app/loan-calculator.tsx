import React, { useState, useMemo, useCallback } from 'react';
import { dismissToRoot, useIsInitialRoute } from "@/lib/navigation";
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { useRouter, Redirect } from "expo-router";
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import {
  X, Calculator, ChevronDown, ChevronUp, Percent, Clock, Wallet,
  FileText, TrendingDown, DollarSign,
} from 'lucide-react-native';
import { colors, spacing, borderRadius, fontSize } from '@/constants/theme';
import { abbreviateNumber, formatNumber } from '@/utils/formatters';
import { toPersianDigits } from '@/utils/jalali';

type CalculationMethod = 'standard' | 'simple';

interface AmortizationRow {
  month: number;
  payment: number;
  principal: number;
  interest: number;
  remainingBalance: number;
}

function LoanCalculatorScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [loanAmount, setLoanAmount] = useState('100000000');
  const [annualRate, setAnnualRate] = useState('18');
  const [termMonths, setTermMonths] = useState('12');
  const [method, setMethod] = useState<CalculationMethod>('standard');
  const [showSchedule, setShowSchedule] = useState(false);

  const loanAmountNum = parseFloat(loanAmount) || 0;
  const annualRateNum = parseFloat(annualRate) || 0;
  const termNum = parseInt(termMonths, 10) || 1;

  // Standard Iranian banking formula: compound interest with equal monthly payments
  // Monthly rate = annual rate / 12
  // Payment = P * r * (1+r)^n / ((1+r)^n - 1)
  const calculation = useMemo(() => {
    const monthlyRate = (annualRateNum / 100) / 12;

    let monthlyPayment: number;
    let totalPayment: number;
    let totalInterest: number;
    let schedule: AmortizationRow[];

    if (method === 'simple') {
      // Simple (non-compound) interest - common in Iranian Qarz al-Hasaneh loans
      // Total interest = P * r * n
      totalInterest = loanAmountNum * monthlyRate * termNum;
      totalPayment = loanAmountNum + totalInterest;
      monthlyPayment = totalPayment / termNum;

      schedule = [];
      let remaining = loanAmountNum;
      const principalPerMonth = loanAmountNum / termNum;
      const interestPerMonth = totalInterest / termNum;
      for (let m = 1; m <= termNum; m++) {
        remaining -= principalPerMonth;
        schedule.push({
          month: m,
          payment: monthlyPayment,
          principal: principalPerMonth,
          interest: interestPerMonth,
          remainingBalance: Math.max(remaining, 0),
        });
      }
    } else {
      // Standard compound interest (annuity formula)
      if (monthlyRate === 0) {
        monthlyPayment = loanAmountNum / termNum;
        totalInterest = 0;
      } else {
        const factor = Math.pow(1 + monthlyRate, termNum);
        monthlyPayment = loanAmountNum * monthlyRate * factor / (factor - 1);
      }
      totalPayment = monthlyPayment * termNum;
      totalInterest = totalPayment - loanAmountNum;

      schedule = [];
      let remaining = loanAmountNum;
      for (let m = 1; m <= termNum; m++) {
        const interestPayment = remaining * monthlyRate;
        const principalPayment = monthlyPayment - interestPayment;
        remaining -= principalPayment;
        schedule.push({
          month: m,
          payment: monthlyPayment,
          principal: principalPayment,
          interest: interestPayment,
          remainingBalance: Math.max(remaining, 0),
        });
      }
    }

    return {
      monthlyPayment,
      totalPayment,
      totalInterest,
      schedule,
    };
  }, [loanAmountNum, annualRateNum, termNum, method]);

  const { monthlyPayment, totalPayment, totalInterest, schedule } = calculation;

  const toggleSchedule = useCallback(() => {
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowSchedule(prev => !prev);
  }, []);

  const quickAmounts = [
    { label: '۱۰ میلیون', value: '10000000' },
    { label: '۵۰ میلیون', value: '50000000' },
    { label: '۱۰۰ میلیون', value: '100000000' },
    { label: '۲۰۰ میلیون', value: '200000000' },
  ];

  const quickTerms = [
    { label: '۶ ماه', value: '6' },
    { label: '۱۲ ماه', value: '12' },
    { label: '۲۴ ماه', value: '24' },
    { label: '۳۶ ماه', value: '36' },
  ];

  const quickRates = [
    { label: '۴٪', value: '4' },
    { label: '۱۲٪', value: '12' },
    { label: '۱۸٪', value: '18' },
    { label: '۲۳٪', value: '23' },
  ];

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => dismissToRoot()} style={styles.closeBtn}>
          <X color={colors.textSecondary} size={22} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Calculator color={colors.gold} size={20} />
          <Text style={styles.headerTitle}>محاسبه‌گر وام</Text>
        </View>
        <View style={styles.closeBtn} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {/* Input Fields */}
          <View style={styles.inputCard}>
            {/* Loan Amount */}
            <View style={styles.inputGroup}>
              <View style={styles.inputLabelRow}>
                <DollarSign color={colors.gold} size={16} />
                <Text style={styles.inputLabel}>مبلغ وام (تومان)</Text>
              </View>
              <TextInput
                style={styles.input}
                value={loanAmount}
                onChangeText={setLoanAmount}
                keyboardType="numeric"
                placeholder="مبلغ وام"
                placeholderTextColor={colors.textMuted}
                textAlign="right"
              />
              <View style={styles.quickRow}>
                {quickAmounts.map(q => (
                  <TouchableOpacity
                    key={q.value}
                    style={[styles.quickChip, loanAmount === q.value && styles.quickChipActive]}
                    onPress={() => {
                      setLoanAmount(q.value);
                      if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    }}
                  >
                    <Text style={[styles.quickChipText, loanAmount === q.value && styles.quickChipTextActive]}>
                      {q.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Interest Rate */}
            <View style={styles.inputGroup}>
              <View style={styles.inputLabelRow}>
                <Percent color={colors.gold} size={16} />
                <Text style={styles.inputLabel}>نرخ سود سالانه (٪)</Text>
              </View>
              <TextInput
                style={styles.input}
                value={annualRate}
                onChangeText={setAnnualRate}
                keyboardType="numeric"
                placeholder="نرخ سود"
                placeholderTextColor={colors.textMuted}
                textAlign="right"
              />
              <View style={styles.quickRow}>
                {quickRates.map(q => (
                  <TouchableOpacity
                    key={q.value}
                    style={[styles.quickChip, annualRate === q.value && styles.quickChipActive]}
                    onPress={() => {
                      setAnnualRate(q.value);
                      if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    }}
                  >
                    <Text style={[styles.quickChipText, annualRate === q.value && styles.quickChipTextActive]}>
                      {q.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Term */}
            <View style={styles.inputGroup}>
              <View style={styles.inputLabelRow}>
                <Clock color={colors.gold} size={16} />
                <Text style={styles.inputLabel}>مدت بازپرداخت (ماه)</Text>
              </View>
              <TextInput
                style={styles.input}
                value={termMonths}
                onChangeText={setTermMonths}
                keyboardType="numeric"
                placeholder="تعداد ماه"
                placeholderTextColor={colors.textMuted}
                textAlign="right"
              />
              <View style={styles.quickRow}>
                {quickTerms.map(q => (
                  <TouchableOpacity
                    key={q.value}
                    style={[styles.quickChip, termMonths === q.value && styles.quickChipActive]}
                    onPress={() => {
                      setTermMonths(q.value);
                      if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    }}
                  >
                    <Text style={[styles.quickChipText, termMonths === q.value && styles.quickChipTextActive]}>
                      {q.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Method Selector */}
            <View style={styles.methodRow}>
              <Text style={styles.methodLabel}>روش محاسبه:</Text>
              <View style={styles.methodBtns}>
                <TouchableOpacity
                  style={[styles.methodBtn, method === 'standard' && styles.methodBtnActive]}
                  onPress={() => {
                    setMethod('standard');
                    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  }}
                >
                  <Text style={[styles.methodBtnText, method === 'standard' && styles.methodBtnTextActive]}>
                    سود مرکب (معمول)
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.methodBtn, method === 'simple' && styles.methodBtnActive]}
                  onPress={() => {
                    setMethod('simple');
                    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  }}
                >
                  <Text style={[styles.methodBtnText, method === 'simple' && styles.methodBtnTextActive]}>
                    سود ساده
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Results Card */}
          {loanAmountNum > 0 && termNum > 0 && (
            <LinearGradient
              colors={['#2a2a4a', '#1a1a2e']}
              style={styles.resultCard}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <Text style={styles.resultTitle}>نتیجه محاسبه</Text>

              <View style={styles.resultMain}>
                <Text style={styles.resultMainLabel}>قسط ماهانه</Text>
                <Text style={styles.resultMainValue}>{formatNumber(Math.round(monthlyPayment))}</Text>
                <Text style={styles.resultMainUnit}>تومان</Text>
              </View>

              <View style={styles.resultDetails}>
                <View style={styles.resultDetailItem}>
                  <View style={[styles.resultDetailIcon, { backgroundColor: colors.accent + '20' }]}>
                    <Wallet color={colors.accent} size={18} />
                  </View>
                  <Text style={styles.resultDetailLabel}>کل بازپرداخت</Text>
                  <Text style={styles.resultDetailValue}>{abbreviateNumber(Math.round(totalPayment))}</Text>
                </View>
                <View style={styles.resultDivider} />
                <View style={styles.resultDetailItem}>
                  <View style={[styles.resultDetailIcon, { backgroundColor: colors.loss + '20' }]}>
                    <TrendingDown color={colors.loss} size={18} />
                  </View>
                  <Text style={styles.resultDetailLabel}>کل سود</Text>
                  <Text style={[styles.resultDetailValue, { color: colors.loss }]}>
                    {abbreviateNumber(Math.round(totalInterest))}
                  </Text>
                </View>
                <View style={styles.resultDivider} />
                <View style={styles.resultDetailItem}>
                  <View style={[styles.resultDetailIcon, { backgroundColor: colors.profit + '20' }]}>
                    <Percent color={colors.profit} size={18} />
                  </View>
                  <Text style={styles.resultDetailLabel}>نسبت سود به اصل</Text>
                  <Text style={[styles.resultDetailValue, { color: colors.gold }]}>
                    {loanAmountNum > 0 ? ((totalInterest / loanAmountNum) * 100).toFixed(1) : '0'}%
                  </Text>
                </View>
              </View>
            </LinearGradient>
          )}

          {/* Amortization Schedule */}
          {schedule.length > 0 && (
            <View style={styles.scheduleCard}>
              <TouchableOpacity style={styles.scheduleHeader} onPress={toggleSchedule} activeOpacity={0.7}>
                <View style={styles.scheduleHeaderLeft}>
                  <FileText color={colors.gold} size={18} />
                  <Text style={styles.scheduleTitle}>جدول استهلاک</Text>
                </View>
                {showSchedule ? (
                  <ChevronUp color={colors.textSecondary} size={20} />
                ) : (
                  <ChevronDown color={colors.textSecondary} size={20} />
                )}
              </TouchableOpacity>

              {showSchedule && (
                <View style={styles.scheduleTable}>
                  {/* Table Header */}
                  <View style={styles.tableHeader}>
                    <Text style={[styles.th, { flex: 0.5 }]}>ماه</Text>
                    <Text style={[styles.th, { flex: 1.2 }]}>قسط</Text>
                    <Text style={[styles.th, { flex: 1 }]}>اصل</Text>
                    <Text style={[styles.th, { flex: 1 }]}>سود</Text>
                    <Text style={[styles.th, { flex: 1.2 }]}>مانده</Text>
                  </View>

                  {schedule.slice(0, 24).map(row => (
                    <View key={row.month} style={styles.tableRow}>
                      <Text style={[styles.td, { flex: 0.5 }]}>{toPersianDigits(row.month)}</Text>
                      <Text style={[styles.td, { flex: 1.2 }]}>{abbreviateNumber(Math.round(row.payment))}</Text>
                      <Text style={[styles.td, { flex: 1, color: colors.profit }]}>{abbreviateNumber(Math.round(row.principal))}</Text>
                      <Text style={[styles.td, { flex: 1, color: colors.loss }]}>{abbreviateNumber(Math.round(row.interest))}</Text>
                      <Text style={[styles.td, { flex: 1.2 }]}>{abbreviateNumber(Math.round(row.remainingBalance))}</Text>
                    </View>
                  ))}

                  {schedule.length > 24 && (
                    <Text style={styles.moreRows}>
                      ... و {toPersianDigits(schedule.length - 24)} ماه دیگر
                    </Text>
                  )}
                </View>
              )}
            </View>
          )}

          {/* Interest Rate Info */}
          <View style={styles.infoCard}>
            <Text style={styles.infoTitle}>راهنمای نرخ‌های سود</Text>
            <View style={styles.infoItem}>
              <Text style={styles.infoName}>وام قرض‌الحسنه</Text>
              <Text style={styles.infoRate}>۰٪ تا ۴٪</Text>
            </View>
            <View style={styles.infoItem}>
              <Text style={styles.infoName}>وام مسکن</Text>
              <Text style={styles.infoRate}>۱۲٪ تا ۱۸٪</Text>
            </View>
            <View style={styles.infoItem}>
              <Text style={styles.infoName}>وام خودرو</Text>
              <Text style={styles.infoRate}>۱۸٪ تا ۲۳٪</Text>
            </View>
            <View style={styles.infoItem}>
              <Text style={styles.infoName}>وام مرابحه</Text>
              <Text style={styles.infoRate}>۱۸٪ تا ۲۳٪</Text>
            </View>
            <View style={styles.infoItem}>
              <Text style={styles.infoName}>وام جعاله</Text>
              <Text style={styles.infoRate}>۱۸٪ تا ۲۳٪</Text>
            </View>
          </View>

          <View style={{ height: 40 }} />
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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 0.5,
    borderBottomColor: colors.border,
  },
  closeBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  headerTitle: {
    fontSize: fontSize.xl,
    fontWeight: '700' as const,
    color: colors.text,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.lg,
  },
  inputCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  inputGroup: {
    marginBottom: spacing.xl,
  },
  inputLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
    justifyContent: 'flex-end',
  },
  inputLabel: {
    fontSize: fontSize.md,
    fontWeight: '600' as const,
    color: colors.text,
  },
  input: {
    backgroundColor: colors.inputBg,
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    color: colors.text,
    fontSize: fontSize.xl,
    fontWeight: '700' as const,
    borderWidth: 1,
    borderColor: colors.border,
    textAlign: 'right',
  },
  quickRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
    justifyContent: 'flex-end',
  },
  quickChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: borderRadius.full,
    backgroundColor: colors.surfaceLight,
    borderWidth: 1,
    borderColor: colors.border,
  },
  quickChipActive: {
    backgroundColor: colors.gold + '20',
    borderColor: colors.gold,
  },
  quickChipText: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    fontWeight: '600' as const,
  },
  quickChipTextActive: {
    color: colors.gold,
  },
  methodRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing.md,
    borderTopWidth: 0.5,
    borderTopColor: colors.border,
  },
  methodLabel: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  methodBtns: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  methodBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.sm,
    backgroundColor: colors.surfaceLight,
  },
  methodBtnActive: {
    backgroundColor: colors.gold + '20',
  },
  methodBtnText: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    fontWeight: '600' as const,
  },
  methodBtnTextActive: {
    color: colors.gold,
  },
  resultCard: {
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  resultTitle: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  resultMain: {
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  resultMainLabel: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
  },
  resultMainValue: {
    fontSize: fontSize.display,
    fontWeight: '800' as const,
    color: colors.gold,
    marginTop: spacing.xs,
  },
  resultMainUnit: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
  },
  resultDetails: {
    flexDirection: 'row',
    width: '100%',
    paddingTop: spacing.lg,
    borderTopWidth: 0.5,
    borderTopColor: colors.border,
  },
  resultDetailItem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  resultDetailIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  resultDetailLabel: {
    fontSize: 10,
    color: colors.textMuted,
  },
  resultDetailValue: {
    fontSize: fontSize.md,
    fontWeight: '700' as const,
    color: colors.text,
  },
  resultDivider: {
    width: 1,
    backgroundColor: colors.border,
    marginHorizontal: spacing.xs,
  },
  scheduleCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  scheduleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  scheduleHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  scheduleTitle: {
    fontSize: fontSize.lg,
    fontWeight: '700' as const,
    color: colors.text,
  },
  scheduleTable: {
    marginTop: spacing.lg,
  },
  tableHeader: {
    flexDirection: 'row',
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.gold + '40',
  },
  th: {
    fontSize: fontSize.xs,
    fontWeight: '700' as const,
    color: colors.gold,
    textAlign: 'center',
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: spacing.sm,
    borderBottomWidth: 0.5,
    borderBottomColor: colors.border,
  },
  td: {
    fontSize: fontSize.xs,
    color: colors.text,
    textAlign: 'center',
  },
  moreRows: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: spacing.md,
  },
  infoCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  infoTitle: {
    fontSize: fontSize.md,
    fontWeight: '700' as const,
    color: colors.text,
    textAlign: 'right',
    marginBottom: spacing.md,
  },
  infoItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderTopWidth: 0.5,
    borderTopColor: colors.border,
  },
  infoName: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  infoRate: {
    fontSize: fontSize.sm,
    fontWeight: '600' as const,
    color: colors.gold,
  },
});


// NoHistoryGuard: a direct mount (deep link, notification, Expo Go relaunch)
// has no history — go to the dashboard immediately instead of dead-ending.
// X itself never uses RESET or replace: with history present it always
// dismisses back to where the user came from (dismissToRoot / router.back).
export default function LoanCalculatorScreenGuarded() {
  // State-based direct-mount guard: the imperative router is unavailable
  // during the first render (router.canGoBack() would throw on a cold launch
  // at this screen), so the decision reads the root navigation state instead.
  const isInitialRoute = useIsInitialRoute('loan-calculator');
  if (isInitialRoute) return <Redirect href="/" />;
  return <LoanCalculatorScreen />;
}
