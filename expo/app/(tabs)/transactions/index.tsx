import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Animated, Platform,
  Modal, Share, Alert, Dimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  Plus, Search, Trash2, ChevronLeft, ChevronRight, PieChart, List,
  Briefcase, Laptop, Gift, Home, UtensilsCrossed, Car, FileText, ShoppingBag, Heart, BookOpen, Music, PiggyBank, BarChart3, CreditCard, MoreHorizontal, TrendingUp, ArrowUpDown,
  MoreVertical, Eye, Share2,
} from 'lucide-react-native';
import { useApp } from '@/providers/AppProvider';
import { colors, spacing, borderRadius, fontSize } from '@/constants/theme';
import { formatNumber, abbreviateNumber } from '@/utils/formatters';
import { categories } from '@/constants/mockData';
import { getShamsiToday, getShamsiMonthName, toPersianDigits } from '@/utils/jalali';

const iconMap: Record<string, React.ComponentType<{ color: string; size: number }>> = {
  Briefcase, Laptop, Gift, Home, UtensilsCrossed, Car, FileText, ShoppingBag, Heart, BookOpen, Music, PiggyBank, BarChart3, CreditCard, MoreHorizontal, TrendingUp,
};

type ViewMode = 'list' | 'reports';
type FilterType = 'all' | 'income' | 'expense';

function parseShamsiDate(shamsi: string): { jy: number; jm: number; jd: number } | null {
  const cleaned = shamsi
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/\//g, '/');
  const parts = cleaned.split('/');
  if (parts.length !== 3) return null;
  return { jy: parseInt(parts[0]), jm: parseInt(parts[1]), jd: parseInt(parts[2]) };
}

const REPORT_MENU_WIDTH = 190;
const REPORT_MENU_HEIGHT_ESTIMATE = 130;

interface RecentReportMonth {
  jy: number;
  jm: number;
  income: number;
  expense: number;
  count: number;
}

interface ReportMenuState extends RecentReportMonth {
  pageX: number;
  pageY: number;
}

