import React, { useState, useCallback } from 'react';
import { dismissToRoot, useIsInitialRoute } from "@/lib/navigation";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, Platform, Switch,
  Modal, ActivityIndicator, DevSettings,
} from 'react-native';
import { useRouter, Redirect, router } from "expo-router";
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  X, User, Moon, Globe, Trash2, Info, ChevronLeft, Check, Wallet, Download, Users, UserPlus, Eye, Pencil, Power,
  Shield, Lock, Fingerprint, BellRing, BarChart3, Clock, TriangleAlert,
} from 'lucide-react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as LocalAuthentication from 'expo-local-authentication';
import * as Updates from 'expo-updates';
import { useApp } from '@/providers/AppProvider';
import { simpleHash, bioFailMessage } from '@/components/SecurityLock';
import { TrendSettingsFields } from '@/components/TrendSettingsFields';
import { colors, spacing, borderRadius, fontSize } from '@/constants/theme';
import { formatNumber } from '@/utils/formatters';

const CONFIRM_WORD = 'حذف';

type DeleteStep = 'closed' | 'warning' | 'auth' | 'wiping';

/** Full restart after the wipe so the app boots into a clean, empty state. */
async function restartApp(): Promise<void> {
  if (Platform.OS === 'web') {
    window.location.reload();
    return;
  }
  try {
    await Updates.reloadAsync();
    return;
  } catch { /* unavailable (e.g. Expo Go edge cases) — fall through */ }
  try {
    DevSettings?.reload?.();
  } catch { /* in-memory state is already wiped; no restart available */ }
}

