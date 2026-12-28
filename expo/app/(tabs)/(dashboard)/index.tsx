import React, { useMemo, useCallback, useRef, useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Animated, RefreshControl, Platform,
  Modal, TextInput, KeyboardAvoidingView, Alert, Dimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import {
  Plus, TrendingUp, TrendingDown, ArrowUpRight, ArrowDownRight, Wallet, RefreshCw, Clock, Lightbulb, Settings, Check, X, Edit3, Landmark, ChevronLeft,
  Briefcase, Laptop, Gift, Home, UtensilsCrossed, Car, FileText, ShoppingBag, Heart, BookOpen, Music, PiggyBank, BarChart3, CreditCard, MoreHorizontal,
  BellRing, Banknote, Calendar, ArrowLeftRight, ChartLine, Calculator,
  Eye, Pencil, Trash2,
} from 'lucide-react-native';
import { useApp } from '@/providers/AppProvider';
import { colors, spacing, borderRadius, fontSize } from '@/constants/theme';
import { getTodayFormatted } from '@/utils/jalali';
import { formatNumber, abbreviateNumber } from '@/utils/formatters';
import { financialTips, categories } from '@/constants/mockData';
import MiniChart from '@/components/MiniChart';
import { useMarketData } from '@/hooks/useMarketData';

const iconMap: Record<string, React.ComponentType<{ color: string; size: number }>> = {
  Briefcase, Laptop, Gift, Home, UtensilsCrossed, Car, FileText, ShoppingBag, Heart, BookOpen, Music, PiggyBank, BarChart3, CreditCard, MoreHorizontal, TrendingUp,
};

const TXN_MENU_WIDTH = 190;
const TXN_MENU_HEIGHT_ESTIMATE = 175;

interface TxnMenuState {
  id: string;
  description: string;
  type: string;
  amount: number;
  category: string;
  shamsiDate: string;
  pageX: number;
  pageY: number;
}

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const {
    transactions, totalIncome, totalExpense, netWorth, goldValue, coinValue, silverValue,
    financialHealthScore, userName, setUserName, marketPrices, savingsGoals, accounts,
    monthlyBudget, showGregorian, reminders, generateReminders,
    refresh, deleteTransaction,
  } = useApp();

  // Live market data (Navasan) — the same shared query as the advisor Market
  // tab, so the quick glance always shows the same live prices.
  const { rows: marketRows, refetchMarket } = useMarketData(marketPrices);

  const [editNameModal, setEditNameModal] = useState(false);
  const [nameValue, setNameValue] = useState(userName);
  const [txnMenu, setTxnMenu] = useState<TxnMenuState | null>(null);

  const [refreshing, setRefreshing] = React.useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const healthAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const anim = Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 600, useNativeDriver: true }),
      Animated.timing(healthAnim, { toValue: financialHealthScore / 100, duration: 1200, useNativeDriver: false }),
    ]);
    anim.start();
  }, [fadeAnim, slideAnim, healthAnim, financialHealthScore]);

  const today = useMemo(() => getTodayFormatted(), []);

  const tipOfDay = useMemo(() => {
    const idx = new Date().getDate() % financialTips.length;
    return financialTips[idx];
  }, []);

  const cashBalance = useMemo(() => totalIncome - totalExpense, [totalIncome, totalExpense]);

  const todayProfit = useMemo(() => {
    const todayTransactions = transactions.filter(t => t.shamsiDate === today.shamsi);
    const inc = todayTransactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const exp = todayTransactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    return inc - exp;
  }, [transactions, today.shamsi]);

  // تراکنش‌های اخیر = newest first: transaction date DESC, cloud row version
  // (updatedAt, the closest client-side proxy for created_at) DESC as tiebreak.
  // The raw array is in insertion/server order, so a plain slice(0, 5) showed
  // the OLDEST rows.
  const recentTransactions = useMemo(
    () =>
      [...transactions]
        .sort((a, b) => {
          const byDate = (b.date || '').localeCompare(a.date || '');
          if (byDate !== 0) return byDate;
          return (b.updatedAt || '').localeCompare(a.updatedAt || '');
        })
        .slice(0, 5),
    [transactions]
  );

  const openTxnMenu = useCallback((t: (typeof transactions)[number], point: { pageX: number; pageY: number }) => {
    setTxnMenu({
      id: t.id,
      description: t.description,
      type: t.type,
      amount: t.amount,
      category: t.category,
      shamsiDate: t.shamsiDate,
      pageX: point.pageX,
      pageY: point.pageY,
    });
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);

  const viewTxn = useCallback(() => {
    if (!txnMenu) return;
    const cat = categories.find(c => c.id === txnMenu.category);
    Alert.alert(
      txnMenu.description || 'تراکنش',
      [
        `نوع: ${txnMenu.type === 'income' ? 'درآمد' : 'هزینه'}`,
        `مبلغ: ${formatNumber(txnMenu.amount)} تومان`,
        `دسته‌بندی: ${cat?.name ?? 'سایر'}`,
        `تاریخ: ${txnMenu.shamsiDate}`,
      ].join('\n'),
    );
    setTxnMenu(null);
  }, [txnMenu]);

  const editTxn = useCallback(() => {
    if (!txnMenu) return;
    router.push({ pathname: '/edit-transaction', params: { id: txnMenu.id } });
    setTxnMenu(null);
  }, [txnMenu, router]);

  const confirmDeleteTxn = useCallback(() => {
    if (!txnMenu) return;
    const { id, description } = txnMenu;
    setTxnMenu(null);
    Alert.alert('حذف تراکنش', `«${description}» حذف شود؟ این عمل قابل بازگشت نیست.`, [
      { text: 'انصراف', style: 'cancel' },
      {
        text: 'حذف',
        style: 'destructive',
        onPress: () => {
          if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          deleteTransaction(id);
        },
      },
    ]);
  }, [txnMenu, deleteTransaction]);

  const monthlySpent = useMemo(() =>
    transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0),
    [transactions]
  );
  const budgetPercent = monthlyBudget > 0 ? (monthlySpent / monthlyBudget) * 100 : 0;

  const assetBreakdown = useMemo(() => {
    const total = Math.max(cashBalance + goldValue + coinValue + silverValue, 1);
    return [
      { label: 'نقدی', value: cashBalance, percent: (cashBalance / total) * 100, color: colors.accent },
      { label: 'طلا', value: goldValue, percent: (goldValue / total) * 100, color: colors.gold },
      { label: 'سکه', value: coinValue, percent: (coinValue / total) * 100, color: colors.orange },
      { label: 'نقره', value: silverValue, percent: (silverValue / total) * 100, color: '#C0C0C0' },
    ].filter(a => a.value > 0);
  }, [cashBalance, goldValue, coinValue, silverValue]);

  const upcomingReminders = useMemo(() => {
    return reminders
      // Stored reminders with an invalid dueDate are dropped here so sorting
      // and daysUntil() never see a NaN date.
      .filter((r: { isPaid: boolean; dueDate: string }) => !r.isPaid && !Number.isNaN(new Date(r.dueDate).getTime()))
      .sort((a: { dueDate: string }, b: { dueDate: string }) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
      .slice(0, 4);
  }, [reminders]);

  const reminderTypeIcon = useCallback((type: string) => {
    switch (type) {
      case 'bill': return FileText;
      case 'installment': return CreditCard;
      case 'subscription': return RefreshCw;
      case 'debt': return Banknote;
      default: return BellRing;
    }
  }, []);

  const reminderTypeColor = useCallback((type: string) => {
    switch (type) {
      case 'bill': return colors.orange;
      case 'installment': return colors.purple;
      case 'subscription': return colors.accent;
      case 'debt': return colors.pink;
      default: return colors.textMuted;
    }
  }, []);

  const daysUntil = useCallback((dateStr: string) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = new Date(dateStr);
    due.setHours(0, 0, 0, 0);
    return Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    if (Platform.OS !== 'web') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    try {
      void refetchMarket(); // live market prices (Navasan)
      await refresh(); // full reload incl. the server→local pull from Supabase
    } finally {
      setRefreshing(false);
    }
  }, [refresh, refetchMarket]);

  const getCategoryIcon = useCallback((iconName: string) => {
    const Icon = iconMap[iconName];
    return Icon || MoreHorizontal;
  }, []);

  const healthColor = financialHealthScore >= 70 ? colors.profit : financialHealthScore >= 40 ? colors.orange : colors.loss;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.gold} />
        }
      >
        <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => router.push('/settings')} style={styles.settingsBtn}>
              <Settings color={colors.textMuted} size={22} />
            </TouchableOpacity>
            <View style={styles.headerRight}>
              <TouchableOpacity
                style={styles.greetingRow}
                onPress={() => { setNameValue(userName); setEditNameModal(true); }}
                activeOpacity={0.7}
              >
                <Edit3 color={colors.textMuted} size={14} />
                <Text style={styles.greeting}>سلام {userName} 👋</Text>
              </TouchableOpacity>
              <Text style={styles.dateText}>{today.shamsiFull}</Text>
              {showGregorian && <Text style={styles.dateSubText}>({today.gregorian})</Text>}
            </View>
          </View>

          <LinearGradient
            colors={['#2a2a4a', '#1a1a2e']}
            style={styles.netWorthCard}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <View style={styles.netWorthHeader}>
              <Text style={styles.netWorthLabel}>ارزش خالص دارایی</Text>
              <Wallet color={colors.gold} size={20} />
            </View>
            <Text style={styles.netWorthAmount}>{formatNumber(netWorth)}</Text>
            <Text style={styles.netWorthCurrency}>تومان</Text>
            <View style={styles.todayProfitRow}>
              {todayProfit === 0 ? (
                <Text style={[styles.todayProfitText, { color: colors.textMuted }]}>
                  بدون تغییر امروز
                </Text>
              ) : (
                <>
                  {todayProfit > 0 ? (
                    <ArrowUpRight color={colors.profit} size={16} />
                  ) : (
                    <ArrowDownRight color={colors.loss} size={16} />
                  )}
                  <Text style={[styles.todayProfitText, { color: todayProfit > 0 ? colors.profit : colors.loss }]}>
                    {todayProfit > 0 ? '+' : ''}{formatNumber(todayProfit)} تومان امروز
                  </Text>
                </>
              )}
            </View>
          </LinearGradient>

          {/* حساب‌های بانکی — the single entry point to /accounts (balances + transfers). */}
          <TouchableOpacity
            style={styles.accountsCard}
            activeOpacity={0.8}
            onPress={() => {
              if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push('/accounts');
            }}
            testID="accounts-entry"
          >
            <View style={styles.accountsCardHeader}>
              <View style={styles.accountsCardTitleRow}>
                <Landmark color={colors.gold} size={18} />
                <Text style={styles.sectionTitle}>حساب‌های بانکی</Text>
              </View>
              <ChevronLeft color={colors.textMuted} size={18} />
            </View>
            {accounts.length === 0 ? (
              <Text style={styles.accountsCardEmpty}>هنوز حسابی ثبت نکرده‌ای</Text>
            ) : (
              accounts.map(acc => (
                <View key={acc.id} style={styles.accountsCardRow}>
                  <View style={styles.accountsCardIcon}>
                    <Landmark color={colors.gold} size={14} />
                  </View>
                  <Text style={styles.accountsCardName} numberOfLines={1}>{acc.name}</Text>
                  <Text style={styles.accountsCardBalance}>{formatNumber(acc.balance)} تومان</Text>
                </View>
              ))
            )}
          </TouchableOpacity>

          <View style={styles.assetBreakdownCard}>
            <Text style={styles.sectionTitle}>ترکیب دارایی‌ها</Text>
            <View style={styles.assetBarContainer}>
              {assetBreakdown.map((asset, idx) => (
                <View
                  key={idx}
                  style={[
                    styles.assetBarSegment,
                    {
                      flex: Math.max(asset.percent, 5),
                      backgroundColor: asset.color,
                      borderTopLeftRadius: idx === 0 ? 6 : 0,
                      borderBottomLeftRadius: idx === 0 ? 6 : 0,
                      borderTopRightRadius: idx === assetBreakdown.length - 1 ? 6 : 0,
                      borderBottomRightRadius: idx === assetBreakdown.length - 1 ? 6 : 0,
                    },
                  ]}
                />
              ))}
            </View>
            <View style={styles.assetLegend}>
              {assetBreakdown.map((asset, idx) => (
                <View key={idx} style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: asset.color }]} />
                  <Text style={styles.legendLabel}>{asset.label}</Text>
                  <Text style={styles.legendPercent}>{asset.percent.toFixed(0)}%</Text>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.healthCard}>
            <View style={styles.healthHeader}>
              <Text style={styles.sectionTitle}>امتیاز سلامت مالی</Text>
              <Text style={[styles.healthScore, { color: healthColor }]}>
                {financialHealthScore}/100
              </Text>
            </View>
            <View style={styles.healthBarBg}>
              <Animated.View
                style={[
                  styles.healthBarFill,
                  {
                    backgroundColor: healthColor,
                    width: healthAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: ['0%', '100%'],
                    }),
                  },
                ]}
              />
            </View>
          </View>

          <View style={styles.quickActions}>
            <TouchableOpacity
              style={styles.quickActionBtn}
              onPress={() => router.push('/add-transaction')}
              testID="add-income-btn"
            >
              <LinearGradient colors={[colors.profit, '#00C853']} style={styles.quickActionIcon}>
                <Plus color="#fff" size={18} />
              </LinearGradient>
              <Text style={styles.quickActionLabel}>درآمد</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.quickActionBtn}
              onPress={() => router.push('/add-transaction')}
              testID="add-expense-btn"
            >
              <LinearGradient colors={[colors.loss, '#D32F2F']} style={styles.quickActionIcon}>
                <TrendingDown color="#fff" size={18} />
              </LinearGradient>
              <Text style={styles.quickActionLabel}>هزینه</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.quickActionBtn}
              onPress={() => router.push('/currency-converter')}
              testID="convert-btn"
            >
              <LinearGradient colors={[colors.accent, '#0288D1']} style={styles.quickActionIcon}>
                <RefreshCw color="#fff" size={18} />
              </LinearGradient>
              <Text style={styles.quickActionLabel}>تبدیل</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.quickActionBtn}
              onPress={() => router.push('/sms-bank')}
              testID="sms-bank-btn"
            >
              <LinearGradient colors={[colors.purple, '#7C4DFF']} style={styles.quickActionIcon}>
                <Landmark color="#fff" size={18} />
              </LinearGradient>
              <Text style={styles.quickActionLabel}>پیامک بانک</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.budgetCard}>
            <View style={styles.budgetHeader}>
              <Text style={styles.sectionTitle}>بودجه ماهانه</Text>
              <Text style={[styles.budgetPercent, budgetPercent > 100 && { color: colors.loss }]}>
                {budgetPercent.toFixed(0)}%
              </Text>
            </View>
            <View style={styles.budgetBarBg}>
              <LinearGradient
                colors={budgetPercent > 80 ? [colors.loss, '#D32F2F'] : [colors.gold, colors.goldDark]}
                style={[styles.budgetBarFill, { width: `${Math.min(budgetPercent, 100)}%` as `${number}%` }]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              />
            </View>
            <View style={styles.budgetDetails}>
              <Text style={styles.budgetDetailText}>{abbreviateNumber(monthlySpent)} خرج شده</Text>
              <Text style={styles.budgetDetailText}>{abbreviateNumber(monthlyBudget)} بودجه</Text>
            </View>
            {budgetPercent > 100 && (
              <Text style={styles.budgetExceededText}>بودجه ماهانه رد شده است</Text>
            )}
          </View>

          {savingsGoals.length > 0 && (
            <View style={styles.savingsCard}>
              <Text style={styles.sectionTitle}>اهداف پس‌انداز</Text>
              {savingsGoals.map(goal => {
                const percent = (goal.currentAmount / goal.targetAmount) * 100;
                return (
                  <View key={goal.id} style={styles.goalItem}>
                    <View style={styles.goalHeader}>
                      <Text style={styles.goalName}>{goal.name}</Text>
                      <Text style={styles.goalPercent}>{percent.toFixed(0)}%</Text>
                    </View>
                    <View style={styles.goalBarBg}>
                      <LinearGradient
                        colors={[colors.gold, colors.goldDark]}
                        style={[styles.goalBarFill, { width: `${percent}%` as `${number}%` }]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                      />
                    </View>
                    <View style={styles.goalDetails}>
                      <Text style={styles.goalDetailText}>{abbreviateNumber(goal.currentAmount)}</Text>
                      <Text style={styles.goalDetailText}>از {abbreviateNumber(goal.targetAmount)} تومان</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          <View style={styles.marketPreview}>
            <Text style={styles.sectionTitle}>نگاه سریع بازار</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.marketScroll}>
              {marketRows.map(row => (
                <View key={row.id} style={styles.marketMiniCard}>
                  <Text style={styles.marketMiniName}>{row.nameFa}</Text>
                  <MiniChart data={row.sparkline} width={60} height={24} />
                  <Text style={styles.marketMiniPrice}>{abbreviateNumber(row.price)}</Text>
                  <Text style={[styles.marketMiniChange, { color: row.changePercent >= 0 ? colors.profit : colors.loss }]}>
                    {row.changePercent >= 0 ? '+' : ''}{row.changePercent.toFixed(1)}%
                  </Text>
                </View>
              ))}
            </ScrollView>
          </View>

          {upcomingReminders.length > 0 && (
            <View style={styles.remindersCard}>
              <View style={styles.remindersHeader}>
                <Text style={styles.sectionTitle}>یادآوری‌های پیش رو</Text>
                <TouchableOpacity
                  onPress={() => {
                    generateReminders();
                    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  }}
                  style={styles.refreshRemindersBtn}
                >
                  <RefreshCw color={colors.gold} size={16} />
                </TouchableOpacity>
              </View>
              {upcomingReminders.map((r, idx) => {
                const RIcon = reminderTypeIcon(r.type);
                const rColor = reminderTypeColor(r.type);
                const days = daysUntil(r.dueDate);
                const isOverdue = days < 0;
                const isToday = days === 0;
                const isSoon = days > 0 && days <= 3;
                return (
                  <View key={idx} style={[styles.reminderItem, idx > 0 && styles.reminderItemBorder]}>
                    <View style={[styles.reminderIconWrap, { backgroundColor: rColor + '20' }]}>
                      <RIcon color={rColor} size={16} />
                    </View>
                    <View style={styles.reminderInfo}>
                      <Text style={styles.reminderTitle} numberOfLines={1}>{r.title}</Text>
                      <Text style={styles.reminderBody} numberOfLines={1}>{r.body}</Text>
                    </View>
                    <View style={styles.reminderRight}>
                      <Text style={styles.reminderAmount}>{abbreviateNumber(r.amount)}</Text>
                      {isOverdue ? (
                        <Text style={[styles.reminderBadge, { backgroundColor: colors.loss + '20', color: colors.loss }]}>
                          گذشته
                        </Text>
                      ) : isToday ? (
                        <Text style={[styles.reminderBadge, { backgroundColor: colors.orange + '20', color: colors.orange }]}>
                          امروز
                        </Text>
                      ) : isSoon ? (
                        <Text style={[styles.reminderBadge, { backgroundColor: colors.orange + '15', color: colors.orange }]}>
                          {days} روز
                        </Text>
                      ) : (
                        <Text style={[styles.reminderBadge, { backgroundColor: colors.surfaceLight, color: colors.textSecondary }]}>
                          {days} روز
                        </Text>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {/* Financial Tools Quick Access */}
          <View style={styles.toolsGrid}>
            <TouchableOpacity
              style={styles.toolCard}
              onPress={() => router.push('/financial-calendar')}
              activeOpacity={0.7}
            >
              <View style={[styles.toolIcon, { backgroundColor: colors.accent + '20' }]}>
                <Calendar color={colors.accent} size={22} />
              </View>
              <Text style={styles.toolTitle}>تقویم مالی</Text>
              <Text style={styles.toolSub}>سررسید پرداخت‌ها</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.toolCard}
              onPress={() => router.push('/monthly-comparison')}
              activeOpacity={0.7}
            >
              <View style={[styles.toolIcon, { backgroundColor: colors.teal + '20' }]}>
                <ArrowLeftRight color={colors.teal} size={22} />
              </View>
              <Text style={styles.toolTitle}>مقایسه ماهانه</Text>
              <Text style={styles.toolSub}>درآمد و هزینه ماه‌ها</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.toolCard}
              onPress={() => router.push('/balance-forecast')}
              activeOpacity={0.7}
            >
              <View style={[styles.toolIcon, { backgroundColor: colors.purple + '20' }]}>
                <ChartLine color={colors.purple} size={22} />
              </View>
              <Text style={styles.toolTitle}>پیش‌بینی موجودی</Text>
              <Text style={styles.toolSub}>روند ۳۰ روز آینده</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.toolCard}
              onPress={() => router.push('/loan-calculator')}
              activeOpacity={0.7}
            >
              <View style={[styles.toolIcon, { backgroundColor: colors.orange + '20' }]}>
                <Calculator color={colors.orange} size={22} />
              </View>
              <Text style={styles.toolTitle}>محاسبه‌گر وام</Text>
              <Text style={styles.toolSub}>اقساط و سود وام</Text>
            </TouchableOpacity>
          </View>

          {upcomingReminders.length === 0 && reminders.length === 0 && (
            <TouchableOpacity
              style={styles.createRemindersCard}
              onPress={() => {
                generateReminders();
                if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              }}
              activeOpacity={0.7}
            >
              <BellRing color={colors.gold} size={28} />
              <View style={styles.createRemindersText}>
                <Text style={styles.createRemindersTitle}>یادآوری هوشمند بسازید</Text>
                <Text style={styles.createRemindersSub}>بر اساس قبوض، اقساط و اشتراک‌های شما</Text>
              </View>
              <Text style={styles.createRemindersArrow}>←</Text>
            </TouchableOpacity>
          )}

          <View style={styles.recentCard}>
            <View style={styles.recentHeader}>
              <Text style={styles.sectionTitle}>تراکنش‌های اخیر</Text>
            </View>
            {recentTransactions.map(t => {
              const cat = categories.find(c => c.id === t.category);
              const Icon = getCategoryIcon(t.categoryIcon);
              const isIncome = t.type === 'income';
              return (
                <View key={t.id} style={styles.transactionItem}>
                  <TouchableOpacity
                    style={[styles.transactionIcon, { backgroundColor: (cat?.color ?? colors.textMuted) + '20' }]}
                    activeOpacity={0.7}
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    onPress={(e) => openTxnMenu(t, e.nativeEvent)}
                    testID={`txn-menu-${t.id}`}
                  >
                    <Icon color={cat?.color ?? colors.textMuted} size={18} />
                  </TouchableOpacity>
                  <View style={styles.transactionInfo}>
                    <Text style={styles.transactionDesc} numberOfLines={1}>{t.description}</Text>
                    <Text style={styles.transactionDate}>{t.shamsiDate}</Text>
                  </View>
                  <Text style={[styles.transactionAmount, { color: isIncome ? colors.profit : colors.loss }]}>
                    {isIncome ? '+' : '-'}{formatNumber(t.amount)}
                  </Text>
                </View>
              );
            })}
          </View>

          <LinearGradient
            colors={['#2a2a4a', '#1e1e3a']}
            style={styles.tipCard}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <View style={styles.tipHeader}>
              <Lightbulb color={colors.gold} size={20} />
              <Text style={styles.tipTitle}>نکته مالی روز</Text>
            </View>
            <Text style={styles.tipText}>{tipOfDay}</Text>
          </LinearGradient>

          <View style={{ height: 30 }} />
        </Animated.View>
      </ScrollView>

      {txnMenu && (
        <Modal transparent visible animationType="fade" onRequestClose={() => setTxnMenu(null)}>
          <TouchableOpacity style={styles.txnMenuBackdrop} activeOpacity={1} onPress={() => setTxnMenu(null)}>
            <View
              style={[
                styles.txnMenuCard,
                {
                  top: Math.min(txnMenu.pageY + 6, Dimensions.get('window').height - TXN_MENU_HEIGHT_ESTIMATE - 24),
                  left: Math.min(
                    Math.max(12, txnMenu.pageX - TXN_MENU_WIDTH + 24),
                    Dimensions.get('window').width - TXN_MENU_WIDTH - 12,
                  ),
                },
              ]}
            >
              <TouchableOpacity style={styles.txnMenuItem} activeOpacity={0.7} onPress={viewTxn}>
                <Eye color={colors.gold} size={18} />
                <Text style={styles.txnMenuItemText}>مشاهده</Text>
              </TouchableOpacity>
              <View style={styles.txnMenuDivider} />
              <TouchableOpacity style={styles.txnMenuItem} activeOpacity={0.7} onPress={editTxn}>
                <Pencil color={colors.accent} size={18} />
                <Text style={styles.txnMenuItemText}>ویرایش</Text>
              </TouchableOpacity>
              <View style={styles.txnMenuDivider} />
              <TouchableOpacity style={styles.txnMenuItem} activeOpacity={0.7} onPress={confirmDeleteTxn}>
                <Trash2 color={colors.loss} size={18} />
                <Text style={[styles.txnMenuItemText, { color: colors.loss }]}>حذف</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </Modal>
      )}

      <Modal visible={editNameModal} transparent animationType="fade" onRequestClose={() => setEditNameModal(false)}>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setEditNameModal(false)}>
                <X color={colors.text} size={22} />
              </TouchableOpacity>
              <Text style={styles.modalTitle}>ویرایش نام</Text>
              <TouchableOpacity onPress={() => {
                if (nameValue.trim()) {
                  setUserName(nameValue.trim());
                  if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                }
                setEditNameModal(false);
              }}>
                <Check color={colors.gold} size={22} />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.modalInput}
              value={nameValue}
              onChangeText={setNameValue}
              placeholder="نام کاربری"
              placeholderTextColor={colors.textMuted}
              textAlign="right"
              autoFocus
              onSubmitEditing={() => {
                if (nameValue.trim()) {
                  setUserName(nameValue.trim());
                  if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                }
                setEditNameModal(false);
              }}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  headerRight: {
    alignItems: 'flex-end',
    flex: 1,
  },
  settingsBtn: {
    padding: spacing.sm,
  },
  greeting: {
    fontSize: fontSize.xxl,
    fontWeight: '700' as const,
    color: colors.text,
    textAlign: 'right',
  },
  dateText: {
    fontSize: fontSize.md,
    color: colors.gold,
    marginTop: 4,
    textAlign: 'right',
  },
  dateSubText: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
    textAlign: 'right',
  },
  netWorthCard: {
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  netWorthHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  netWorthLabel: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
  },
  netWorthAmount: {
    fontSize: fontSize.display,
    fontWeight: '800' as const,
    color: colors.text,
    marginTop: spacing.sm,
  },
  netWorthCurrency: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    marginTop: 2,
  },
  todayProfitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.md,
    gap: 4,
  },
  todayProfitText: {
    fontSize: fontSize.md,
    fontWeight: '600' as const,
  },
  accountsCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.gold + '40',
  },
  accountsCardHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    marginBottom: spacing.sm,
  },
  accountsCardTitleRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: spacing.xs,
  },
  accountsCardEmpty: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
    marginTop: spacing.xs,
  },
  accountsCardRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingVertical: spacing.xs + 2,
  },
  accountsCardIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.gold + '20',
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    flexShrink: 0,
    marginRight: spacing.xs,
  },
  accountsCardName: {
    flex: 1,
    fontSize: fontSize.md,
    color: colors.text,
    fontWeight: '500' as const,
    textAlign: 'left' as const,
  },
  accountsCardBalance: {
    fontSize: fontSize.md,
    color: colors.gold,
    fontWeight: '700' as const,
  },
  assetBreakdownCard: {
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
    marginBottom: spacing.md,
    textAlign: 'right',
  },
  assetBarContainer: {
    flexDirection: 'row',
    height: 12,
    borderRadius: 6,
    overflow: 'hidden',
    gap: 2,
  },
  assetBarSegment: {
    height: '100%',
  },
  assetLegend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: spacing.md,
    gap: spacing.md,
    justifyContent: 'flex-end',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendLabel: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  legendPercent: {
    fontSize: fontSize.sm,
    color: colors.text,
    fontWeight: '600' as const,
  },
  healthCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  healthHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  healthScore: {
    fontSize: fontSize.xl,
    fontWeight: '800' as const,
  },
  healthBarBg: {
    height: 8,
    backgroundColor: colors.surfaceLight,
    borderRadius: 4,
    overflow: 'hidden',
  },
  healthBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: spacing.lg,
  },
  quickActionBtn: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  quickActionIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quickActionLabel: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    fontWeight: '600' as const,
  },
  budgetCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  budgetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  budgetPercent: {
    fontSize: fontSize.lg,
    fontWeight: '700' as const,
    color: colors.gold,
  },
  budgetBarBg: {
    height: 10,
    backgroundColor: colors.surfaceLight,
    borderRadius: 5,
    overflow: 'hidden',
  },
  budgetBarFill: {
    height: '100%',
    borderRadius: 5,
  },
  budgetDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  budgetDetailText: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  savingsCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  goalItem: {
    marginBottom: spacing.md,
  },
  goalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  goalName: {
    fontSize: fontSize.md,
    color: colors.text,
    fontWeight: '600' as const,
    textAlign: 'right',
  },
  goalPercent: {
    fontSize: fontSize.md,
    color: colors.gold,
    fontWeight: '700' as const,
  },
  goalBarBg: {
    height: 6,
    backgroundColor: colors.surfaceLight,
    borderRadius: 3,
    overflow: 'hidden',
  },
  goalBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  goalDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  goalDetailText: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
  marketPreview: {
    marginBottom: spacing.lg,
  },
  marketScroll: {
    marginHorizontal: -spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  marketMiniCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginRight: spacing.md,
    width: 110,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  marketMiniName: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    marginBottom: 6,
    textAlign: 'center',
  },
  marketMiniPrice: {
    fontSize: fontSize.sm,
    color: colors.text,
    fontWeight: '600' as const,
    marginTop: 6,
  },
  marketMiniChange: {
    fontSize: fontSize.xs,
    fontWeight: '600' as const,
  },
  recentCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  recentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  transactionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderBottomWidth: 0.5,
    borderBottomColor: colors.border,
    gap: spacing.md,
  },
  transactionIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  transactionInfo: {
    flex: 1,
  },
  transactionDesc: {
    fontSize: fontSize.md,
    color: colors.text,
    textAlign: 'right',
  },
  transactionDate: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    marginTop: 2,
    textAlign: 'right',
  },
  transactionAmount: {
    fontSize: fontSize.md,
    fontWeight: '700' as const,
  },
  tipCard: {
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
    justifyContent: 'flex-end',
  },
  tipTitle: {
    fontSize: fontSize.lg,
    fontWeight: '700' as const,
    color: colors.gold,
  },
  tipText: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    lineHeight: 24,
    textAlign: 'right',
  },
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    justifyContent: 'flex-end',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  modalContent: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    width: '100%',
    maxWidth: 400,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  modalTitle: {
    fontSize: fontSize.xl,
    fontWeight: '700' as const,
    color: colors.text,
  },
  modalInput: {
    backgroundColor: colors.inputBg,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    color: colors.text,
    fontSize: fontSize.xl,
    fontWeight: '600' as const,
    borderWidth: 1,
    borderColor: colors.gold + '50',
    textAlign: 'right',
  },
  remindersCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  remindersHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  refreshRemindersBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.gold + '15',
    justifyContent: 'center',
    alignItems: 'center',
  },
  reminderItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  reminderItemBorder: {
    borderTopWidth: 0.5,
    borderTopColor: colors.border,
  },
  reminderIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  reminderInfo: {
    flex: 1,
    gap: 2,
  },
  reminderTitle: {
    fontSize: fontSize.sm,
    fontWeight: '600' as const,
    color: colors.text,
    textAlign: 'right',
  },
  reminderBody: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    textAlign: 'right',
  },
  reminderRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  reminderAmount: {
    fontSize: fontSize.md,
    fontWeight: '700' as const,
    color: colors.text,
  },
  reminderBadge: {
    fontSize: 10,
    fontWeight: '700' as const,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
    overflow: 'hidden',
  },
  createRemindersCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.gold + '30',
    borderStyle: 'dashed' as const,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  createRemindersText: {
    flex: 1,
    alignItems: 'flex-end',
  },
  createRemindersTitle: {
    fontSize: fontSize.md,
    fontWeight: '700' as const,
    color: colors.text,
    textAlign: 'right',
  },
  createRemindersSub: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    textAlign: 'right',
    marginTop: 2,
  },
  createRemindersArrow: {
    fontSize: fontSize.xl,
    color: colors.gold,
    fontWeight: '700' as const,
  },
  toolsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  toolCard: {
    width: '47%' as const,
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  toolIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  toolTitle: {
    fontSize: fontSize.md,
    fontWeight: '700' as const,
    color: colors.text,
    textAlign: 'right',
  },
  toolSub: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    textAlign: 'right',
  },
  txnMenuBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  txnMenuCard: {
    position: 'absolute' as const,
    width: TXN_MENU_WIDTH,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 12,
  },
  txnMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  txnMenuItemText: {
    flex: 1,
    fontSize: fontSize.sm,
    fontWeight: '600' as const,
    color: colors.text,
    textAlign: 'right',
  },
  txnMenuDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
  },
  budgetExceededText: {
    fontSize: fontSize.xs,
    fontWeight: '600' as const,
    color: colors.loss,
    textAlign: 'right',
    marginTop: 4,
  },
});
