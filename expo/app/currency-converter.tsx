import { Redirect } from "expo-router";
import React, { useState, useMemo, useCallback } from 'react';
import { dismissToRoot, useIsInitialRoute } from "@/lib/navigation";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { X, ArrowDownUp, RefreshCw } from 'lucide-react-native';
import { useApp } from '@/providers/AppProvider';
import { colors, spacing, borderRadius, fontSize } from '@/constants/theme';
import { formatNumber } from '@/utils/formatters';

interface CurrencyOption {
  id: string;
  name: string;
  symbol: string;
  priceInToman: number;
}

function CurrencyConverterScreen() {
  const insets = useSafeAreaInsets();
  const { marketPrices } = useApp();

  const currencies = useMemo<CurrencyOption[]>(() => {
    const usdPrice = marketPrices.find(p => p.id === 'mp1')?.price ?? 72000;
    const eurPrice = marketPrices.find(p => p.id === 'mp2')?.price ?? 78000;
    const gold18kPrice = marketPrices.find(p => p.id === 'mp3')?.price ?? 4200000;
    const silverPrice = marketPrices.find(p => p.id === 'mp5')?.price ?? 52000;
    const btcPrice = marketPrices.find(p => p.id === 'mp6')?.price ?? 6800000000;
    const ethPrice = marketPrices.find(p => p.id === 'mp7')?.price ?? 250000000;
    const usdtPrice = marketPrices.find(p => p.id === 'mp8')?.price ?? 71500;

    return [
      { id: 'toman', name: 'تومان', symbol: '﷼', priceInToman: 1 },
      { id: 'usd', name: 'دلار', symbol: '$', priceInToman: usdPrice },
      { id: 'eur', name: 'یورو', symbol: '€', priceInToman: eurPrice },
      { id: 'gold', name: 'طلا ۱۸ (گرم)', symbol: '🥇', priceInToman: gold18kPrice },
      { id: 'silver', name: 'نقره (گرم)', symbol: '🥈', priceInToman: silverPrice },
      { id: 'btc', name: 'بیت‌کوین', symbol: '₿', priceInToman: btcPrice },
      { id: 'eth', name: 'اتریوم', symbol: 'Ξ', priceInToman: ethPrice },
      { id: 'usdt', name: 'تتر', symbol: '₮', priceInToman: usdtPrice },
    ];
  }, [marketPrices]);

  const [fromId, setFromId] = useState('toman');
  const [toId, setToId] = useState('usd');
  const [amount, setAmount] = useState('1000000');

  const fromCurrency = currencies.find(c => c.id === fromId)!;
  const toCurrency = currencies.find(c => c.id === toId)!;

  const convertedAmount = useMemo(() => {
    const parsed = parseFloat(amount) || 0;
    if (parsed <= 0) return 0;
    const inToman = parsed * fromCurrency.priceInToman;
    return inToman / toCurrency.priceInToman;
  }, [amount, fromCurrency, toCurrency]);

  const rate = useMemo(() => {
    return fromCurrency.priceInToman / toCurrency.priceInToman;
  }, [fromCurrency, toCurrency]);

  const handleSwap = useCallback(() => {
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setFromId(toId);
    setToId(fromId);
  }, [fromId, toId]);

  const formatResult = (val: number): string => {
    if (val >= 1) return formatNumber(Math.round(val * 100) / 100);
    if (val >= 0.001) return val.toFixed(6);
    return val.toExponential(4);
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => dismissToRoot()} style={styles.closeBtn}>
          <X color={colors.text} size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>مبدل ارز</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={styles.converterCard}>
          <Text style={styles.label}>از</Text>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.amountInput}
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
              placeholder="مقدار"
              placeholderTextColor={colors.textMuted}
            />
            <Text style={styles.currencySymbol}>{fromCurrency.symbol}</Text>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
            <View style={styles.chipRow}>
              {currencies.map(c => (
                <TouchableOpacity
                  key={c.id}
                  style={[styles.chip, fromId === c.id && styles.chipActive]}
                  onPress={() => {
                    if (c.id === toId) setToId(fromId);
                    setFromId(c.id);
                  }}
                >
                  <Text style={[styles.chipText, fromId === c.id && styles.chipTextActive]}>
                    {c.symbol} {c.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>

          <TouchableOpacity style={styles.swapBtn} onPress={handleSwap}>
            <ArrowDownUp color={colors.gold} size={22} />
          </TouchableOpacity>

          <Text style={styles.label}>به</Text>
          <View style={styles.resultBox}>
            <Text style={styles.resultValue}>{formatResult(convertedAmount)}</Text>
            <Text style={styles.resultCurrency}>{toCurrency.symbol} {toCurrency.name}</Text>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
            <View style={styles.chipRow}>
              {currencies.map(c => (
                <TouchableOpacity
                  key={c.id}
                  style={[styles.chip, toId === c.id && styles.chipActiveGreen]}
                  onPress={() => {
                    if (c.id === fromId) setFromId(toId);
                    setToId(c.id);
                  }}
                >
                  <Text style={[styles.chipText, toId === c.id && styles.chipTextActiveGreen]}>
                    {c.symbol} {c.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        </View>

        <View style={styles.rateCard}>
          <RefreshCw color={colors.textMuted} size={16} />
          <Text style={styles.rateText}>
            1 {fromCurrency.name} = {formatResult(rate)} {toCurrency.name}
          </Text>
        </View>

        <Text style={styles.quickTitle}>تبدیل سریع</Text>
        <View style={styles.quickGrid}>
          {[100000, 1000000, 5000000, 10000000, 50000000, 100000000].map(val => {
            const converted = (val * fromCurrency.priceInToman) / toCurrency.priceInToman;
            return (
              <TouchableOpacity
                key={val}
                style={styles.quickCard}
                onPress={() => setAmount(val.toString())}
              >
                <Text style={styles.quickFrom}>{formatNumber(val)} {fromCurrency.symbol}</Text>
                <Text style={styles.quickTo}>{formatResult(converted)} {toCurrency.symbol}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.ratesCard}>
          <Text style={styles.ratesTitle}>نرخ تبدیل همه ارزها</Text>
          {currencies.filter(c => c.id !== 'toman').map(c => (
            <View key={c.id} style={styles.rateRow}>
              <Text style={styles.rateRowValue}>{formatNumber(c.priceInToman)} تومان</Text>
              <Text style={styles.rateRowName}>{c.symbol} {c.name}</Text>
            </View>
          ))}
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
  scrollContent: {
    padding: spacing.lg,
  },
  converterCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  label: {
    fontSize: fontSize.sm,
    fontWeight: '600' as const,
    color: colors.textSecondary,
    textAlign: 'right',
    marginBottom: spacing.sm,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.inputBg,
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  amountInput: {
    flex: 1,
    height: 56,
    color: colors.text,
    fontSize: fontSize.xxl,
    fontWeight: '700' as const,
    textAlign: 'right',
  },
  currencySymbol: {
    fontSize: fontSize.xl,
    color: colors.gold,
    marginLeft: spacing.md,
  },
  chipScroll: {
    marginBottom: spacing.md,
    marginHorizontal: -spacing.sm,
  },
  chipRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: colors.gold + '15',
    borderColor: colors.gold,
  },
  chipActiveGreen: {
    backgroundColor: colors.profit + '15',
    borderColor: colors.profit,
  },
  chipText: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    fontWeight: '600' as const,
  },
  chipTextActive: {
    color: colors.gold,
  },
  chipTextActiveGreen: {
    color: colors.profit,
  },
  swapBtn: {
    alignSelf: 'center',
    backgroundColor: colors.surface,
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: spacing.md,
    borderWidth: 1,
    borderColor: colors.gold + '30',
  },
  resultBox: {
    backgroundColor: colors.surfaceLight,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    alignItems: 'center',
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.profit + '20',
  },
  resultValue: {
    fontSize: fontSize.display,
    fontWeight: '800' as const,
    color: colors.profit,
  },
  resultCurrency: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    marginTop: 4,
  },
  rateCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.xl,
  },
  rateText: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  quickTitle: {
    fontSize: fontSize.lg,
    fontWeight: '700' as const,
    color: colors.text,
    textAlign: 'right',
    marginBottom: spacing.md,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  quickCard: {
    width: '48%' as unknown as number,
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    gap: 4,
  },
  quickFrom: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  quickTo: {
    fontSize: fontSize.md,
    fontWeight: '700' as const,
    color: colors.gold,
  },
  ratesCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
  },
  ratesTitle: {
    fontSize: fontSize.lg,
    fontWeight: '700' as const,
    color: colors.text,
    textAlign: 'right',
    marginBottom: spacing.lg,
  },
  rateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderBottomWidth: 0.5,
    borderBottomColor: colors.border,
  },
  rateRowName: {
    fontSize: fontSize.md,
    color: colors.text,
    fontWeight: '600' as const,
  },
  rateRowValue: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
  },
});


// NoHistoryGuard: a direct mount (deep link, notification, Expo Go relaunch)
// has no history — go to the dashboard immediately instead of dead-ending.
// X itself never uses RESET or replace: with history present it always
// dismisses back to where the user came from (dismissToRoot / router.back).
export default function CurrencyConverterScreenGuarded() {
  // State-based direct-mount guard: the imperative router is unavailable
  // during the first render (router.canGoBack() would throw on a cold launch
  // at this screen), so the decision reads the root navigation state instead.
  const isInitialRoute = useIsInitialRoute('currency-converter');
  if (isInitialRoute) return <Redirect href="/" />;
  return <CurrencyConverterScreen />;
}
