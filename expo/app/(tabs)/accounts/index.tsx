import React, { useState, useCallback, useMemo } from 'react';
import { dismissToRoot } from "@/lib/navigation";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Modal,
  Platform, KeyboardAvoidingView, Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import {
  ArrowRight, Plus, Wallet, Pencil, Trash2, ArrowDownLeft, ArrowUpRight,
  ArrowLeftRight, Check, Landmark,
} from 'lucide-react-native';
import { useApp } from '@/providers/AppProvider';
import { colors, spacing, borderRadius, fontSize } from '@/constants/theme';
import { formatNumber } from '@/utils/formatters';
import { toPersianDigits, getShamsiToday, shamsiToGregorian } from '@/utils/jalali';
import type { Account } from '@/types';

/** Persian-digit toman amount, e.g. «۲۴۷,۰۰۰,۰۰۰ تومان». */
const fmtToman = (n: number): string => `${toPersianDigits(formatNumber(n))} تومان`;

/** Normalizes Persian/Arabic digits to Latin so pasted dates parse. */
function normalizeDigits(s: string): string {
  return s
    .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

/** Parses «1405/07/22» (lenient about separators/digits) into Gregorian YYYY-MM-DD. */
function parseShamsiInput(input: string): string | null {
  const m = normalizeDigits(input).trim().match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (!m) return null;
  const jy = Number(m[1]);
  const jm = Number(m[2]);
  const jd = Number(m[3]);
  if (jy < 1300 || jy > 1500 || jm < 1 || jm > 12 || jd < 1 || jd > 31) return null;
  const g = shamsiToGregorian(jy, jm, jd);
  return `${g.gy}-${String(g.gm).padStart(2, '0')}-${String(g.gd).padStart(2, '0')}`;
}

export default function AccountsScreen() {
  const insets = useSafeAreaInsets();
  const {
    accounts, transfers, addAccount, renameAccount, deleteAccount, transferMoney,
  } = useApp();

  const [fromId, setFromId] = useState<string | null>(null);
  const [toId, setToId] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  // Add-account modal
  const [addModal, setAddModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newBalance, setNewBalance] = useState('');

  // Rename modal
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  // Per-account expanded transfer history
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Account picker modal (from/to)
  const [pickerTarget, setPickerTarget] = useState<'from' | 'to' | null>(null);

  const todayShamsi = getShamsiToday();
  const [dateInput, setDateInput] = useState(
    `${todayShamsi.jy}/${String(todayShamsi.jm).padStart(2, '0')}/${String(todayShamsi.jd).padStart(2, '0')}`
  );

  const totalBalance = useMemo(() => accounts.reduce((s, a) => s + a.balance, 0), [accounts]);

  const accountName = useCallback((id: string) =>
    accounts.find(a => a.id === id)?.name ?? 'حساب حذف‌شده', [accounts]);

  /** Transfer history of ONE account (in or out), newest first. */
  const historyOf = useCallback((accountId: string) =>
    transfers
      .filter(t => t.fromAccountId === accountId || t.toAccountId === accountId)
      .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt ?? '').localeCompare(a.createdAt ?? '')),
    [transfers]);

  const pickerList = useMemo(() => {
    if (!pickerTarget) return [];
    return accounts.filter(a => (pickerTarget === 'from' ? a.id !== toId : a.id !== fromId));
  }, [pickerTarget, accounts, fromId, toId]);

  const openPicker = useCallback((target: 'from' | 'to') => {
    if (accounts.length < 2) {
      Alert.alert('انتقال', 'برای انتقال به حداقل دو حساب نیاز دارید.');
      return;
    }
    setPickerTarget(target);
  }, [accounts]);

  const fromAccount = accounts.find(a => a.id === fromId);
  const parsedAmount = parseFloat(amount);
  const canTransfer = !!fromId && !!toId && parsedAmount > 0 && !!fromAccount && fromAccount.balance >= parsedAmount;

  const handleTransfer = useCallback(async () => {
    if (!fromId || !toId) {
      Alert.alert('انتقال ناقص', 'حساب مبدأ و مقصد را انتخاب کنید.');
      return;
    }
    if (fromId === toId) {
      Alert.alert('انتقال نامعتبر', 'حساب مبدأ و مقصد باید متفاوت باشند.');
      return;
    }
    if (!(parsedAmount > 0)) {
      Alert.alert('مبلغ نامعتبر', 'مبلغ باید بزرگ‌تر از صفر باشد.');
      return;
    }
    const date = parseShamsiInput(dateInput);
    if (!date) {
      Alert.alert('تاریخ نامعتبر', 'تاریخ را به شکل ۱۴۰۵/۰۷/۲۲ وارد کنید.');
      return;
    }
    if (!fromAccount || fromAccount.balance < parsedAmount) {
      Alert.alert('موجودی ناکافی', 'موجودی حساب مبدأ برای این انتقال کافی نیست.');
      return;
    }

    setSaving(true);
    const res = await transferMoney({
      fromAccountId: fromId,
      toAccountId: toId,
      amount: parsedAmount,
      date,
      shamsiDate: dateInput.trim(),
      note,
    });
    setSaving(false);

    if (!res.ok) {
      Alert.alert('خطا', res.error ?? 'انتقال انجام نشد.');
      return;
    }
    if (Platform.OS !== 'web') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    if (res.warning) {
      Alert.alert('انتقال ثبت شد', `${res.warning}\nبه‌محض اتصال به اینترنت همگام می‌شود.`);
    }
    setAmount('');
    setNote('');
  }, [fromId, toId, parsedAmount, dateInput, fromAccount, note, transferMoney]);

  const handleAddAccount = useCallback(() => {
    if (!newName.trim()) {
      Alert.alert('نام نامعتبر', 'نام حساب را وارد کنید.');
      return;
    }
    const balance = parseFloat(normalizeDigits(newBalance).replace(/,/g, '')) || 0;
    addAccount(newName, balance);
    if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setAddModal(false);
    setNewName('');
    setNewBalance('');
  }, [newName, newBalance, addAccount]);

  const handleRename = useCallback(() => {
    if (renameId && renameValue.trim()) {
      renameAccount(renameId, renameValue);
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    setRenameId(null);
    setRenameValue('');
  }, [renameId, renameValue, renameAccount]);

  /** Destructive rule: confirmation dialog + only balance-0 accounts. */
  const confirmDeleteAccount = useCallback((account: Account) => {
    if (account.balance !== 0) {
      Alert.alert('حذف ممکن نیست', `برای حذف، موجودی «${account.name}» باید صفر باشد.`);
      return;
    }
    Alert.alert('حذف حساب', `آیا از حذف «${account.name}» مطمئنید؟ این عمل قابل بازگشت نیست.`, [{ text: 'انصراف', style: 'cancel' }, {
        text: 'حذف', style: 'destructive', onPress: () => {
          deleteAccount(account.id);
          if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        }, }]);
  }, [deleteAccount]);

  const renderPickerRow = (account: Account) => (
    <TouchableOpacity
      key={account.id}
      style={styles.pickerRow}
      onPress={() => {
        if (pickerTarget === 'from') setFromId(account.id);
        else setToId(account.id);
        setPickerTarget(null);
        if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }}
    >
      <Text style={styles.pickerRowBalance}>{fmtToman(account.balance)}</Text>
      <Text style={styles.pickerRowName}>{account.name}</Text>
      <Landmark color={colors.gold} size={20} />
    </TouchableOpacity>
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => setAddModal(true)} style={styles.headerBtn}>
            <Plus color={colors.gold} size={22} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>حساب‌های بانکی</Text>
          {/* Back (RTL): history back when there is one, else the dashboard tab. */}
          <TouchableOpacity onPress={() => dismissToRoot()} style={styles.headerBtn}>
            <ArrowRight color={colors.text} size={24} />
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          {/* Total */}
          <LinearGradient
            colors={['#2a2040', '#1a1a2e']}
            style={styles.totalCard}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <Text style={styles.totalLabel}>مجموع موجودی حساب‌ها</Text>
            <Text style={styles.totalAmount}>{fmtToman(totalBalance)}</Text>
          </LinearGradient>

          {/* Transfer between accounts */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <ArrowLeftRight color={colors.gold} size={18} />
              <Text style={styles.sectionTitle}>انتقال بین حساب‌ها</Text>
            </View>

            <Text style={styles.fieldLabel}>از حساب</Text>
            <TouchableOpacity style={styles.selectField} onPress={() => openPicker('from')}>
              <Text style={[styles.selectText, !fromAccount && styles.selectPlaceholder]}>
                {fromAccount ? `${fromAccount.name} — ${fmtToman(fromAccount.balance)}` : 'انتخاب حساب مبدأ'}
              </Text>
            </TouchableOpacity>

            <Text style={styles.fieldLabel}>به حساب</Text>
            <TouchableOpacity style={styles.selectField} onPress={() => openPicker('to')}>
              <Text style={[styles.selectText, !accounts.find(a => a.id === toId) && styles.selectPlaceholder]}>
                {accounts.find(a => a.id === toId)
                  ? `${accountName(toId!)} — ${fmtToman(accounts.find(a => a.id === toId)!.balance)}`
                  : 'انتخاب حساب مقصد'}
              </Text>
            </TouchableOpacity>

            <Text style={styles.fieldLabel}>مبلغ (تومان)</Text>
            <TextInput
              style={styles.input}
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
              placeholder="مثال: 100000000"
              placeholderTextColor={colors.textMuted}
            />
            {parsedAmount > 0 && (
              <Text style={styles.amountPreview}>{fmtToman(parsedAmount)}</Text>
            )}

            <Text style={styles.fieldLabel}>تاریخ</Text>
            <TextInput
              style={styles.input}
              value={dateInput}
              onChangeText={setDateInput}
              keyboardType="number-pad"
              placeholder="۱۴۰۵/۰۷/۲۲"
              placeholderTextColor={colors.textMuted}
            />

            <Text style={styles.fieldLabel}>یادداشت (اختیاری)</Text>
            <TextInput
              style={styles.input}
              value={note}
              onChangeText={setNote}
              placeholder="مثال: انتقال به حساب جاری"
              placeholderTextColor={colors.textMuted}
              textAlign="right"
            />

            <TouchableOpacity
              style={[styles.transferBtn, (!canTransfer || saving) && styles.transferBtnDisabled]}
              disabled={!canTransfer || saving}
              onPress={handleTransfer}
            >
              <Text style={styles.transferBtnText}>{saving ? 'در حال ثبت…' : 'ثبت انتقال'}</Text>
            </TouchableOpacity>
          </View>

          {/* Accounts list */}
          {accounts.length === 0 ? (
            <View style={styles.emptyState}>
              <Wallet color={colors.textMuted} size={48} />
              <Text style={styles.emptyText}>حسابی ثبت نشده</Text>
              <TouchableOpacity style={styles.emptyBtn} onPress={() => setAddModal(true)}>
                <Text style={styles.emptyBtnText}>افزودن حساب</Text>
              </TouchableOpacity>
            </View>
          ) : (
            accounts.map(account => {
              const expanded = expandedId === account.id;
              const history = expanded ? historyOf(account.id) : [];
              return (
                <View key={account.id} style={styles.accountCard}>
                  <TouchableOpacity
                    style={styles.accountRow}
                    onPress={() => setExpandedId(expanded ? null : account.id)}
                  >
                    <View style={styles.accountActions}>
                      <TouchableOpacity
                        style={styles.actionBtn}
                        onPress={() => {
                          setRenameId(account.id);
                          setRenameValue(account.name);
                        }}
                      >
                        <Pencil color={colors.textSecondary} size={16} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.actionBtn}
                        onPress={() => confirmDeleteAccount(account)}
                      >
                        <Trash2 color={account.balance === 0 ? colors.loss : colors.textMuted} size={16} />
                      </TouchableOpacity>
                    </View>
                    <View style={styles.accountInfo}>
                      <Text style={styles.accountBalance}>{fmtToman(account.balance)}</Text>
                      <Text style={styles.accountName}>{account.name}</Text>
                    </View>
                    <View style={styles.accountIcon}>
                      <Landmark color={colors.gold} size={20} />
                    </View>
                  </TouchableOpacity>

                  {expanded && (
                    <View style={styles.historyBox}>
                      <Text style={styles.historyTitle}>تاریخچه انتقال‌ها</Text>
                      {history.length === 0 ? (
                        <Text style={styles.historyEmpty}>انتقالی ثبت نشده</Text>
                      ) : (
                        history.map(t => {
                          const incoming = t.toAccountId === account.id;
                          const other = incoming ? accountName(t.fromAccountId) : accountName(t.toAccountId);
                          return (
                            <View key={t.id} style={styles.historyRow}>
                              <Text style={[styles.historyAmount, { color: incoming ? colors.profit : colors.loss }]}>
                                {incoming ? '+' : '−'}{toPersianDigits(formatNumber(t.amount))}
                              </Text>
                              <View style={styles.historyMeta}>
                                <Text style={styles.historyDate}>
                                  {toPersianDigits(t.shamsiDate || t.date)}
                                  {t.note ? ` — ${t.note}` : ''}
                                </Text>
                                <View style={styles.historyDirection}>
                                  {incoming
                                    ? <ArrowDownLeft color={colors.profit} size={12} />
                                    : <ArrowUpRight color={colors.loss} size={12} />}
                                  <Text style={styles.historyDirectionText}>
                                    {incoming ? `از ${other}` : `به ${other}`}
                                  </Text>
                                </View>
                              </View>
                            </View>
                          );
                        })
                      )}
                    </View>
                  )}
                </View>
              );
            })
          )}

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Account picker */}
      <Modal visible={pickerTarget !== null} transparent animationType="fade" onRequestClose={() => setPickerTarget(null)}>
        <View style={styles.modalBackdrop}>
          <TouchableOpacity style={StyleSheet.absoluteFill} onPress={() => setPickerTarget(null)} />
          <View style={styles.pickerSheet}>
            <Text style={styles.pickerTitle}>
              {pickerTarget === 'from' ? 'انتخاب حساب مبدأ' : 'انتخاب حساب مقصد'}
            </Text>
            <ScrollView style={{ maxHeight: 360 }}>
              {pickerList.map(renderPickerRow)}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Add account */}
      <Modal visible={addModal} transparent animationType="fade" onRequestClose={() => setAddModal(false)}>
        <View style={styles.modalBackdrop}>
          <TouchableOpacity style={StyleSheet.absoluteFill} onPress={() => setAddModal(false)} />
          <View style={styles.formSheet}>
            <Text style={styles.pickerTitle}>افزودن حساب</Text>
            <Text style={styles.fieldLabel}>نام حساب</Text>
            <TextInput
              style={styles.input}
              value={newName}
              onChangeText={setNewName}
              placeholder="مثال: بلو بانک"
              placeholderTextColor={colors.textMuted}
              textAlign="right"
            />
            <Text style={styles.fieldLabel}>موجودی اولیه (تومان)</Text>
            <TextInput
              style={styles.input}
              value={newBalance}
              onChangeText={setNewBalance}
              keyboardType="decimal-pad"
              placeholder="مثال: 0"
              placeholderTextColor={colors.textMuted}
            />
            <TouchableOpacity style={styles.transferBtn} onPress={handleAddAccount}>
              <Text style={styles.transferBtnText}>افزودن</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Rename account */}
      <Modal visible={renameId !== null} transparent animationType="fade" onRequestClose={() => setRenameId(null)}>
        <View style={styles.modalBackdrop}>
          <TouchableOpacity style={StyleSheet.absoluteFill} onPress={() => setRenameId(null)} />
          <View style={styles.formSheet}>
            <Text style={styles.pickerTitle}>تغییر نام حساب</Text>
            <TextInput
              style={styles.input}
              value={renameValue}
              onChangeText={setRenameValue}
              textAlign="right"
            />
            <TouchableOpacity style={styles.transferBtn} onPress={handleRename}>
              <View style={styles.btnWithIcon}>
                <Check color={colors.background} size={18} />
                <Text style={styles.transferBtnText}>ذخیره</Text>
              </View>
            </TouchableOpacity>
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
  headerBtn: {
    padding: spacing.sm,
  },
  scrollContent: {
    padding: spacing.lg,
  },
  totalCard: {
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  totalLabel: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  totalAmount: {
    fontSize: fontSize.xxxl,
    fontWeight: '800' as const,
    color: colors.gold,
  },
  sectionCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  sectionTitle: {
    fontSize: fontSize.lg,
    fontWeight: '700' as const,
    color: colors.text,
  },
  fieldLabel: {
    fontSize: fontSize.md,
    fontWeight: '600' as const,
    color: colors.textSecondary,
    textAlign: 'right',
    marginBottom: spacing.sm,
    marginTop: spacing.md,
  },
  selectField: {
    backgroundColor: colors.inputBg,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  selectText: {
    fontSize: fontSize.lg,
    color: colors.text,
    textAlign: 'right',
  },
  selectPlaceholder: {
    color: colors.textMuted,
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
  amountPreview: {
    fontSize: fontSize.sm,
    color: colors.gold,
    textAlign: 'center',
    marginTop: 4,
  },
  transferBtn: {
    backgroundColor: colors.gold,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.lg,
    alignItems: 'center',
    marginTop: spacing.xl,
  },
  transferBtnDisabled: {
    opacity: 0.4,
  },
  transferBtnText: {
    fontSize: fontSize.lg,
    fontWeight: '700' as const,
    color: colors.background,
  },
  btnWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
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
    backgroundColor: colors.gold,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.full,
  },
  emptyBtnText: {
    color: colors.background,
    fontWeight: '700' as const,
  },
  accountCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
    overflow: 'hidden',
  },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
  },
  accountIcon: {
    width: 44,
    height: 44,
    borderRadius: borderRadius.md,
    backgroundColor: colors.gold + '15',
    justifyContent: 'center',
    alignItems: 'center',
  },
  accountInfo: {
    flex: 1,
    alignItems: 'flex-end',
  },
  accountName: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    marginBottom: 2,
  },
  accountBalance: {
    fontSize: fontSize.xl,
    fontWeight: '700' as const,
    color: colors.text,
  },
  accountActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  actionBtn: {
    padding: spacing.sm,
  },
  historyBox: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    padding: spacing.lg,
    backgroundColor: colors.inputBg,
  },
  historyTitle: {
    fontSize: fontSize.md,
    fontWeight: '700' as const,
    color: colors.textSecondary,
    textAlign: 'right',
    marginBottom: spacing.md,
  },
  historyEmpty: {
    fontSize: fontSize.md,
    color: colors.textMuted,
    textAlign: 'right',
  },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  historyAmount: {
    fontSize: fontSize.lg,
    fontWeight: '700' as const,
  },
  historyMeta: {
    alignItems: 'flex-end',
    gap: 2,
  },
  historyDate: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  historyDirection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  historyDirectionText: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    padding: spacing.xl,
  },
  pickerSheet: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
  },
  pickerTitle: {
    fontSize: fontSize.xl,
    fontWeight: '700' as const,
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.md,
  },
  pickerRowName: {
    flex: 1,
    fontSize: fontSize.lg,
    color: colors.text,
    textAlign: 'right',
  },
  pickerRowBalance: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
  },
  formSheet: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
  },
});
