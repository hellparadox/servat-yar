import React, { useMemo, useState, useCallback } from 'react';
import { dismissToRoot, useIsInitialRoute } from "@/lib/navigation";
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView, Platform,
} from 'react-native';
import { useRouter, Redirect } from "expo-router";
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { ChevronRight, ChevronLeft, X, Calendar, CreditCard, FileText, RefreshCw, Banknote } from 'lucide-react-native';
import { useApp } from '@/providers/AppProvider';
import { colors, spacing, borderRadius, fontSize } from '@/constants/theme';
import { getShamsiToday, getShamsiMonthName, getShamsiMonthDays, formatShamsiDate, toPersianDigits } from '@/utils/jalali';
import { abbreviateNumber } from '@/utils/formatters';

interface CalendarDay {
  day: number;
  jy: number;
  jm: number;
  jd: number;
  isToday: boolean;
  isCurrentMonth: boolean;
  shamsiStr: string;
  items: CalendarItem[];
}

interface CalendarItem {
  id: string;
  type: 'installment' | 'bill' | 'subscription' | 'debt';
  title: string;
  amount: number;
  isPaid: boolean;
}

const typeConfig: Record<string, { color: string; icon: React.ComponentType<{ color: string; size: number }>; label: string }> = {
  installment: { color: colors.purple, icon: CreditCard, label: 'قسط' },
  bill: { color: colors.orange, icon: FileText, label: 'قبض' },
  subscription: { color: colors.accent, icon: RefreshCw, label: 'اشتراک' },
  debt: { color: colors.pink, icon: Banknote, label: 'بدهی' },
};

const weekDayLabels = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];

function FinancialCalendarScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { installments, bills, subscriptions, debts } = useApp();

  const today = getShamsiToday();
  const [currentJy, setCurrentJy] = useState(today.jy);
  const [currentJm, setCurrentJm] = useState(today.jm);
  const [selectedDay, setSelectedDay] = useState<CalendarDay | null>(null);

  const monthDays = getShamsiMonthDays(currentJy, currentJm);

  // Collect all due items with their dates
  const allItems = useMemo(() => {
    const items: CalendarItem[] = [];

    installments.forEach(i => {
      if (i.paidInstallments < i.totalInstallments) {
        // Calculate next due date based on start date + paid installments
        const [sy, sm, sd] = i.shamsiStartDate.split('/').map(Number);
        let jm = sm + i.paidInstallments;
        let jy = sy;
        while (jm > 12) { jm -= 12; jy++; }
        const jd = Math.min(i.dueDay, getShamsiMonthDays(jy, jm));
        items.push({
          id: `inst-${i.id}`,
          type: 'installment' as const,
          title: i.lenderName,
          amount: i.monthlyPayment,
          isPaid: false,
        });
      }
    });

    bills.forEach(b => {
      if (b.shamsiDueDate) {
        items.push({
          id: `bill-${b.id}`,
          type: 'bill' as const,
          title: b.name,
          amount: b.amount,
          isPaid: b.isPaid,
        });
      }
    });

    subscriptions.forEach(s => {
      if (s.isActive && s.shamsiNextPaymentDate) {
        items.push({
          id: `sub-${s.id}`,
          type: 'subscription' as const,
          title: s.name,
          amount: s.amount,
          isPaid: false,
        });
      }
    });

    debts.forEach(d => {
      if (!d.isSettled && d.shamsiDueDate) {
        items.push({
          id: `debt-${d.id}`,
          type: 'debt' as const,
          title: d.type === 'receivable' ? `طلب از ${d.personName}` : `بدهی به ${d.personName}`,
          amount: d.amount - d.paidAmount,
          isPaid: false,
        });
      }
    });

    return items;
  }, [installments, bills, subscriptions, debts]);

  // Build calendar grid
  const calendarDays = useMemo(() => {
    // Find first day of month's weekday
    const firstGDate = (() => {
      // Use simple calculation: first day of shamsi month
      const jm = currentJm;
      const jy = currentJy;
      // Get gregorian equivalent of 1st of shamsi month
      // We need to figure out the weekday. Let's use a known reference:
      // 1404/01/01 = 2025-03-21 = Friday (5 in JS getDay)
      // We'll compute weekday from jalaali conversion
      // Simple approach: use jalaali-js to convert
      const jalaali = require('jalaali-js');
      const g = jalaali.toGregorian(jy, jm, 1);
      const d = new Date(g.gy, g.gm - 1, g.gd);
      let wd = d.getDay(); // 0=Sun, 6=Sat ... but Persian week starts Saturday
      // Persian: 0=Shanbeh, 1=Yekshanbeh, ..., 6=Jom'eh
      // JS: 0=Sun, 1=Mon, ..., 6=Sat
      // Map: JS Fri(5) -> Jom'eh(6), JS Sat(6) -> Shanbeh(0), JS Sun(0) -> Yek(1)...
      const persianWD = wd === 6 ? 0 : wd + 1;
      return persianWD;
    })();

    const days: CalendarDay[] = [];

    // Previous month padding
    const prevMonth = currentJm === 1 ? 12 : currentJm - 1;
    const prevYear = currentJm === 1 ? currentJy - 1 : currentJy;
    const prevMonthDays = getShamsiMonthDays(prevYear, prevMonth);

    for (let i = firstGDate - 1; i >= 0; i--) {
      const day = prevMonthDays - i;
      const jd = day;
      const jm = prevMonth;
      const jy = prevYear;
      const shamsiStr = formatShamsiDate(jy, jm, jd);
      const dayItems = allItems.filter(item => {
        // Match items for this day - we need to check shamsi dates
        return false; // We'll handle matching differently
      });
      days.push({
        day: jd,
        jy, jm, jd,
        isToday: jy === today.jy && jm === today.jm && jd === today.jd,
        isCurrentMonth: false,
        shamsiStr,
        items: [],
      });
    }

    // Current month days
    for (let d = 1; d <= monthDays; d++) {
      const shamsiStr = formatShamsiDate(currentJy, currentJm, d);
      const dayItems = allItems.filter(item => {
        // Check if any item falls on this day
        // For simplicity, we match by checking if the shamsi date string matches
        // We need to extract the shamsi date from items
        return false; // We'll fix matching below
      });
      days.push({
        day: d,
        jy: currentJy,
        jm: currentJm,
        jd: d,
        isToday: currentJy === today.jy && currentJm === today.jm && d === today.jd,
        isCurrentMonth: true,
        shamsiStr,
        items: [],
      });
    }

    // Next month padding
    const remaining = 42 - days.length;
    const nextMonth = currentJm === 12 ? 1 : currentJm + 1;
    const nextYear = currentJm === 12 ? currentJy + 1 : currentJy;
    for (let d = 1; d <= remaining; d++) {
      const shamsiStr = formatShamsiDate(nextYear, nextMonth, d);
      days.push({
        day: d,
        jy: nextYear,
        jm: nextMonth,
        jd: d,
        isToday: nextYear === today.jy && nextMonth === today.jm && d === today.jd,
        isCurrentMonth: false,
        shamsiStr,
        items: [],
      });
    }

    return days;
  }, [currentJy, currentJm, monthDays, today, allItems]);

  // Now assign items to days - we need to parse shamsi dates from items
  // Let's redo the approach: build a map of shamsiDate -> items
  const itemsByDate = useMemo(() => {
    const map: Record<string, CalendarItem[]> = {};

    installments.forEach(i => {
      if (i.paidInstallments < i.totalInstallments) {
        const [sy, sm, sd] = i.shamsiStartDate.split('/').map(Number);
        let jm = sm + i.paidInstallments;
        let jy = sy;
        while (jm > 12) { jm -= 12; jy++; }
        const monthDaysCount = getShamsiMonthDays(jy, jm);
        const jd = Math.min(i.dueDay || 1, monthDaysCount);
        const key = `${jy}/${jm}/${jd}`;
        if (!map[key]) map[key] = [];
        map[key].push({
          id: `inst-${i.id}`,
          type: 'installment',
          title: i.lenderName,
          amount: i.monthlyPayment,
          isPaid: false,
        });
      }
    });

    bills.forEach(b => {
      if (b.shamsiDueDate) {
        const key = b.shamsiDueDate.replace(/[۰-۹]/g, (d: string) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d).toString());
        const normalized = b.shamsiDueDate.replace(/[۰-۹]/g, (d: string) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d).toString());
        if (!map[normalized]) map[normalized] = [];
        map[normalized].push({
          id: `bill-${b.id}`,
          type: 'bill',
          title: b.name,
          amount: b.amount,
          isPaid: b.isPaid,
        });
      }
    });

    subscriptions.forEach(s => {
      if (s.isActive && s.shamsiNextPaymentDate) {
        const normalized = s.shamsiNextPaymentDate.replace(/[۰-۹]/g, (d: string) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d).toString());
        if (!map[normalized]) map[normalized] = [];
        map[normalized].push({
          id: `sub-${s.id}`,
          type: 'subscription',
          title: s.name,
          amount: s.amount,
          isPaid: false,
        });
      }
    });

    debts.forEach(d => {
      if (!d.isSettled && d.shamsiDueDate) {
        const normalized = d.shamsiDueDate.replace(/[۰-۹]/g, (d2: string) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d2).toString());
        if (!map[normalized]) map[normalized] = [];
        map[normalized].push({
          id: `debt-${d.id}`,
          type: 'debt',
          title: d.type === 'receivable' ? `طلب از ${d.personName}` : `بدهی به ${d.personName}`,
          amount: d.amount - d.paidAmount,
          isPaid: false,
        });
      }
    });

    return map;
  }, [installments, bills, subscriptions, debts]);

  // Merge items into calendar days
  const calendarWithItems = useMemo(() => {
    return calendarDays.map(d => {
      // Build key in both formats to match
      const key1 = `${d.jy}/${d.jm}/${d.jd}`;
      const key2 = formatShamsiDate(d.jy, d.jm, d.jd).replace(/[۰-۹]/g, (dd: string) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(dd).toString());
      const items = itemsByDate[key1] || itemsByDate[key2] || [];
      return { ...d, items };
    });
  }, [calendarDays, itemsByDate]);

  const goToPrevMonth = useCallback(() => {
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (currentJm === 1) {
      setCurrentJm(12);
      setCurrentJy(currentJy - 1);
    } else {
      setCurrentJm(currentJm - 1);
    }
    setSelectedDay(null);
  }, [currentJm, currentJy]);

  const goToNextMonth = useCallback(() => {
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (currentJm === 12) {
      setCurrentJm(1);
      setCurrentJy(currentJy + 1);
    } else {
      setCurrentJm(currentJm + 1);
    }
    setSelectedDay(null);
  }, [currentJm, currentJy]);

  const handleDayPress = useCallback((d: CalendarDay) => {
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedDay(d.items.length > 0 ? d : null);
  }, []);

  const monthName = getShamsiMonthName(currentJm);

  // Compute total upcoming amounts
  const upcomingTotal = useMemo(() => {
    return calendarWithItems
      .filter(d => d.isCurrentMonth || (d.jy === currentJy && d.jm === currentJm))
      .reduce((sum, d) => sum + d.items.filter(i => !i.isPaid).reduce((s, i) => s + i.amount, 0), 0);
  }, [calendarWithItems, currentJy, currentJm]);

  const upcomingCount = useMemo(() => {
    return calendarWithItems
      .filter(d => d.isCurrentMonth || (d.jy === currentJy && d.jm === currentJm))
      .reduce((sum, d) => sum + d.items.filter(i => !i.isPaid).length, 0);
  }, [calendarWithItems, currentJy, currentJm]);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => dismissToRoot()} style={styles.closeBtn}>
          <X color={colors.textSecondary} size={22} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Calendar color={colors.gold} size={20} />
          <Text style={styles.headerTitle}>تقویم مالی</Text>
        </View>
        <View style={styles.closeBtn} />
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Month Navigator */}
        <View style={styles.monthNav}>
          <TouchableOpacity onPress={goToNextMonth} style={styles.monthBtn}>
            <ChevronRight color={colors.gold} size={24} />
          </TouchableOpacity>
          <View style={styles.monthTitleWrap}>
            <Text style={styles.monthTitle}>{monthName}</Text>
            <Text style={styles.yearTitle}>{toPersianDigits(currentJy)}</Text>
          </View>
          <TouchableOpacity onPress={goToPrevMonth} style={styles.monthBtn}>
            <ChevronLeft color={colors.gold} size={24} />
          </TouchableOpacity>
        </View>

        {/* Weekday headers */}
        <View style={styles.weekRow}>
          {weekDayLabels.map((label, i) => (
            <View key={i} style={styles.weekDayCell}>
              <Text style={[styles.weekDayText, i === 6 && { color: colors.loss }]}>
                {label}
              </Text>
            </View>
          ))}
        </View>

        {/* Calendar Grid */}
        <View style={styles.calendarGrid}>
          {calendarWithItems.map((d, idx) => {
            const hasItems = d.items.length > 0;
            const unpaidItems = d.items.filter(i => !i.isPaid);
            const hasUnpaid = unpaidItems.length > 0;
            const isSelected = selectedDay?.jy === d.jy && selectedDay?.jm === d.jm && selectedDay?.jd === d.jd;

            return (
              <TouchableOpacity
                key={idx}
                style={[
                  styles.dayCell,
                  d.isToday && styles.dayCellToday,
                  isSelected && styles.dayCellSelected,
                  !d.isCurrentMonth && styles.dayCellMuted,
                ]}
                onPress={() => handleDayPress(d)}
                activeOpacity={hasItems ? 0.6 : 1}
              >
                <Text style={[
                  styles.dayText,
                  d.isToday && styles.dayTextToday,
                  !d.isCurrentMonth && styles.dayTextMuted,
                  d.jd === today.jd && d.jm === today.jm && d.jy === today.jy && { color: colors.gold, fontWeight: '800' as const },
                ]}>
                  {toPersianDigits(d.day)}
                </Text>
                {hasUnpaid && (
                  <View style={styles.dotsRow}>
                    {unpaidItems.slice(0, 3).map((item, di) => (
                      <View
                        key={di}
                        style={[styles.dot, { backgroundColor: typeConfig[item.type]?.color ?? colors.textMuted }]}
                      />
                    ))}
                    {unpaidItems.length > 3 && (
                      <Text style={styles.moreDots}>+</Text>
                    )}
                  </View>
                )}
                {hasItems && !hasUnpaid && (
                  <View style={styles.dotsRow}>
                    <View style={[styles.dot, { backgroundColor: colors.profit }]} />
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Summary Card */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>پرداختی‌های این ماه</Text>
              <Text style={styles.summaryValue}>{abbreviateNumber(upcomingTotal)} تومان</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>تعداد</Text>
              <Text style={styles.summaryValue}>{toPersianDigits(upcomingCount)} مورد</Text>
            </View>
          </View>
        </View>

        {/* Legend */}
        <View style={styles.legendCard}>
          <Text style={styles.legendTitle}>راهنما</Text>
          <View style={styles.legendGrid}>
            {Object.entries(typeConfig).map(([key, config]) => {
              const Icon = config.icon;
              return (
                <View key={key} style={styles.legendItem}>
                  <Icon color={config.color} size={16} />
                  <View style={[styles.legendDot2, { backgroundColor: config.color }]} />
                  <Text style={styles.legendLabel}>{config.label}</Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* Selected Day Details */}
        {selectedDay && selectedDay.items.length > 0 && (
          <View style={styles.selectedCard}>
            <View style={styles.selectedHeader}>
              <Text style={styles.selectedTitle}>
                {formatShamsiDate(selectedDay.jy, selectedDay.jm, selectedDay.jd)}
              </Text>
              <TouchableOpacity onPress={() => setSelectedDay(null)}>
                <X color={colors.textMuted} size={16} />
              </TouchableOpacity>
            </View>
            {selectedDay.items.map((item, i) => {
              const config = typeConfig[item.type];
              const Icon = config.icon;
              return (
                <View key={i} style={[styles.selectedItem, i > 0 && styles.selectedItemBorder]}>
                  <View style={[styles.selectedIconWrap, { backgroundColor: config.color + '20' }]}>
                    <Icon color={config.color} size={18} />
                  </View>
                  <View style={styles.selectedInfo}>
                    <Text style={styles.selectedItemTitle}>{item.title}</Text>
                    <Text style={styles.selectedItemType}>{config.label}</Text>
                  </View>
                  <View style={styles.selectedAmountCol}>
                    <Text style={[styles.selectedAmount, item.isPaid && { color: colors.profit, textDecorationLine: 'line-through' as const }]}>
                      {abbreviateNumber(item.amount)}
                    </Text>
                    {item.isPaid && (
                      <Text style={styles.paidBadge}>پرداخت شده</Text>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {upcomingCount === 0 && (
          <View style={styles.emptyCard}>
            <Calendar color={colors.textMuted} size={48} />
            <Text style={styles.emptyTitle}>پرداختی در این ماه ندارید</Text>
            <Text style={styles.emptySub}>همه قبوض، اقساط و بدهی‌ها تسویه شده‌اند</Text>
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
  monthNav: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  monthBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surfaceLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  monthTitleWrap: {
    alignItems: 'center',
  },
  monthTitle: {
    fontSize: fontSize.xxl,
    fontWeight: '700' as const,
    color: colors.gold,
  },
  yearTitle: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    marginTop: 2,
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: spacing.sm,
  },
  weekDayCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  weekDayText: {
    fontSize: fontSize.sm,
    fontWeight: '600' as const,
    color: colors.textMuted,
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.28%' as const,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.md,
    padding: 2,
  },
  dayCellToday: {
    backgroundColor: colors.gold + '15',
    borderWidth: 1,
    borderColor: colors.gold + '50',
  },
  dayCellSelected: {
    backgroundColor: colors.surfaceLight,
  },
  dayCellMuted: {
    opacity: 0.3,
  },
  dayText: {
    fontSize: fontSize.md,
    fontWeight: '600' as const,
    color: colors.text,
  },
  dayTextToday: {
    color: colors.gold,
    fontWeight: '800' as const,
  },
  dayTextMuted: {
    color: colors.textMuted,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 2,
    marginTop: 2,
    alignItems: 'center',
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  moreDots: {
    fontSize: 8,
    color: colors.textMuted,
    fontWeight: '700' as const,
  },
  summaryCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginTop: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
  },
  summaryDivider: {
    width: 1,
    height: 40,
    backgroundColor: colors.border,
  },
  summaryLabel: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    marginBottom: 4,
  },
  summaryValue: {
    fontSize: fontSize.lg,
    fontWeight: '700' as const,
    color: colors.gold,
  },
  legendCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginTop: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  legendTitle: {
    fontSize: fontSize.md,
    fontWeight: '700' as const,
    color: colors.text,
    marginBottom: spacing.md,
    textAlign: 'right',
  },
  legendGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.lg,
    justifyContent: 'flex-end',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot2: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendLabel: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  selectedCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    marginTop: spacing.lg,
    borderWidth: 1,
    borderColor: colors.gold + '30',
  },
  selectedHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  selectedTitle: {
    fontSize: fontSize.lg,
    fontWeight: '700' as const,
    color: colors.gold,
  },
  selectedItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  selectedItemBorder: {
    borderTopWidth: 0.5,
    borderTopColor: colors.border,
  },
  selectedIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  selectedInfo: {
    flex: 1,
  },
  selectedItemTitle: {
    fontSize: fontSize.md,
    fontWeight: '600' as const,
    color: colors.text,
    textAlign: 'right',
  },
  selectedItemType: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    textAlign: 'right',
    marginTop: 2,
  },
  selectedAmountCol: {
    alignItems: 'flex-end',
  },
  selectedAmount: {
    fontSize: fontSize.md,
    fontWeight: '700' as const,
    color: colors.text,
  },
  paidBadge: {
    fontSize: 10,
    color: colors.profit,
    fontWeight: '600' as const,
    marginTop: 2,
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: spacing.xxxl,
    marginTop: spacing.lg,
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
export default function FinancialCalendarScreenGuarded() {
  // State-based direct-mount guard: the imperative router is unavailable
  // during the first render (router.canGoBack() would throw on a cold launch
  // at this screen), so the decision reads the root navigation state instead.
  const isInitialRoute = useIsInitialRoute('financial-calendar');
  if (isInitialRoute) return <Redirect href="/" />;
  return <FinancialCalendarScreen />;
}
