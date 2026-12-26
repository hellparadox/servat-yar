import { Redirect } from "expo-router";
import React, { useState, useCallback } from 'react';
import { dismissToRoot, useIsInitialRoute } from "@/lib/navigation";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Platform, KeyboardAvoidingView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { X, Check } from 'lucide-react-native';
import { useApp } from '@/providers/AppProvider';
import { colors, spacing, borderRadius, fontSize } from '@/constants/theme';
import { getShamsiToday, formatShamsiDate } from '@/utils/jalali';

function AddGoldScreen() {
  const insets = useSafeAreaInsets();
  const { addGoldItem, addCoinItem, addSilverItem } = useApp();

  const [tab, setTab] = useState<'jewelry' | 'coin' | 'silver'>('jewelry');
  const [name, setName] = useState('');
  const [weight, setWeight] = useState('');
  const [karat, setKarat] = useState<18 | 21 | 22 | 24>(18);
  const [purchasePrice, setPurchasePrice] = useState('');
  const [coinType, setCoinType] = useState<'full' | 'half' | 'quarter' | 'gerami'>('full');
  const [quantity, setQuantity] = useState('1');

  const handleSave = useCallback(() => {
    if (Platform.OS !== 'web') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }

    const today = getShamsiToday();
    const shamsiDate = formatShamsiDate(today.jy, today.jm, today.jd);
    const now = new Date();
    const dateStr = now.toISOString().split('T')[0];

    if (tab === 'jewelry') {
      const w = parseFloat(weight);
      const price = parseFloat(purchasePrice);
      if (!w || !price || !name.trim()) return;

      addGoldItem({
        id: Date.now().toString(),
        name: name.trim(),
        type: 'jewelry',
        karat,
        weight: w,
        purchasePrice: price,
        purchaseDate: dateStr,
        shamsiPurchaseDate: shamsiDate,
      });
    } else if (tab === 'coin') {
      const price = parseFloat(purchasePrice);
      const qty = parseInt(quantity) || 1;
      if (!price) return;

      const coinNames: Record<string, string> = {
        full: 'سکه تمام بهار آزادی',
        half: 'نیم سکه',
        quarter: 'ربع سکه',
        gerami: 'سکه گرمی',
      };

      addCoinItem({
        id: Date.now().toString(),
        name: coinNames[coinType] ?? 'سکه',
        type: coinType,
        quantity: qty,
        purchasePrice: price,
        purchaseDate: dateStr,
        shamsiPurchaseDate: shamsiDate,
      });
    } else if (tab === 'silver') {
      const w = parseFloat(weight);
      const price = parseFloat(purchasePrice);
      if (!w || !price || !name.trim()) return;

      addSilverItem({
        id: Date.now().toString(),
        name: name.trim(),
        weight: w,
        purchasePrice: price,
        purchaseDate: dateStr,
        shamsiPurchaseDate: shamsiDate,
      });
    }

    dismissToRoot();
  }, [tab, name, weight, karat, purchasePrice, coinType, quantity, addGoldItem, addCoinItem, addSilverItem]);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => dismissToRoot()} style={styles.closeBtn}>
            <X color={colors.text} size={24} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>افزودن طلا / نقره / سکه</Text>
          <TouchableOpacity onPress={handleSave} style={styles.saveBtn}>
            <Check color={colors.background} size={20} />
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <View style={styles.tabRow}>
            <TouchableOpacity
              style={[styles.tab, tab === 'jewelry' && styles.tabActive]}
              onPress={() => setTab('jewelry')}
            >
              <Text style={[styles.tabText, tab === 'jewelry' && styles.tabTextActive]}>طلا</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tab, tab === 'silver' && styles.tabActiveSilver]}
              onPress={() => setTab('silver')}
            >
              <Text style={[styles.tabText, tab === 'silver' && styles.tabTextActiveSilver]}>نقره</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tab, tab === 'coin' && styles.tabActive]}
              onPress={() => setTab('coin')}
            >
              <Text style={[styles.tabText, tab === 'coin' && styles.tabTextActive]}>سکه</Text>
            </TouchableOpacity>
          </View>

          {tab === 'jewelry' && (
            <>
              <Text style={styles.label}>نام</Text>
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={setName}
                placeholder="مثال: دستبند طلا"
                placeholderTextColor={colors.textMuted}
                textAlign="right"
              />

              <Text style={styles.label}>عیار</Text>
              <View style={styles.karatRow}>
                {([18, 21, 22, 24] as const).map(k => (
                  <TouchableOpacity
                    key={k}
                    style={[styles.karatBtn, karat === k && styles.karatBtnActive]}
                    onPress={() => setKarat(k)}
                  >
                    <Text style={[styles.karatText, karat === k && styles.karatTextActive]}>{k}K</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>وزن (گرم)</Text>
              <TextInput
                style={styles.input}
                value={weight}
                onChangeText={setWeight}
                keyboardType="decimal-pad"
                placeholder="مثال: 10"
                placeholderTextColor={colors.textMuted}
              />
            </>
          )}

          {tab === 'silver' && (
            <>
              <Text style={styles.label}>نام</Text>
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={setName}
                placeholder="مثال: زنجیر نقره"
                placeholderTextColor={colors.textMuted}
                textAlign="right"
              />

              <Text style={styles.label}>وزن (گرم)</Text>
              <TextInput
                style={styles.input}
                value={weight}
                onChangeText={setWeight}
                keyboardType="decimal-pad"
                placeholder="مثال: 50"
                placeholderTextColor={colors.textMuted}
              />
            </>
          )}

          {tab === 'coin' && (
            <>
              <Text style={styles.label}>نوع سکه</Text>
              <View style={styles.coinTypeRow}>
                {([{ key: 'full' as const, label: 'تمام' }, { key: 'half' as const, label: 'نیم' }, { key: 'quarter' as const, label: 'ربع' }, { key: 'gerami' as const, label: 'گرمی' }]).map(ct => (
                  <TouchableOpacity
                    key={ct.key}
                    style={[styles.coinTypeBtn, coinType === ct.key && styles.coinTypeBtnActive]}
                    onPress={() => setCoinType(ct.key)}
                  >
                    <Text style={[styles.coinTypeText, coinType === ct.key && styles.coinTypeTextActive]}>
                      {ct.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>تعداد</Text>
              <TextInput
                style={styles.input}
                value={quantity}
                onChangeText={setQuantity}
                keyboardType="number-pad"
                placeholder="1"
                placeholderTextColor={colors.textMuted}
              />
            </>
          )}

          <Text style={styles.label}>قیمت خرید (تومان)</Text>
          <TextInput
            style={styles.input}
            value={purchasePrice}
            onChangeText={setPurchasePrice}
            keyboardType="decimal-pad"
            placeholder="مثال: 50000000"
            placeholderTextColor={colors.textMuted}
          />

          <View style={{ height: 50 }} />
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
  saveBtn: {
    backgroundColor: colors.gold,
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    padding: spacing.lg,
  },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: 4,
    marginBottom: spacing.xl,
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
  tabActiveSilver: {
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
  tabTextActiveSilver: {
    color: '#C0C0C0',
  },
  label: {
    fontSize: fontSize.md,
    fontWeight: '600' as const,
    color: colors.textSecondary,
    textAlign: 'right',
    marginBottom: spacing.sm,
    marginTop: spacing.md,
  },
  input: {
    backgroundColor: colors.inputBg,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    color: colors.text,
    fontSize: fontSize.lg,
    borderWidth: 1,
    borderColor: colors.border,
    textAlign: 'right',
  },
  karatRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  karatBtn: {
    flex: 1,
    paddingVertical: spacing.md,
    alignItems: 'center',
    borderRadius: borderRadius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  karatBtnActive: {
    backgroundColor: colors.gold + '20',
    borderColor: colors.gold,
  },
  karatText: {
    fontSize: fontSize.md,
    color: colors.textMuted,
    fontWeight: '600' as const,
  },
  karatTextActive: {
    color: colors.gold,
  },
  coinTypeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  coinTypeBtn: {
    flex: 1,
    paddingVertical: spacing.md,
    alignItems: 'center',
    borderRadius: borderRadius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  coinTypeBtnActive: {
    backgroundColor: colors.gold + '20',
    borderColor: colors.gold,
  },
  coinTypeText: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
    fontWeight: '600' as const,
  },
  coinTypeTextActive: {
    color: colors.gold,
  },
});


// NoHistoryGuard: a direct mount (deep link, notification, Expo Go relaunch)
// has no history — go to the dashboard immediately instead of dead-ending.
// X itself never uses RESET or replace: with history present it always
// dismisses back to where the user came from (dismissToRoot / router.back).
export default function AddGoldScreenGuarded() {
  // State-based direct-mount guard: the imperative router is unavailable
  // during the first render (router.canGoBack() would throw on a cold launch
  // at this screen), so the decision reads the root navigation state instead.
  const isInitialRoute = useIsInitialRoute('add-gold');
  if (isInitialRoute) return <Redirect href="/" />;
  return <AddGoldScreen />;
}
