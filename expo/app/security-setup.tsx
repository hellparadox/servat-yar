import React, { useState, useCallback, useEffect, useRef } from 'react';
import { dismissToRoot, useIsInitialRoute } from "@/lib/navigation";
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput, Alert, Platform, Animated, DeviceEventEmitter,
} from 'react-native';
import { useRouter, Redirect } from "expo-router";
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as LocalAuthentication from 'expo-local-authentication';
import * as Haptics from 'expo-haptics';
import * as SecureStore from 'expo-secure-store';
import { X, Shield, Fingerprint, ScanFace, ScanEye, Check, CircleDot, Lock } from 'lucide-react-native';
import { colors, spacing, borderRadius, fontSize } from '@/constants/theme';
import { useApp } from '@/providers/AppProvider';
import { simpleHash, bioFailMessage } from '@/components/SecurityLock';

function SecuritySetupScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { securitySettings, setSecuritySettings } = useApp();

  const [step, setStep] = useState<'intro' | 'setPin' | 'confirmPin' | 'done'>('intro');
  const [pin, setPin] = useState<string>('');
  const [confirmPin, setConfirmPin] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [biometricSupported, setBiometricSupported] = useState<boolean>(false);
  const [sensorLabel, setSensorLabel] = useState<string>('اثر انگشت');
  const [biometricEnabled, setBiometricEnabled] = useState<boolean>(securitySettings.biometricEnabled);
  const [autoLockTimeout, setAutoLockTimeout] = useState<number>(securitySettings.autoLockTimeout || 5);
  const shakeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    void (async () => {
      try {
        const [hasHardware, isEnrolled, types] = await Promise.all([
          LocalAuthentication.hasHardwareAsync(),
          LocalAuthentication.isEnrolledAsync(),
          LocalAuthentication.supportedAuthenticationTypesAsync(),
        ]);
        setBiometricSupported(hasHardware && isEnrolled);
        if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
          setSensorLabel('Face ID');
        } else if (types.includes(LocalAuthentication.AuthenticationType.IRIS)) {
          setSensorLabel('اسکن عنبیه');
        }
      } catch {
        setBiometricSupported(false);
      }
    })();
  }, []);

  const shake = useCallback(() => {
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 10, duration: 40, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -10, duration: 40, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 6, duration: 40, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -6, duration: 40, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 40, useNativeDriver: true }),
    ]).start();
  }, [shakeAnim]);

  const handleSetPin = useCallback(() => {
    if (pin.length < 4) {
      setError('رمز باید حداقل ۴ رقم باشد');
      shake();
      return;
    }
    setError('');
    setConfirmPin('');
    setStep('confirmPin');
  }, [pin, shake]);

  const handleConfirmPin = useCallback(() => {
    if (pin !== confirmPin) {
      setError('رمزها مطابقت ندارند');
      shake();
      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
      return;
    }

    const pinHash = simpleHash(pin);
    setSecuritySettings({
      pinEnabled: true,
      pinHash,
      pinLength: pin.length,
      biometricEnabled,
      autoLockTimeout,
    });

    // Store PIN hash in SecureStore as backup
    void SecureStore.setItemAsync('wealthpilot_pin_hash', pinHash).catch(() => {});

    if (Platform.OS !== 'web') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    setStep('done');
  }, [pin, confirmPin, biometricEnabled, autoLockTimeout, setSecuritySettings, shake]);

  const handleBiometricToggle = useCallback(async () => {
    if (!biometricEnabled) {
      try {
        const result = await LocalAuthentication.authenticateAsync({
          promptMessage: `برای فعال‌سازی ${sensorLabel} تأیید کنید`,
          fallbackLabel: 'رمز عبور',
        });
        if (result.success) {
          setBiometricEnabled(true);
          // Persist immediately so the toggle works even without re-entering the PIN.
          if (securitySettings.pinEnabled) {
            setSecuritySettings({ ...securitySettings, biometricEnabled: true });
          }
        } else {
          Alert.alert('فعال‌سازی نشد', bioFailMessage(result, sensorLabel));
        }
      } catch {
        Alert.alert('خطا', `فعال‌سازی ${sensorLabel} ممکن نیست.`);
      }
    } else {
      setBiometricEnabled(false);
      if (securitySettings.pinEnabled) {
        setSecuritySettings({ ...securitySettings, biometricEnabled: false });
      }
    }
  }, [biometricEnabled, sensorLabel, securitySettings, setSecuritySettings]);

  const handleLockNow = useCallback(() => {
    if (Platform.OS !== 'web') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    DeviceEventEmitter.emit('RORK_LOCK_NOW');
  }, []);

  const handleDisableSecurity = useCallback(() => {
    Alert.alert(
      'غیرفعال کردن امنیت',
      'آیا مطمئنید؟ با غیرفعال کردن امنیت، برنامه بدون رمز باز می‌شود.',
      [
        { text: 'خیر', style: 'cancel' },
        {
          text: 'بله، غیرفعال شود',
          style: 'destructive',
          onPress: () => {
            setSecuritySettings({
              pinEnabled: false,
              pinHash: '',
              biometricEnabled: false,
              autoLockTimeout: 5,
            });
            void SecureStore.deleteItemAsync('wealthpilot_pin_hash').catch(() => {});
            if (Platform.OS !== 'web') {
              void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            }
            dismissToRoot();
          },
        },
      ]
    );
  }, [setSecuritySettings, router]);

  const lockTimeoutOptions = [
    { label: 'فوری', value: 0 },
    { label: '۱ دقیقه', value: 1 },
    { label: '۳ دقیقه', value: 3 },
    { label: '۵ دقیقه', value: 5 },
    { label: '۱۵ دقیقه', value: 15 },
    { label: '۳۰ دقیقه', value: 30 },
  ];

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => dismissToRoot()} style={styles.closeBtn}>
          <X color={colors.text} size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>تنظیمات امنیت</Text>
        <View style={{ width: 40 }} />
      </View>

      {step === 'intro' && (
        <View style={styles.content}>
          <View style={styles.iconLargeContainer}>
            <Shield color={colors.gold} size={56} />
          </View>
          <Text style={styles.mainTitle}>قفل امنیتی</Text>
          <Text style={styles.mainDesc}>
            برای محافظت از اطلاعات مالی خود، یک رمز عبور تنظیم کنید. همچنین می‌توانید از اثر انگشت یا تشخیص چهره استفاده کنید.
          </Text>

          {securitySettings.pinEnabled && (
            <TouchableOpacity
              style={styles.disableBtn}
              onPress={handleDisableSecurity}
              activeOpacity={0.7}
            >
              <Text style={styles.disableBtnText}>غیرفعال کردن قفل امنیتی</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.startBtn}
            onPress={() => { setPin(''); setError(''); setStep('setPin'); }}
            activeOpacity={0.7}
          >
            <Shield color={colors.background} size={20} />
            <Text style={styles.startBtnText}>
              {securitySettings.pinEnabled ? 'تغییر رمز عبور' : 'تنظیم رمز عبور'}
            </Text>
          </TouchableOpacity>

          {securitySettings.pinEnabled && (
            <TouchableOpacity
              style={styles.lockNowBtn}
              onPress={handleLockNow}
              activeOpacity={0.7}
            >
              <Lock color={colors.gold} size={18} />
              <Text style={styles.lockNowBtnText}>امتحان قفل — قفل کردن برنامه الآن</Text>
            </TouchableOpacity>
          )}

          {biometricSupported && (
            <TouchableOpacity
              style={[styles.biometricRow, biometricEnabled && styles.biometricRowActive]}
              onPress={handleBiometricToggle}
              activeOpacity={0.7}
            >
              <View style={styles.checkboxDot}>
                {biometricEnabled && <CircleDot color={colors.gold} size={20} />}
                {!biometricEnabled && <View style={styles.emptyDot} />}
              </View>
              <View style={styles.biometricInfo}>
                <Text style={styles.biometricLabel}>ورود با {sensorLabel}</Text>
                <Text style={styles.biometricSub}>با احراز هویت زیستی سریع‌تر وارد شوید</Text>
              </View>
              {sensorLabel === 'Face ID'
                ? <ScanFace color={biometricEnabled ? colors.gold : colors.textMuted} size={24} />
                : <Fingerprint color={biometricEnabled ? colors.gold : colors.textMuted} size={24} />}
            </TouchableOpacity>
          )}

          <View style={styles.timeoutSection}>
            <Text style={styles.timeoutTitle}>قفل خودکار پس از:</Text>
            <View style={styles.timeoutOptions}>
              {lockTimeoutOptions.map((opt) => (
                <TouchableOpacity
                  key={opt.value}
                  style={[styles.timeoutChip, autoLockTimeout === opt.value && styles.timeoutChipActive]}
                  onPress={() => setAutoLockTimeout(opt.value)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.timeoutChipText, autoLockTimeout === opt.value && styles.timeoutChipTextActive]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      )}

      {(step === 'setPin' || step === 'confirmPin') && (
        <View style={styles.content}>
          <Text style={styles.pinTitle}>
            {step === 'setPin' ? 'رمز عبور جدید را وارد کنید' : 'رمز عبور را تکرار کنید'}
          </Text>
          <Text style={styles.pinSubtitle}>
            {step === 'setPin'
              ? 'یک رمز عبور ۴ تا ۶ رقمی انتخاب کنید'
              : 'برای تأیید، مجدداً همان رمز را وارد کنید'}
          </Text>

          <Animated.View style={[styles.pinInputContainer, { transform: [{ translateX: shakeAnim }] }]}>
            <TextInput
              style={styles.pinInput}
              value={step === 'setPin' ? pin : confirmPin}
              onChangeText={(text: string) => {
                const numeric = text.replace(/[^0-9]/g, '').slice(0, 6);
                if (step === 'setPin') {
                  setPin(numeric);
                } else {
                  setConfirmPin(numeric);
                }
                setError('');
              }}
              keyboardType="number-pad"
              maxLength={6}
              secureTextEntry
              autoFocus
              textAlign="center"
              placeholder="******"
              placeholderTextColor={colors.textMuted}
            />
          </Animated.View>

          <View style={styles.pinDots}>
            {Array.from({ length: 6 }).map((_, i) => {
              const currentPin = step === 'setPin' ? pin : confirmPin;
              return (
                <View
                  key={i}
                  style={[
                    styles.pinDotItem,
                    i < currentPin.length && styles.pinDotItemFilled,
                  ]}
                />
              );
            })}
          </View>

          {error ? <Text style={styles.errorMsg}>{error}</Text> : null}

          <TouchableOpacity
            style={styles.pinActionBtn}
            onPress={step === 'setPin' ? handleSetPin : handleConfirmPin}
            activeOpacity={0.7}
          >
            <Check color={colors.background} size={20} />
            <Text style={styles.pinActionBtnText}>
              {step === 'setPin' ? 'ادامه' : 'تأیید و ذخیره'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.backToIntroBtn}
            onPress={() => { setPin(''); setConfirmPin(''); setError(''); setStep('intro'); }}
            activeOpacity={0.7}
          >
            <Text style={styles.backToIntroText}>بازگشت</Text>
          </TouchableOpacity>
        </View>
      )}

      {step === 'done' && (
        <View style={styles.content}>
          <View style={styles.doneIconContainer}>
            <Check color={colors.profit} size={48} />
          </View>
          <Text style={styles.doneTitle}>تنظیمات امنیتی ذخیره شد</Text>
          <Text style={styles.doneDesc}>
            از این پس با رمز عبور {biometricEnabled ? 'یا اثر انگشت/چهره ' : ''}وارد برنامه خواهید شد.
          </Text>
          <TouchableOpacity
            style={styles.doneBtn}
            onPress={() => dismissToRoot()}
            activeOpacity={0.7}
          >
            <Text style={styles.doneBtnText}>بازگشت به تنظیمات</Text>
          </TouchableOpacity>
        </View>
      )}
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
  content: {
    flex: 1,
    padding: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconLargeContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: colors.gold + '15',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xl,
    borderWidth: 1,
    borderColor: colors.gold + '30',
  },
  mainTitle: {
    fontSize: fontSize.xxl,
    fontWeight: '800' as const,
    color: colors.text,
    marginBottom: spacing.md,
  },
  mainDesc: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: spacing.xxl,
    maxWidth: 320,
  },
  startBtn: {
    backgroundColor: colors.gold,
    borderRadius: borderRadius.xl,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.xxl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.lg,
    width: '100%',
    justifyContent: 'center',
  },
  startBtnText: {
    color: colors.background,
    fontSize: fontSize.lg,
    fontWeight: '800' as const,
  },
  lockNowBtn: {
    borderWidth: 1,
    borderColor: colors.gold + '40',
    backgroundColor: colors.gold + '0A',
    borderRadius: borderRadius.xl,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xxl,
    marginBottom: spacing.lg,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  lockNowBtnText: {
    color: colors.gold,
    fontSize: fontSize.md,
    fontWeight: '700' as const,
  },
  disableBtn: {
    borderWidth: 1,
    borderColor: colors.loss,
    borderRadius: borderRadius.xl,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xxl,
    marginBottom: spacing.lg,
    width: '100%',
    alignItems: 'center',
  },
  disableBtnText: {
    color: colors.loss,
    fontSize: fontSize.md,
    fontWeight: '700' as const,
  },
  biometricRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    gap: spacing.md,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    width: '100%',
  },
  biometricRowActive: {
    borderColor: colors.gold + '50',
    backgroundColor: colors.gold + '0A',
  },
  checkboxDot: {
    width: 28,
    height: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: colors.textMuted,
  },
  biometricInfo: {
    flex: 1,
    alignItems: 'flex-end',
  },
  biometricLabel: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: '600' as const,
    textAlign: 'right',
  },
  biometricSub: {
    color: colors.textMuted,
    fontSize: fontSize.xs,
    textAlign: 'right',
    marginTop: 2,
  },
  timeoutSection: {
    width: '100%',
    marginTop: spacing.xl,
  },
  timeoutTitle: {
    fontSize: fontSize.md,
    fontWeight: '600' as const,
    color: colors.textSecondary,
    textAlign: 'right',
    marginBottom: spacing.md,
  },
  timeoutOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    justifyContent: 'flex-end',
  },
  timeoutChip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  timeoutChipActive: {
    backgroundColor: colors.gold,
    borderColor: colors.gold,
  },
  timeoutChipText: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    fontWeight: '600' as const,
  },
  timeoutChipTextActive: {
    color: colors.background,
  },
  pinTitle: {
    fontSize: fontSize.xl,
    fontWeight: '700' as const,
    color: colors.text,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  pinSubtitle: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    marginBottom: spacing.xxl,
    textAlign: 'center',
  },
  pinInputContainer: {
    width: '100%',
    marginBottom: spacing.lg,
  },
  pinInput: {
    backgroundColor: colors.inputBg,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    color: colors.text,
    fontSize: fontSize.xxxl,
    fontWeight: '800' as const,
    letterSpacing: 8,
    borderWidth: 1,
    borderColor: colors.gold + '40',
    height: 64,
  },
  pinDots: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  pinDotItem: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 1.2,
    borderColor: colors.border,
  },
  pinDotItemFilled: {
    backgroundColor: colors.gold,
    borderColor: colors.gold,
  },
  errorMsg: {
    color: colors.loss,
    fontSize: fontSize.md,
    fontWeight: '600' as const,
    marginBottom: spacing.lg,
    textAlign: 'center',
  },
  pinActionBtn: {
    backgroundColor: colors.gold,
    borderRadius: borderRadius.xl,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.xxl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
    width: '100%',
    justifyContent: 'center',
  },
  pinActionBtnText: {
    color: colors.background,
    fontSize: fontSize.lg,
    fontWeight: '800' as const,
  },
  backToIntroBtn: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xxl,
  },
  backToIntroText: {
    color: colors.textMuted,
    fontSize: fontSize.md,
    fontWeight: '600' as const,
  },
  doneIconContainer: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.profit + '15',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xl,
    borderWidth: 1,
    borderColor: colors.profit + '40',
  },
  doneTitle: {
    fontSize: fontSize.xl,
    fontWeight: '800' as const,
    color: colors.text,
    marginBottom: spacing.md,
  },
  doneDesc: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: spacing.xxl,
    maxWidth: 300,
  },
  doneBtn: {
    backgroundColor: colors.gold,
    borderRadius: borderRadius.xl,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.xxl,
    width: '100%',
    alignItems: 'center',
  },
  doneBtnText: {
    color: colors.background,
    fontSize: fontSize.lg,
    fontWeight: '800' as const,
  },
});


// NoHistoryGuard: a direct mount (deep link, notification, Expo Go relaunch)
// has no history — go to the dashboard immediately instead of dead-ending.
// X itself never uses RESET or replace: with history present it always
// dismisses back to where the user came from (dismissToRoot / router.back).
export default function SecuritySetupScreenGuarded() {
  // State-based direct-mount guard: the imperative router is unavailable
  // during the first render (router.canGoBack() would throw on a cold launch
  // at this screen), so the decision reads the root navigation state instead.
  const isInitialRoute = useIsInitialRoute('security-setup');
  if (isInitialRoute) return <Redirect href="/" />;
  return <SecuritySetupScreen />;
}