export default function TransactionsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { transactions, deleteTransaction, totalIncome, totalExpense, showGregorian } = useApp();

  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<FilterType>('all');
  const fadeAnim = useRef(new Animated.Value(0)).current;

  const todayShamsi = useMemo(() => getShamsiToday(), []);
  const [reportMonth, setReportMonth] = useState(todayShamsi.jm);
  const [reportYear, setReportYear] = useState(todayShamsi.jy);
  const reportsScrollRef = useRef<ScrollView | null>(null);
  const [reportMenu, setReportMenu] = useState<ReportMenuState | null>(null);

  useEffect(() => {
    const anim = Animated.timing(fadeAnim, { toValue: 1, duration: 500, useNativeDriver: true });
    anim.start();
  }, [fadeAnim]);

  const filteredTransactions = useMemo(() => {
    let result = transactions;
    if (filterType !== 'all') {
      result = result.filter(t => t.type === filterType);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      result = result.filter(t =>
        t.description.toLowerCase().includes(q) ||
        t.shamsiDate.includes(q) ||
        categories.find(c => c.id === t.category)?.name.includes(q)
      );
    }
    return result;
  }, [transactions, filterType, searchQuery]);

  const monthTransactions = useMemo(() => {
    return transactions.filter(t => {
      const parsed = parseShamsiDate(t.shamsiDate);
      if (!parsed) return false;
      return parsed.jy === reportYear && parsed.jm === reportMonth;
    });
  }, [transactions, reportMonth, reportYear]);

  const monthIncome = useMemo(() =>
    monthTransactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0),
    [monthTransactions]
  );

  const monthExpense = useMemo(() =>
    monthTransactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0),
    [monthTransactions]
  );

  const recentReportMonths = useMemo<RecentReportMonth[]>(() => {
    const map = new Map<string, RecentReportMonth>();
    transactions.forEach(t => {
      const parsed = parseShamsiDate(t.shamsiDate);
      if (!parsed) return;
      const key = `${parsed.jy}-${parsed.jm}`;
      const entry = map.get(key) ?? { jy: parsed.jy, jm: parsed.jm, income: 0, expense: 0, count: 0 };
      if (t.type === 'income') entry.income += t.amount;
      else if (t.type === 'expense') entry.expense += t.amount;
      entry.count += 1;
      map.set(key, entry);
    });
    return Array.from(map.values())
      .sort((a, b) => (b.jy - a.jy) || (b.jm - a.jm))
      .slice(0, 6);
  }, [transactions]);

  const openReportMenu = useCallback((item: RecentReportMonth, point: { pageX: number; pageY: number }) => {
    setReportMenu({ ...item, pageX: point.pageX, pageY: point.pageY });
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);

  const viewReportMonth = useCallback((jy: number, jm: number) => {
    setReportYear(jy);
    setReportMonth(jm);
    setReportMenu(null);
    requestAnimationFrame(() => reportsScrollRef.current?.scrollTo({ y: 0, animated: true }));
  }, []);

  const shareReportMonth = useCallback(async (item: RecentReportMonth) => {
    const balance = item.income - item.expense;
    const message = [
      `گزارش مالی ${getShamsiMonthName(item.jm)} ${toPersianDigits(String(item.jy))}`,
      `درآمد: ${toPersianDigits(formatNumber(item.income))} تومان`,
      `هزینه: ${toPersianDigits(formatNumber(item.expense))} تومان`,
      `تراز: ${toPersianDigits(formatNumber(balance))} تومان`,
      '— ساخته‌شده با ثروت‌یار',
    ].join('\n');
    setReportMenu(null);
    if (Platform.OS === 'web') {
      const nav = navigator as Navigator & { share?: (data: { title?: string; text?: string }) => Promise<void> };
      if (typeof nav.share === 'function') {
        try { await nav.share({ title: 'گزارش مالی', text: message }); } catch { /* cancelled */ }
        return;
      }
      try {
        await navigator.clipboard.writeText(message);
        Alert.alert('کپی شد', 'خلاصه گزارش در حافظه موقت کپی شد.');
      } catch {
        Alert.alert('خطا', 'اشتراک‌گذاری در دسترس نیست.');
      }
      return;
    }
    try { await Share.share({ message }); } catch { /* user cancelled */ }
  }, []);

  const monthBalance = monthIncome - monthExpense;
  const savingsRate = monthIncome > 0 ? ((monthIncome - monthExpense) / monthIncome * 100) : 0;

  const categoryBreakdown = useMemo(() => {
    const expenses = monthTransactions.filter(t => t.type === 'expense');
    const catMap = new Map<string, { name: string; icon: string; color: string; total: number }>();
    expenses.forEach(t => {
      const cat = categories.find(c => c.id === t.category);
      const existing = catMap.get(t.category);
      if (existing) {
        existing.total += t.amount;
      } else {
        catMap.set(t.category, {
          name: cat?.name ?? 'سایر',
          icon: cat?.icon ?? 'MoreHorizontal',
          color: cat?.color ?? colors.textMuted,
          total: t.amount,
        });
      }
    });
    return Array.from(catMap.values()).sort((a, b) => b.total - a.total);
  }, [monthTransactions]);

  const incomeBreakdown = useMemo(() => {
    const incomes = monthTransactions.filter(t => t.type === 'income');
    const catMap = new Map<string, { name: string; icon: string; color: string; total: number }>();
    incomes.forEach(t => {
      const cat = categories.find(c => c.id === t.category);
      const existing = catMap.get(t.category);
      if (existing) {
        existing.total += t.amount;
      } else {
        catMap.set(t.category, {
          name: cat?.name ?? 'سایر',
          icon: cat?.icon ?? 'MoreHorizontal',
          color: cat?.color ?? colors.textMuted,
          total: t.amount,
        });
      }
    });
    return Array.from(catMap.values()).sort((a, b) => b.total - a.total);
  }, [monthTransactions]);

  const dailyData = useMemo(() => {
    const dayMap = new Map<number, { income: number; expense: number }>();
    monthTransactions.forEach(t => {
      const parsed = parseShamsiDate(t.shamsiDate);
      if (!parsed) return;
      const day = parsed.jd;
      const existing = dayMap.get(day) ?? { income: 0, expense: 0 };
      if (t.type === 'income') existing.income += t.amount;
      if (t.type === 'expense') existing.expense += t.amount;
      dayMap.set(day, existing);
    });
    return dayMap;
  }, [monthTransactions]);

  const maxDailyValue = useMemo(() => {
    let max = 0;
    dailyData.forEach(d => {
      max = Math.max(max, d.income, d.expense);
    });
    return max || 1;
  }, [dailyData]);

  const getCategoryIcon = useCallback((iconName: string) => {
    const Icon = iconMap[iconName];
    return Icon || MoreHorizontal;
  }, []);

  const handleDelete = useCallback((id: string) => {
    if (Platform.OS !== 'web') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    deleteTransaction(id);
  }, [deleteTransaction]);

  const handlePrevMonth = useCallback(() => {
    if (Platform.OS !== 'web') void Haptics.selectionAsync();
    if (reportMonth === 1) {
      setReportMonth(12);
      setReportYear(y => y - 1);
    } else {
      setReportMonth(m => m - 1);
    }
  }, [reportMonth]);

  const handleNextMonth = useCallback(() => {
    if (Platform.OS !== 'web') void Haptics.selectionAsync();
    if (reportMonth === 12) {
      setReportMonth(1);
      setReportYear(y => y + 1);
    } else {
      setReportMonth(m => m + 1);
    }
  }, [reportMonth]);

  const balance = totalIncome - totalExpense;

  const renderListView = () => (
    <>
      <View style={styles.summaryRow}>
        <View style={[styles.summaryCard, { borderColor: colors.profit + '40' }]}>
          <Text style={styles.summaryLabel}>درآمد</Text>
          <Text style={[styles.summaryAmount, { color: colors.profit }]}>
            {formatNumber(totalIncome)}
          </Text>
        </View>
        <View style={[styles.summaryCard, { borderColor: colors.loss + '40' }]}>
          <Text style={styles.summaryLabel}>هزینه</Text>
          <Text style={[styles.summaryAmount, { color: colors.loss }]}>
            {formatNumber(totalExpense)}
          </Text>
        </View>
        <View style={[styles.summaryCard, { borderColor: colors.gold + '40' }]}>
          <Text style={styles.summaryLabel}>مانده</Text>
          <Text style={[styles.summaryAmount, { color: balance >= 0 ? colors.gold : colors.loss }]}>
            {formatNumber(balance)}
          </Text>
        </View>
      </View>

      <View style={styles.searchRow}>
        <View style={styles.searchContainer}>
          <Search color={colors.textMuted} size={18} />
          <TextInput
            style={styles.searchInput}
            placeholder="جستجوی تراکنش..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            testID="search-input"
          />
        </View>
      </View>

      <View style={styles.filterRow}>
        {(['all', 'income', 'expense'] as FilterType[]).map(type => {
          const labels: Record<FilterType, string> = { all: 'همه', income: 'درآمد', expense: 'هزینه' };
          const isActive = filterType === type;
          return (
            <TouchableOpacity
              key={type}
              style={[styles.filterChip, isActive && styles.filterChipActive]}
              onPress={() => setFilterType(type)}
            >
              <Text style={[styles.filterChipText, isActive && styles.filterChipTextActive]}>
                {labels[type]}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
        {filteredTransactions.length === 0 ? (
          <View style={styles.emptyState}>
            <ArrowUpDown color={colors.textMuted} size={48} />
            <Text style={styles.emptyText}>تراکنشی یافت نشد</Text>
          </View>
        ) : (
          filteredTransactions.map(t => {
            const cat = categories.find(c => c.id === t.category);
            const Icon = getCategoryIcon(t.categoryIcon);
            const isIncome = t.type === 'income';
            return (
              <View key={t.id} style={styles.transactionItem}>
                <TouchableOpacity
                  style={styles.deleteBtn}
                  onPress={() => handleDelete(t.id)}
                  testID={`delete-${t.id}`}
                >
                  <Trash2 color={colors.loss} size={16} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.transactionContent}
                  activeOpacity={0.7}
                  onPress={() => router.push({ pathname: '/edit-transaction', params: { id: t.id } })}
                >
                  <View style={styles.transactionRight}>
                    <Text style={[styles.transactionAmount, { color: isIncome ? colors.profit : colors.loss }]}>
                      {isIncome ? '+' : '-'}{formatNumber(t.amount)}
                    </Text>
                    <Text style={styles.transactionCurrency}>تومان</Text>
                  </View>
                  <View style={styles.transactionInfo}>
                    <Text style={styles.transactionDesc} numberOfLines={1}>{t.description}</Text>
                    <View style={styles.transactionMeta}>
                      <Text style={styles.transactionCat}>{cat?.name ?? 'سایر'}</Text>
                      <Text style={styles.transactionDate}>{t.shamsiDate}{showGregorian && t.date ? ` (${t.date})` : ''}</Text>
                    </View>
                  </View>
                  <View style={[styles.transactionIcon, { backgroundColor: (cat?.color ?? colors.textMuted) + '20' }]}>
                    <Icon color={cat?.color ?? colors.textMuted} size={20} />
                  </View>
                </TouchableOpacity>
              </View>
            );
          })
        )}
        <View style={{ height: 30 }} />
      </ScrollView>
    </>
  );

  const renderReportsView = () => {
    const totalCatExpense = categoryBreakdown.reduce((s, c) => s + c.total, 0) || 1;
    const sortedDays = Array.from(dailyData.entries()).sort((a, b) => a[0] - b[0]);

    return (
      <ScrollView ref={reportsScrollRef} style={styles.list} showsVerticalScrollIndicator={false}>
        <View style={styles.monthNav}>
          <TouchableOpacity onPress={handleNextMonth} style={styles.monthNavBtn}>
            <ChevronRight color={colors.gold} size={22} />
          </TouchableOpacity>
          <Text style={styles.monthNavTitle}>
            {getShamsiMonthName(reportMonth)} {toPersianDigits(reportYear)}
          </Text>
          <TouchableOpacity onPress={handlePrevMonth} style={styles.monthNavBtn}>
            <ChevronLeft color={colors.gold} size={22} />
          </TouchableOpacity>
        </View>

        <View style={styles.reportSummaryRow}>
          <View style={[styles.reportSummaryCard, { backgroundColor: colors.profit + '15' }]}>
            <Text style={[styles.reportSummaryValue, { color: colors.profit }]}>{abbreviateNumber(monthIncome)}</Text>
            <Text style={styles.reportSummaryLabel}>درآمد</Text>
          </View>
          <View style={[styles.reportSummaryCard, { backgroundColor: colors.loss + '15' }]}>
            <Text style={[styles.reportSummaryValue, { color: colors.loss }]}>{abbreviateNumber(monthExpense)}</Text>
            <Text style={styles.reportSummaryLabel}>هزینه</Text>
          </View>
        </View>

        <View style={styles.reportBalanceCard}>
          <View style={styles.reportBalanceRow}>
            <Text style={[styles.reportBalanceValue, { color: monthBalance >= 0 ? colors.profit : colors.loss }]}>
              {monthBalance >= 0 ? '+' : ''}{abbreviateNumber(monthBalance)} تومان
            </Text>
            <Text style={styles.reportBalanceLabel}>تراز ماهانه</Text>
          </View>
          <View style={styles.savingsRateRow}>
            <View style={styles.savingsRateBarBg}>
              <View style={[
                styles.savingsRateBarFill,
                {
                  width: `${Math.max(0, Math.min(savingsRate, 100))}%` as `${number}%`,
                  backgroundColor: savingsRate >= 20 ? colors.profit : savingsRate >= 0 ? colors.orange : colors.loss,
                },
              ]} />
            </View>
            <Text style={styles.savingsRateText}>
              نرخ پس‌انداز: {savingsRate.toFixed(0)}%
            </Text>
          </View>
        </View>

        <View style={styles.reportCompareCard}>
          <Text style={styles.reportCardTitle}>مقایسه درآمد و هزینه</Text>
          <View style={styles.compareBarContainer}>
            <View style={styles.compareBarRow}>
              <Text style={styles.compareBarLabel}>{abbreviateNumber(monthIncome)}</Text>
              <View style={styles.compareBarTrack}>
                <View style={[styles.compareBarFill, {
                  width: `${monthIncome > 0 ? Math.min((monthIncome / Math.max(monthIncome, monthExpense)) * 100, 100) : 0}%` as `${number}%`,
                  backgroundColor: colors.profit,
                }]} />
              </View>
              <Text style={[styles.compareBarName, { color: colors.profit }]}>درآمد</Text>
            </View>
            <View style={styles.compareBarRow}>
              <Text style={styles.compareBarLabel}>{abbreviateNumber(monthExpense)}</Text>
              <View style={styles.compareBarTrack}>
                <View style={[styles.compareBarFill, {
                  width: `${monthExpense > 0 ? Math.min((monthExpense / Math.max(monthIncome, monthExpense)) * 100, 100) : 0}%` as `${number}%`,
                  backgroundColor: colors.loss,
                }]} />
              </View>
              <Text style={[styles.compareBarName, { color: colors.loss }]}>هزینه</Text>
            </View>
          </View>
        </View>

        {categoryBreakdown.length > 0 && (
          <View style={styles.reportCategoryCard}>
            <Text style={styles.reportCardTitle}>دسته‌بندی هزینه‌ها</Text>
            <View style={styles.categoryPieContainer}>
              <View style={styles.categoryPieBar}>
                {categoryBreakdown.map((cat, idx) => (
                  <View key={idx} style={[styles.categoryPieSegment, {
                    flex: Math.max(cat.total / totalCatExpense * 100, 3),
                    backgroundColor: cat.color,
                    borderTopLeftRadius: idx === 0 ? 6 : 0,
                    borderBottomLeftRadius: idx === 0 ? 6 : 0,
                    borderTopRightRadius: idx === categoryBreakdown.length - 1 ? 6 : 0,
                    borderBottomRightRadius: idx === categoryBreakdown.length - 1 ? 6 : 0,
                  }]} />
                ))}
              </View>
            </View>
            {categoryBreakdown.map((cat, idx) => {
              const Icon = getCategoryIcon(cat.icon);
              const percent = (cat.total / totalCatExpense * 100).toFixed(1);
              return (
                <View key={idx} style={styles.categoryRow}>
                  <Text style={styles.categoryAmount}>{abbreviateNumber(cat.total)}</Text>
                  <View style={styles.categoryBarOuter}>
                    <View style={[styles.categoryBarInner, {
                      width: `${(cat.total / totalCatExpense) * 100}%` as `${number}%`,
                      backgroundColor: cat.color + '60',
                    }]} />
                  </View>
                  <View style={styles.categoryInfo}>
                    <Text style={styles.categoryPercent}>{percent}%</Text>
                    <Text style={styles.categoryName}>{cat.name}</Text>
                    <View style={[styles.categoryDot, { backgroundColor: cat.color }]}>
                      <Icon color="#fff" size={12} />
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {incomeBreakdown.length > 0 && (
          <View style={styles.reportCategoryCard}>
            <Text style={styles.reportCardTitle}>منابع درآمد</Text>
            {incomeBreakdown.map((cat, idx) => {
              const Icon = getCategoryIcon(cat.icon);
              const totalInc = incomeBreakdown.reduce((s, c) => s + c.total, 0) || 1;
              const percent = (cat.total / totalInc * 100).toFixed(1);
              return (
                <View key={idx} style={styles.categoryRow}>
                  <Text style={[styles.categoryAmount, { color: colors.profit }]}>{abbreviateNumber(cat.total)}</Text>
                  <View style={styles.categoryBarOuter}>
                    <View style={[styles.categoryBarInner, {
                      width: `${(cat.total / totalInc) * 100}%` as `${number}%`,
                      backgroundColor: cat.color + '60',
                    }]} />
                  </View>
                  <View style={styles.categoryInfo}>
                    <Text style={styles.categoryPercent}>{percent}%</Text>
                    <Text style={styles.categoryName}>{cat.name}</Text>
                    <View style={[styles.categoryDot, { backgroundColor: cat.color }]}>
                      <Icon color="#fff" size={12} />
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {sortedDays.length > 0 && (
          <View style={styles.reportDailyCard}>
            <Text style={styles.reportCardTitle}>روند روزانه</Text>
            <View style={styles.dailyChartLegend}>
              <View style={styles.legendRow}>
                <Text style={[styles.legendText, { color: colors.loss }]}>هزینه</Text>
                <View style={[styles.legendDot, { backgroundColor: colors.loss }]} />
              </View>
              <View style={styles.legendRow}>
                <Text style={[styles.legendText, { color: colors.profit }]}>درآمد</Text>
                <View style={[styles.legendDot, { backgroundColor: colors.profit }]} />
              </View>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.dailyChartScroll}>
              <View style={styles.dailyChartContainer}>
                {sortedDays.map(([day, data]) => (
                  <View key={day} style={styles.dailyBarGroup}>
                    <Text style={styles.dailyBarLabel}>{toPersianDigits(day)}</Text>
                    <View style={styles.dailyBarsWrapper}>
                      <View style={[styles.dailyBar, {
                        height: Math.max((data.expense / maxDailyValue) * 80, 3),
                        backgroundColor: colors.loss,
                      }]} />
                      <View style={[styles.dailyBar, {
                        height: Math.max((data.income / maxDailyValue) * 80, 3),
                        backgroundColor: colors.profit,
                      }]} />
                    </View>
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>
        )}

        <View style={styles.reportStatsCard}>
          <Text style={styles.reportCardTitle}>آمار ماهانه</Text>
          <View style={styles.statsGrid}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{monthTransactions.length}</Text>
              <Text style={styles.statLabel}>تعداد تراکنش</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{monthTransactions.filter(t => t.type === 'income').length}</Text>
              <Text style={styles.statLabel}>تعداد درآمد</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{monthTransactions.filter(t => t.type === 'expense').length}</Text>
              <Text style={styles.statLabel}>تعداد هزینه</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>
                {monthTransactions.filter(t => t.type === 'expense').length > 0
                  ? abbreviateNumber(monthExpense / monthTransactions.filter(t => t.type === 'expense').length)
                  : '0'
                }
              </Text>
              <Text style={styles.statLabel}>میانگین هزینه</Text>
            </View>
          </View>
        </View>

        {categoryBreakdown.length > 0 && (
          <View style={styles.reportTopCard}>
            <Text style={styles.reportCardTitle}>بیشترین هزینه‌ها</Text>
            {categoryBreakdown.slice(0, 3).map((cat, idx) => {
              const Icon = getCategoryIcon(cat.icon);
              const medals = ['🥇', '🥈', '🥉'];
              return (
                <View key={idx} style={styles.topItem}>
                  <Text style={styles.topAmount}>{abbreviateNumber(cat.total)} تومان</Text>
                  <View style={styles.topInfo}>
                    <Text style={styles.topName}>{cat.name}</Text>
                    <Text style={styles.topMedal}>{medals[idx]}</Text>
                    <View style={[styles.topIcon, { backgroundColor: cat.color + '30' }]}>
                      <Icon color={cat.color} size={16} />
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {monthTransactions.length === 0 && (
          <View style={styles.emptyReport}>
            <PieChart color={colors.textMuted} size={48} />
            <Text style={styles.emptyReportText}>تراکنشی در این ماه ثبت نشده</Text>
          </View>
        )}

        {recentReportMonths.length > 0 && (
          <View>
            <Text style={styles.recentReportsTitle}>گزارش‌های اخیر</Text>
            {recentReportMonths.map(item => {
              const key = `${item.jy}-${item.jm}`;
              const isCurrent = item.jy === reportYear && item.jm === reportMonth;
              return (
                <View key={key} style={[styles.recentReportCard, isCurrent && styles.recentReportCardActive]}>
                  <View style={styles.recentReportInfo}>
                    <Text style={styles.recentReportTitle}>
                      {getShamsiMonthName(item.jm)} {toPersianDigits(String(item.jy))}
                    </Text>
                    <Text style={styles.recentReportSub}>
                      {toPersianDigits(String(item.count))} تراکنش  •  درآمد {abbreviateNumber(item.income)}  •  هزینه {abbreviateNumber(item.expense)}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.recentReportMenuBtn}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    onPress={(e) => openReportMenu(item, e.nativeEvent)}
                  >
                    <MoreVertical color={colors.textMuted} size={20} />
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        )}

        <View style={{ height: 30 }} />
      </ScrollView>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <Animated.View style={[styles.inner, { opacity: fadeAnim }]}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => router.push('/add-transaction')}
            testID="add-transaction-btn"
          >
            <Plus color={colors.background} size={20} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <View style={styles.viewToggle}>
              <TouchableOpacity
                style={[styles.viewToggleBtn, viewMode === 'reports' && styles.viewToggleBtnActive]}
                onPress={() => setViewMode('reports')}
              >
                <PieChart color={viewMode === 'reports' ? colors.background : colors.textSecondary} size={16} />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.viewToggleBtn, viewMode === 'list' && styles.viewToggleBtnActive]}
                onPress={() => setViewMode('list')}
              >
                <List color={viewMode === 'list' ? colors.background : colors.textSecondary} size={16} />
              </TouchableOpacity>
            </View>
          </View>
          <Text style={styles.headerTitle}>تراکنش‌ها</Text>
        </View>

        {viewMode === 'list' ? renderListView() : renderReportsView()}
      </Animated.View>

      {reportMenu && (
        <Modal transparent visible animationType="fade" onRequestClose={() => setReportMenu(null)}>
          <TouchableOpacity style={styles.menuBackdrop} activeOpacity={1} onPress={() => setReportMenu(null)}>
            <View
              style={[
                styles.reportMenuCard,
                {
                  top: Math.min(reportMenu.pageY + 6, Dimensions.get('window').height - REPORT_MENU_HEIGHT_ESTIMATE - 24),
                  left: Math.min(
                    Math.max(12, reportMenu.pageX - REPORT_MENU_WIDTH + 24),
                    Dimensions.get('window').width - REPORT_MENU_WIDTH - 12,
                  ),
                },
              ]}
            >
              <TouchableOpacity
                style={styles.reportMenuItem}
                activeOpacity={0.7}
                onPress={() => viewReportMonth(reportMenu.jy, reportMenu.jm)}
              >
                <Eye color={colors.gold} size={18} />
                <Text style={styles.reportMenuItemText}>مشاهده گزارش</Text>
              </TouchableOpacity>
              <View style={styles.reportMenuDivider} />
              <TouchableOpacity
                style={styles.reportMenuItem}
                activeOpacity={0.7}
                onPress={() => void shareReportMonth(reportMenu)}
              >
                <Share2 color={colors.gold} size={18} />
                <Text style={styles.reportMenuItemText}>اشتراک‌گذاری</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  inner: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  headerTitle: {
    fontSize: fontSize.xxl,
    fontWeight: '700' as const,
    color: colors.text,
  },
  headerCenter: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  viewToggle: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: 3,
    gap: 2,
  },
  viewToggleBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: borderRadius.md,
  },
  viewToggleBtnActive: {
    backgroundColor: colors.gold,
  },
  addButton: {
    backgroundColor: colors.gold,
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  summaryRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    alignItems: 'center',
    borderWidth: 1,
  },
  summaryLabel: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    marginBottom: 4,
  },
  summaryAmount: {
    fontSize: fontSize.sm,
    fontWeight: '700' as const,
  },
  searchRow: {
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.inputBg,
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: {
    flex: 1,
    height: 44,
    color: colors.text,
    fontSize: fontSize.md,
    textAlign: 'right',
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
    marginBottom: spacing.md,
    justifyContent: 'flex-end',
  },
  filterChip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterChipActive: {
    backgroundColor: colors.gold + '20',
    borderColor: colors.gold,
  },
  filterChipText: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    fontWeight: '600' as const,
  },
  filterChipTextActive: {
    color: colors.gold,
  },
  list: {
    flex: 1,
    paddingHorizontal: spacing.lg,
  },
  transactionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  transactionContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  transactionIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  transactionInfo: {
    flex: 1,
    alignItems: 'flex-end',
  },
  transactionDesc: {
    fontSize: fontSize.md,
    color: colors.text,
    fontWeight: '600' as const,
    textAlign: 'right',
  },
  transactionMeta: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: 4,
  },
  transactionCat: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
  },
  transactionDate: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
  transactionRight: {
    alignItems: 'flex-start',
  },
  transactionAmount: {
    fontSize: fontSize.lg,
    fontWeight: '700' as const,
  },
  transactionCurrency: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
  deleteBtn: {
    padding: spacing.sm,
    marginRight: spacing.sm,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: spacing.md,
  },
  emptyText: {
    fontSize: fontSize.lg,
    color: colors.textMuted,
  },
  monthNav: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  monthNavBtn: {
    padding: spacing.sm,
  },
  monthNavTitle: {
    fontSize: fontSize.xl,
    fontWeight: '700' as const,
    color: colors.gold,
  },
  reportSummaryRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  reportSummaryCard: {
    flex: 1,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    alignItems: 'center',
  },
  reportSummaryValue: {
    fontSize: fontSize.xl,
    fontWeight: '800' as const,
    marginBottom: 4,
  },
  reportSummaryLabel: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  reportBalanceCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  reportBalanceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  reportBalanceLabel: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    fontWeight: '600' as const,
  },
  reportBalanceValue: {
    fontSize: fontSize.lg,
    fontWeight: '700' as const,
  },
  savingsRateRow: {
    gap: spacing.sm,
  },
  savingsRateText: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    textAlign: 'right',
    marginTop: spacing.sm,
  },
  savingsRateBarBg: {
    height: 8,
    backgroundColor: colors.surfaceLight,
    borderRadius: 4,
    overflow: 'hidden',
  },
  savingsRateBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  reportCompareCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  reportCardTitle: {
    fontSize: fontSize.lg,
    fontWeight: '700' as const,
    color: colors.text,
    textAlign: 'right',
    marginBottom: spacing.lg,
  },
  compareBarContainer: {
    gap: spacing.lg,
  },
  compareBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  compareBarName: {
    fontSize: fontSize.sm,
    fontWeight: '600' as const,
    width: 40,
    textAlign: 'right',
  },
  compareBarTrack: {
    flex: 1,
    height: 20,
    backgroundColor: colors.surfaceLight,
    borderRadius: 10,
    overflow: 'hidden',
  },
  compareBarFill: {
    height: '100%',
    borderRadius: 10,
  },
  compareBarLabel: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    width: 65,
    textAlign: 'left',
  },
  reportCategoryCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  categoryPieContainer: {
    marginBottom: spacing.lg,
  },
  categoryPieBar: {
    flexDirection: 'row',
    height: 14,
    borderRadius: 7,
    overflow: 'hidden',
    gap: 2,
  },
  categoryPieSegment: {
    height: '100%',
  },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  categoryInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minWidth: 120,
    justifyContent: 'flex-end',
  },
  categoryDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  categoryName: {
    fontSize: fontSize.sm,
    color: colors.text,
    fontWeight: '600' as const,
  },
  categoryPercent: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
  categoryBarOuter: {
    flex: 1,
    height: 10,
    backgroundColor: colors.surfaceLight,
    borderRadius: 5,
    overflow: 'hidden',
  },
  categoryBarInner: {
    height: '100%',
    borderRadius: 5,
  },
  categoryAmount: {
    fontSize: fontSize.xs,
    color: colors.text,
    fontWeight: '600' as const,
    width: 55,
    textAlign: 'left',
  },
  reportDailyCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dailyChartLegend: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.lg,
    marginBottom: spacing.md,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: fontSize.xs,
    fontWeight: '600' as const,
  },
  dailyChartScroll: {
    marginHorizontal: -spacing.sm,
  },
  dailyChartContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
    paddingHorizontal: spacing.sm,
    minHeight: 110,
  },
  dailyBarGroup: {
    alignItems: 'center',
    gap: 4,
    width: 36,
  },
  dailyBarsWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
    height: 80,
  },
  dailyBar: {
    width: 14,
    borderRadius: 4,
    minHeight: 3,
  },
  dailyBarLabel: {
    fontSize: 9,
    color: colors.textMuted,
  },
  reportStatsCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  statItem: {
    flex: 1,
    minWidth: '40%' as unknown as number,
    backgroundColor: colors.surfaceLight,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    alignItems: 'center',
  },
  statValue: {
    fontSize: fontSize.xl,
    fontWeight: '700' as const,
    color: colors.gold,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
  },
  reportTopCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  topItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    borderBottomWidth: 0.5,
    borderBottomColor: colors.border,
  },
  topInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  topIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  topName: {
    fontSize: fontSize.md,
    color: colors.text,
    fontWeight: '600' as const,
  },
  topMedal: {
    fontSize: 18,
  },
  topAmount: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  emptyReport: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: spacing.md,
  },
  emptyReportText: {
    fontSize: fontSize.lg,
    color: colors.textMuted,
  },
  recentReportsTitle: {
    fontSize: fontSize.lg,
    fontWeight: '700' as const,
    color: colors.text,
    textAlign: 'right',
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
  recentReportCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  recentReportCardActive: {
    borderColor: colors.gold,
  },
  recentReportInfo: {
    flex: 1,
  },
  recentReportTitle: {
    fontSize: fontSize.md,
    fontWeight: '700' as const,
    color: colors.text,
    textAlign: 'right',
  },
  recentReportSub: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    textAlign: 'right',
    marginTop: 4,
  },
  recentReportMenuBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  menuBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  reportMenuCard: {
    position: 'absolute' as const,
    width: REPORT_MENU_WIDTH,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.xs,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 12,
  },
  reportMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 12,
    paddingHorizontal: spacing.md,
  },
  reportMenuItemText: {
    flex: 1,
    fontSize: fontSize.sm,
    fontWeight: '600' as const,
    color: colors.text,
    textAlign: 'right',
  },
  reportMenuDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
  },
});