function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const {
    userName, setUserName, setHasOnboarded, monthlyBudget, setMonthlyBudget, showGregorian, setShowGregorian,
    sharedUsers, addSharedUser, updateSharedUser, deleteSharedUser,
    securitySettings, generateReminders, wipeAllData,
  } = useApp();

  const [editingName, setEditingName] = useState(false);
  const [nameValue, setNameValue] = useState(userName);
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetValue, setBudgetValue] = useState(monthlyBudget.toString());
  const [sharedName, setSharedName] = useState<string>('');
  const [sharedContact, setSharedContact] = useState<string>('');
  const [sharedPermission, setSharedPermission] = useState<'view' | 'edit'>('view');

  // ── Delete-all-data flow: typed confirmation + identity re-auth, then wipe + restart ──
  const [deleteStep, setDeleteStep] = useState<DeleteStep>('closed');
  const [confirmText, setConfirmText] = useState('');
  const [confirmText2, setConfirmText2] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [reauthDone, setReauthDone] = useState(false);
  const [reauthBusy, setReauthBusy] = useState(false);
  const [reauthError, setReauthError] = useState('');
  const [wipeError, setWipeError] = useState('');

  const canUsePinFallback = securitySettings.pinEnabled && Boolean(securitySettings.pinHash);

  const handleSaveName = useCallback(() => {
    if (nameValue.trim()) {
      setUserName(nameValue.trim());
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    setEditingName(false);
  }, [nameValue, setUserName]);

  const handleSaveBudget = useCallback(() => {
    const val = parseInt(budgetValue);
    if (val && val > 0) {
      setMonthlyBudget(val);
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    setEditingBudget(false);
  }, [budgetValue, setMonthlyBudget]);

  const handleBackup = useCallback(async () => {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const stores = await AsyncStorage.multiGet(keys);
      const data: Record<string, string | null> = {};
      stores.forEach(([key, value]) => { data[key] = value; });
      const json = JSON.stringify(data);
      if (Platform.OS === 'web') {
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'wealthpilot_backup.json';
        a.click();
        URL.revokeObjectURL(url);
      }
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert('انجام شد', 'پشتیبان‌گیری با موفقیت انجام شد.');
    } catch {
      Alert.alert('خطا', 'مشکلی در پشتیبان‌گیری رخ داد.');
    }
  }, []);

  const handleAddSharedUser = useCallback(() => {
    const name = sharedName.trim();
    const contact = sharedContact.trim();
    if (!name || !contact) {
      Alert.alert('اطلاعات ناقص است', 'نام و شماره موبایل یا ایمیل کاربر دوم را وارد کن.');
      return;
    }
    addSharedUser({ name, phoneOrEmail: contact, permission: sharedPermission });
    setSharedName('');
    setSharedContact('');
    setSharedPermission('view');
    if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert('اضافه شد', 'کاربر دوم به لیست اشتراک‌گذاری اضافه شد. در نسخه آنلاین، همین لیست به سرور وصل می‌شود.');
  }, [addSharedUser, sharedContact, sharedName, sharedPermission]);

  const openDeleteFlow = useCallback(() => {
    setConfirmText('');
    setConfirmText2('');
    setPinInput('');
    setReauthDone(false);
    setReauthError('');
    setWipeError('');
    setDeleteStep('warning');
  }, []);

  const closeDeleteFlow = useCallback(() => {
    if (deleteStep === 'wiping') return; // irreversible in progress
    setDeleteStep('closed');
  }, [deleteStep]);

  const handleBiometricReauth = useCallback(async () => {
    setReauthBusy(true);
    setReauthError('');
    try {
      if (Platform.OS === 'web') {
        setReauthError('احراز هویت بیومتریک در مرورگر در دسترس نیست');
        return;
      }
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      if (!hasHardware) {
        setReauthError('حسگر بیومتریک روی این دستگاه در دسترس نیست');
        return;
      }
      const result = await LocalAuthentication.authenticateAsync({
        disableDeviceFallback: false,
        promptMessage: 'برای حذف همه داده‌ها هویت خود را تأیید کنید',
        cancelLabel: 'انصراف',
      });
      if (result.success) {
        // Web already returned above, so this always runs on a platform with haptics.
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setReauthDone(true);
        setPinInput('');
        return;
      }
      setReauthError(bioFailMessage(result, 'بیومتریک'));
    } catch {
      setReauthError('احراز هویت ناموفق بود — دوباره تلاش کنید');
    } finally {
      setReauthBusy(false);
    }
  }, []);

  const handlePinVerify = useCallback(() => {
    if (simpleHash(pinInput) === securitySettings.pinHash) {
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setReauthDone(true);
      setReauthError('');
      setPinInput('');
    } else {
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setReauthError('رمز نادرست است');
      setPinInput('');
    }
  }, [pinInput, securitySettings.pinHash]);

  const handleDoubleConfirm = useCallback(() => {
    if (confirmText2.trim() === CONFIRM_WORD) {
      setReauthDone(true);
      setReauthError('');
    } else {
      setReauthError('عبارت مطابقت ندارد');
    }
  }, [confirmText2]);

  const handleWipe = useCallback(async () => {
    setDeleteStep('wiping');
    setWipeError('');
    try {
      await wipeAllData();
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await new Promise<void>(resolve => setTimeout(resolve, 800));
      await restartApp();
    } catch (err) {
      setWipeError(err instanceof Error ? err.message : 'خطا در حذف داده‌ها — داده‌ها دست‌نخورده ماندند');
      setDeleteStep('warning');
    }
  }, [wipeAllData]);

  const handleGenerateReminders = useCallback(() => {
    generateReminders();
    if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert('انجام شد', 'یادآوری‌ها بر اساس قبوض، اقساط و بدهی‌های جاری ساخته شدند.');
  }, [generateReminders]);

  const handleResetOnboarding = useCallback(() => {
    setHasOnboarded(false);
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.replace('/onboarding');
  }, [setHasOnboarded, router]);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => dismissToRoot()} style={styles.closeBtn}>
          <X color={colors.text} size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>تنظیمات</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>پروفایل</Text>
          <View style={styles.card}>
            <View style={styles.settingRow}>
              <View style={styles.settingRight}>
                {editingName ? (
                  <View style={styles.editNameRow}>
                    <TouchableOpacity onPress={handleSaveName}>
                      <Check color={colors.gold} size={20} />
                    </TouchableOpacity>
                    <TextInput
                      style={styles.nameInput}
                      value={nameValue}
                      onChangeText={setNameValue}
                      textAlign="right"
                      autoFocus
                      onSubmitEditing={handleSaveName}
                    />
                  </View>
                ) : (
                  <TouchableOpacity
                    style={styles.editNameBtn}
                    onPress={() => { setEditingName(true); setNameValue(userName); }}
                  >
                    <ChevronLeft color={colors.textMuted} size={16} />
                    <Text style={styles.settingValue}>{userName}</Text>
                  </TouchableOpacity>
                )}
              </View>
              <View style={styles.settingLeft}>
                <Text style={styles.settingLabel}>نام کاربر</Text>
                <User color={colors.gold} size={20} />
              </View>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>امنیت</Text>
          <View style={styles.card}>
            <TouchableOpacity
              style={styles.settingRow}
              onPress={() => router.push('/security-setup')}
              activeOpacity={0.7}
            >
              <ChevronLeft color={colors.textMuted} size={16} />
              <View style={styles.settingLeft}>
                <View style={styles.securityInfo}>
                  <Text style={styles.settingLabel}>
                    {securitySettings.pinEnabled ? 'قفل امنیتی فعال' : 'تنظیم قفل امنیتی'}
                  </Text>
                  {securitySettings.pinEnabled && (
                    <Text style={styles.securitySub}>
                      {securitySettings.biometricEnabled ? 'PIN + بیومتریک' : 'PIN'} • قفل پس از {securitySettings.autoLockTimeout === 0 ? 'فوری' : `${securitySettings.autoLockTimeout} دقیقه`}
                    </Text>
                  )}
                </View>
                <Shield color={securitySettings.pinEnabled ? colors.profit : colors.textMuted} size={20} />
              </View>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>مالی</Text>
          <View style={styles.card}>
            <View style={styles.settingRow}>
              <View style={styles.settingRight}>
                {editingBudget ? (
                  <View style={styles.editNameRow}>
                    <TouchableOpacity onPress={handleSaveBudget}>
                      <Check color={colors.gold} size={20} />
                    </TouchableOpacity>
                    <TextInput
                      style={styles.nameInput}
                      value={budgetValue}
                      onChangeText={setBudgetValue}
                      keyboardType="number-pad"
                      autoFocus
                      onSubmitEditing={handleSaveBudget}
                    />
                  </View>
                ) : (
                  <TouchableOpacity
                    style={styles.editNameBtn}
                    onPress={() => { setEditingBudget(true); setBudgetValue(monthlyBudget.toString()); }}
                  >
                    <ChevronLeft color={colors.textMuted} size={16} />
                    <Text style={styles.settingValue}>{formatNumber(monthlyBudget)}</Text>
                  </TouchableOpacity>
                )}
              </View>
              <View style={styles.settingLeft}>
                <Text style={styles.settingLabel}>بودجه ماهانه</Text>
                <Wallet color={colors.gold} size={20} />
              </View>
            </View>
            <View style={styles.divider} />
            <TrendSettingsFields />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>نمایش</Text>
          <View style={styles.card}>
            <View style={styles.settingRow}>
              <Switch
                value={showGregorian}
                onValueChange={setShowGregorian}
                trackColor={{ false: colors.surfaceLight, true: colors.gold + '40' }}
                thumbColor={showGregorian ? colors.gold : colors.textMuted}
              />
              <View style={styles.settingLeft}>
                <Text style={styles.settingLabel}>نمایش تاریخ میلادی</Text>
                <Globe color={colors.accent} size={20} />
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.settingRow}>
              <View style={styles.settingRight}>
                <Text style={styles.settingValueMuted}>تیره (پیش‌فرض)</Text>
              </View>
              <View style={styles.settingLeft}>
                <Text style={styles.settingLabel}>تم</Text>
                <Moon color={colors.purple} size={20} />
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.settingRow}>
              <View style={styles.settingRight}>
                <Text style={styles.settingValueMuted}>شمسی (پیش‌فرض)</Text>
              </View>
              <View style={styles.settingLeft}>
                <Text style={styles.settingLabel}>تقویم</Text>
                <Globe color={colors.profit} size={20} />
              </View>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>اشتراک‌گذاری بین دو کاربر</Text>
          <View style={styles.shareCard}>
            <View style={styles.shareHeader}>
              <Users color={colors.gold} size={26} />
              <View style={styles.shareHeaderText}>
                <Text style={styles.shareTitle}>دسترسی مشترک خانوادگی</Text>
                <Text style={styles.shareSubtitle}>کاربر دوم را اضافه کن تا اطلاعات مالی با سطح دسترسی مشخص برای او آماده اشتراک شود.</Text>
              </View>
            </View>

            <TextInput
              value={sharedName}
              onChangeText={setSharedName}
              placeholder="نام کاربر دوم"
              placeholderTextColor={colors.textMuted}
              style={styles.nameInputWide}
              textAlign="right"
            />
            <TextInput
              value={sharedContact}
              onChangeText={setSharedContact}
              placeholder="شماره موبایل یا ایمیل"
              placeholderTextColor={colors.textMuted}
              style={styles.nameInputWide}
              textAlign="right"
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <View style={styles.permissionRow}>
              <TouchableOpacity
                style={[styles.permissionChip, sharedPermission === 'edit' && styles.permissionChipActive]}
                onPress={() => setSharedPermission('edit')}
              >
                <Pencil color={sharedPermission === 'edit' ? colors.background : colors.textMuted} size={16} />
                <Text style={[styles.permissionText, sharedPermission === 'edit' && styles.permissionTextActive]}>مشاهده و ویرایش</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.permissionChip, sharedPermission === 'view' && styles.permissionChipActive]}
                onPress={() => setSharedPermission('view')}
              >
                <Eye color={sharedPermission === 'view' ? colors.background : colors.textMuted} size={16} />
                <Text style={[styles.permissionText, sharedPermission === 'view' && styles.permissionTextActive]}>فقط مشاهده</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity style={styles.addShareButton} onPress={handleAddSharedUser}>
              <UserPlus color={colors.background} size={20} />
              <Text style={styles.addShareButtonText}>افزودن کاربر</Text>
            </TouchableOpacity>

            {sharedUsers.map(item => (
              <View key={item.id} style={styles.sharedUserRow}>
                <View style={styles.sharedActions}>
                  <TouchableOpacity onPress={() => updateSharedUser(item.id, { isActive: !item.isActive })} style={styles.miniIconBtn}>
                    <Power color={item.isActive ? colors.profit : colors.textMuted} size={17} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => deleteSharedUser(item.id)} style={styles.miniIconBtn}>
                    <Trash2 color={colors.loss} size={17} />
                  </TouchableOpacity>
                </View>
                <View style={styles.sharedUserInfo}>
                  <Text style={styles.sharedUserName}>{item.name}</Text>
                  <Text style={styles.sharedUserMeta}>{item.phoneOrEmail} • {item.permission === 'edit' ? 'ویرایش' : 'مشاهده'} • {item.isActive ? 'فعال' : 'غیرفعال'}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>یادآوری و گزارش</Text>
          <View style={styles.card}>
            <TouchableOpacity
              style={styles.settingRow}
              onPress={() => router.push('/financial-reports')}
              activeOpacity={0.7}
            >
              <ChevronLeft color={colors.textMuted} size={16} />
              <View style={styles.settingLeft}>
                <Text style={styles.settingLabel}>گزارش مالی</Text>
                <BarChart3 color={colors.gold} size={20} />
              </View>
            </TouchableOpacity>

            <View style={styles.divider} />

            <TouchableOpacity
              style={styles.settingRow}
              onPress={handleGenerateReminders}
              activeOpacity={0.7}
            >
              <ChevronLeft color={colors.textMuted} size={16} />
              <View style={styles.settingLeft}>
                <Text style={styles.settingLabel}>ساخت یادآوری خودکار</Text>
                <BellRing color={colors.accent} size={20} />
              </View>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>داده‌ها</Text>
          <View style={styles.card}>
            <TouchableOpacity style={styles.settingRow} onPress={handleBackup}>
              <ChevronLeft color={colors.textMuted} size={16} />
              <View style={styles.settingLeft}>
                <Text style={styles.settingLabel}>پشتیبان‌گیری</Text>
                <Download color={colors.profit} size={20} />
              </View>
            </TouchableOpacity>

            <View style={styles.divider} />

            <TouchableOpacity style={styles.settingRow} onPress={handleResetOnboarding}>
              <ChevronLeft color={colors.textMuted} size={16} />
              <View style={styles.settingLeft}>
                <Text style={styles.settingLabel}>نمایش مجدد راهنما</Text>
                <Info color={colors.orange} size={20} />
              </View>
            </TouchableOpacity>

            <View style={styles.divider} />

            <TouchableOpacity style={styles.settingRow} onPress={openDeleteFlow}>
              <ChevronLeft color={colors.loss} size={16} />
              <View style={styles.settingLeft}>
                <Text style={[styles.settingLabel, { color: colors.loss }]}>پاک کردن تمام داده‌ها</Text>
                <Trash2 color={colors.loss} size={20} />
              </View>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>درباره</Text>
          <View style={styles.card}>
            <View style={styles.aboutRow}>
              <Text style={styles.aboutValue}>1.0.0</Text>
              <Text style={styles.aboutLabel}>نسخه</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.aboutRow}>
              <Text style={styles.aboutValue}>ثروت‌یار (WealthPilot)</Text>
              <Text style={styles.aboutLabel}>نام</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.aboutRow}>
              <Text style={styles.aboutValue}>تمام داده‌ها محلی است</Text>
              <Text style={styles.aboutLabel}>حریم خصوصی</Text>
            </View>
          </View>
        </View>

        <Text style={styles.footerText}>ثروت‌یار — مدیریت هوشمند مالی شخصی</Text>

        <View style={{ height: 40 }} />
      </ScrollView>

      <Modal
        visible={deleteStep !== 'closed'}
        transparent
        animationType="fade"
        onRequestClose={closeDeleteFlow}
      >
        <View style={styles.deleteOverlay}>
          <View style={styles.deleteCard}>
            {deleteStep === 'warning' && (
              <>
                <View style={[styles.deleteIconWrap, { borderColor: colors.loss + '50' }]}>
                  <TriangleAlert color={colors.loss} size={30} />
                </View>
                <Text style={styles.deleteTitle}>حذف کامل همه داده‌ها</Text>
                <Text style={styles.deleteBody}>
                  همه داده‌های مالی روی این گوشی و در فضای ابری برای همیشه و به‌صورت غیرقابل بازگشت حذف می‌شوند:
                </Text>
                <Text style={styles.deleteList}>
                  تراکنش‌ها • طلا، سکه و نقره • اقساط • قبض‌ها • اشتراک‌ها • اهداف پس‌انداز • بدهی و مطالبات • هشدار قیمت‌ها • تنظیمات
                </Text>
                <Text style={styles.deleteAccountNote}>
                  خود حساب کاربری و ورود شما باقی می‌ماند؛ فقط داده‌ها پاک می‌شوند.
                </Text>

                <Text style={styles.deleteInputLabel}>برای تأیید، کلمه «حذف» را تایپ کنید</Text>
                <TextInput
                  style={[styles.deleteInput, confirmText.trim() === CONFIRM_WORD && styles.deleteInputOk]}
                  value={confirmText}
                  onChangeText={setConfirmText}
                  placeholder={CONFIRM_WORD}
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                {wipeError ? <Text style={styles.deleteError}>{wipeError}</Text> : null}
                <TouchableOpacity
                  style={[styles.deletePrimaryBtn, confirmText.trim() !== CONFIRM_WORD && styles.deleteBtnDisabled]}
                  disabled={confirmText.trim() !== CONFIRM_WORD}
                  onPress={() => {
                    setDeleteStep('auth');
                    void handleBiometricReauth();
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={styles.deletePrimaryText}>ادامه</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.deleteCancelBtn} onPress={closeDeleteFlow} activeOpacity={0.7}>
                  <Text style={styles.deleteCancelText}>انصراف</Text>
                </TouchableOpacity>
              </>
            )}

            {deleteStep === 'auth' && (
              <>
                <View style={[styles.deleteIconWrap, { borderColor: colors.gold + '50' }]}>
                  <Lock color={colors.gold} size={28} />
                </View>
                <Text style={styles.deleteTitle}>تأیید هویت</Text>
                {reauthDone ? (
                  <>
                    <Text style={styles.deleteAuthOk}>✓ هویت شما تأیید شد</Text>
                    <TouchableOpacity style={styles.deleteWipeBtn} onPress={handleWipe} activeOpacity={0.8}>
                      <Trash2 color="#fff" size={18} />
                      <Text style={styles.deleteWipeText}>حذف همه داده‌ها</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.deleteCancelBtn} onPress={closeDeleteFlow} activeOpacity={0.7}>
                      <Text style={styles.deleteCancelText}>انصراف</Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <>
                    {Platform.OS !== 'web' && (
                      <TouchableOpacity
                        style={styles.deleteAuthBtn}
                        disabled={reauthBusy}
                        onPress={handleBiometricReauth}
                        activeOpacity={0.8}
                      >
                        {reauthBusy
                          ? <ActivityIndicator color={colors.gold} size="small" />
                          : <Fingerprint color={colors.gold} size={20} />}
                        <Text style={styles.deleteAuthBtnText}>احراز هویت با بیومتریک یا رمز گوشی</Text>
                      </TouchableOpacity>
                    )}
                    {reauthError ? <Text style={styles.deleteError}>{reauthError}</Text> : null}
                    {canUsePinFallback && reauthError.length > 0 && (
                      <>
                        <Text style={styles.deleteInputLabel}>یا رمز برنامه را وارد کنید</Text>
                        <View style={styles.deletePinRow}>
                          <TouchableOpacity style={styles.deletePinBtn} onPress={handlePinVerify} activeOpacity={0.8}>
                            <Check color={colors.background} size={18} />
                          </TouchableOpacity>
                          <TextInput
                            style={styles.deleteInput}
                            value={pinInput}
                            onChangeText={setPinInput}
                            placeholder="رمز برنامه"
                            placeholderTextColor={colors.textMuted}
                            secureTextEntry
                            keyboardType="number-pad"
                            maxLength={6}
                          />
                        </View>
                      </>
                    )}
                    {!canUsePinFallback && (Platform.OS === 'web' || reauthError.length > 0) && (
                      <>
                        <Text style={styles.deleteInputLabel}>
                          روش امنیتی تنظیم نشده — برای تأیید نهایی، کلمه «حذف» را دوباره وارد کنید
                        </Text>
                        <View style={styles.deletePinRow}>
                          <TouchableOpacity style={styles.deletePinBtn} onPress={handleDoubleConfirm} activeOpacity={0.8}>
                            <Check color={colors.background} size={18} />
                          </TouchableOpacity>
                          <TextInput
                            style={styles.deleteInput}
                            value={confirmText2}
                            onChangeText={setConfirmText2}
                            placeholder={CONFIRM_WORD}
                            placeholderTextColor={colors.textMuted}
                            autoCapitalize="none"
                            autoCorrect={false}
                          />
                        </View>
                      </>
                    )}
                    <TouchableOpacity style={styles.deleteCancelBtn} onPress={closeDeleteFlow} activeOpacity={0.7}>
                      <Text style={styles.deleteCancelText}>انصراف</Text>
                    </TouchableOpacity>
                  </>
                )}
              </>
            )}

            {deleteStep === 'wiping' && (
              <>
                <ActivityIndicator color={colors.loss} size="large" />
                <Text style={styles.deleteTitle}>در حال حذف کامل داده‌ها…</Text>
                <Text style={styles.deleteBody}>
                  داده‌های محلی و ابری پاک می‌شوند و برنامه دوباره راه‌اندازی می‌شود. لطفاً صبر کنید.
                </Text>
              </>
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
  section: {
    marginBottom: spacing.xl,
  },
  sectionTitle: {
    fontSize: fontSize.md,
    fontWeight: '700' as const,
    color: colors.textSecondary,
    textAlign: 'right',
    marginBottom: spacing.md,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  settingRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  settingLabel: {
    fontSize: fontSize.md,
    color: colors.text,
    fontWeight: '500' as const,
  },
  settingValue: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
  },
  settingValueMuted: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
  },
  editNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  editNameBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  nameInput: {
    backgroundColor: colors.inputBg,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.text,
    fontSize: fontSize.md,
    minWidth: 120,
    borderWidth: 1,
    borderColor: colors.gold + '40',
  },
  shareCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.gold + '30',
  },
  shareHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  shareHeaderText: {
    flex: 1,
    alignItems: 'flex-end',
  },
  shareTitle: {
    color: colors.text,
    fontSize: fontSize.lg,
    fontWeight: '800' as const,
    textAlign: 'right',
  },
  shareSubtitle: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
    lineHeight: 21,
    textAlign: 'right',
    marginTop: spacing.xs,
  },
  nameInputWide: {
    backgroundColor: colors.inputBg,
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    color: colors.text,
    fontSize: fontSize.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  permissionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  permissionChip: {
    flex: 1,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: spacing.xs,
  },
  permissionChipActive: {
    backgroundColor: colors.gold,
    borderColor: colors.gold,
  },
  permissionText: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
    fontWeight: '700' as const,
  },
  permissionTextActive: {
    color: colors.background,
  },
  addShareButton: {
    backgroundColor: colors.gold,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  addShareButtonText: {
    color: colors.background,
    fontWeight: '900' as const,
    fontSize: fontSize.md,
  },
  sharedUserRow: {
    marginTop: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sharedActions: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  miniIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sharedUserInfo: {
    flex: 1,
    alignItems: 'flex-end',
    marginLeft: spacing.md,
  },
  sharedUserName: {
    color: colors.text,
    fontWeight: '800' as const,
    fontSize: fontSize.md,
  },
  sharedUserMeta: {
    color: colors.textMuted,
    fontSize: fontSize.xs,
    marginTop: 3,
    textAlign: 'right',
  },
  divider: {
    height: 0.5,
    backgroundColor: colors.border,
    marginHorizontal: spacing.md,
  },
  aboutRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
  },
  aboutLabel: {
    fontSize: fontSize.md,
    color: colors.text,
    fontWeight: '500' as const,
  },
  aboutValue: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  footerText: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: spacing.lg,
  },
  securityInfo: {
    alignItems: 'flex-end',
  },
  securitySub: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    marginTop: 2,
    textAlign: 'right',
  },
  deleteOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 10, 20, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  deleteCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.loss + '40',
    padding: spacing.xl,
    alignItems: 'center',
  },
  deleteIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
    backgroundColor: colors.background,
  },
  deleteTitle: {
    fontSize: fontSize.lg,
    fontWeight: '800' as const,
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  deleteBody: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    lineHeight: 21,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  deleteList: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    lineHeight: 19,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  deleteAccountNote: {
    fontSize: fontSize.xs,
    color: colors.gold,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  deleteInputLabel: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    textAlign: 'right',
    alignSelf: 'stretch',
    marginBottom: spacing.xs,
  },
  deleteInput: {
    flex: 1,
    backgroundColor: colors.inputBg,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.loss + '40',
    color: colors.text,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: fontSize.md,
    textAlign: 'center',
  },
  deleteInputOk: {
    borderColor: colors.profit,
  },
  deletePinRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignSelf: 'stretch',
    marginBottom: spacing.md,
  },
  deletePinBtn: {
    width: 44,
    height: 44,
    borderRadius: borderRadius.md,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteError: {
    color: colors.loss,
    fontSize: fontSize.xs,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  deletePrimaryBtn: {
    alignSelf: 'stretch',
    backgroundColor: colors.loss,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.md,
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  deletePrimaryText: {
    color: '#fff',
    fontWeight: '800' as const,
    fontSize: fontSize.md,
  },
  deleteBtnDisabled: {
    opacity: 0.4,
  },
  deleteAuthBtn: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.gold + '60',
    backgroundColor: colors.background,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.md,
    marginBottom: spacing.sm,
  },
  deleteAuthBtnText: {
    color: colors.text,
    fontWeight: '700' as const,
    fontSize: fontSize.sm,
  },
  deleteAuthOk: {
    color: colors.profit,
    fontWeight: '800' as const,
    fontSize: fontSize.md,
    marginBottom: spacing.md,
  },
  deleteWipeBtn: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.loss,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.md,
  },
  deleteWipeText: {
    color: '#fff',
    fontWeight: '800' as const,
    fontSize: fontSize.md,
  },
  deleteCancelBtn: {
    marginTop: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  deleteCancelText: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
  },
});


// NoHistoryGuard: a direct mount (deep link, notification, Expo Go relaunch)
// has no history — go to the dashboard immediately instead of dead-ending.
// X itself never uses RESET or replace: with history present it always
// dismisses back to where the user came from (dismissToRoot / router.back).
export default function SettingsScreenGuarded() {
  // State-based direct-mount guard: the imperative router is unavailable
  // during the first render (router.canGoBack() would throw on a cold launch
  // at this screen), so the decision reads the root navigation state instead.
  const isInitialRoute = useIsInitialRoute('settings');
  if (isInitialRoute) return <Redirect href="/" />;
  return <SettingsScreen />;
}
