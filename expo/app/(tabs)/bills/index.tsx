import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Animated,
  Alert, Modal, TextInput, Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import {
  Plus, Check, Clock, AlertTriangle, CreditCard, Zap, Flame, Droplets,
  Phone, Wifi, Shield, Home, CircleDot, Trash2, X, PlusCircle, MinusCircle, Wallet,
} from 'lucide-react-native';
import { useApp } from '@/providers/AppProvider';
import { colors, spacing, borderRadius, fontSize } from '@/constants/theme';
import { formatNumber, abbreviateNumber } from '@/utils/formatters';
import { getShamsiToday, toPersianDigits } from '@/utils/jalali';

type BillsTab = 'installments' | 'bills' | 'subscriptions' | 'debts' | 'savings';

const billIconMap: Record<string, React.ComponentType<{ color: string; size: number }>> = {
  electricity: Zap,
  gas: Flame,
  water: Droplets,
  phone: Phone,
  internet: Wifi,
  insurance: Shield,
  rent: Home,
  custom: CircleDot,
};

export default function BillsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const {
    installments, updateInstallment, deleteInstallment,
    bills, toggleBillPaid, deleteBill,
    subscriptions, toggleSubscription, deleteSubscription,
    debts, updateDebt, deleteDebt,
    savingsGoals, updateSavingsGoal, deleteSavingsGoal,
    showGregorian,
  } = useApp();

  const [activeTab, setActiveTab] = useState<BillsTab>('installments');
  const fadeAnim = useRef(new Animated.Value(0)).current;

  const [debtPayModal, setDebtPayModal] = useState(false);
  const [payingDebtId, setPayingDebtId] = useState('');
  const [payAmount, setPayAmount] = useState('');

  const [savingsAddModal, setSavingsAddModal] = useState(false);
  const [savingsGoalId, setSavingsGoalId] = useState('');
  const [savingsAmount, setSavingsAmount] = useState('');

  useEffect(() => {
    const anim = Animated.timing(fadeAnim, { toValue: 1, duration: 500, useNativeDriver: true });
    anim.start();
  }, [fadeAnim]);

  const totalMonthlyInstallments = useMemo(() =>
    installments.reduce((sum, i) => sum + i.monthlyPayment, 0),
    [installments]
  );

  const totalMonthlySubscriptions = useMemo(() =>
    subscriptions.filter(s => s.isActive).reduce((sum, s) => sum + s.amount, 0),
    [subscriptions]
  );

  const totalOwed = useMemo(() =>
    debts.filter(d => d.type === 'owed' && !d.isSettled).reduce((s, d) => s + (d.amount - d.paidAmount), 0),
    [debts]
  );

  const totalReceivable = useMemo(() =>
    debts.filter(d => d.type === 'receivable' && !d.isSettled).reduce((s, d) => s + (d.amount - d.paidAmount), 0),
    [debts]
  );

  const tabs: { key: BillsTab; label: string }[] = [
    { key: 'installments', label: 'اقساط' },
    { key: 'bills', label: 'قبوض' },
    { key: 'subscriptions', label: 'اشتراک' },
    { key: 'debts', label: 'بدهی' },
    { key: 'savings', label: 'پس‌انداز' },
  ];

  const handleAddPress = useCallback(() => {
    if (activeTab === 'installments') router.push('/add-installment');
    else if (activeTab === 'bills') router.push('/add-bill');
    else if (activeTab === 'subscriptions') router.push('/add-subscription');
    else if (activeTab === 'debts') router.push('/add-debt');
    else if (activeTab === 'savings') router.push('/add-savings-goal');
  }, [activeTab, router]);

  const confirmDelete = useCallback((title: string, onConfirm: () => void) => {
    Alert.alert('حذف', `آیا از حذف "${title}" مطمئنید؟`, [
      { text: 'خیر', style: 'cancel' },
      {
        text: 'بله', style: 'destructive', onPress: () => {
          onConfirm();
          if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        }
      },
    ]);
  }, []);

  const handlePayInstallment = useCallback((id: string, paid: number, total: number) => {
    if (paid < total) {
      updateInstallment(id, { paidInstallments: paid + 1 });
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }, [updateInstallment]);

  const openDebtPayModal = useCallback((debtId: string) => {
    setPayingDebtId(debtId);
    setPayAmount('');
    setDebtPayModal(true);
  }, []);

  const handleDebtPayment = useCallback(() => {
    const amount = parseFloat(payAmount);
    if (!amount || amount <= 0) {
      Alert.alert('خطا', 'مبلغ معتبر وارد کنید');
      return;
    }
    const debt = debts.find(d => d.id === payingDebtId);
    if (!debt) return;

    const newPaid = Math.min(debt.paidAmount + amount, debt.amount);
    const isSettled = newPaid >= debt.amount;
    updateDebt(payingDebtId, { paidAmount: newPaid, isSettled });
    if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setDebtPayModal(false);
  }, [payAmount, payingDebtId, debts, updateDebt]);

  const openSavingsAddModal = useCallback((goalId: string) => {
    setSavingsGoalId(goalId);
    setSavingsAmount('');
    setSavingsAddModal(true);
  }, []);

  const [savingsMode, setSavingsMode] = useState<'deposit' | 'withdraw'>('deposit');

  const handleSavingsDeposit = useCallback(() => {
    const amount = parseFloat(savingsAmount);
    if (!amount || amount <= 0) {
      Alert.alert('خطا', 'مبلغ معتبر وارد کنید');
      return;
    }
    const goal = savingsGoals.find(g => g.id === savingsGoalId);
    if (!goal) return;

    let newAmount: number;
    if (savingsMode === 'deposit') {
      newAmount = Math.min(goal.currentAmount + amount, goal.targetAmount);
    } else {
      newAmount = Math.max(goal.currentAmount - amount, 0);
    }
    updateSavingsGoal(savingsGoalId, { currentAmount: newAmount });
    if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setSavingsAddModal(false);
  }, [savingsAmount, savingsGoalId, savingsGoals, updateSavingsGoal, savingsMode]);

  const handleSettleDebt = useCallback((id: string, personName: string) => {
    Alert.alert('تسویه', `آیا بدهی "${personName}" تسویه شده؟`, [
      { text: 'خیر', style: 'cancel' },
      {
        text: 'بله', onPress: () => {
          const debt = debts.find(d => d.id === id);
          if (debt) updateDebt(id, { paidAmount: debt.amount, isSettled: true });
          if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
      },
    ]);
  }, [debts, updateDebt]);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <Animated.View style={[styles.inner, { opacity: fadeAnim }]}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.addButton} onPress={handleAddPress}>
            <Plus color={colors.background} size={20} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.addButton, { backgroundColor: colors.gold + '25' }]}
            onPress={() => router.push('/accounts')}
          >
            <Wallet color={colors.gold} size={20} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>اقساط و یادآوری</Text>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabScrollContainer} contentContainerStyle={styles.tabScroll}>
          {tabs.map(tab => (
            <TouchableOpacity
              key={tab.key}
              style={[styles.tabChip, activeTab === tab.key && styles.tabChipActive]}
              onPress={() => setActiveTab(tab.key)}
            >
              <Text style={[styles.tabChipText, activeTab === tab.key && styles.tabChipTextActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          {activeTab === 'installments' && (
            <>
              <LinearGradient
                colors={['#2a2040', '#1a1a2e']}
                style={styles.summaryCard}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              >
                <Text style={styles.summaryLabel}>مجموع اقساط ماهانه</Text>
                <Text style={styles.summaryAmount}>{formatNumber(totalMonthlyInstallments)}</Text>
                <Text style={styles.summaryCurrency}>تومان</Text>
              </LinearGradient>

              {installments.length === 0 ? (
                <View style={styles.emptyState}>
                  <CreditCard color={colors.textMuted} size={48} />
                  <Text style={styles.emptyText}>قسطی ثبت نشده</Text>
                  <TouchableOpacity style={styles.emptyBtn} onPress={() => router.push('/add-installment')}>
                    <Text style={styles.emptyBtnText}>افزودن قسط</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                installments.map(inst => {
                  const progress = (inst.paidInstallments / inst.totalInstallments) * 100;
                  const remaining = inst.totalInstallments - inst.paidInstallments;
                  // Exact remaining = total loan amount − amount actually paid so far
                  const remainingAmount = Math.max(inst.totalAmount - inst.paidInstallments * inst.monthlyPayment, 0);
                  const todayShamsi = getShamsiToday();
                  const dueJm = inst.dueDay >= todayShamsi.jd ? todayShamsi.jm : (todayShamsi.jm === 12 ? 1 : todayShamsi.jm + 1);
                  const dueJy = inst.dueDay >= todayShamsi.jd ? todayShamsi.jy : (todayShamsi.jm === 12 ? todayShamsi.jy + 1 : todayShamsi.jy);
                  const dueDateLabel = toPersianDigits(`${dueJy}/${String(dueJm).padStart(2, '0')}/${String(inst.dueDay).padStart(2, '0')}`);
                  return (
                    <View key={inst.id} style={styles.installmentCard}>
                      <View style={styles.installmentHeader}>
                        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                          <TouchableOpacity onPress={() => confirmDelete(inst.lenderName, () => deleteInstallment(inst.id))}>
                            <Trash2 color={colors.loss} size={16} />
                          </TouchableOpacity>
                          <View style={styles.dueBadge}>
                            <Text style={styles.dueBadgeText}>سررسید: {dueDateLabel}</Text>
                          </View>
                        </View>
                        <Text style={styles.installmentName}>{inst.lenderName}</Text>
                      </View>

                      <View style={styles.progressContainer}>
                        <View style={styles.progressBarBg}>
                          <LinearGradient
                            colors={[colors.gold, colors.goldDark]}
                            style={[styles.progressBarFill, { width: `${progress}%` as `${number}%` }]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                          />
                        </View>
                        <Text style={styles.progressText}>
                          {inst.paidInstallments} از {inst.totalInstallments} قسط
                        </Text>
                      </View>

                      <View style={styles.installmentDetails}>
                        <View style={styles.detailItem}>
                          <Text style={styles.detailValue}>{formatNumber(inst.monthlyPayment)}</Text>
                          <Text style={styles.detailLabel}>مبلغ قسط</Text>
                        </View>
                        <View style={styles.detailItem}>
                          <Text style={styles.detailValue}>{remaining}</Text>
                          <Text style={styles.detailLabel}>باقی‌مانده</Text>
                        </View>
                        <View style={styles.detailItem}>
                          <Text style={styles.detailValue}>{formatNumber(remainingAmount)}</Text>
                          <Text style={styles.detailLabel}>مبلغ باقی</Text>
                        </View>
                      </View>

                      {remaining > 0 && (
                        <TouchableOpacity
                          style={styles.payButton}
                          onPress={() => handlePayInstallment(inst.id, inst.paidInstallments, inst.totalInstallments)}
                        >
                          <Check color={colors.profit} size={16} />
                          <Text style={styles.payButtonText}>پرداخت قسط بعدی</Text>
                        </TouchableOpacity>
                      )}
                      {remaining === 0 && (
                        <View style={styles.completedBadge}>
                          <Check color={colors.profit} size={16} />
                          <Text style={styles.completedText}>تسویه شده</Text>
                        </View>
                      )}
                    </View>
                  );
                })
              )}
            </>
          )}

          {activeTab === 'bills' && (
            <>
              {bills.length === 0 ? (
                <View style={styles.emptyState}>
                  <Zap color={colors.textMuted} size={48} />
                  <Text style={styles.emptyText}>قبضی ثبت نشده</Text>
                  <TouchableOpacity style={styles.emptyBtn} onPress={() => router.push('/add-bill')}>
                    <Text style={styles.emptyBtnText}>افزودن قبض</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                bills.map(bill => {
                  const BillIcon = billIconMap[bill.type] || CircleDot;
                  return (
                    <View key={bill.id} style={[styles.billCard, bill.isPaid && styles.billCardPaid]}>
                      <TouchableOpacity
                        style={[styles.billCheckbox, bill.isPaid && styles.billCheckboxChecked]}
                        onPress={() => toggleBillPaid(bill.id)}
                      >
                        {bill.isPaid && <Check color="#fff" size={14} />}
                      </TouchableOpacity>
                      <View style={styles.billContent}>
                        <View style={styles.billRight}>
                          <Text style={[styles.billAmount, bill.isPaid && styles.billAmountPaid]}>
                            {formatNumber(bill.amount)} تومان
                          </Text>
                          <Text style={styles.billDue}>سررسید: {bill.shamsiDueDate}{showGregorian && bill.dueDate ? ` (${bill.dueDate})` : ''}</Text>
                        </View>
                        <View style={styles.billInfo}>
                          <Text style={[styles.billName, bill.isPaid && styles.billNamePaid]}>{bill.name}</Text>
                          {bill.isPaid ? (
                            <View style={styles.paidBadge}>
                              <Text style={styles.paidBadgeText}>پرداخت شده</Text>
                            </View>
                          ) : (
                            <View style={styles.unpaidBadge}>
                              <Clock color={colors.orange} size={12} />
                              <Text style={styles.unpaidBadgeText}>در انتظار</Text>
                            </View>
                          )}
                        </View>
                        <View style={[styles.billIcon, { backgroundColor: (bill.isPaid ? colors.profit : colors.orange) + '15' }]}>
                          <BillIcon color={bill.isPaid ? colors.profit : colors.orange} size={20} />
                        </View>
                      </View>
                      <TouchableOpacity
                        style={styles.deleteSmallBtn}
                        onPress={() => confirmDelete(bill.name, () => deleteBill(bill.id))}
                      >
                        <Trash2 color={colors.loss} size={14} />
                      </TouchableOpacity>
                    </View>
                  );
                })
              )}
            </>
          )}

          {activeTab === 'subscriptions' && (
            <>
              <View style={styles.subSummary}>
                <Text style={styles.subSummaryLabel}>هزینه ماهانه اشتراک‌ها</Text>
                <Text style={styles.subSummaryAmount}>{formatNumber(totalMonthlySubscriptions)} تومان</Text>
              </View>
              {subscriptions.length === 0 ? (
                <View style={styles.emptyState}>
                  <CircleDot color={colors.textMuted} size={48} />
                  <Text style={styles.emptyText}>اشتراکی ثبت نشده</Text>
                  <TouchableOpacity style={styles.emptyBtn} onPress={() => router.push('/add-subscription')}>
                    <Text style={styles.emptyBtnText}>افزودن اشتراک</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                subscriptions.map(sub => (
                  <View key={sub.id} style={styles.subCard}>
                    <TouchableOpacity
                      style={styles.deleteSmallBtn}
                      onPress={() => confirmDelete(sub.name, () => deleteSubscription(sub.id))}
                    >
                      <Trash2 color={colors.loss} size={14} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.subToggle, { backgroundColor: sub.isActive ? colors.profit + '20' : colors.surface }]}
                      onPress={() => toggleSubscription(sub.id)}
                    >
                      <View style={[styles.subToggleDot, {
                        backgroundColor: sub.isActive ? colors.profit : colors.textMuted,
                        alignSelf: sub.isActive ? 'flex-end' : 'flex-start',
                      }]} />
                    </TouchableOpacity>
                    <View style={styles.subInfo}>
                      <Text style={styles.subAmount}>{formatNumber(sub.amount)} تومان/{sub.billingCycle === 'monthly' ? 'ماهانه' : 'سالانه'}</Text>
                      <Text style={styles.subNext}>تمدید: {sub.shamsiNextPaymentDate}{showGregorian && sub.nextPaymentDate ? ` (${sub.nextPaymentDate})` : ''}</Text>
                    </View>
                    <Text style={styles.subName}>{sub.name}</Text>
                  </View>
                ))
              )}
            </>
          )}

          {activeTab === 'debts' && (
            <>
              <View style={styles.debtSummary}>
                <View style={[styles.debtSummaryItem, { borderColor: colors.loss + '40' }]}>
                  <Text style={styles.debtSummaryLabel}>بدهکاری</Text>
                  <Text style={[styles.debtSummaryAmount, { color: colors.loss }]}>{formatNumber(totalOwed)}</Text>
                </View>
                <View style={[styles.debtSummaryItem, { borderColor: colors.profit + '40' }]}>
                  <Text style={styles.debtSummaryLabel}>طلبکاری</Text>
                  <Text style={[styles.debtSummaryAmount, { color: colors.profit }]}>{formatNumber(totalReceivable)}</Text>
                </View>
              </View>
              {debts.length === 0 ? (
                <View style={styles.emptyState}>
                  <AlertTriangle color={colors.textMuted} size={48} />
                  <Text style={styles.emptyText}>بدهی ثبت نشده</Text>
                  <TouchableOpacity style={styles.emptyBtn} onPress={() => router.push('/add-debt')}>
                    <Text style={styles.emptyBtnText}>ثبت بدهی</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                debts.map(debt => {
                  const remaining = debt.amount - debt.paidAmount;
                  const isOwed = debt.type === 'owed';
                  const progress = (debt.paidAmount / debt.amount) * 100;
                  return (
                    <View key={debt.id} style={[styles.debtCard, debt.isSettled && { opacity: 0.6 }]}>
                      <View style={styles.debtHeader}>
                        <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }}>
                          <TouchableOpacity onPress={() => confirmDelete(debt.personName, () => deleteDebt(debt.id))}>
                            <Trash2 color={colors.loss} size={14} />
                          </TouchableOpacity>
                          <View style={[styles.debtTypeBadge, { backgroundColor: (isOwed ? colors.loss : colors.profit) + '15' }]}>
                            <Text style={[styles.debtTypeText, { color: isOwed ? colors.loss : colors.profit }]}>
                              {isOwed ? 'بدهکارم' : 'طلبکارم'}
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.debtName}>{debt.personName}</Text>
                      </View>

                      <View style={styles.debtProgressBar}>
                        <View style={[styles.debtProgressFill, {
                          width: `${progress}%` as `${number}%`,
                          backgroundColor: isOwed ? colors.loss : colors.profit,
                        }]} />
                      </View>

                      <View style={styles.debtDetails}>
                        <View style={styles.debtDetail}>
                          <Text style={styles.debtDetailValue}>{formatNumber(debt.amount)}</Text>
                          <Text style={styles.debtDetailLabel}>کل مبلغ</Text>
                        </View>
                        <View style={styles.debtDetail}>
                          <Text style={[styles.debtDetailValue, { color: colors.profit }]}>{formatNumber(debt.paidAmount)}</Text>
                          <Text style={styles.debtDetailLabel}>پرداخت شده</Text>
                        </View>
                        <View style={styles.debtDetail}>
                          <Text style={[styles.debtDetailValue, { color: colors.gold }]}>{formatNumber(remaining)}</Text>
                          <Text style={styles.debtDetailLabel}>مانده</Text>
                        </View>
                      </View>

                      {debt.shamsiDueDate && (
                        <Text style={styles.debtDate}>مهلت: {debt.shamsiDueDate}{showGregorian && debt.dueDate ? ` (${debt.dueDate})` : ''}</Text>
                      )}
                      <Text style={styles.debtDate}>تاریخ: {debt.shamsiDate}{showGregorian && debt.date ? ` (${debt.date})` : ''}</Text>

                      {!debt.isSettled && (
                        <View style={styles.debtActions}>
                          <TouchableOpacity
                            style={styles.debtPayBtn}
                            onPress={() => openDebtPayModal(debt.id)}
                          >
                            <MinusCircle color={colors.gold} size={16} />
                            <Text style={styles.debtPayText}>پرداخت جزئی</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={styles.debtSettleBtn}
                            onPress={() => handleSettleDebt(debt.id, debt.personName)}
                          >
                            <Check color={colors.profit} size={16} />
                            <Text style={styles.debtSettleText}>تسویه کامل</Text>
                          </TouchableOpacity>
                        </View>
                      )}
                      {debt.isSettled && (
                        <View style={styles.completedBadge}>
                          <Check color={colors.profit} size={16} />
                          <Text style={styles.completedText}>تسویه شده</Text>
                        </View>
                      )}
                    </View>
                  );
                })
              )}
            </>
          )}

          {activeTab === 'savings' && (
            <>
              {savingsGoals.length === 0 ? (
                <View style={styles.emptyState}>
                  <Shield color={colors.textMuted} size={48} />
                  <Text style={styles.emptyText}>هدفی ثبت نشده</Text>
                  <TouchableOpacity style={styles.emptyBtn} onPress={() => router.push('/add-savings-goal')}>
                    <Text style={styles.emptyBtnText}>ثبت هدف جدید</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                savingsGoals.map(goal => {
                  const percent = Math.min((goal.currentAmount / goal.targetAmount) * 100, 100);
                  const remaining = goal.targetAmount - goal.currentAmount;
                  const isComplete = percent >= 100;
                  return (
                    <View key={goal.id} style={styles.savingsCard}>
                      <View style={styles.savingsHeader}>
                        <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }}>
                          <TouchableOpacity onPress={() => confirmDelete(goal.name, () => deleteSavingsGoal(goal.id))}>
                            <Trash2 color={colors.loss} size={14} />
                          </TouchableOpacity>
                          <Text style={[styles.savingsPercent, isComplete && { color: colors.profit }]}>{percent.toFixed(0)}%</Text>
                        </View>
                        <Text style={styles.savingsName}>{goal.name}</Text>
                      </View>
                      <View style={styles.savingsBarBg}>
                        <LinearGradient
                          colors={isComplete ? [colors.profit, '#00C853'] : [colors.gold, colors.goldDark]}
                          style={[styles.savingsBarFill, { width: `${percent}%` as `${number}%` }]}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 0 }}
                        />
                      </View>
                      <View style={styles.savingsDetails}>
                        <Text style={styles.savingsDetail}>{abbreviateNumber(goal.currentAmount)} از {abbreviateNumber(goal.targetAmount)} تومان</Text>
                        <Text style={styles.savingsDetail}>مانده: {abbreviateNumber(remaining)}</Text>
                      </View>
                      <Text style={styles.savingsDeadline}>مهلت: {goal.shamsiDeadline}{showGregorian && goal.deadline ? ` (${goal.deadline})` : ''}</Text>

                      {!isComplete ? (
                        <View style={styles.savingsActions}>
                          <TouchableOpacity
                            style={styles.savingsWithdrawBtn}
                            onPress={() => { setSavingsMode('withdraw'); openSavingsAddModal(goal.id); }}
                          >
                            <MinusCircle color={colors.loss} size={16} />
                            <Text style={styles.savingsWithdrawText}>برداشت</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={styles.savingsAddBtn}
                            onPress={() => { setSavingsMode('deposit'); openSavingsAddModal(goal.id); }}
                          >
                            <PlusCircle color={colors.gold} size={16} />
                            <Text style={styles.savingsAddText}>واریز</Text>
                          </TouchableOpacity>
                        </View>
                      ) : (
                        <View style={[styles.completedBadge, { backgroundColor: colors.profit + '15' }]}>
                          <Check color={colors.profit} size={16} />
                          <Text style={[styles.completedText, { color: colors.profit }]}>هدف محقق شد!</Text>
                        </View>
                      )}
                    </View>
                  );
                })
              )}
            </>
          )}

          <View style={{ height: 30 }} />
        </ScrollView>
      </Animated.View>

      <Modal visible={debtPayModal} transparent animationType="fade" onRequestClose={() => setDebtPayModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setDebtPayModal(false)}>
                <X color={colors.text} size={22} />
              </TouchableOpacity>
              <Text style={styles.modalTitle}>پرداخت جزئی</Text>
              <TouchableOpacity onPress={handleDebtPayment}>
                <Check color={colors.gold} size={22} />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalLabel}>مبلغ پرداخت (تومان)</Text>
            <TextInput
              style={styles.modalInput}
              value={payAmount}
              onChangeText={setPayAmount}
              keyboardType="decimal-pad"
              placeholder="مبلغ"
              placeholderTextColor={colors.textMuted}
              autoFocus
            />
            {parseFloat(payAmount) > 0 && (
              <Text style={styles.modalPreview}>{formatNumber(parseFloat(payAmount))} تومان</Text>
            )}
          </View>
        </View>
      </Modal>

      <Modal visible={savingsAddModal} transparent animationType="fade" onRequestClose={() => setSavingsAddModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setSavingsAddModal(false)}>
                <X color={colors.text} size={22} />
              </TouchableOpacity>
              <Text style={styles.modalTitle}>{savingsMode === 'deposit' ? 'واریز به پس‌انداز' : 'برداشت از پس‌انداز'}</Text>
              <TouchableOpacity onPress={handleSavingsDeposit}>
                <Check color={colors.gold} size={22} />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalLabel}>{savingsMode === 'deposit' ? 'مبلغ واریز' : 'مبلغ برداشت'} (تومان)</Text>
            <TextInput
              style={styles.modalInput}
              value={savingsAmount}
              onChangeText={setSavingsAmount}
              keyboardType="decimal-pad"
              placeholder="مبلغ"
              placeholderTextColor={colors.textMuted}
              autoFocus
            />
            {parseFloat(savingsAmount) > 0 && (
              <Text style={styles.modalPreview}>{formatNumber(parseFloat(savingsAmount))} تومان</Text>
            )}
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
  tabScrollContainer: {
    maxHeight: 44,
    marginBottom: spacing.sm,
  },
  tabScroll: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
    flexDirection: 'row',
  },
  tabChip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tabChipActive: {
    backgroundColor: colors.gold + '20',
    borderColor: colors.gold,
  },
  tabChipText: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
    fontWeight: '600' as const,
  },
  tabChipTextActive: {
    color: colors.gold,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingTop: spacing.sm,
  },
  summaryCard: {
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    alignItems: 'flex-end',
    borderWidth: 1,
    borderColor: colors.border,
  },
  summaryLabel: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
  },
  summaryAmount: {
    fontSize: fontSize.xxxl,
    fontWeight: '800' as const,
    color: colors.text,
    marginTop: 4,
  },
  summaryCurrency: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  installmentCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  installmentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  installmentName: {
    fontSize: fontSize.lg,
    fontWeight: '700' as const,
    color: colors.text,
    flex: 1,
    textAlign: 'right',
  },
  dueBadge: {
    backgroundColor: colors.orange + '20',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  dueBadgeText: {
    fontSize: fontSize.xs,
    color: colors.orange,
    fontWeight: '600' as const,
  },
  progressContainer: {
    marginBottom: spacing.md,
  },
  progressBarBg: {
    height: 8,
    backgroundColor: colors.surfaceLight,
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 6,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressText: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    textAlign: 'right',
  },
  installmentDetails: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: spacing.md,
  },
  detailItem: {
    alignItems: 'center',
  },
  detailValue: {
    fontSize: fontSize.md,
    fontWeight: '700' as const,
    color: colors.text,
  },
  detailLabel: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    marginTop: 2,
  },
  payButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.profit + '15',
    borderWidth: 1,
    borderColor: colors.profit + '30',
  },
  payButtonText: {
    fontSize: fontSize.md,
    color: colors.profit,
    fontWeight: '600' as const,
  },
  completedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.profit + '10',
  },
  completedText: {
    fontSize: fontSize.md,
    color: colors.profit,
    fontWeight: '600' as const,
  },
  billCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    marginBottom: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  billCardPaid: {
    opacity: 0.7,
  },
  billCheckbox: {
    width: 28,
    height: 28,
    flexShrink: 0,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.textMuted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  billCheckboxChecked: {
    backgroundColor: colors.profit,
    borderColor: colors.profit,
  },
  billContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  billIcon: {
    width: 40,
    height: 40,
    flexShrink: 0,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  billInfo: {
    flex: 1,
    // Width floor: both status badges (پرداخت شده / در انتظار) live in this
    // column. flex:1 gives it basis 0%, so a wide amount block could squeeze
    // it below the pill's min-content width and the Persian text would break
    // letter-by-letter. 76px always fits one line at fontSize.xs + padding.
    minWidth: 76,
    alignItems: 'flex-end',
  },
  billName: {
    fontSize: fontSize.md,
    fontWeight: '600' as const,
    color: colors.text,
  },
  billNamePaid: {
    textDecorationLine: 'line-through',
    color: colors.textMuted,
  },
  billRight: {
    alignItems: 'flex-start',
  },
  billAmount: {
    fontSize: fontSize.md,
    fontWeight: '700' as const,
    color: colors.text,
  },
  billAmountPaid: {
    color: colors.textMuted,
  },
  billDue: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    marginTop: 2,
  },
  paidBadge: {
    backgroundColor: colors.profit + '15',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 4,
  },
  paidBadgeText: {
    fontSize: fontSize.xs,
    color: colors.profit,
    fontWeight: '600' as const,
  },
  unpaidBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  unpaidBadgeText: {
    fontSize: fontSize.xs,
    color: colors.orange,
  },
  deleteSmallBtn: {
    padding: 6,
    flexShrink: 0,
  },
  subSummary: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    alignItems: 'flex-end',
    borderWidth: 1,
    borderColor: colors.border,
  },
  subSummaryLabel: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
  },
  subSummaryAmount: {
    fontSize: fontSize.xl,
    fontWeight: '700' as const,
    color: colors.gold,
    marginTop: 4,
  },
  subCard: {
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
  subToggle: {
    width: 36,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  subToggleDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  subName: {
    fontSize: fontSize.lg,
    fontWeight: '600' as const,
    color: colors.text,
  },
  subInfo: {
    flex: 1,
    alignItems: 'flex-start',
  },
  subAmount: {
    fontSize: fontSize.md,
    color: colors.text,
    fontWeight: '500' as const,
  },
  subNext: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    marginTop: 2,
  },
  debtSummary: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  debtSummaryItem: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    alignItems: 'center',
    borderWidth: 1,
  },
  debtSummaryLabel: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    marginBottom: 4,
  },
  debtSummaryAmount: {
    fontSize: fontSize.lg,
    fontWeight: '700' as const,
  },
  debtCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  debtHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  debtName: {
    fontSize: fontSize.lg,
    fontWeight: '700' as const,
    color: colors.text,
  },
  debtTypeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  debtTypeText: {
    fontSize: fontSize.xs,
    fontWeight: '600' as const,
  },
  debtProgressBar: {
    height: 6,
    backgroundColor: colors.surfaceLight,
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: spacing.md,
  },
  debtProgressFill: {
    height: '100%',
    borderRadius: 3,
  },
  debtDetails: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  debtDetail: {
    alignItems: 'center',
  },
  debtDetailValue: {
    fontSize: fontSize.md,
    fontWeight: '700' as const,
    color: colors.text,
  },
  debtDetailLabel: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    marginTop: 2,
  },
  debtDate: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    textAlign: 'right',
    marginTop: spacing.sm,
  },
  debtActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  debtPayBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.gold + '15',
    borderWidth: 1,
    borderColor: colors.gold + '30',
  },
  debtPayText: {
    fontSize: fontSize.sm,
    color: colors.gold,
    fontWeight: '600' as const,
  },
  debtSettleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.profit + '15',
    borderWidth: 1,
    borderColor: colors.profit + '30',
  },
  debtSettleText: {
    fontSize: fontSize.sm,
    color: colors.profit,
    fontWeight: '600' as const,
  },
  savingsCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  savingsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  savingsName: {
    fontSize: fontSize.lg,
    fontWeight: '700' as const,
    color: colors.text,
  },
  savingsPercent: {
    fontSize: fontSize.xl,
    fontWeight: '800' as const,
    color: colors.gold,
  },
  savingsBarBg: {
    height: 10,
    backgroundColor: colors.surfaceLight,
    borderRadius: 5,
    overflow: 'hidden',
    marginBottom: spacing.sm,
  },
  savingsBarFill: {
    height: '100%',
    borderRadius: 5,
  },
  savingsDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  savingsDetail: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  savingsDeadline: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    textAlign: 'right',
    marginTop: spacing.sm,
  },
  savingsActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  savingsAddBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.gold + '15',
    borderWidth: 1,
    borderColor: colors.gold + '30',
  },
  savingsAddText: {
    fontSize: fontSize.sm,
    color: colors.gold,
    fontWeight: '600' as const,
  },
  savingsWithdrawBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.loss + '15',
    borderWidth: 1,
    borderColor: colors.loss + '30',
  },
  savingsWithdrawText: {
    fontSize: fontSize.sm,
    color: colors.loss,
    fontWeight: '600' as const,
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
    marginTop: spacing.sm,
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
    fontSize: fontSize.sm,
    color: colors.gold,
    textAlign: 'center',
    marginTop: spacing.sm,
    fontWeight: '600' as const,
  },
});
