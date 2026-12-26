import { Redirect } from "expo-router";
import React, { useMemo, useState, useCallback } from 'react';
import { dismissToRoot, useIsInitialRoute } from "@/lib/navigation";
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView, Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import {
  X, TrendingUp, TrendingDown, Wallet, Calendar, AlertTriangle,
  CheckCircle2, ArrowUpRight,
} from 'lucide-react-native';
import { useApp } from '@/providers/AppProvider';
import { colors, spacing, borderRadius, fontSize } from '@/constants/theme';
import { getShamsiToday, formatShamsiDate, getShamsiMonthName, getShamsiMonthDays, toPersianDigits } from '@/utils/jalali';
import { abbreviateNumber } from '@/utils/formatters';

interface DailyProjection {
  day: number;
  shamsiStr: string;
  dayLabel: string;
  balance: number;
  income: number;
  expense: number;
  events: { label: string; amount: number; type: 'income' | 'expense' }[];
  isToday: boolean;
  isWeekend: boolean;
}

function BalanceForecastScreen() {
  const insets = useSafeAreaInsets();
  const {
    transactions, installments, bills, subscriptions,
    totalIncome, totalExpense, initialBalance,
  } = useApp();

  const today = getShamsiToday();
  const FORECAST_DAYS = 30;

  const currentBalance = initialBalance + totalIncome - totalExpense;

  const forecast = useMemo(() => {
    const days: DailyProjection[] = [];

    // Build recurring events
    const recurringIncome: { label: string; amount: number; dayOfMonth: number }[] = [];
    const recurringExpense: { label: string; amount: number; dayOfMonth: number }[] = [];

    // From recurring transactions
    transactions.filter(t => t.isRecurring).forEach(t => {
      const dayMatch = t.shamsiDate.match(/\d{4}\/\d{2}\/(\d{2})/);
      const day = dayMatch ? parseInt(dayMatch[1]) : 15;
      if (t.type === 'income') {
        recurringIncome.push({ label: t.description, amount: t.amount, dayOfMonth: day });
      } else {
        recurringExpense.push({ label: t.description, amount: t.amount, dayOfMonth: day });
      }
    });

    // From installments
    installments.forEach(i => {
      if (i.paidInstallments < i.totalInstallments) {
        recurringExpense.push({
          label: `قسط ${i.lenderName}`,
          amount: i.monthlyPayment,
          dayOfMonth: i.dueDay || 1,
        });
      }
    });

    // From bills
    bills.filter(b => !b.isPaid && b.isRecurring).forEach(b => {
      const dayMatch = b.shamsiDueDate.match(/\d{4}\/\d{2}\/(\d{2})/);
      const day = dayMatch ? parseInt(dayMatch[1]) : 1;
      recurringExpense.push({ label: b.name, amount: b.amount, dayOfMonth: day });
    });

    // From subscriptions
    subscriptions.filter(s => s.isActive).forEach(s => {
      const dayMatch = s.shamsiNextPaymentDate.match(/\d{4}\/\d{2}\/(\d{2})/);
      const day = dayMatch ? parseInt(dayMatch[1]) : 1;
      recurringExpense.push({ label: s.name, amount: s.amount, dayOfMonth: day });
    });

    // Simulate 30 days
    let runningBalance = currentBalance;
    let currentJM = today.jm;
    let currentJY = today.jy;
    let currentJD = today.jd;

    for (let i = 0; i < FORECAST_DAYS; i++) {
      const monthDays = getShamsiMonthDays(currentJY, currentJM);

      const dailyIncome = recurringIncome
        .filter(ri => ri.dayOfMonth === currentJD)
        .reduce((s, ri) => s + ri.amount, 0);
      const dailyExpense = recurringExpense
        .filter(re => re.dayOfMonth === currentJD)
        .reduce((s, re) => s + re.amount, 0);

      const events = [
        ...recurringIncome.filter(ri => ri.dayOfMonth === currentJD).map(ri => ({ label: ri.label, amount: ri.amount, type: 'income' as const })),
        ...recurringExpense.filter(re => re.dayOfMonth === currentJD).map(re => ({ label: re.label, amount: re.amount, type: 'expense' as const })),
      ];

      runningBalance = runningBalance + dailyIncome - dailyExpense;

      // Weekend check: Friday (Jom'eh) is Persian weekday 6
      // We need to compute Persian weekday. Let's use a simpler approach.
      const shamsiStr = formatShamsiDate(currentJY, currentJM, currentJD);
      // Compute weekday using jalaali
      const jalaali = require('jalaali-js');
      const g = jalaali.toGregorian(currentJY, currentJM, currentJD);
      const d = new Date(g.gy, g.gm - 1, g.gd);
      const jsWD = d.getDay();
      const persianWD = jsWD === 6 ? 0 : jsWD + 1;
      const isWeekend = persianWD === 6; // Jom'eh (Friday)

      days.push({
        day: currentJD,
        shamsiStr,
        dayLabel: `${toPersianDigits(currentJD)} ${getShamsiMonthName(currentJM)}`,
        balance: runningBalance,
        income: dailyIncome,
        expense: dailyExpense,
        events,
        isToday: i === 0,
        isWeekend,
      });

      // Move to next day
      currentJD++;
      if (currentJD > monthDays) {
        currentJD = 1;
        currentJM++;
        if (currentJM > 12) {
          currentJM = 1;
          currentJY++;
        }
      }
    }

    return days;
  }, [currentBalance, transactions, installments, bills, subscriptions, today, FORECAST_DAYS]);

  const minBalance = Math.min(...forecast.map(d => d.balance), currentBalance);
  const maxBalance = Math.max(...forecast.map(d => d.balance), currentBalance);
  const balanceRange = maxBalance - minBalance || 1;

  const lowestDay = forecast.reduce((min, d) => d.balance < min.balance ? d : min, forecast[0]);
  const highestDay = forecast.reduce((max, d) => d.balance > max.balance ? d : max, forecast[0]);
  const endBalance = forecast[forecast.length - 1]?.balance ?? currentBalance;
  const netChange = endBalance - currentBalance;

  const totalUpcomingExpense = forecast.reduce((s, d) => s + d.expense, 0);
  const totalUpcomingIncome = forecast.reduce((s, d) => s + d.income, 0);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => dismissToRoot()} style={styles.closeBtn}>
          <X color={colors.textSecondary} size={22} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <TrendingUp color={colors.gold} size={20} />
          <Text style={styles.headerTitle}>پیش‌بینی موجودی</Text>
        </View>
        <View style={styles.closeBtn} />
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Current Balance */}
        <LinearGradient
          colors={['#2a2a4a', '#1a1a2e']}
          style={styles.balanceCard}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <Text style={styles.balanceLabel}>موجودی فعلی</Text>
          <Text style={styles.balanceValue}>{abbreviateNumber(currentBalance)}</Text>
          <Text style={styles.balanceCurrency}>تومان</Text>
          <View style={styles.balanceForecastRow}>
            <View style={styles.balanceForecastItem}>
              <Text style={styles.balanceForecastLabel}>۳۰ روز آینده</Text>
              <Text style={[styles.balanceForecastValue, { color: netChange >= 0 ? colors.profit : colors.loss }]}>
                {netChange >= 0 ? '+' : ''}{abbreviateNumber(netChange)}
              </Text>
            </View>
            <View style={styles.balanceForecastDivider} />
            <View style={styles.balanceForecastItem}>
              <Text style={styles.balanceForecastLabel}>موجودی نهایی</Text>
              <Text style={styles.balanceForecastValue}>{abbreviateNumber(endBalance)}</Text>
            </View>
          </View>
        </LinearGradient>

        {/* Summary Cards */}
        <View style={styles.summaryRow}>
          <View style={styles.summaryCard}>
            <View style={[styles.summaryIcon, { backgroundColor: colors.profit + '15' }]}>
              <TrendingUp color={colors.profit} size={20} />
            </View>
            <Text style={styles.summaryLabel}>درآمد پیش‌بینی</Text>
            <Text style={[styles.summaryValue, { color: colors.profit }]}>
              {abbreviateNumber(totalUpcomingIncome)}
            </Text>
          </View>
          <View style={styles.summaryCard}>
            <View style={[styles.summaryIcon, { backgroundColor: colors.loss + '15' }]}>
              <TrendingDown color={colors.loss} size={20} />
            </View>
            <Text style={styles.summaryLabel}>هزینه پیش‌بینی</Text>
            <Text style={[styles.summaryValue, { color: colors.loss }]}>
              {abbreviateNumber(totalUpcomingExpense)}
            </Text>
          </View>
        </View>

        {/* Mini Sparkline Chart */}
        <View style={styles.chartCard}>
          <Text style={styles.sectionTitle}>روند ۳۰ روزه</Text>
          <View style={styles.chartArea}>
            {/* Y-axis labels */}
            <View style={styles.yAxis}>
              <Text style={styles.yLabel}>{abbreviateNumber(maxBalance)}</Text>
              <Text style={styles.yLabel}>{abbreviateNumber(Math.round((maxBalance + minBalance) / 2))}</Text>
              <Text style={styles.yLabel}>{abbreviateNumber(minBalance)}</Text>
            </View>
            <View style={styles.chartBars}>
              {forecast.map((d, i) => {
                const height = ((d.balance - minBalance) / balanceRange) * 100;
                const isBarPositive = d.balance >= currentBalance;
                return (
                  <View key={i} style={styles.chartBarCol}>
                    <View style={[styles.chartBarTrack, { height: '100%' }]}>
                      <View style={[
                        styles.chartBar,
                        {
                          height: `${height}%` as `${number}%`,
                          backgroundColor: isBarPositive ? colors.profit + '30' : colors.loss + '30',
                          borderTopColor: isBarPositive ? colors.profit : colors.loss,
                        },
                      ]} />
                    </View>
                    {d.events.length > 0 && (
                      <View style={[styles.eventDot, { backgroundColor: d.events[0].type === 'income' ? colors.profit : colors.loss }]} />
                    )}
                    {(i % 5 === 0 || i === 0 || d.isToday) && (
                      <Text style={[styles.xLabel, d.isToday && { color: colors.gold }]}>
                        {d.isToday ? 'امروز' : toPersianDigits(d.day)}
                      </Text>
                    )}
                  </View>
                );
              })}
            </View>
          </View>
          <View style={styles.chartLegend}>
            <View style={styles.legendItem}>
              <View style={[styles.legendLine, { backgroundColor: colors.profit }]} />
              <Text style={styles.legendText}>بالای موجودی فعلی</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendLine, { backgroundColor: colors.loss }]} />
              <Text style={styles.legendText}>پایین‌تر از موجودی فعلی</Text>
            </View>
          </View>
        </View>

        {/* Alerts */}
        <View style={styles.alertsCard}>
          <Text style={styles.sectionTitle}>هشدارها و نکات</Text>

          {lowestDay.balance < 0 && (
            <View style={styles.alertItem}>
              <AlertTriangle color={colors.loss} size={18} />
              <View style={styles.alertContent}>
                <Text style={[styles.alertTitle, { color: colors.loss }]}>موجودی منفی در {lowestDay.dayLabel}</Text>
                <Text style={styles.alertDesc}>
                  موجودی شما به {abbreviateNumber(lowestDay.balance)} تومان می‌رسد
                </Text>
              </View>
            </View>
          )}

          {lowestDay.balance >= 0 && lowestDay.balance < currentBalance * 0.2 && (
            <View style={styles.alertItem}>
              <AlertTriangle color={colors.orange} size={18} />
              <View style={styles.alertContent}>
                <Text style={[styles.alertTitle, { color: colors.orange }]}>کاهش قابل توجه موجودی</Text>
                <Text style={styles.alertDesc}>
                  موجودی در {lowestDay.dayLabel} به {abbreviateNumber(lowestDay.balance)} تومان می‌رسد
                </Text>
              </View>
            </View>
          )}

          {netChange >= 0 && (
            <View style={styles.alertItem}>
              <CheckCircle2 color={colors.profit} size={18} />
              <View style={styles.alertContent}>
                <Text style={[styles.alertTitle, { color: colors.profit }]}>روند مثبت</Text>
                <Text style={styles.alertDesc}>
                  با روند فعلی، موجودی شما در ۳۰ روز آینده افزایش می‌یابد
                </Text>
              </View>
            </View>
          )}

          {forecast.filter(d => d.events.length > 0).length === 0 && (
            <View style={styles.alertItem}>
              <Calendar color={colors.textMuted} size={18} />
              <View style={styles.alertContent}>
                <Text style={[styles.alertTitle, { color: colors.textSecondary }]}>بدون رویداد تکرارشونده</Text>
                <Text style={styles.alertDesc}>
                  تراکنش تکرارشونده‌ای برای پیش‌بینی یافت نشد. تراکنش‌های خود را تکرارشونده کنید.
                </Text>
              </View>
            </View>
          )}
        </View>

        {/* Upcoming Events List */}
        <View style={styles.eventsCard}>
          <Text style={styles.sectionTitle}>رویدادهای پیش رو</Text>
          {forecast.filter(d => d.events.length > 0).slice(0, 10).map((d, i) => (
            <View key={i}>
              <View style={styles.eventHeader}>
                <Text style={styles.eventDate}>{d.dayLabel}</Text>
                <Text style={styles.eventBalance}>{abbreviateNumber(d.balance)}</Text>
              </View>
              {d.events.map((ev, j) => (
                <View key={j} style={styles.eventItem}>
                  <View style={[styles.eventIcon, { backgroundColor: ev.type === 'income' ? colors.profit + '20' : colors.loss + '20' }]}>
                    {ev.type === 'income' ? (
                      <ArrowUpRight color={colors.profit} size={14} />
                    ) : (
                      <TrendingDown color={colors.loss} size={14} />
                    )}
                  </View>
                  <Text style={styles.eventName}>{ev.label}</Text>
                  <Text style={[styles.eventAmount, { color: ev.type === 'income' ? colors.profit : colors.loss }]}>
                    {ev.type === 'income' ? '+' : '-'}{abbreviateNumber(ev.amount)}
                  </Text>
                </View>
              ))}
            </View>
          ))}
          {forecast.filter(d => d.events.length > 0).length === 0 && (
            <Text style={styles.noEvents}>هیچ رویدادی در ۳۰ روز آینده پیش‌بینی نشده</Text>
          )}
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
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
  balanceCard: {
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  balanceLabel: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
  },
  balanceValue: {
    fontSize: fontSize.display,
    fontWeight: '800' as const,
    color: colors.text,
    marginTop: spacing.xs,
  },
  balanceCurrency: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    marginTop: 2,
  },
  balanceForecastRow: {
    flexDirection: 'row',
    marginTop: spacing.lg,
    paddingTop: spacing.lg,
    borderTopWidth: 0.5,
    borderTopColor: colors.border,
    width: '100%',
  },
  balanceForecastItem: {
    flex: 1,
    alignItems: 'center',
  },
  balanceForecastDivider: {
    width: 1,
    backgroundColor: colors.border,
  },
  balanceForecastLabel: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    marginBottom: 4,
  },
  balanceForecastValue: {
    fontSize: fontSize.lg,
    fontWeight: '700' as const,
    color: colors.text,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  summaryIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  summaryLabel: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    marginBottom: 4,
  },
  summaryValue: {
    fontSize: fontSize.lg,
    fontWeight: '700' as const,
  },
  chartCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectionTitle: {
    fontSize: fontSize.lg,
    fontWeight: '700' as const,
    color: colors.text,
    marginBottom: spacing.lg,
    textAlign: 'right',
  },
  chartArea: {
    flexDirection: 'row',
    height: 180,
  },
  yAxis: {
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingRight: spacing.sm,
    width: 70,
  },
  yLabel: {
    fontSize: 9,
    color: colors.textMuted,
    fontWeight: '600' as const,
  },
  chartBars: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 1,
  },
  chartBarCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  chartBarTrack: {
    width: '100%',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  chartBar: {
    width: '60%',
    borderTopWidth: 1.5,
    borderRadius: 2,
    minHeight: 2,
  },
  xLabel: {
    fontSize: 8,
    color: colors.textMuted,
    marginTop: 4,
  },
  eventDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    marginTop: 2,
  },
  chartLegend: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.lg,
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 0.5,
    borderTopColor: colors.border,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendLine: {
    width: 16,
    height: 3,
    borderRadius: 2,
  },
  legendText: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
  alertsCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  alertItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderTopWidth: 0.5,
    borderTopColor: colors.border,
  },
  alertContent: {
    flex: 1,
  },
  alertTitle: {
    fontSize: fontSize.md,
    fontWeight: '600' as const,
    textAlign: 'right',
  },
  alertDesc: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
    textAlign: 'right',
    marginTop: 2,
  },
  eventsCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  eventHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    marginTop: spacing.sm,
  },
  eventDate: {
    fontSize: fontSize.sm,
    fontWeight: '700' as const,
    color: colors.gold,
  },
  eventBalance: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  eventItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  eventIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  eventName: {
    flex: 1,
    fontSize: fontSize.sm,
    color: colors.text,
    textAlign: 'right',
  },
  eventAmount: {
    fontSize: fontSize.sm,
    fontWeight: '600' as const,
  },
  noEvents: {
    fontSize: fontSize.md,
    color: colors.textMuted,
    textAlign: 'center',
    paddingVertical: spacing.xl,
  },
});


// NoHistoryGuard: a direct mount (deep link, notification, Expo Go relaunch)
// has no history — go to the dashboard immediately instead of dead-ending.
// X itself never uses RESET or replace: with history present it always
// dismisses back to where the user came from (dismissToRoot / router.back).
export default function BalanceForecastScreenGuarded() {
  // State-based direct-mount guard: the imperative router is unavailable
  // during the first render (router.canGoBack() would throw on a cold launch
  // at this screen), so the decision reads the root navigation state instead.
  const isInitialRoute = useIsInitialRoute('balance-forecast');
  if (isInitialRoute) return <Redirect href="/" />;
  return <BalanceForecastScreen />;
}
