import React, { useMemo, useState, useCallback } from 'react';
import { dismissToRoot, useIsInitialRoute } from "@/lib/navigation";
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView, Platform,
} from 'react-native';
import { useRouter, Redirect } from "expo-router";
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { X, TrendingUp, TrendingDown, PiggyBank, ArrowUp, ArrowDown, Minus, Calendar } from 'lucide-react-native';
import { useApp } from '@/providers/AppProvider';
import { colors, spacing, borderRadius, fontSize } from '@/constants/theme';
import { getShamsiToday, getShamsiMonthName, toPersianDigits } from '@/utils/jalali';
import { abbreviateNumber, formatNumber } from '@/utils/formatters';

interface MonthData {
  key: string;
  label: string;
  income: number;
  expense: number;
  savings: number;
  savingsRate: number;
  transactionCount: number;
}

function MonthlyComparisonScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { transactions } = useApp();

  const today = getShamsiToday();

  const monthlyData = useMemo(() => {
    const monthsMap: Record<string, { income: number; expense: number; count: number }> = {};

    transactions.forEach(t => {
      if (!t.shamsiDate) return;
      // Extract YYYY/MM from shamsi date (e.g., "۱۴۰۴/۱۲/۰۱" -> "۱۴۰۴/۱۲")
      const parts = t.shamsiDate.split('/');
      if (parts.length < 2) return;
      const monthKey = `${parts[0]}/${parts[1]}`;
      if (!monthsMap[monthKey]) {
        monthsMap[monthKey] = { income: 0, expense: 0, count: 0 };
      }
      if (t.type === 'income') {
        monthsMap[monthKey].income += t.amount;
      } else if (t.type === 'expense') {
        monthsMap[monthKey].expense += t.amount;
      }
      monthsMap[monthKey].count++;
    });

    // Add current and previous month even if empty
    const currentKey = `${today.jy}/${String(today.jm).padStart(2, '0')}`;
    let prevJm = today.jm - 1;
    let prevJy = today.jy;
    if (prevJm < 1) { prevJm = 12; prevJy--; }
    const prevKey = `${prevJy}/${String(prevJm).padStart(2, '0')}`;

    if (!monthsMap[currentKey]) monthsMap[currentKey] = { income: 0, expense: 0, count: 0 };
    if (!monthsMap[prevKey]) monthsMap[prevKey] = { income: 0, expense: 0, count: 0 };

    const result: MonthData[] = Object.entries(monthsMap)
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([key, data]) => {
        const [jyStr, jmStr] = key.split('/');
        const jm = parseInt(jmStr, 10);
        const monthName = getShamsiMonthName(jm);
        const savings = data.income - data.expense;
        const savingsRate = data.income > 0 ? (savings / data.income) * 100 : 0;
        return {
          key,
          label: `${monthName} ${jyStr.includes('۴') ? jyStr : jyStr}`,
          income: data.income,
          expense: data.expense,
          transactionCount: data.count,
          savings,
          savingsRate,
        };
      });

    // Ensure at least 2 months are shown
    while (result.length < 2) {
      const lastKey = result.length > 0 ? result[result.length - 1].key : currentKey;
      const [lyStr, lmStr] = lastKey.split('/');
      let ly = parseInt(lyStr);
      let lm = parseInt(lmStr) - 1;
      if (lm < 1) { lm = 12; ly--; }
      result.push({
        key: `${ly}/${String(lm).padStart(2, '0')}`,
        label: `${getShamsiMonthName(lm)} ${ly}`,
        income: 0,
        expense: 0,
        savings: 0,
        savingsRate: 0,
        transactionCount: 0,
      });
    }

    return result;
  }, [transactions, today]);

  const [selectedMonths, setSelectedMonths] = useState<[number, number]>([0, 1]);

  const currentMonth = monthlyData[selectedMonths[0]] || monthlyData[0];
  const prevMonth = monthlyData[selectedMonths[1]] || monthlyData[1] || monthlyData[0];

  const comparisons = useMemo(() => {
    if (!currentMonth || !prevMonth) return [];
    const items = [
      {
        label: 'درآمد',
        current: currentMonth.income,
        previous: prevMonth.income,
        icon: TrendingUp,
        color: colors.profit,
      },
      {
        label: 'هزینه',
        current: currentMonth.expense,
        previous: prevMonth.expense,
        icon: TrendingDown,
        color: colors.loss,
      },
      {
        label: 'پس‌انداز',
        current: currentMonth.savings,
        previous: prevMonth.savings,
        icon: PiggyBank,
        color: colors.gold,
      },
      {
        label: 'نرخ پس‌انداز',
        current: currentMonth.savingsRate,
        previous: prevMonth.savingsRate,
        icon: Calendar,
        color: colors.accent,
        isPercent: true,
      },
    ];
    return items;
  }, [currentMonth, prevMonth]);

  const handleMonthSelect = useCallback((idx: number, slot: 0 | 1) => {
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedMonths(prev => {
      const next: [number, number] = [...prev] as [number, number];
      next[slot] = idx;
      return next;
    });
  }, []);

  const maxBarValue = useMemo(() => {
    return Math.max(
      currentMonth?.income || 0,
      currentMonth?.expense || 0,
      prevMonth?.income || 0,
      prevMonth?.expense || 0,
      1
    );
  }, [currentMonth, prevMonth]);

  const getChangeColor = (current: number, previous: number) => {
    if (current > previous) return colors.profit;
    if (current < previous) return colors.loss;
    return colors.textMuted;
  };

  const getChangePercent = (current: number, previous: number) => {
    if (previous === 0) return current > 0 ? 100 : 0;
    return ((current - previous) / previous) * 100;
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => dismissToRoot()} style={styles.closeBtn}>
          <X color={colors.textSecondary} size={22} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>مقایسه ماه‌به‌ماه</Text>
        <View style={styles.closeBtn} />
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Month Selectors */}
        <View style={styles.selectorsRow}>
          {([0, 1] as const).map(slot => (
            <View key={slot} style={styles.selectorWrap}>
              <Text style={styles.selectorLabel}>
                {slot === 0 ? 'ماه جاری' : 'ماه قبل'}
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.selectorScroll}>
                {monthlyData.map((m, idx) => {
                  const isSelected = selectedMonths[slot] === idx;
                  return (
                    <TouchableOpacity
                      key={m.key}
                      style={[styles.selectorChip, isSelected && { backgroundColor: colors.gold, borderColor: colors.gold }]}
                      onPress={() => handleMonthSelect(idx, slot)}
                    >
                      <Text style={[styles.selectorChipText, isSelected && { color: colors.background }]}>
                        {m.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          ))}
        </View>

        {/* Main Comparison Card */}
        {currentMonth && prevMonth && (
          <>
            <View style={styles.mainCard}>
              <Text style={styles.sectionTitle}>خلاصه مقایسه</Text>

              {comparisons.map((comp, i) => {
                const change = comp.isPercent
                  ? comp.current - comp.previous
                  : getChangePercent(comp.current, comp.previous);
                const changeColor = getChangeColor(comp.current, comp.previous);
                const Icon = comp.icon;

                return (
                  <View key={i} style={[styles.compItem, i > 0 && styles.compItemBorder]}>
                    <View style={styles.compHeader}>
                      <View style={styles.compLabelWrap}>
                        <Icon color={comp.color} size={18} />
                        <Text style={styles.compLabel}>{comp.label}</Text>
                      </View>
                      <View style={styles.compChangeWrap}>
                        {change > 0 ? (
                          <ArrowUp color={changeColor} size={14} />
                        ) : change < 0 ? (
                          <ArrowDown color={changeColor} size={14} />
                        ) : (
                          <Minus color={colors.textMuted} size={14} />
                        )}
                        <Text style={[styles.compChange, { color: changeColor }]}>
                          {change > 0 ? '+' : ''}{comp.isPercent ? change.toFixed(1) : change.toFixed(1)}%
                        </Text>
                      </View>
                    </View>

                    <View style={styles.compBars}>
                      <View style={styles.compBarCol}>
                        <View style={styles.barRow}>
                          <Text style={styles.barLabel}>این ماه</Text>
                          <View style={styles.barTrack}>
                            <View style={[styles.barFill, {
                              width: `${Math.min((comp.current / (comp.isPercent ? 100 : maxBarValue)) * 100, 100)}%` as `${number}%`,
                              backgroundColor: comp.color,
                            }]} />
                          </View>
                          <Text style={styles.barValue}>
                            {comp.isPercent ? `${comp.current.toFixed(1)}%` : abbreviateNumber(comp.current)}
                          </Text>
                        </View>
                        <View style={styles.barRow}>
                          <Text style={styles.barLabel}>ماه قبل</Text>
                          <View style={styles.barTrack}>
                            <View style={[styles.barFill, {
                              width: `${Math.min((comp.previous / (comp.isPercent ? 100 : maxBarValue)) * 100, 100)}%` as `${number}%`,
                              backgroundColor: comp.color + '60',
                            }]} />
                          </View>
                          <Text style={[styles.barValue, styles.barValueMuted]}>
                            {comp.isPercent ? `${comp.previous.toFixed(1)}%` : abbreviateNumber(comp.previous)}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>

            {/* Visual Bar Chart Card */}
            <View style={styles.chartCard}>
              <Text style={styles.sectionTitle}>نمودار مقایسه</Text>
              <View style={styles.chartContent}>
                {/* Current Month */}
                <View style={styles.chartCol}>
                  <Text style={styles.chartMonthLabel}>{currentMonth.label}</Text>
                  <View style={styles.chartBars}>
                    <View style={styles.chartBarWrap}>
                      <LinearGradient
                        colors={[colors.profit, colors.profit + '40']}
                        style={[styles.chartBar, { height: `${Math.min((currentMonth.income / maxBarValue) * 100, 100)}%` as `${number}%` }]}
                      />
                      <Text style={styles.chartBarLabel}>درآمد</Text>
                    </View>
                    <View style={styles.chartBarWrap}>
                      <LinearGradient
                        colors={[colors.loss, colors.loss + '40']}
                        style={[styles.chartBar, { height: `${Math.min((currentMonth.expense / maxBarValue) * 100, 100)}%` as `${number}%` }]}
                      />
                      <Text style={styles.chartBarLabel}>هزینه</Text>
                    </View>
                  </View>
                </View>

                <View style={styles.chartDivider} />

                {/* Previous Month */}
                <View style={styles.chartCol}>
                  <Text style={styles.chartMonthLabel}>{prevMonth.label}</Text>
                  <View style={styles.chartBars}>
                    <View style={styles.chartBarWrap}>
                      <View style={[styles.chartBarGhost, { height: `${Math.min((prevMonth.income / maxBarValue) * 100, 100)}%` as `${number}%`, backgroundColor: colors.profit + '30' }]} />
                      <Text style={styles.chartBarLabel}>درآمد</Text>
                    </View>
                    <View style={styles.chartBarWrap}>
                      <View style={[styles.chartBarGhost, { height: `${Math.min((prevMonth.expense / maxBarValue) * 100, 100)}%` as `${number}%`, backgroundColor: colors.loss + '30' }]} />
                      <Text style={styles.chartBarLabel}>هزینه</Text>
                    </View>
                  </View>
                </View>
              </View>
              <View style={styles.chartLegend}>
                <View style={styles.chartLegendItem}>
                  <View style={[styles.chartLegendDot, { backgroundColor: colors.profit }]} />
                  <Text style={styles.chartLegendText}>درآمد</Text>
                </View>
                <View style={styles.chartLegendItem}>
                  <View style={[styles.chartLegendDot, { backgroundColor: colors.loss }]} />
                  <Text style={styles.chartLegendText}>هزینه</Text>
                </View>
              </View>
            </View>

            {/* Net Summary */}
            <LinearGradient
              colors={[colors.card, '#1e2a45']}
              style={styles.netCard}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <View style={styles.netRow}>
                <View style={styles.netItem}>
                  <Text style={styles.netLabel}>تغییر درآمد</Text>
                  <Text style={[styles.netValue, { color: currentMonth.income >= prevMonth.income ? colors.profit : colors.loss }]}>
                    {currentMonth.income >= prevMonth.income ? '+' : ''}
                    {abbreviateNumber(currentMonth.income - prevMonth.income)}
                  </Text>
                </View>
                <View style={styles.netDivider} />
                <View style={styles.netItem}>
                  <Text style={styles.netLabel}>تغییر هزینه</Text>
                  <Text style={[styles.netValue, { color: currentMonth.expense <= prevMonth.expense ? colors.profit : colors.loss }]}>
                    {currentMonth.expense <= prevMonth.expense ? '' : '+'}
                    {abbreviateNumber(currentMonth.expense - prevMonth.expense)}
                  </Text>
                </View>
              </View>
            </LinearGradient>
          </>
        )}

        {monthlyData.length < 2 && (
          <View style={styles.emptyCard}>
            <Calendar color={colors.textMuted} size={48} />
            <Text style={styles.emptyTitle}>داده کافی نیست</Text>
            <Text style={styles.emptySub}>حداقل دو ماه تراکنش نیاز است</Text>
          </View>
        )}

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
  selectorsRow: {
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  selectorWrap: {
    marginBottom: spacing.sm,
  },
  selectorLabel: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
    textAlign: 'right',
  },
  selectorScroll: {
    flexDirection: 'row',
  },
  selectorChip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    backgroundColor: colors.surfaceLight,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: spacing.sm,
  },
  selectorChipText: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    fontWeight: '600' as const,
  },
  mainCard: {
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
  compItem: {
    paddingVertical: spacing.md,
  },
  compItemBorder: {
    borderTopWidth: 0.5,
    borderTopColor: colors.border,
  },
  compHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  compLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    justifyContent: 'flex-end',
  },
  compLabel: {
    fontSize: fontSize.md,
    fontWeight: '600' as const,
    color: colors.text,
  },
  compChangeWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  compChange: {
    fontSize: fontSize.sm,
    fontWeight: '700' as const,
  },
  compBars: {
    marginTop: spacing.xs,
  },
  compBarCol: {
    gap: 6,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  barLabel: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    width: 50,
    textAlign: 'right',
  },
  barTrack: {
    flex: 1,
    height: 8,
    backgroundColor: colors.surfaceLight,
    borderRadius: 4,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 4,
  },
  barValue: {
    fontSize: fontSize.xs,
    color: colors.text,
    fontWeight: '600' as const,
    width: 80,
    textAlign: 'left',
  },
  barValueMuted: {
    color: colors.textMuted,
  },
  chartCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chartContent: {
    flexDirection: 'row',
    gap: spacing.md,
    height: 200,
    alignItems: 'flex-end',
  },
  chartCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  chartMonthLabel: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
    fontWeight: '600' as const,
  },
  chartBars: {
    flexDirection: 'row',
    gap: spacing.lg,
    alignItems: 'flex-end',
    height: 140,
  },
  chartBarWrap: {
    alignItems: 'center',
    gap: 4,
  },
  chartBar: {
    width: 28,
    borderRadius: borderRadius.sm,
    minHeight: 4,
  },
  chartBarGhost: {
    width: 28,
    borderRadius: borderRadius.sm,
    minHeight: 4,
  },
  chartBarLabel: {
    fontSize: 9,
    color: colors.textMuted,
    fontWeight: '600' as const,
  },
  chartDivider: {
    width: 1,
    height: '80%',
    backgroundColor: colors.border,
    alignSelf: 'center',
  },
  chartLegend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.xl,
    marginTop: spacing.lg,
  },
  chartLegendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chartLegendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  chartLegendText: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  netCard: {
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  netRow: {
    flexDirection: 'row',
  },
  netItem: {
    flex: 1,
    alignItems: 'center',
  },
  netDivider: {
    width: 1,
    backgroundColor: colors.border,
    marginHorizontal: spacing.md,
  },
  netLabel: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    marginBottom: 6,
  },
  netValue: {
    fontSize: fontSize.xl,
    fontWeight: '800' as const,
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: spacing.xxxl * 2,
    gap: spacing.md,
  },
  emptyTitle: {
    fontSize: fontSize.lg,
    fontWeight: '700' as const,
    color: colors.textSecondary,
  },
  emptySub: {
    fontSize: fontSize.md,
    color: colors.textMuted,
  },
});


// NoHistoryGuard: a direct mount (deep link, notification, Expo Go relaunch)
// has no history — go to the dashboard immediately instead of dead-ending.
// X itself never uses RESET or replace: with history present it always
// dismisses back to where the user came from (dismissToRoot / router.back).
export default function MonthlyComparisonScreenGuarded() {
  // State-based direct-mount guard: the imperative router is unavailable
  // during the first render (router.canGoBack() would throw on a cold launch
  // at this screen), so the decision reads the root navigation state instead.
  const isInitialRoute = useIsInitialRoute('monthly-comparison');
  if (isInitialRoute) return <Redirect href="/" />;
  return <MonthlyComparisonScreen />;
}
