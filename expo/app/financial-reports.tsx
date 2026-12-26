import React, { useMemo, useState, useCallback } from 'react';
import { dismissToRoot, useIsInitialRoute } from "@/lib/navigation";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Platform,
} from 'react-native';
import { useRouter, Redirect } from "expo-router";
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  X, TrendingUp, TrendingDown, Calendar, PieChart as PieChartIcon, BarChart3Icon, Activity, ChevronLeft,
  ArrowUpRight,
} from 'lucide-react-native';
import { useApp } from '@/providers/AppProvider';
import { colors, spacing, borderRadius, fontSize } from '@/constants/theme';
import { formatNumber, abbreviateNumber } from '@/utils/formatters';
import { BarChart, PieChart, LineChart } from '@/components/Charts';
import { CategorySummary, MonthlySummary } from '@/types';
import { categories } from '@/constants/mockData';
import { buildBudgetSlices, BUDGET_GROUP_META, BudgetGroup } from '@/utils/budgetClassification';

type TabType = 'trends' | 'categories' | 'breakdown';

function ReportsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { transactions, totalIncome, totalExpense, marketPrices } = useApp();
  const [activeTab, setActiveTab] = useState<TabType>('trends');

  const incomeSummary = useMemo<CategorySummary[]>(() => {
    const incomeTransactions = transactions.filter(t => t.type === 'income');
    const total = incomeTransactions.reduce((s, t) => s + t.amount, 0);
    const summaryMap = new Map<string, { total: number; count: number }>();

    incomeTransactions.forEach(t => {
      const key = t.category;
      const existing = summaryMap.get(key) || { total: 0, count: 0 };
      existing.total += t.amount;
      existing.count += 1;
      summaryMap.set(key, existing);
    });

    return Array.from(summaryMap.entries()).map(([catId, data]) => {
      const cat = categories.find(c => c.id === catId);
      return {
        categoryId: catId,
        categoryName: cat?.name ?? catId,
        icon: cat?.icon ?? 'MoreHorizontal',
        color: cat?.color ?? colors.textMuted,
        total: data.total,
        percent: total > 0 ? (data.total / total) * 100 : 0,
        count: data.count,
      };
    }).sort((a, b) => b.total - a.total);
  }, [transactions]);

  const monthlySummary = useMemo<MonthlySummary[]>(() => {
    const grouped = new Map<string, { income: number; expense: number; shamsiMonth: string }>();

    transactions.forEach(t => {
      const month = t.date.substring(0, 7);
      const existing = grouped.get(month) || { income: 0, expense: 0, shamsiMonth: t.shamsiDate.substring(0, 7) };
      if (t.type === 'income') existing.income += t.amount;
      else if (t.type === 'expense') existing.expense += t.amount;
      grouped.set(month, existing);
    });

    return Array.from(grouped.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, data]) => ({
        month,
        shamsiMonth: data.shamsiMonth,
        income: data.income,
        expense: data.expense,
        net: data.income - data.expense,
      }));
  }, [transactions]);

  const recentMonths = useMemo(() => monthlySummary.slice(-6), [monthlySummary]);
  const allMonths = useMemo(() => monthlySummary.slice(-8), [monthlySummary]);

  // Expense pie: regular budgets (خرجی خانه / وام‌ها / اجاره خانه / خرج‌های خرد)
  // as main slices + one «سایر» slice for every one-off — a single large
  // one-off payment can never appear as its own slice.
  const budgetSlices = useMemo(
    () => buildBudgetSlices(transactions, BUDGET_GROUP_META.other.color),
    [transactions]
  );

  const pieData = useMemo(() => {
    return budgetSlices.map(s => ({ label: s.label, value: s.value, color: s.color, icon: 'MoreHorizontal' }));
  }, [budgetSlices]);

  const budgetSummary = useMemo(() => {
    const total = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    return budgetSlices.map(s => ({
      label: s.label,
      color: s.color,
      total: s.value,
      percent: total > 0 ? (s.value / total) * 100 : 0,
    }));
  }, [budgetSlices, transactions]);

  const incomePieData = useMemo(() => {
    const palette = ['#00E676', '#69F0AE', '#4FC3F7', '#81C784', '#F48FB1', '#FFD700', '#CE93D8'];
    return incomeSummary.map((c, i) => ({
      label: c.categoryName,
      value: c.total,
      color: c.color || palette[i % palette.length],
      icon: c.icon,
    }));
  }, [incomeSummary]);

  const savingsRate = useMemo(() => {
    if (totalIncome === 0) return 0;
    return ((totalIncome - totalExpense) / totalIncome) * 100;
  }, [totalIncome, totalExpense]);

  const avgMonthlyExpense = useMemo(() => {
    if (recentMonths.length === 0) return 0;
    return recentMonths.reduce((s, m) => s + m.expense, 0) / recentMonths.length;
  }, [recentMonths]);

  const tabConfig = useMemo<Array<{ key: TabType; label: string; icon: React.ComponentType<{ color: string; size: number }> }>>(() => [
    { key: 'trends', label: 'روند درآمد/هزینه', icon: Activity },
    { key: 'categories', label: 'تفکیک هزینه‌ها', icon: PieChartIcon },
    { key: 'breakdown', label: 'مقایسه ماهانه', icon: BarChart3Icon },
  ], []);

  const TabIcon = useCallback(({ icon: Icon, active, size }: { icon: React.ComponentType<{ color: string; size: number }>; active: boolean; size: number }) => (
    <Icon color={active ? colors.background : colors.textMuted} size={size} />
  ), []);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => dismissToRoot()} style={styles.closeBtn}>
          <X color={colors.text} size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>گزارش مالی</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.tabBar}>
        {tabConfig.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[styles.tabBtn, isActive && styles.tabBtnActive]}
              onPress={() => {
                setActiveTab(tab.key);
                if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              }}
              activeOpacity={0.7}
            >
              <TabIcon icon={tab.icon} active={isActive} size={16} />
              <Text style={[styles.tabText, isActive && styles.tabTextActive]} numberOfLines={1}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Summary Cards */}
        <View style={styles.summaryRow}>
          <View style={styles.summaryCard}>
            <View style={styles.summaryIconWrap}>
              <TrendingUp color={colors.profit} size={20} />
            </View>
            <Text style={styles.summaryValue}>{formatNumber(totalIncome)}</Text>
            <Text style={styles.summaryLabel}>کل درآمد</Text>
          </View>
          <View style={styles.summaryCard}>
            <View style={styles.summaryIconWrap}>
              <TrendingDown color={colors.loss} size={20} />
            </View>
            <Text style={styles.summaryValue}>{formatNumber(totalExpense)}</Text>
            <Text style={styles.summaryLabel}>کل هزینه</Text>
          </View>
          <View style={styles.summaryCard}>
            <View style={[styles.savingsBadge, { backgroundColor: savingsRate >= 0 ? colors.profit + '20' : colors.loss + '20' }]}>
              <ArrowUpRight color={savingsRate >= 0 ? colors.profit : colors.loss} size={18} />
            </View>
            <Text style={[styles.summaryValue, { color: savingsRate >= 0 ? colors.profit : colors.loss }]}>
              {savingsRate.toFixed(0)}%
            </Text>
            <Text style={styles.summaryLabel}>نرخ پس‌انداز</Text>
          </View>
        </View>

        {activeTab === 'trends' && (
          <View>
            <Text style={styles.sectionTitle}>روند درآمد و هزینه (ماهانه)</Text>
            <View style={styles.chartCard}>
              {allMonths.length > 1 ? (
                <LineChart
                  data={allMonths.map(m => ({
                    month: m.shamsiMonth || m.month.substring(5),
                    income: m.income,
                    expense: m.expense,
                  }))}
                  height={220}
                />
              ) : (
                <View style={styles.emptyChart}>
                  <Text style={styles.emptyText}>داده کافی برای نمایش روند وجود ندارد</Text>
                  <Text style={styles.emptySubText}>حداقل دو ماه تراکنش نیاز است</Text>
                </View>
              )}
            </View>

            {/* Monthly Summary Table */}
            <Text style={styles.sectionTitle}>خلاصه ماهانه</Text>
            <View style={styles.chartCard}>
              {recentMonths.length > 0 ? (
                <View>
                  {recentMonths.reverse().map((m, i) => (
                    <View key={i} style={[styles.monthlyRow, i > 0 && styles.monthlyRowBorder]}>
                      <View style={styles.monthlyMain}>
                        <Text style={styles.monthlyLabel}>{m.shamsiMonth || m.month}</Text>
                        <View style={styles.monthlyValues}>
                          <Text style={styles.monthlyIncome}>+{abbreviateNumber(m.income)}</Text>
                          <Text style={styles.monthlyExpense}>-{abbreviateNumber(m.expense)}</Text>
                        </View>
                      </View>
                      <Text style={[styles.monthlyNet, { color: m.net >= 0 ? colors.profit : colors.loss }]}>
                        {m.net >= 0 ? '+' : ''}{abbreviateNumber(m.net)}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : (
                <View style={styles.emptyChart}>
                  <Text style={styles.emptyText}>تراکنشی ثبت نشده است</Text>
                </View>
              )}
            </View>
          </View>
        )}

        {activeTab === 'categories' && (
          <View>
            <Text style={styles.sectionTitle}>تفکیک هزینه‌ها بر اساس دسته‌بندی</Text>
            <View style={styles.chartCard}>
              {pieData.length > 0 ? (
                <View>
                  <PieChart data={pieData} size={200} />
                  <View style={styles.catTable}>
                    {budgetSummary.map((cat, i) => (
                      <View key={i} style={styles.catRow}>
                        <View style={[styles.catDot, { backgroundColor: cat.color }]} />
                        <Text style={styles.catName} numberOfLines={1}>{cat.label}</Text>
                        <Text style={styles.catPercent}>{cat.percent.toFixed(1)}%</Text>
                        <Text style={styles.catValue}>{abbreviateNumber(cat.total)}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              ) : (
                <View style={styles.emptyChart}>
                  <Text style={styles.emptyText}>هزینه‌ای ثبت نشده است</Text>
                </View>
              )}
            </View>

            {incomePieData.length > 0 && (
              <View>
                <Text style={styles.sectionTitle}>تفکیک درآمدها</Text>
                <View style={styles.chartCard}>
                  <PieChart data={incomePieData} size={200} />
                  <View style={styles.catTable}>
                    {incomeSummary.map((cat, i) => (
                      <View key={i} style={styles.catRow}>
                        <View style={[styles.catDot, { backgroundColor: cat.color }]} />
                        <Text style={styles.catName} numberOfLines={1}>{cat.categoryName}</Text>
                        <Text style={styles.catPercent}>{cat.percent.toFixed(1)}%</Text>
                        <Text style={styles.catValue}>{abbreviateNumber(cat.total)}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              </View>
            )}
          </View>
        )}

        {activeTab === 'breakdown' && (
          <View>
            <Text style={styles.sectionTitle}>مقایسه درآمد و هزینه ماهانه</Text>
            <View style={styles.chartCard}>
              {recentMonths.length > 0 ? (
                <BarChart
                  data={recentMonths.map(m => ({
                    label: m.shamsiMonth.substring(5) || m.month.substring(5),
                    income: m.income,
                    expense: m.expense,
                    net: m.net,
                  }))}
                  height={240}
                />
              ) : (
                <View style={styles.emptyChart}>
                  <Text style={styles.emptyText}>داده کافی برای نمودار میله‌ای وجود ندارد</Text>
                </View>
              )}
            </View>

            {/* Key metrics */}
            <Text style={styles.sectionTitle}>شاخص‌های کلیدی</Text>
            <View style={styles.chartCard}>
              <View style={styles.metricRow}>
                <View style={styles.metricLeft}>
                  <Calendar color={colors.accent} size={16} />
                  <Text style={styles.metricLabel}>میانگین هزینه ماهانه</Text>
                </View>
                <Text style={styles.metricValue}>{formatNumber(Math.round(avgMonthlyExpense))}</Text>
              </View>
              <View style={styles.divider} />
              <View style={styles.metricRow}>
                <View style={styles.metricLeft}>
                  <TrendingUp color={colors.profit} size={16} />
                  <Text style={styles.metricLabel}>بالاترین درآمد ماهانه</Text>
                </View>
                <Text style={[styles.metricValue, { color: colors.profit }]}>
                  {recentMonths.length > 0
                    ? formatNumber(Math.max(...recentMonths.map(m => m.income)))
                    : '---'}
                </Text>
              </View>
              <View style={styles.divider} />
              <View style={styles.metricRow}>
                <View style={styles.metricLeft}>
                  <TrendingDown color={colors.loss} size={16} />
                  <Text style={styles.metricLabel}>بالاترین هزینه ماهانه</Text>
                </View>
                <Text style={[styles.metricValue, { color: colors.loss }]}>
                  {recentMonths.length > 0
                    ? formatNumber(Math.max(...recentMonths.map(m => m.expense)))
                    : '---'}
                </Text>
              </View>
              <View style={styles.divider} />
              <View style={styles.metricRow}>
                <View style={styles.metricLeft}>
                  <Activity color={colors.gold} size={16} />
                  <Text style={styles.metricLabel}>تعداد کل تراکنش‌ها</Text>
                </View>
                <Text style={styles.metricValue}>{transactions.length}</Text>
              </View>
            </View>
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
  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tabBtnActive: {
    backgroundColor: colors.gold,
    borderColor: colors.gold,
  },
  tabText: {
    fontSize: fontSize.xs,
    fontWeight: '600' as const,
    color: colors.textMuted,
  },
  tabTextActive: {
    color: colors.background,
  },
  scrollContent: {
    padding: spacing.lg,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  summaryIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  savingsBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  summaryValue: {
    fontSize: fontSize.xl,
    fontWeight: '800' as const,
    color: colors.text,
  },
  summaryLabel: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: fontSize.lg,
    fontWeight: '700' as const,
    color: colors.text,
    textAlign: 'right',
    marginBottom: spacing.md,
  },
  chartCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  emptyChart: {
    paddingVertical: spacing.xxl,
    alignItems: 'center',
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: fontSize.md,
    fontWeight: '600' as const,
  },
  emptySubText: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
    marginTop: 4,
  },
  monthlyRow: {
    paddingVertical: spacing.md,
  },
  monthlyRowBorder: {
    borderTopWidth: 0.5,
    borderTopColor: colors.border,
  },
  monthlyMain: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  monthlyLabel: {
    fontSize: fontSize.md,
    fontWeight: '600' as const,
    color: colors.text,
  },
  monthlyValues: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  monthlyIncome: {
    fontSize: fontSize.sm,
    color: colors.profit,
    fontWeight: '600' as const,
  },
  monthlyExpense: {
    fontSize: fontSize.sm,
    color: colors.loss,
    fontWeight: '600' as const,
  },
  monthlyNet: {
    fontSize: fontSize.md,
    fontWeight: '700' as const,
    marginTop: 4,
    textAlign: 'right',
  },
  catTable: {
    marginTop: spacing.lg,
  },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    gap: spacing.sm,
  },
  catDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  catName: {
    flex: 1,
    fontSize: fontSize.sm,
    color: colors.text,
    textAlign: 'right',
  },
  catPercent: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    fontWeight: '600' as const,
    minWidth: 40,
    textAlign: 'center',
  },
  catValue: {
    fontSize: fontSize.sm,
    color: colors.text,
    fontWeight: '700' as const,
    minWidth: 60,
    textAlign: 'left',
  },
  metricRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  metricLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  metricLabel: {
    fontSize: fontSize.md,
    color: colors.text,
    fontWeight: '500' as const,
  },
  metricValue: {
    fontSize: fontSize.lg,
    fontWeight: '800' as const,
    color: colors.text,
  },
  divider: {
    height: 0.5,
    backgroundColor: colors.border,
  },
});


// NoHistoryGuard: a direct mount (deep link, notification, Expo Go relaunch)
// has no history — go to the dashboard immediately instead of dead-ending.
// X itself never uses RESET or replace: with history present it always
// dismisses back to where the user came from (dismissToRoot / router.back).
export default function ReportsScreenGuarded() {
  // State-based direct-mount guard: the imperative router is unavailable
  // during the first render (router.canGoBack() would throw on a cold launch
  // at this screen), so the decision reads the root navigation state instead.
  const isInitialRoute = useIsInitialRoute('financial-reports');
  if (isInitialRoute) return <Redirect href="/" />;
  return <ReportsScreen />;
}
