import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Animated,
  Modal, Alert, Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import {
  Plus, Gem, Coins, Calculator, ArrowRightLeft, CircleDot,
  Edit3, Check, X, Trash2,
} from 'lucide-react-native';
import { useApp } from '@/providers/AppProvider';
import { colors, spacing, borderRadius, fontSize } from '@/constants/theme';
import { formatNumber } from '@/utils/formatters';
import { useMarketData } from '@/hooks/useMarketData';

type CalcMode = 'buy' | 'sell' | 'melt' | 'karat';
type MetalTab = 'gold' | 'silver' | 'coins' | 'inventory';
type WeightUnit = 'gram' | 'mesghal' | 'ounce';

const MESGHAL_TO_GRAM = 4.6083;
const OUNCE_TO_GRAM = 31.1035;

export default function GoldScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const {
    goldItems, coinItems, silverItems, marketPrices,
    updateMarketPrice, deleteGoldItem, deleteSilverItem, deleteCoinItem,
    updateGoldItem, updateSilverItem, updateCoinItem,
  } = useApp();
  const fadeAnim = useRef(new Animated.Value(0)).current;

  const [metalTab, setMetalTab] = useState<MetalTab>('gold');
  const [calcMode, setCalcMode] = useState<CalcMode>('buy');
  const [weight, setWeight] = useState('');
  const [weightUnit, setWeightUnit] = useState<WeightUnit>('gram');
  const [makingCharge, setMakingCharge] = useState('7');
  const [profitMargin, setProfitMargin] = useState('7');
  const [selectedKarat, setSelectedKarat] = useState<18 | 21 | 22 | 24>(18);
  const [targetKarat, setTargetKarat] = useState<18 | 21 | 22 | 24>(24);

  const [silverWeight, setSilverWeight] = useState('');
  const [silverWeightUnit, setSilverWeightUnit] = useState<WeightUnit>('gram');
  const [silverCalcMode, setSilverCalcMode] = useState<'buy' | 'sell'>('buy');
  const [silverMakingCharge, setSilverMakingCharge] = useState('5');
  const [silverProfitMargin, setSilverProfitMargin] = useState('5');

  const [editPriceModal, setEditPriceModal] = useState(false);
  const [editingPriceId, setEditingPriceId] = useState<string>('');
  const [editingPriceName, setEditingPriceName] = useState('');
  const [editPriceValue, setEditPriceValue] = useState('');

  const [editItemModal, setEditItemModal] = useState(false);
  const [editItemType, setEditItemType] = useState<'gold' | 'silver' | 'coin'>('gold');
  const [editItemId, setEditItemId] = useState('');
  const [editItemName, setEditItemName] = useState('');
  const [editItemWeight, setEditItemWeight] = useState('');
  const [editItemPrice, setEditItemPrice] = useState('');
  const [editCoinQuantity, setEditCoinQuantity] = useState('');

  useEffect(() => {
    const anim = Animated.timing(fadeAnim, { toValue: 1, duration: 500, useNativeDriver: true });
    anim.start();
  }, [fadeAnim]);

  // Live Navasan snapshot shared with the Market tab. Gold-18k and the full coin show the
  // live quote automatically; a manual edit overrides it until the NEXT feed update;
  // the manual price remains the offline fallback. Silver / 24k stay manual as before.
  const { rows: liveMarketRows, marketData: liveMarketData } = useMarketData(marketPrices);
  const [priceOverrides, setPriceOverrides] = useState<Record<string, { value: number; fetchedAt: number }>>({});

  // A manual override survives only until a newer feed snapshot arrives, then live wins again.
  useEffect(() => {
    setPriceOverrides(prev => {
      const next: Record<string, { value: number; fetchedAt: number }> = {};
      let changed = false;
      for (const key of Object.keys(prev)) {
        if (prev[key].fetchedAt >= liveMarketData.fetchedAt) {
          next[key] = prev[key];
        } else {
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [liveMarketData.fetchedAt]);

  const manualGold18Price = useMemo(() => marketPrices.find(p => p.id === 'mp3')?.price ?? 4200000, [marketPrices]);
  const manualCoinPrice = useMemo(() => marketPrices.find(p => p.id === 'mp4')?.price ?? 42000000, [marketPrices]);
  const silverPrice = useMemo(() => marketPrices.find(p => p.id === 'mp5')?.price ?? 52000, [marketPrices]);

  const liveGold18 = liveMarketRows.find(r => r.id === 'mp3');
  const liveCoin = liveMarketRows.find(r => r.id === 'mp4');
  const gold18kPrice = priceOverrides['mp3']?.value ?? liveGold18?.price ?? manualGold18Price;
  const goldCoinPrice = priceOverrides['mp4']?.value ?? liveCoin?.price ?? manualCoinPrice;
  const isGold18Live = !priceOverrides['mp3'] && Boolean(liveGold18?.isLive);
  const isCoinLive = !priceOverrides['mp4'] && Boolean(liveCoin?.isLive);

  const karatPrices: Record<number, number> = useMemo(() => ({
    18: gold18kPrice,
    21: Math.round(gold18kPrice * (21 / 18)),
    22: Math.round(gold18kPrice * (22 / 18)),
    24: Math.round(gold18kPrice * (24 / 18)),
  }), [gold18kPrice]);

  const convertToGram = useCallback((val: number, unit: WeightUnit) => {
    if (unit === 'mesghal') return val * MESGHAL_TO_GRAM;
    if (unit === 'ounce') return val * OUNCE_TO_GRAM;
    return val;
  }, []);

  const goldCalcResult = useMemo(() => {
    const rawWeight = parseFloat(weight) || 0;
    if (rawWeight <= 0) return null;

    const w = convertToGram(rawWeight, weightUnit);
    const basePrice = karatPrices[selectedKarat] ?? gold18kPrice;
    const mc = parseFloat(makingCharge) || 0;
    const pm = parseFloat(profitMargin) || 0;
    const goldBase = w * basePrice;

    if (calcMode === 'buy') {
      const making = goldBase * (mc / 100);
      const profit = (goldBase + making) * (pm / 100);
      const subtotal = goldBase + making + profit;
      const tax = subtotal * 0.09;
      const total = subtotal + tax;
      return {
        mode: 'buy' as const, goldBase, making, profit, tax, total,
        weightGram: w, pricePerGram: basePrice,
      };
    }
    if (calcMode === 'sell') {
      const makingLoss = goldBase * (mc / 100) * 0.3;
      const taxOnSell = (goldBase - makingLoss) * 0.03;
      const net = goldBase - makingLoss - taxOnSell;
      return {
        mode: 'sell' as const, goldBase, makingLoss, taxOnSell, net,
        weightGram: w, pricePerGram: basePrice,
      };
    }
    if (calcMode === 'melt') {
      const purity = selectedKarat / 24;
      const pure24kPrice = karatPrices[24] ?? Math.round(gold18kPrice * (24 / 18));
      const meltValue = w * purity * pure24kPrice;
      return { mode: 'melt' as const, meltValue, purity, weightGram: w };
    }
    if (calcMode === 'karat') {
      const sourcePurity = selectedKarat / 24;
      const targetPurity = targetKarat / 24;
      const equivalentWeight = (w * sourcePurity) / targetPurity;
      const sourceValue = w * (karatPrices[selectedKarat] ?? gold18kPrice);
      const targetValue = equivalentWeight * (karatPrices[targetKarat] ?? gold18kPrice);
      return {
        mode: 'karat' as const, equivalentWeight, sourceValue, targetValue,
        sourcePurity, targetPurity, weightGram: w,
      };
    }
    return null;
  }, [weight, weightUnit, calcMode, selectedKarat, targetKarat, makingCharge, profitMargin, karatPrices, gold18kPrice, convertToGram]) as
    | { mode: 'buy'; goldBase: number; making: number; profit: number; tax: number; total: number; weightGram: number; pricePerGram: number }
    | { mode: 'sell'; goldBase: number; makingLoss: number; taxOnSell: number; net: number; weightGram: number; pricePerGram: number }
    | { mode: 'melt'; meltValue: number; purity: number; weightGram: number }
    | { mode: 'karat'; equivalentWeight: number; sourceValue: number; targetValue: number; sourcePurity: number; targetPurity: number; weightGram: number }
    | null;

  const silverCalcResult = useMemo(() => {
    const rawWeight = parseFloat(silverWeight) || 0;
    if (rawWeight <= 0) return null;

    const w = convertToGram(rawWeight, silverWeightUnit);
    const mc = parseFloat(silverMakingCharge) || 0;
    const pm = parseFloat(silverProfitMargin) || 0;
    const silverBase = w * silverPrice;

    if (silverCalcMode === 'buy') {
      const making = silverBase * (mc / 100);
      const profit = (silverBase + making) * (pm / 100);
      const subtotal = silverBase + making + profit;
      const tax = subtotal * 0.09;
      const total = subtotal + tax;
      return { mode: 'buy' as const, silverBase, making, profit, tax, total, weightGram: w };
    }
    const makingLoss = silverBase * (mc / 100) * 0.3;
    const taxOnSell = (silverBase - makingLoss) * 0.03;
    const net = silverBase - makingLoss - taxOnSell;
    return { mode: 'sell' as const, silverBase, makingLoss, taxOnSell, net, weightGram: w };
  }, [silverWeight, silverWeightUnit, silverCalcMode, silverMakingCharge, silverProfitMargin, silverPrice, convertToGram]) as
    | { mode: 'buy'; silverBase: number; making: number; profit: number; tax: number; total: number; weightGram: number }
    | { mode: 'sell'; silverBase: number; makingLoss: number; taxOnSell: number; net: number; weightGram: number }
    | null;

  const coinPrices = useMemo(() => ({
    full: { name: 'سکه تمام بهار', price: goldCoinPrice },
    half: { name: 'نیم سکه', price: Math.round(goldCoinPrice * 0.52) },
    quarter: { name: 'ربع سکه', price: Math.round(goldCoinPrice * 0.27) },
    gerami: { name: 'سکه گرمی', price: Math.round(goldCoinPrice * 0.12) },
  }), [goldCoinPrice]);

  // Same formulas as AppProvider, but using the live-chain prices above so the total card
  // stays in sync with the live market feed (silver has no live feed — manual price).
  const liveGoldValue = useMemo(
    () => goldItems.reduce((sum, item) => sum + (item.weight * gold18kPrice * (item.karat / 24) / 0.75), 0),
    [goldItems, gold18kPrice]
  );
  const liveCoinValue = useMemo(() => {
    const priceMap: Record<string, number> = {
      full: goldCoinPrice,
      half: goldCoinPrice * 0.52,
      quarter: goldCoinPrice * 0.27,
      gerami: goldCoinPrice * 0.12,
    };
    return coinItems.reduce((sum, item) => sum + (priceMap[item.type] ?? 0) * item.quantity, 0);
  }, [coinItems, goldCoinPrice]);
  const liveSilverValue = useMemo(
    () => silverItems.reduce((sum, item) => sum + (item.weight * silverPrice), 0),
    [silverItems, silverPrice]
  );
  const totalPreciousMetalValue = liveGoldValue + liveCoinValue + liveSilverValue;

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
    // Manual override wins over the live quote until the next feed update
    setPriceOverrides(prev => ({ ...prev, [editingPriceId]: { value: newPrice, fetchedAt: liveMarketData.fetchedAt } }));
    if (Platform.OS !== 'web') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    setEditPriceModal(false);
    console.log('Price updated:', editingPriceId, newPrice);
  }, [editPriceValue, editingPriceId, updateMarketPrice, liveMarketData.fetchedAt]);

  const handleDeleteGold = useCallback((id: string, name: string) => {
    Alert.alert('حذف', `آیا از حذف "${name}" مطمئنید؟`, [
      { text: 'خیر', style: 'cancel' },
      {
        text: 'بله', style: 'destructive', onPress: () => {
          deleteGoldItem(id);
          if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        }
      },
    ]);
  }, [deleteGoldItem]);

  const openEditGoldItem = useCallback((item: { id: string; name: string; weight: number; purchasePrice: number }) => {
    setEditItemType('gold');
    setEditItemId(item.id);
    setEditItemName(item.name);
    setEditItemWeight(item.weight.toString());
    setEditItemPrice(item.purchasePrice.toString());
    setEditItemModal(true);
  }, []);

  const openEditSilverItem = useCallback((item: { id: string; name: string; weight: number; purchasePrice: number }) => {
    setEditItemType('silver');
    setEditItemId(item.id);
    setEditItemName(item.name);
    setEditItemWeight(item.weight.toString());
    setEditItemPrice(item.purchasePrice.toString());
    setEditItemModal(true);
  }, []);

  const openEditCoinItem = useCallback((item: { id: string; name: string; quantity: number; purchasePrice: number }) => {
    setEditItemType('coin');
    setEditItemId(item.id);
    setEditItemName(item.name);
    setEditCoinQuantity(item.quantity.toString());
    setEditItemPrice(item.purchasePrice.toString());
    setEditItemModal(true);
  }, []);

  const handleSaveItem = useCallback(() => {
    const p = parseInt(editItemPrice);
    if (!p || p <= 0) {
      Alert.alert('خطا', 'لطفاً مقادیر معتبر وارد کنید');
      return;
    }
    if (editItemType === 'coin') {
      const q = parseInt(editCoinQuantity);
      if (!q || q <= 0) {
        Alert.alert('خطا', 'لطفاً تعداد معتبر وارد کنید');
        return;
      }
      updateCoinItem(editItemId, { name: editItemName, quantity: q, purchasePrice: p });
    } else if (editItemType === 'gold') {
      const w = parseFloat(editItemWeight);
      if (!w || w <= 0) {
        Alert.alert('خطا', 'لطفاً وزن معتبر وارد کنید');
        return;
      }
      updateGoldItem(editItemId, { name: editItemName, weight: w, purchasePrice: p });
    } else {
      const w = parseFloat(editItemWeight);
      if (!w || w <= 0) {
        Alert.alert('خطا', 'لطفاً وزن معتبر وارد کنید');
        return;
      }
      updateSilverItem(editItemId, { name: editItemName, weight: w, purchasePrice: p });
    }
    if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setEditItemModal(false);
  }, [editItemType, editItemId, editItemName, editItemWeight, editItemPrice, editCoinQuantity, updateGoldItem, updateSilverItem, updateCoinItem]);

  const handleDeleteCoin = useCallback((id: string, name: string) => {
    Alert.alert('حذف', `آیا از حذف "${name}" مطمئنید؟`, [
      { text: 'خیر', style: 'cancel' },
      {
        text: 'بله', style: 'destructive', onPress: () => {
          deleteCoinItem(id);
          if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        }
      },
    ]);
  }, [deleteCoinItem]);

  const handleDeleteSilver = useCallback((id: string, name: string) => {
    Alert.alert('حذف', `آیا از حذف "${name}" مطمئنید؟`, [
      { text: 'خیر', style: 'cancel' },
      {
        text: 'بله', style: 'destructive', onPress: () => {
          deleteSilverItem(id);
          if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        }
      },
    ]);
  }, [deleteSilverItem]);

  const weightUnitLabel = (unit: WeightUnit) => {
    if (unit === 'gram') return 'گرم';
    if (unit === 'mesghal') return 'مثقال';
    return 'اونس';
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <Animated.View style={[styles.inner, { opacity: fadeAnim }]}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => router.push('/add-gold')}
          >
            <Plus color={colors.background} size={20} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>طلا و فلزات گرانبها</Text>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <LinearGradient
            colors={['#3a2d00', '#1a1a2e']}
            style={styles.totalCard}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <Text style={styles.totalLabel}>ارزش کل فلزات گرانبها</Text>
            {goldItems.length === 0 && coinItems.length === 0 && silverItems.length === 0 ? (
              <Text style={styles.emptyMetalsText}>هنوز فلزی ثبت نکردی — از ماشین‌حساب شروع کن</Text>
            ) : (
              <>
                <Text style={styles.totalAmount}>{formatNumber(totalPreciousMetalValue)}</Text>
                <Text style={styles.totalCurrency}>تومان</Text>
              </>
            )}
          </LinearGradient>

          <View style={styles.priceCards}>
            <TouchableOpacity
              style={styles.priceCard}
              onPress={() => openEditPrice('mp3', 'طلای ۱۸ عیار (هر گرم)', gold18kPrice)}
              activeOpacity={0.7}
            >
              <View style={styles.priceCardHeader}>
                {isGold18Live && (
                  <View style={styles.liveBadge}>
                    <View style={styles.liveDot} />
                    <Text style={styles.liveBadgeText}>لحظه‌ای</Text>
                  </View>
                )}
                <Edit3 color={colors.textMuted} size={12} />
                <Gem color={colors.gold} size={20} />
              </View>
              <Text style={styles.priceCardLabel}>طلای ۱۸ عیار</Text>
              <Text style={styles.priceCardValue}>{formatNumber(gold18kPrice)}</Text>
              <Text style={styles.priceCardUnit}>تومان/گرم</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.priceCard}
              onPress={() => openEditPrice('mp5', 'نقره (هر گرم)', silverPrice)}
              activeOpacity={0.7}
            >
              <View style={styles.priceCardHeader}>
                <Edit3 color={colors.textMuted} size={12} />
                <CircleDot color="#C0C0C0" size={20} />
              </View>
              <Text style={styles.priceCardLabel}>نقره</Text>
              <Text style={styles.priceCardValue}>{formatNumber(silverPrice)}</Text>
              <Text style={styles.priceCardUnit}>تومان/گرم</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.priceCards}>
            <TouchableOpacity
              style={styles.priceCard}
              onPress={() => openEditPrice('mp4', 'سکه تمام بهار', goldCoinPrice)}
              activeOpacity={0.7}
            >
              <View style={styles.priceCardHeader}>
                {isCoinLive && (
                  <View style={styles.liveBadge}>
                    <View style={styles.liveDot} />
                    <Text style={styles.liveBadgeText}>لحظه‌ای</Text>
                  </View>
                )}
                <Edit3 color={colors.textMuted} size={12} />
                <Coins color={colors.gold} size={20} />
              </View>
              <Text style={styles.priceCardLabel}>سکه تمام</Text>
              <Text style={styles.priceCardValue}>{formatNumber(goldCoinPrice)}</Text>
              <Text style={styles.priceCardUnit}>تومان</Text>
            </TouchableOpacity>
            <View style={[styles.priceCard, { borderColor: colors.gold + '30' }]}>
              <Gem color={colors.gold} size={20} />
              <Text style={styles.priceCardLabel}>طلای ۲۴ عیار</Text>
              <Text style={styles.priceCardValue}>{formatNumber(karatPrices[24])}</Text>
              <Text style={styles.priceCardUnit}>تومان/گرم</Text>
            </View>
          </View>

          <Text style={styles.editHint}>برای ویرایش دستی روی کارت‌ها ضربه بزنید — کارت‌های لحظه‌ای با هر به‌روزرسانی بازار، قیمت دستی را جایگزین می‌کنند</Text>

          <View style={styles.tabRow}>
            {([
              { key: 'gold' as MetalTab, label: 'طلا' },
              { key: 'silver' as MetalTab, label: 'نقره' },
              { key: 'coins' as MetalTab, label: 'سکه' },
              { key: 'inventory' as MetalTab, label: 'موجودی' },
            ]).map(tab => (
              <TouchableOpacity
                key={tab.key}
                style={[styles.tab, metalTab === tab.key && styles.tabActive]}
                onPress={() => setMetalTab(tab.key)}
              >
                <Text style={[styles.tabText, metalTab === tab.key && styles.tabTextActive]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {metalTab === 'gold' && (
            <View style={styles.calculatorCard}>
              <Text style={styles.calcTitle}>ماشین‌حساب طلا</Text>
              <View style={styles.calcModeRow}>
                {([
                  { key: 'buy' as CalcMode, label: 'خرید' },
                  { key: 'sell' as CalcMode, label: 'فروش' },
                  { key: 'melt' as CalcMode, label: 'ذوب' },
                  { key: 'karat' as CalcMode, label: 'تبدیل عیار' },
                ]).map(mode => (
                  <TouchableOpacity
                    key={mode.key}
                    style={[styles.calcModeBtn, calcMode === mode.key && styles.calcModeBtnActive]}
                    onPress={() => setCalcMode(mode.key)}
                  >
                    <Text style={[styles.calcModeText, calcMode === mode.key && styles.calcModeTextActive]}>
                      {mode.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.sectionLabel}>
                {calcMode === 'karat' ? 'عیار مبدأ' : 'عیار'}
              </Text>
              <View style={styles.karatRow}>
                {([18, 21, 22, 24] as const).map(k => (
                  <TouchableOpacity
                    key={k}
                    style={[styles.karatBtn, selectedKarat === k && styles.karatBtnActive]}
                    onPress={() => setSelectedKarat(k)}
                  >
                    <Text style={[styles.karatText, selectedKarat === k && styles.karatTextActive]}>
                      {k}K
                    </Text>
                    <Text style={[styles.karatPrice, selectedKarat === k && styles.karatPriceActive]}>
                      {formatNumber(karatPrices[k])}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {calcMode === 'karat' && (
                <>
                  <Text style={styles.sectionLabel}>عیار مقصد</Text>
                  <View style={styles.karatRow}>
                    {([18, 21, 22, 24] as const).map(k => (
                      <TouchableOpacity
                        key={k}
                        style={[styles.karatBtn, targetKarat === k && styles.karatBtnActiveTarget]}
                        onPress={() => setTargetKarat(k)}
                      >
                        <Text style={[styles.karatText, targetKarat === k && styles.karatTextActiveTarget]}>
                          {k}K
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              )}

              <View style={styles.weightInputRow}>
                <View style={styles.unitSelector}>
                  {(['gram', 'mesghal', 'ounce'] as WeightUnit[]).map(u => (
                    <TouchableOpacity
                      key={u}
                      style={[styles.unitBtn, weightUnit === u && styles.unitBtnActive]}
                      onPress={() => setWeightUnit(u)}
                    >
                      <Text style={[styles.unitText, weightUnit === u && styles.unitTextActive]}>
                        {weightUnitLabel(u)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <View style={[styles.inputGroup, { flex: 1 }]}>
                  <Text style={styles.inputLabel}>وزن ({weightUnitLabel(weightUnit)})</Text>
                  <TextInput
                    style={styles.input}
                    value={weight}
                    onChangeText={setWeight}
                    keyboardType="decimal-pad"
                    placeholder="مثال: 10"
                    placeholderTextColor={colors.textMuted}
                  />
                </View>
              </View>

              {(calcMode === 'buy' || calcMode === 'sell') && (
                <View style={styles.inputRow}>
                  <View style={[styles.inputGroup, { flex: 1 }]}>
                    <Text style={styles.inputLabel}>اجرت ساخت (%)</Text>
                    <TextInput
                      style={styles.input}
                      value={makingCharge}
                      onChangeText={setMakingCharge}
                      keyboardType="decimal-pad"
                      placeholderTextColor={colors.textMuted}
                    />
                  </View>
                  {calcMode === 'buy' && (
                    <View style={[styles.inputGroup, { flex: 1 }]}>
                      <Text style={styles.inputLabel}>سود فروشنده (%)</Text>
                      <TextInput
                        style={styles.input}
                        value={profitMargin}
                        onChangeText={setProfitMargin}
                        keyboardType="decimal-pad"
                        placeholderTextColor={colors.textMuted}
                      />
                    </View>
                  )}
                </View>
              )}

              {goldCalcResult && (
                <View style={styles.resultCard}>
                  {goldCalcResult.mode === 'buy' && (
                    <>
                      <ResultRow label={`وزن: ${goldCalcResult.weightGram.toFixed(2)} گرم × ${formatNumber(goldCalcResult.pricePerGram)}`} value={goldCalcResult.goldBase} />
                      <ResultRow label="اجرت ساخت" value={goldCalcResult.making} />
                      <ResultRow label="سود فروشنده" value={goldCalcResult.profit} />
                      <ResultRow label="مالیات بر ارزش افزوده (۹٪)" value={goldCalcResult.tax} />
                      <View style={styles.resultDivider} />
                      <ResultRow label="قیمت نهایی خرید" value={goldCalcResult.total} isTotal />
                    </>
                  )}
                  {goldCalcResult.mode === 'sell' && (
                    <>
                      <ResultRow label={`ارزش طلا (${goldCalcResult.weightGram.toFixed(2)} گرم)`} value={goldCalcResult.goldBase} />
                      <ResultRow label="کسر اجرت (۳۰٪ اجرت)" value={-goldCalcResult.makingLoss} isNegative />
                      <ResultRow label="مالیات فروش (۳٪)" value={-goldCalcResult.taxOnSell} isNegative />
                      <View style={styles.resultDivider} />
                      <ResultRow label="مبلغ دریافتی شما" value={goldCalcResult.net} isTotal />
                    </>
                  )}
                  {goldCalcResult.mode === 'melt' && (
                    <>
                      <ResultRow label={`خلوص: ${(goldCalcResult.purity * 100).toFixed(1)}٪`} value={0} hideValue />
                      <ResultRow label="ارزش ذوب (طلای خالص)" value={goldCalcResult.meltValue} isTotal />
                    </>
                  )}
                  {goldCalcResult.mode === 'karat' && (
                    <>
                      <ResultRow label={`${goldCalcResult.weightGram.toFixed(2)} گرم ${selectedKarat}K`} value={goldCalcResult.sourceValue} />
                      <View style={styles.resultDivider} />
                      <ResultRow label={`معادل ${targetKarat}K`} value={0} hideValue />
                      <View style={styles.equivalentRow}>
                        <Text style={styles.equivalentValue}>
                          {goldCalcResult.equivalentWeight.toFixed(3)} گرم
                        </Text>
                        <Text style={styles.equivalentLabel}>وزن معادل</Text>
                      </View>
                    </>
                  )}
                </View>
              )}
            </View>
          )}

          {metalTab === 'silver' && (
            <View style={styles.calculatorCard}>
              <Text style={styles.calcTitle}>ماشین‌حساب نقره</Text>
              <View style={styles.silverPriceRow}>
                <Text style={styles.silverPriceLabel}>قیمت هر گرم نقره:</Text>
                <Text style={styles.silverPriceValue}>{formatNumber(silverPrice)} تومان</Text>
              </View>

              <View style={styles.calcModeRow}>
                <TouchableOpacity
                  style={[styles.calcModeBtn, { flex: 1 }, silverCalcMode === 'buy' && styles.calcModeBtnActiveSilver]}
                  onPress={() => setSilverCalcMode('buy')}
                >
                  <Calculator color={silverCalcMode === 'buy' ? '#C0C0C0' : colors.textMuted} size={16} />
                  <Text style={[styles.calcModeText, silverCalcMode === 'buy' && styles.calcModeTextActiveSilver]}>خرید</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.calcModeBtn, { flex: 1 }, silverCalcMode === 'sell' && styles.calcModeBtnActiveSilver]}
                  onPress={() => setSilverCalcMode('sell')}
                >
                  <ArrowRightLeft color={silverCalcMode === 'sell' ? '#C0C0C0' : colors.textMuted} size={16} />
                  <Text style={[styles.calcModeText, silverCalcMode === 'sell' && styles.calcModeTextActiveSilver]}>فروش</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.weightInputRow}>
                <View style={styles.unitSelector}>
                  {(['gram', 'mesghal', 'ounce'] as WeightUnit[]).map(u => (
                    <TouchableOpacity
                      key={u}
                      style={[styles.unitBtn, silverWeightUnit === u && styles.unitBtnActiveSilver]}
                      onPress={() => setSilverWeightUnit(u)}
                    >
                      <Text style={[styles.unitText, silverWeightUnit === u && styles.unitTextActiveSilver]}>
                        {weightUnitLabel(u)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <View style={[styles.inputGroup, { flex: 1 }]}>
                  <Text style={styles.inputLabel}>وزن ({weightUnitLabel(silverWeightUnit)})</Text>
                  <TextInput
                    style={styles.input}
                    value={silverWeight}
                    onChangeText={setSilverWeight}
                    keyboardType="decimal-pad"
                    placeholder="مثال: 100"
                    placeholderTextColor={colors.textMuted}
                  />
                </View>
              </View>

              <View style={styles.inputRow}>
                <View style={[styles.inputGroup, { flex: 1 }]}>
                  <Text style={styles.inputLabel}>اجرت ساخت (%)</Text>
                  <TextInput
                    style={styles.input}
                    value={silverMakingCharge}
                    onChangeText={setSilverMakingCharge}
                    keyboardType="decimal-pad"
                    placeholderTextColor={colors.textMuted}
                  />
                </View>
                {silverCalcMode === 'buy' && (
                  <View style={[styles.inputGroup, { flex: 1 }]}>
                    <Text style={styles.inputLabel}>سود فروشنده (%)</Text>
                    <TextInput
                      style={styles.input}
                      value={silverProfitMargin}
                      onChangeText={setSilverProfitMargin}
                      keyboardType="decimal-pad"
                      placeholderTextColor={colors.textMuted}
                    />
                  </View>
                )}
              </View>

              {silverCalcResult && (
                <View style={styles.resultCard}>
                  {silverCalcResult.mode === 'buy' && (
                    <>
                      <ResultRow label={`ارزش پایه (${silverCalcResult.weightGram.toFixed(2)} گرم)`} value={silverCalcResult.silverBase} />
                      <ResultRow label="اجرت ساخت" value={silverCalcResult.making} />
                      <ResultRow label="سود فروشنده" value={silverCalcResult.profit} />
                      <ResultRow label="مالیات (۹٪)" value={silverCalcResult.tax} />
                      <View style={styles.resultDivider} />
                      <ResultRow label="قیمت نهایی خرید" value={silverCalcResult.total} isTotal isSilver />
                    </>
                  )}
                  {silverCalcResult.mode === 'sell' && (
                    <>
                      <ResultRow label={`ارزش نقره (${silverCalcResult.weightGram.toFixed(2)} گرم)`} value={silverCalcResult.silverBase} />
                      <ResultRow label="کسر اجرت (۳۰٪ اجرت)" value={-silverCalcResult.makingLoss} isNegative />
                      <ResultRow label="مالیات فروش (۳٪)" value={-silverCalcResult.taxOnSell} isNegative />
                      <View style={styles.resultDivider} />
                      <ResultRow label="مبلغ دریافتی شما" value={silverCalcResult.net} isTotal isSilver />
                    </>
                  )}
                </View>
              )}
            </View>
          )}

          {metalTab === 'coins' && (
            <View style={styles.coinsSection}>
              {Object.entries(coinPrices).map(([key, coin]) => (
                <TouchableOpacity
                  key={key}
                  style={styles.coinCard}
                  onPress={() => {
                    const priceId = key === 'full' ? 'mp4' : '';
                    if (priceId) openEditPrice(priceId, coin.name, coin.price);
                  }}
                  activeOpacity={key === 'full' ? 0.7 : 1}
                >
                  <View style={styles.coinInfo}>
                    <Coins color={colors.gold} size={24} />
                    <Text style={styles.coinName}>{coin.name}</Text>
                  </View>
                  <View style={styles.coinPriceContainer}>
                    <Text style={styles.coinPrice}>{formatNumber(coin.price)}</Text>
                    <Text style={styles.coinUnit}>تومان</Text>
                    {key === 'full' && (
                      <View style={styles.editBadge}>
                        <Edit3 color={colors.gold} size={10} />
                        <Text style={styles.editBadgeText}>ویرایش</Text>
                      </View>
                    )}
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {metalTab === 'inventory' && (
            <View style={styles.inventorySection}>
              {goldItems.length === 0 && coinItems.length === 0 && silverItems.length === 0 ? (
                <View style={styles.emptyState}>
                  <Gem color={colors.textMuted} size={48} />
                  <Text style={styles.emptyText}>موجودی خالی است</Text>
                  <TouchableOpacity style={styles.emptyBtn} onPress={() => router.push('/add-gold')}>
                    <Text style={styles.emptyBtnText}>افزودن طلا یا نقره</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <>
                  {goldItems.map(item => {
                    const currentValue = item.weight * (karatPrices[item.karat] ?? gold18kPrice);
                    const profitLoss = currentValue - item.purchasePrice;
                    return (
                      <TouchableOpacity
                        key={item.id}
                        style={styles.inventoryCard}
                        activeOpacity={0.7}
                        onPress={() => openEditGoldItem(item)}
                      >
                        <View style={styles.inventoryHeader}>
                          <TouchableOpacity
                            onPress={() => handleDeleteGold(item.id, item.name)}
                            style={styles.deleteBtn}
                          >
                            <Trash2 color={colors.loss} size={16} />
                          </TouchableOpacity>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                            <View style={styles.inventoryBadge}>
                              <Text style={styles.inventoryBadgeText}>{item.karat}K</Text>
                            </View>
                            <Text style={styles.inventoryName}>{item.name}</Text>
                          </View>
                        </View>
                        <View style={styles.inventoryDetails}>
                          <View style={styles.inventoryDetail}>
                            <Text style={styles.inventoryDetailLabel}>وزن</Text>
                            <Text style={styles.inventoryDetailValue}>{item.weight} گرم</Text>
                          </View>
                          <View style={styles.inventoryDetail}>
                            <Text style={styles.inventoryDetailLabel}>قیمت خرید</Text>
                            <Text style={styles.inventoryDetailValue}>{formatNumber(item.purchasePrice)}</Text>
                          </View>
                          <View style={styles.inventoryDetail}>
                            <Text style={styles.inventoryDetailLabel}>ارزش فعلی</Text>
                            <Text style={styles.inventoryDetailValue}>{formatNumber(currentValue)}</Text>
                          </View>
                          <View style={styles.inventoryDetail}>
                            <Text style={styles.inventoryDetailLabel}>سود/زیان</Text>
                            <Text style={[styles.inventoryDetailValue, { color: profitLoss >= 0 ? colors.profit : colors.loss }]}>
                              {profitLoss >= 0 ? '+' : ''}{formatNumber(profitLoss)}
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.inventoryDate}>خرید: {item.shamsiPurchaseDate}</Text>
                      </TouchableOpacity>
                    );
                  })}
                  {silverItems.map(item => {
                    const currentValue = item.weight * silverPrice;
                    const profitLoss = currentValue - item.purchasePrice;
                    return (
                      <TouchableOpacity
                        key={item.id}
                        style={[styles.inventoryCard, { borderColor: '#C0C0C0' + '30' }]}
                        activeOpacity={0.7}
                        onPress={() => openEditSilverItem(item)}
                      >
                        <View style={styles.inventoryHeader}>
                          <TouchableOpacity
                            onPress={() => handleDeleteSilver(item.id, item.name)}
                            style={styles.deleteBtn}
                          >
                            <Trash2 color={colors.loss} size={16} />
                          </TouchableOpacity>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                            <View style={[styles.inventoryBadge, { backgroundColor: '#C0C0C0' + '20' }]}>
                              <CircleDot color="#C0C0C0" size={14} />
                            </View>
                            <Text style={styles.inventoryName}>{item.name}</Text>
                          </View>
                        </View>
                        <View style={styles.inventoryDetails}>
                          <View style={styles.inventoryDetail}>
                            <Text style={styles.inventoryDetailLabel}>وزن</Text>
                            <Text style={styles.inventoryDetailValue}>{item.weight} گرم</Text>
                          </View>
                          <View style={styles.inventoryDetail}>
                            <Text style={styles.inventoryDetailLabel}>قیمت خرید</Text>
                            <Text style={styles.inventoryDetailValue}>{formatNumber(item.purchasePrice)}</Text>
                          </View>
                          <View style={styles.inventoryDetail}>
                            <Text style={styles.inventoryDetailLabel}>ارزش فعلی</Text>
                            <Text style={styles.inventoryDetailValue}>{formatNumber(currentValue)}</Text>
                          </View>
                          <View style={styles.inventoryDetail}>
                            <Text style={styles.inventoryDetailLabel}>سود/زیان</Text>
                            <Text style={[styles.inventoryDetailValue, { color: profitLoss >= 0 ? colors.profit : colors.loss }]}>
                              {profitLoss >= 0 ? '+' : ''}{formatNumber(profitLoss)}
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.inventoryDate}>خرید: {item.shamsiPurchaseDate}</Text>
                      </TouchableOpacity>
                    );
                  })}
                  {coinItems.map(item => {
                    const typePrice = coinPrices[item.type]?.price ?? 0;
                    const currentValue = typePrice * item.quantity;
                    const profitLoss = currentValue - item.purchasePrice;
                    return (
                      <TouchableOpacity
                        key={item.id}
                        style={styles.inventoryCard}
                        activeOpacity={0.7}
                        onPress={() => openEditCoinItem(item)}
                      >
                        <View style={styles.inventoryHeader}>
                          <TouchableOpacity
                            onPress={() => handleDeleteCoin(item.id, item.name)}
                            style={styles.deleteBtn}
                          >
                            <Trash2 color={colors.loss} size={16} />
                          </TouchableOpacity>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                            <View style={[styles.inventoryBadge, { backgroundColor: colors.orange + '30' }]}>
                              <Coins color={colors.orange} size={14} />
                            </View>
                            <Text style={styles.inventoryName}>{item.name}</Text>
                          </View>
                        </View>
                        <View style={styles.inventoryDetails}>
                          <View style={styles.inventoryDetail}>
                            <Text style={styles.inventoryDetailLabel}>تعداد</Text>
                            <Text style={styles.inventoryDetailValue}>{item.quantity}</Text>
                          </View>
                          <View style={styles.inventoryDetail}>
                            <Text style={styles.inventoryDetailLabel}>ارزش فعلی</Text>
                            <Text style={styles.inventoryDetailValue}>{formatNumber(currentValue)}</Text>
                          </View>
                          <View style={styles.inventoryDetail}>
                            <Text style={styles.inventoryDetailLabel}>سود/زیان</Text>
                            <Text style={[styles.inventoryDetailValue, { color: profitLoss >= 0 ? colors.profit : colors.loss }]}>
                              {profitLoss >= 0 ? '+' : ''}{formatNumber(profitLoss)}
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.inventoryDate}>خرید: {item.shamsiPurchaseDate}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </>
              )}
            </View>
          )}

          <View style={{ height: 30 }} />
        </ScrollView>
      </Animated.View>

      <Modal
        visible={editPriceModal}
        transparent
        animationType="fade"
        onRequestClose={() => setEditPriceModal(false)}
      >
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
            {((editingPriceId === 'mp3' && isGold18Live) || (editingPriceId === 'mp4' && isCoinLive)) && (
              <Text style={styles.modalLiveHint}>
                قیمت لحظه‌ای فعال است — قیمت دستی تا به‌روزرسانی بعدی بازار اعمال می‌شود
              </Text>
            )}
          </View>
        </View>
      </Modal>

      <Modal visible={editItemModal} transparent animationType="fade" onRequestClose={() => setEditItemModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setEditItemModal(false)}>
                <X color={colors.text} size={22} />
              </TouchableOpacity>
              <Text style={styles.modalTitle}>ویرایش {editItemType === 'gold' ? 'طلا' : editItemType === 'silver' ? 'نقره' : 'سکه'}</Text>
              <TouchableOpacity onPress={handleSaveItem}>
                <Check color={colors.gold} size={22} />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalLabel}>نام</Text>
            <TextInput
              style={styles.editItemInput}
              value={editItemName}
              onChangeText={setEditItemName}
              placeholder="نام"
              placeholderTextColor={colors.textMuted}
              textAlign="right"
            />
            {editItemType === 'coin' ? (
              <>
                <Text style={styles.modalLabel}>تعداد</Text>
                <TextInput
                  style={styles.editItemInput}
                  value={editCoinQuantity}
                  onChangeText={setEditCoinQuantity}
                  keyboardType="number-pad"
                  placeholder="تعداد"
                  placeholderTextColor={colors.textMuted}
                />
              </>
            ) : (
              <>
                <Text style={styles.modalLabel}>وزن (گرم)</Text>
                <TextInput
                  style={styles.editItemInput}
                  value={editItemWeight}
                  onChangeText={setEditItemWeight}
                  keyboardType="decimal-pad"
                  placeholder="وزن"
                  placeholderTextColor={colors.textMuted}
                />
              </>
            )}
            <Text style={styles.modalLabel}>قیمت خرید (تومان)</Text>
            <TextInput
              style={styles.editItemInput}
              value={editItemPrice}
              onChangeText={setEditItemPrice}
              keyboardType="number-pad"
              placeholder="قیمت خرید"
              placeholderTextColor={colors.textMuted}
            />
            <Text style={styles.modalPreview}>
              {formatNumber(parseInt(editItemPrice) || 0)} تومان
            </Text>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function ResultRow({ label, value, isTotal, isNegative, isSilver, hideValue }: {
  label: string; value: number; isTotal?: boolean; isNegative?: boolean; isSilver?: boolean; hideValue?: boolean;
}) {
  const accentColor = isSilver ? '#C0C0C0' : colors.gold;
  return (
    <View style={resultStyles.row}>
      {!hideValue && (
        <Text style={[
          resultStyles.value,
          isTotal && [resultStyles.totalValue, { color: accentColor }],
          isNegative && { color: colors.loss },
        ]}>
          {isNegative ? '-' : ''}{formatNumber(Math.abs(value))} تومان
        </Text>
      )}
      <Text style={[
        resultStyles.label,
        isTotal && [resultStyles.totalLabel, { color: accentColor }],
      ]}>{label}</Text>
    </View>
  );
}

const resultStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  label: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    textAlign: 'right',
    flex: 1,
  },
  value: {
    fontSize: fontSize.md,
    color: colors.text,
    fontWeight: '500' as const,
  },
  totalLabel: {
    color: colors.gold,
    fontWeight: '700' as const,
    fontSize: fontSize.lg,
  },
  totalValue: {
    color: colors.gold,
    fontWeight: '700' as const,
    fontSize: fontSize.lg,
  },
});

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
  addButton: {
    backgroundColor: colors.gold,
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    padding: spacing.lg,
    paddingTop: 0,
  },
  totalCard: {
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.gold + '30',
    alignItems: 'flex-end',
  },
  totalLabel: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
  },
  totalAmount: {
    fontSize: fontSize.xxxl,
    fontWeight: '800' as const,
    color: colors.gold,
    marginTop: 4,
  },
  totalCurrency: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  emptyMetalsText: {
    fontSize: fontSize.md,
    color: colors.text,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.profit + '20',
    borderRadius: 99,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  liveDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.profit,
  },
  liveBadgeText: {
    fontSize: fontSize.xs,
    color: colors.profit,
    fontWeight: '600' as const,
  },
  modalLiveHint: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 6,
  },
  priceCards: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.sm,
  },
  priceCard: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  priceCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    marginBottom: 4,
  },
  priceCardLabel: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
  },
  priceCardValue: {
    fontSize: fontSize.lg,
    fontWeight: '700' as const,
    color: colors.text,
  },
  priceCardUnit: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
  editHint: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    textAlign: 'center',
    marginBottom: spacing.lg,
    marginTop: spacing.sm,
  },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: 4,
    marginBottom: spacing.lg,
  },
  tab: {
    flex: 1,
    paddingVertical: spacing.md,
    alignItems: 'center',
    borderRadius: borderRadius.md,
  },
  tabActive: {
    backgroundColor: colors.card,
  },
  tabText: {
    fontSize: fontSize.md,
    color: colors.textMuted,
    fontWeight: '600' as const,
  },
  tabTextActive: {
    color: colors.gold,
  },
  calculatorCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
  },
  calcTitle: {
    fontSize: fontSize.lg,
    fontWeight: '700' as const,
    color: colors.text,
    textAlign: 'right',
    marginBottom: spacing.lg,
  },
  calcModeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  calcModeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  calcModeBtnActive: {
    backgroundColor: colors.gold + '15',
    borderColor: colors.gold + '50',
  },
  calcModeBtnActiveSilver: {
    backgroundColor: '#C0C0C0' + '15',
    borderColor: '#C0C0C0' + '50',
  },
  calcModeText: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
    fontWeight: '600' as const,
  },
  calcModeTextActive: {
    color: colors.gold,
  },
  calcModeTextActiveSilver: {
    color: '#C0C0C0',
  },
  sectionLabel: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    textAlign: 'right',
    marginBottom: spacing.sm,
    fontWeight: '600' as const,
  },
  karatRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.lg,
    justifyContent: 'center',
  },
  karatBtn: {
    flex: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  karatBtnActive: {
    backgroundColor: colors.gold + '20',
    borderColor: colors.gold,
  },
  karatBtnActiveTarget: {
    backgroundColor: colors.accent + '20',
    borderColor: colors.accent,
  },
  karatText: {
    fontSize: fontSize.md,
    color: colors.textMuted,
    fontWeight: '700' as const,
  },
  karatTextActive: {
    color: colors.gold,
  },
  karatTextActiveTarget: {
    color: colors.accent,
  },
  karatPrice: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    marginTop: 2,
  },
  karatPriceActive: {
    color: colors.gold,
  },
  weightInputRow: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'flex-end',
    marginBottom: spacing.md,
  },
  unitSelector: {
    gap: 4,
  },
  unitBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: borderRadius.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  unitBtnActive: {
    backgroundColor: colors.gold + '20',
    borderColor: colors.gold,
  },
  unitBtnActiveSilver: {
    backgroundColor: '#C0C0C0' + '20',
    borderColor: '#C0C0C0',
  },
  unitText: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    fontWeight: '600' as const,
    textAlign: 'center',
  },
  unitTextActive: {
    color: colors.gold,
  },
  unitTextActiveSilver: {
    color: '#C0C0C0',
  },
  inputGroup: {
    marginBottom: spacing.md,
  },
  inputLabel: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    marginBottom: 6,
    textAlign: 'right',
  },
  input: {
    backgroundColor: colors.inputBg,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    color: colors.text,
    fontSize: fontSize.lg,
    borderWidth: 1,
    borderColor: colors.border,
    textAlign: 'right',
  },
  inputRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  resultCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    marginTop: spacing.md,
  },
  resultDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 8,
  },
  equivalentRow: {
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  equivalentValue: {
    fontSize: fontSize.xxl,
    fontWeight: '800' as const,
    color: colors.accent,
  },
  equivalentLabel: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    marginTop: 4,
  },
  silverPriceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  silverPriceLabel: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  silverPriceValue: {
    fontSize: fontSize.md,
    fontWeight: '700' as const,
    color: '#C0C0C0',
  },
  coinsSection: {
    gap: spacing.md,
  },
  coinCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  coinInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  coinName: {
    fontSize: fontSize.lg,
    color: colors.text,
    fontWeight: '600' as const,
  },
  coinPriceContainer: {
    alignItems: 'flex-end',
  },
  coinPrice: {
    fontSize: fontSize.lg,
    color: colors.gold,
    fontWeight: '700' as const,
  },
  coinUnit: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
  editBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
    backgroundColor: colors.gold + '15',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  editBadgeText: {
    fontSize: fontSize.xs,
    color: colors.gold,
  },
  inventorySection: {
    gap: spacing.md,
  },
  inventoryCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  inventoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  inventoryBadge: {
    backgroundColor: colors.gold + '30',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  inventoryBadgeText: {
    fontSize: fontSize.xs,
    color: colors.gold,
    fontWeight: '700' as const,
  },
  inventoryName: {
    fontSize: fontSize.lg,
    color: colors.text,
    fontWeight: '700' as const,
  },
  inventoryDetails: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  inventoryDetail: {
    flex: 1,
    minWidth: '40%' as unknown as number,
    alignItems: 'flex-end',
  },
  inventoryDetailLabel: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
  inventoryDetailValue: {
    fontSize: fontSize.md,
    color: colors.text,
    fontWeight: '600' as const,
  },
  inventoryDate: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    textAlign: 'right',
    marginTop: spacing.sm,
  },
  deleteBtn: {
    padding: spacing.sm,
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
  emptyBtn: {
    backgroundColor: colors.gold + '20',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.gold,
  },
  emptyBtnText: {
    color: colors.gold,
    fontWeight: '600' as const,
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
  editItemInput: {
    backgroundColor: colors.inputBg,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    color: colors.text,
    fontSize: fontSize.lg,
    fontWeight: '600' as const,
    borderWidth: 1,
    borderColor: colors.border,
    textAlign: 'right',
    marginBottom: spacing.md,
  },
});
