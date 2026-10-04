import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Animated,
  Modal, TextInput, Alert, Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  TrendingUp, TrendingDown, Shield, Zap, Target,
  DollarSign, Gem, Coins, Hexagon, CircleDollarSign, CircleDot,
  Bell, BellOff, Plus, Check, X, Trash2, Calculator, WifiOff,
} from 'lucide-react-native';
import { useApp } from '@/providers/AppProvider';
import { colors, spacing, borderRadius, fontSize } from '@/constants/theme';
import { formatNumber, abbreviateNumber } from '@/utils/formatters';
import { advisorTopics } from '@/constants/mockData';
import MiniChart from '@/components/MiniChart';
import { useMarketData } from '@/hooks/useMarketData';
import type { RiskProfile } from '@/types';

const marketIconMap: Record<string, React.ComponentType<{ color: string; size: number }>> = {
  DollarSign, Euro: DollarSign, Gem, Coins, CircleDot, Bitcoin: Hexagon, Hexagon, CircleDollarSign,
};

export default function AdvisorScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const {
    marketPrices, updateMarketPrice,
    riskProfile, setRiskProfile,
    priceAlerts, togglePriceAlert, deletePriceAlert,
  } = useApp();

  const [activeSection, setActiveSection] = useState<'market' | 'advisor' | 'whatif' | 'alerts'>('market');
  const fadeAnim = useRef(new Animated.Value(0)).current;

  const [editPriceModal, setEditPriceModal] = useState(false);
  const [editingPriceId, setEditingPriceId] = useState('');
  const [editingPriceName, setEditingPriceName] = useState('');
  const [editPriceValue, setEditPriceValue] = useState('');

  const [whatIfAmount, setWhatIfAmount] = useState('100000000');
  const [whatIfMonths, setWhatIfMonths] = useState<1 | 3 | 6 | 12>(6);

  // Live market data (Navasan) shared with the Dashboard's quick glance via
  // the same React Query key — live quote wins, manual prices are the fallback.
  const {
    rows: marketRows,
    marketData,
    updatedLabel: marketUpdatedLabel,
    refetchMarket,
    marketIsFetching,
  } = useMarketData(marketPrices);

  // Re-check for fresher data whenever the user opens the market section.
  useEffect(() => {
    if (
      activeSection === 'market' &&
      marketData.fetchedAt > 0 &&
      Date.now() - marketData.fetchedAt > 10 * 60 * 1000
    ) {
      void refetchMarket();
    }
  }, [activeSection, marketData.fetchedAt, refetchMarket]);

  useEffect(() => {
    const anim = Animated.timing(fadeAnim, { toValue: 1, duration: 500, useNativeDriver: true });
    anim.start();
  }, [fadeAnim]);

  const portfolioSuggestion = useMemo(() => {
    const profiles: Record<RiskProfile, { label: string; allocations: { name: string; percent: number; color: string }[] }> = {
      conservative: {
        label: 'محافظه‌کار',
        allocations: [
          { name: 'طلا', percent: 40, color: colors.gold },
          { name: 'دلار', percent: 30, color: colors.accent },
          { name: 'سپرده بانکی', percent: 20, color: colors.purple },
          { name: 'نقره', percent: 10, color: '#C0C0C0' },
        ],
      },
      moderate: {
        label: 'متعادل',
        allocations: [
          { name: 'طلا', percent: 30, color: colors.gold },
          { name: 'دلار', percent: 20, color: colors.accent },
          { name: 'کریپتو', percent: 20, color: colors.orange },
          { name: 'بورس', percent: 20, color: colors.profit },
          { name: 'نقره', percent: 10, color: '#C0C0C0' },
        ],
      },
      aggressive: {
        label: 'تهاجمی',
        allocations: [
          { name: 'کریپتو', percent: 40, color: colors.orange },
          { name: 'طلا', percent: 25, color: colors.gold },
          { name: 'دلار', percent: 20, color: colors.accent },
          { name: 'بورس', percent: 15, color: colors.profit },
        ],
      },
    };
    return profiles[riskProfile];
  }, [riskProfile]);

  const whatIfResults = useMemo(() => {
    const amount = parseFloat(whatIfAmount) || 0;
    if (amount <= 0) return [];

    const annualReturns: { name: string; annualReturn: number; risk: string; color: string }[] = [
      { name: 'طلا', annualReturn: 0.35, risk: 'متوسط', color: colors.gold },
      { name: 'دلار', annualReturn: 0.25, risk: 'کم', color: colors.accent },
      { name: 'بیت‌کوین', annualReturn: 0.80, risk: 'بالا', color: colors.orange },
      { name: 'اتریوم', annualReturn: 0.60, risk: 'بالا', color: colors.purple },
      { name: 'نقره', annualReturn: 0.20, risk: 'کم', color: '#C0C0C0' },
      { name: 'سپرده بانکی', annualReturn: 0.23, risk: 'بسیار کم', color: colors.profit },
      { name: 'بورس', annualReturn: 0.30, risk: 'متوسط', color: '#4CAF50' },
    ];

    return annualReturns.map(asset => {
      const monthlyReturn = Math.pow(1 + asset.annualReturn, 1 / 12) - 1;
      const projectedValue = amount * Math.pow(1 + monthlyReturn, whatIfMonths);
      const profit = projectedValue - amount;
      const percentReturn = (profit / amount) * 100;
      return {
        ...asset,
        projectedValue,
        profit,
        percentReturn,
      };
    }).sort((a, b) => b.profit - a.profit);
  }, [whatIfAmount, whatIfMonths]);

  const openEditPrice = useCallback((id: string, name: string, currentPrice: number) => {
    setEditingPriceId(id);
    setEditingPriceName(name);
    setEditPriceValue(currentPrice.toString());
    setEditPriceModal(true);
  }, []);

  const handleSavePrice = useCallback(() => {
    const newPrice = parseInt(editPriceValue);
    if (!newPrice || newPrice <= 0) {
      Alert.alert('خطا', 'لطفاً قیمت معتبر وارد کنید');
      return;
    }
    updateMarketPrice(editingPriceId, newPrice);
    if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setEditPriceModal(false);
  }, [editPriceValue, editingPriceId, updateMarketPrice]);

  const handleDeleteAlert = useCallback((id: string, asset: string) => {
    Alert.alert('حذف', `آیا از حذف هشدار "${asset}" مطمئنید؟`, [
      { text: 'خیر', style: 'cancel' },
      {
        text: 'بله', style: 'destructive', onPress: () => {
          deletePriceAlert(id);
          if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        }
      },
    ]);
  }, [deletePriceAlert]);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <Animated.View style={[styles.inner, { opacity: fadeAnim }]}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>مشاور سرمایه‌گذاری</Text>
        </View>

        <View style={styles.sectionTabs}>
          {([
            { key: 'market' as const, label: 'بازار' },
            { key: 'advisor' as const, label: 'مشاور' },
            { key: 'whatif' as const, label: 'شبیه‌ساز' },
            { key: 'alerts' as const, label: 'هشدارها' },
          ]).map(tab => (
            <TouchableOpacity
              key={tab.key}
              style={[styles.sectionTab, activeSection === tab.key && styles.sectionTabActive]}
              onPress={() => setActiveSection(tab.key)}
            >
              <Text style={[styles.sectionTabText, activeSection === tab.key && styles.sectionTabTextActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          {activeSection === 'market' && (
            <>
              <View style={styles.marketStatusRow}>
                {marketData.isStale && marketData.fetchedAt > 0 ? (
                  <WifiOff color={colors.orange} size={13} />
                ) : (
                  <View style={[styles.liveDot, marketData.isStale && { backgroundColor: colors.textMuted }]} />
                )}
                <Text
                  style={[
                    styles.marketStatusText,
                    marketData.isStale && marketData.fetchedAt > 0 && { color: colors.orange },
                  ]}
                >
                  {marketData.fetchedAt > 0
                    ? marketData.isStale
                      ? `آفلاین — آخرین قیمت‌های ذخیره‌شده (${marketUpdatedLabel})`
                      : `قیمت‌های لحظه‌ای — به‌روزرسانی: ${marketUpdatedLabel}`
                    : marketIsFetching
                      ? 'در حال دریافت قیمت‌های لحظه‌ای…'
                      : 'قیمت لحظه‌ای در دسترس نیست'}
                </Text>
              </View>
              <Text style={styles.editHint}>
                {marketRows.every(row => row.isLive)
                  ? 'قیمت‌ها به‌صورت خودکار از نَوَسان به‌روزرسانی می‌شوند'
                  : 'برای ویرایش قیمت روی هر کارت ضربه بزنید'}
              </Text>
              {marketRows.map(row => {
                const isPositive = row.changePercent >= 0;
                const Icon = marketIconMap[row.icon] || DollarSign;
                return (
                  <TouchableOpacity
                    key={row.id}
                    style={styles.priceCard}
                    onPress={row.isLive ? undefined : () => openEditPrice(row.id, row.nameFa, row.price)}
                    activeOpacity={row.isLive ? 1 : 0.7}
                  >
                    <View style={styles.priceCardLeft}>
                      <MiniChart data={row.sparkline} width={70} height={28} />
                      <View style={styles.priceChangeContainer}>
                        {isPositive ? (
                          <TrendingUp color={colors.profit} size={14} />
                        ) : (
                          <TrendingDown color={colors.loss} size={14} />
                        )}
                        <Text style={[styles.priceChange, { color: isPositive ? colors.profit : colors.loss }]}>
                          {isPositive ? '+' : ''}{row.changePercent.toFixed(2)}%
                        </Text>
                      </View>
                    </View>
                    <View style={styles.priceCardRight}>
                      <View style={styles.priceCardInfo}>
                        <Text style={styles.priceCardName}>{row.nameFa}</Text>
                        <Text style={styles.priceCardValue}>{abbreviateNumber(row.price)} <Text style={styles.priceUnit}>تومان</Text></Text>
                      </View>
                      <View style={[styles.priceIcon, { backgroundColor: (isPositive ? colors.profit : colors.loss) + '15' }]}>
                        <Icon color={isPositive ? colors.profit : colors.loss} size={20} />
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </>
          )}

          {activeSection === 'advisor' && (
            <>
              <View style={styles.riskCard}>
                <Text style={styles.cardTitle}>پروفایل ریسک شما</Text>
                <View style={styles.riskOptions}>
                  {([
                    { key: 'conservative' as RiskProfile, label: 'محافظه‌کار', icon: Shield, color: colors.accent },
                    { key: 'moderate' as RiskProfile, label: 'متعادل', icon: Target, color: colors.gold },
                    { key: 'aggressive' as RiskProfile, label: 'تهاجمی', icon: Zap, color: colors.loss },
                  ]).map(opt => (
                    <TouchableOpacity
                      key={opt.key}
                      style={[styles.riskOption, riskProfile === opt.key && { borderColor: opt.color, backgroundColor: opt.color + '10' }]}
                      onPress={() => setRiskProfile(opt.key)}
                    >
                      <opt.icon color={riskProfile === opt.key ? opt.color : colors.textMuted} size={20} />
                      <Text style={[styles.riskOptionText, riskProfile === opt.key && { color: opt.color }]}>
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.portfolioCard}>
                <Text style={styles.cardTitle}>پیشنهاد تخصیص سرمایه — {portfolioSuggestion.label}</Text>
                <View style={styles.allocationBar}>
                  {portfolioSuggestion.allocations.map((a, i) => (
                    <View
                      key={i}
                      style={[styles.allocationSegment, {
                        flex: a.percent,
                        backgroundColor: a.color,
                        borderTopLeftRadius: i === 0 ? 6 : 0,
                        borderBottomLeftRadius: i === 0 ? 6 : 0,
                        borderTopRightRadius: i === portfolioSuggestion.allocations.length - 1 ? 6 : 0,
                        borderBottomRightRadius: i === portfolioSuggestion.allocations.length - 1 ? 6 : 0,
                      }]}
                    />
                  ))}
                </View>
                <View style={styles.allocationLegend}>
                  {portfolioSuggestion.allocations.map((a, i) => (
                    <View key={i} style={styles.legendItem}>
                      <View style={[styles.legendDot, { backgroundColor: a.color }]} />
                      <Text style={styles.legendText}>{a.name} {a.percent}%</Text>
                    </View>
                  ))}
                </View>
              </View>

              <Text style={styles.topicsTitle}>مقالات آموزشی</Text>
              {advisorTopics.map(topic => (
                <TouchableOpacity
                  key={topic.id}
                  style={styles.topicCard}
                  onPress={() => router.push({ pathname: '/advisor-detail', params: { id: topic.id } })}
                >
                  <Text style={styles.topicTitle}>{topic.title}</Text>
                  <Text style={styles.topicPreview} numberOfLines={2}>{topic.content}</Text>
                </TouchableOpacity>
              ))}
            </>
          )}

          {activeSection === 'whatif' && (
            <View style={styles.whatIfContainer}>
              <View style={styles.whatIfCard}>
                <View style={styles.whatIfHeader}>
                  <Calculator color={colors.gold} size={22} />
                  <Text style={styles.cardTitle}>ماشین‌حساب What-If</Text>
                </View>
                <Text style={styles.whatIfDesc}>
                  اگر مبلغ مشخصی سرمایه‌گذاری کنید، بازده تخمینی هر دارایی چقدر خواهد بود؟
                </Text>

                <Text style={styles.whatIfLabel}>مبلغ سرمایه‌گذاری (تومان)</Text>
                <TextInput
                  style={styles.whatIfInput}
                  value={whatIfAmount}
                  onChangeText={setWhatIfAmount}
                  keyboardType="decimal-pad"
                  placeholder="100000000"
                  placeholderTextColor={colors.textMuted}
                />
                {parseFloat(whatIfAmount) > 0 && (
                  <Text style={styles.whatIfAmountPreview}>
                    {formatNumber(parseFloat(whatIfAmount) || 0)} تومان
                  </Text>
                )}

                <Text style={styles.whatIfLabel}>بازه زمانی</Text>
                <View style={styles.monthsRow}>
                  {([1, 3, 6, 12] as const).map(m => (
                    <TouchableOpacity
                      key={m}
                      style={[styles.monthBtn, whatIfMonths === m && styles.monthBtnActive]}
                      onPress={() => setWhatIfMonths(m)}
                    >
                      <Text style={[styles.monthText, whatIfMonths === m && styles.monthTextActive]}>
                        {m} ماه
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {whatIfResults.length > 0 && (
                <View style={styles.whatIfResults}>
                  <Text style={styles.whatIfResultsTitle}>پیش‌بینی بازده ({whatIfMonths} ماهه)</Text>
                  {whatIfResults.map((result, idx) => (
                    <View key={idx} style={styles.whatIfResultCard}>
                      <View style={styles.whatIfResultHeader}>
                        <View style={styles.whatIfRiskBadge}>
                          <Text style={styles.whatIfRiskText}>ریسک: {result.risk}</Text>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                          <View style={[styles.whatIfDot, { backgroundColor: result.color }]} />
                          <Text style={styles.whatIfAssetName}>{result.name}</Text>
                        </View>
                      </View>
                      <View style={styles.whatIfResultDetails}>
                        <View style={styles.whatIfResultDetail}>
                          <Text style={[styles.whatIfResultValue, { color: colors.profit }]}>
                            +{formatNumber(Math.round(result.profit))}
                          </Text>
                          <Text style={styles.whatIfResultLabel}>سود تخمینی</Text>
                        </View>
                        <View style={styles.whatIfResultDetail}>
                          <Text style={styles.whatIfResultValue}>
                            {formatNumber(Math.round(result.projectedValue))}
                          </Text>
                          <Text style={styles.whatIfResultLabel}>ارزش نهایی</Text>
                        </View>
                        <View style={styles.whatIfResultDetail}>
                          <Text style={[styles.whatIfResultValue, { color: colors.gold }]}>
                            {result.percentReturn.toFixed(1)}%
                          </Text>
                          <Text style={styles.whatIfResultLabel}>بازده</Text>
                        </View>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}

          {activeSection === 'alerts' && (
            <>
              <TouchableOpacity
                style={styles.addAlertBtn}
                onPress={() => router.push('/add-price-alert')}
              >
                <Plus color={colors.gold} size={18} />
                <Text style={styles.addAlertText}>افزودن هشدار جدید</Text>
              </TouchableOpacity>

              {priceAlerts.length === 0 ? (
                <View style={styles.emptyState}>
                  <Bell color={colors.textMuted} size={48} />
                  <Text style={styles.emptyText}>هشداری تنظیم نشده</Text>
                </View>
              ) : (
                priceAlerts.map(alert => (
                  <View key={alert.id} style={styles.alertCard}>
                    <TouchableOpacity
                      style={styles.alertDeleteBtn}
                      onPress={() => handleDeleteAlert(alert.id, alert.asset)}
                    >
                      <Trash2 color={colors.loss} size={14} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.alertToggle, { backgroundColor: alert.isActive ? colors.profit + '20' : colors.surface }]}
                      onPress={() => togglePriceAlert(alert.id)}
                    >
                      {alert.isActive ? (
                        <Bell color={colors.profit} size={18} />
                      ) : (
                        <BellOff color={colors.textMuted} size={18} />
                      )}
                    </TouchableOpacity>
                    <View style={styles.alertInfo}>
                      <Text style={styles.alertAsset}>{alert.asset}</Text>
                      <Text style={styles.alertCondition}>
                        {alert.condition === 'above' ? 'بالاتر از' : 'پایین‌تر از'} {formatNumber(alert.targetPrice)} تومان
                      </Text>
                    </View>
                  </View>
                ))
              )}
            </>
          )}

          <View style={{ height: 30 }} />
        </ScrollView>
      </Animated.View>

      <Modal visible={editPriceModal} transparent animationType="fade" onRequestClose={() => setEditPriceModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setEditPriceModal(false)}>
                <X color={colors.text} size={22} />
              </TouchableOpacity>
              <Text style={styles.modalTitle}>ویرایش قیمت</Text>
              <TouchableOpacity onPress={handleSavePrice}>
                <Check color={colors.gold} size={22} />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalLabel}>{editingPriceName}</Text>
            <TextInput
              style={styles.modalInput}
              value={editPriceValue}
              onChangeText={setEditPriceValue}
              keyboardType="number-pad"
              placeholder="قیمت جدید (تومان)"
              placeholderTextColor={colors.textMuted}
              autoFocus
              selectTextOnFocus
            />
            <Text style={styles.modalPreview}>
              {formatNumber(parseInt(editPriceValue) || 0)} تومان
            </Text>
          </View>
        </View>
      </Modal>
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
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    alignItems: 'flex-end',
  },
  headerTitle: {
    fontSize: fontSize.xxl,
    fontWeight: '700' as const,
    color: colors.text,
  },
  sectionTabs: {
    flexDirection: 'row',
    marginHorizontal: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: 4,
    marginBottom: spacing.md,
  },
  sectionTab: {
    flex: 1,
    paddingVertical: spacing.md,
    alignItems: 'center',
    borderRadius: borderRadius.md,
  },
  sectionTabActive: {
    backgroundColor: colors.card,
  },
  sectionTabText: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
    fontWeight: '600' as const,
  },
  sectionTabTextActive: {
    color: colors.gold,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingTop: spacing.sm,
  },
  editHint: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  marketStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginBottom: spacing.xs,
  },
  marketStatusText: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.profit,
  },
  priceCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    marginBottom: spacing.sm,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  priceCardRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  priceCardInfo: {
    alignItems: 'flex-end',
  },
  priceCardName: {
    fontSize: fontSize.md,
    color: colors.text,
    fontWeight: '600' as const,
  },
  priceCardValue: {
    fontSize: fontSize.lg,
    color: colors.text,
    fontWeight: '700' as const,
    marginTop: 2,
  },
  priceUnit: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
  priceIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  priceCardLeft: {
    alignItems: 'flex-start',
    gap: 4,
  },
  priceChangeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  priceChange: {
    fontSize: fontSize.sm,
    fontWeight: '600' as const,
  },
  riskCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTitle: {
    fontSize: fontSize.lg,
    fontWeight: '700' as const,
    color: colors.text,
    textAlign: 'right',
    marginBottom: spacing.lg,
  },
  riskOptions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  riskOption: {
    flex: 1,
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 6,
  },
  riskOptionText: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
    fontWeight: '600' as const,
  },
  portfolioCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  allocationBar: {
    flexDirection: 'row',
    height: 14,
    borderRadius: 7,
    overflow: 'hidden',
    gap: 2,
    marginBottom: spacing.md,
  },
  allocationSegment: {
    height: '100%',
  },
  allocationLegend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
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
  legendText: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  topicsTitle: {
    fontSize: fontSize.lg,
    fontWeight: '700' as const,
    color: colors.text,
    textAlign: 'right',
    marginBottom: spacing.md,
  },
  topicCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  topicTitle: {
    fontSize: fontSize.lg,
    fontWeight: '700' as const,
    color: colors.gold,
    textAlign: 'right',
    marginBottom: 6,
  },
  topicPreview: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    textAlign: 'right',
    lineHeight: 22,
  },
  whatIfContainer: {
    gap: spacing.lg,
  },
  whatIfCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
  },
  whatIfHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  whatIfDesc: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    textAlign: 'right',
    lineHeight: 22,
    marginBottom: spacing.lg,
  },
  whatIfLabel: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    textAlign: 'right',
    marginBottom: spacing.sm,
    fontWeight: '600' as const,
  },
  whatIfInput: {
    backgroundColor: colors.inputBg,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    color: colors.text,
    fontSize: fontSize.lg,
    borderWidth: 1,
    borderColor: colors.border,
    textAlign: 'right',
  },
  whatIfAmountPreview: {
    fontSize: fontSize.sm,
    color: colors.gold,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: spacing.md,
  },
  monthsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  monthBtn: {
    flex: 1,
    paddingVertical: spacing.md,
    alignItems: 'center',
    borderRadius: borderRadius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  monthBtnActive: {
    backgroundColor: colors.gold + '15',
    borderColor: colors.gold,
  },
  monthText: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
    fontWeight: '600' as const,
  },
  monthTextActive: {
    color: colors.gold,
  },
  whatIfResults: {
    gap: spacing.sm,
  },
  whatIfResultsTitle: {
    fontSize: fontSize.lg,
    fontWeight: '700' as const,
    color: colors.text,
    textAlign: 'right',
    marginBottom: spacing.sm,
  },
  whatIfResultCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  whatIfResultHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  whatIfDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  whatIfAssetName: {
    fontSize: fontSize.md,
    fontWeight: '700' as const,
    color: colors.text,
  },
  whatIfRiskBadge: {
    backgroundColor: colors.surface,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  whatIfRiskText: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
  whatIfResultDetails: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  whatIfResultDetail: {
    alignItems: 'center',
  },
  whatIfResultValue: {
    fontSize: fontSize.md,
    fontWeight: '700' as const,
    color: colors.text,
  },
  whatIfResultLabel: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    marginTop: 2,
  },
  addAlertBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.gold + '15',
    borderWidth: 1,
    borderColor: colors.gold + '30',
    marginBottom: spacing.lg,
  },
  addAlertText: {
    fontSize: fontSize.md,
    color: colors.gold,
    fontWeight: '600' as const,
  },
  alertCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    marginBottom: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  alertToggle: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  alertDeleteBtn: {
    padding: 6,
  },
  alertInfo: {
    flex: 1,
    alignItems: 'flex-end',
  },
  alertAsset: {
    fontSize: fontSize.lg,
    fontWeight: '600' as const,
    color: colors.text,
  },
  alertCondition: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    marginTop: 2,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
    gap: spacing.md,
  },
  emptyText: {
    fontSize: fontSize.lg,
    color: colors.textMuted,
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
  modalLabel: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    textAlign: 'right',
    marginBottom: spacing.md,
  },
  modalInput: {
    backgroundColor: colors.inputBg,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    color: colors.text,
    fontSize: fontSize.xxl,
    fontWeight: '700' as const,
    borderWidth: 1,
    borderColor: colors.gold + '50',
    textAlign: 'center',
  },
  modalPreview: {
    fontSize: fontSize.md,
    color: colors.gold,
    textAlign: 'center',
    marginTop: spacing.md,
    fontWeight: '600' as const,
  },
});
