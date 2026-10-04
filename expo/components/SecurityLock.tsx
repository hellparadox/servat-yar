import React, { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import {
  View, Text, StyleSheet, Pressable, Animated, Platform, Vibration,
} from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { Fingerprint, ScanFace, ScanEye, Delete, Wallet } from 'lucide-react-native';
import { colors, spacing, borderRadius, fontSize } from '@/constants/theme';

/** Seconds the keypad stays disabled after every 5 failed attempts. */
const LOCKOUT_SECONDS = 30;
const FAILED_ATTEMPTS_PER_LOCKOUT = 5;

/** Persian numeral shown on each NumPad key (input value stays latin). */
const FA_DIGITS: Record<string, string> = {
  '0': '۰', '1': '۱', '2': '۲', '3': '۳', '4': '۴',
  '5': '۵', '6': '۶', '7': '۷', '8': '۸', '9': '۹',
};

interface SecurityLockProps {
  correctPinHash: string;
  /** Length of the stored PIN (4–6 digits) — must match what was set in security-setup. */
  pinLength: number;
  biometricEnabled: boolean;
  onUnlock: () => void;
}

type BiometricIcon = typeof Fingerprint | typeof ScanFace | typeof ScanEye;

interface AnimatedKeyProps {
  onPress: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel: string;
  children: React.ReactNode;
}

/** NumPad key with a springy press-in/press-out scale animation. */
function AnimatedKey({ onPress, disabled = false, style, accessibilityLabel, children }: AnimatedKeyProps) {
  const scale = useRef(new Animated.Value(1)).current;

  const pressIn = useCallback(() => {
    Animated.spring(scale, { toValue: 0.88, speed: 45, bounciness: 4, useNativeDriver: true }).start();
  }, [scale]);

  const pressOut = useCallback(() => {
    Animated.spring(scale, { toValue: 1, speed: 30, bounciness: 7, useNativeDriver: true }).start();
  }, [scale]);

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        onPress={onPress}
        onPressIn={pressIn}
        onPressOut={pressOut}
        disabled={disabled}
        style={({ pressed }) => [styles.keyBtn, pressed ? styles.keyBtnPressed : null, style]}
        accessibilityLabel={accessibilityLabel}
        accessibilityRole="button"
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}

export default function SecurityLock({
  correctPinHash,
  pinLength,
  biometricEnabled,
  onUnlock,
}: SecurityLockProps) {
  const [pin, setPin] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [attempts, setAttempts] = useState<number>(0);
  const [lockoutLeft, setLockoutLeft] = useState<number>(0);
  const [hwSupported, setHwSupported] = useState<boolean>(false);
  const [isAuthenticating, setIsAuthenticating] = useState<boolean>(false);
  const [BiometricIcon, setBiometricIcon] = useState<BiometricIcon>(Fingerprint);
  const [bioLabel, setBioLabel] = useState<string>('اثر انگشت');
  const shakeAnim = useRef(new Animated.Value(0)).current;
  const dotOpacity = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0.6)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const pulseOpacity = useRef(new Animated.Value(0.35)).current;
  const autoTriggered = useRef(false);

  const biometricAvailable = biometricEnabled && hwSupported && Platform.OS !== 'web';
  const isLockedOut = lockoutLeft > 0;

  /** Strong double-buzz vibration + error haptic for failed unlock attempts. */
  const buzzError = useCallback(() => {
    if (Platform.OS === 'web') return;
    Vibration.vibrate([0, 60, 50, 60]);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
  }, []);

  const shake = useCallback(() => {
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 12, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -12, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 8, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -8, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 50, useNativeDriver: true }),
    ]).start();
  }, [shakeAnim]);

  // Detect sensor type so the UI shows the right icon/label (Face ID vs fingerprint vs iris).
  useEffect(() => {
    void (async () => {
      try {
        if (Platform.OS === 'web') return;
        const [hasHardware, isEnrolled, types] = await Promise.all([
          LocalAuthentication.hasHardwareAsync(),
          LocalAuthentication.isEnrolledAsync(),
          LocalAuthentication.supportedAuthenticationTypesAsync(),
        ]);
        setHwSupported(hasHardware && isEnrolled);
        if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
          setBiometricIcon(ScanFace);
          setBioLabel('اسکن چهره');
        } else if (types.includes(LocalAuthentication.AuthenticationType.IRIS)) {
          setBiometricIcon(ScanEye);
          setBioLabel('اسکن عنبیه');
        }
      } catch {
        setHwSupported(false);
      }
    })();
  }, []);

  const checkBiometric = useCallback(async () => {
    if (!biometricAvailable || isAuthenticating || isLockedOut) return;
    setIsAuthenticating(true);
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'برای باز کردن برنامه هویت خود را تأیید کنید',
        fallbackLabel: 'رمز عبور',
        disableDeviceFallback: false,
      });
      if (result.success) {
        if (Platform.OS !== 'web') {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
        onUnlock();
      } else {
        // User cancelled or the sensor rejected — give visible feedback, PIN stays available.
        buzzError();
        shake();
        setError(bioFailMessage(result, bioLabel));
      }
    } catch {
      setError(`${bioLabel} در دسترس نیست — رمز را وارد کنید`);
    } finally {
      setIsAuthenticating(false);
    }
  }, [biometricAvailable, isAuthenticating, isLockedOut, onUnlock, buzzError, shake, bioLabel]);

  // Prompt biometrics automatically once, when the lock screen appears.
  useEffect(() => {
    if (!biometricEnabled || autoTriggered.current) return;
    const timer = setTimeout(() => {
      autoTriggered.current = true;
      void checkBiometric();
    }, 400);
    return () => clearTimeout(timer);
  }, [biometricEnabled, checkBiometric]);

  // Lockout countdown after repeated failed attempts.
  useEffect(() => {
    if (lockoutLeft <= 0) return;
    const timer = setInterval(() => {
      setLockoutLeft(prev => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [lockoutLeft]);

  // Entrance: logo springs in, PIN dots fade in shortly after.
  useEffect(() => {
    Animated.parallel([
      Animated.spring(logoScale, { toValue: 1, bounciness: 8, useNativeDriver: true }),
      Animated.timing(logoOpacity, { toValue: 1, duration: 400, useNativeDriver: true }),
      Animated.timing(dotOpacity, { toValue: 1, duration: 500, delay: 150, useNativeDriver: true }),
    ]).start();
  }, [logoScale, logoOpacity, dotOpacity]);

  // Subtle breathing glow behind the app logo.
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulseOpacity, { toValue: 0.85, duration: 1400, useNativeDriver: true }),
      Animated.timing(pulseOpacity, { toValue: 0.25, duration: 1400, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [pulseOpacity]);

  const handleKeyPress = useCallback((digit: string) => {
    if (isLockedOut) return;
    if (Platform.OS !== 'web') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    setPin((prev: string) => {
      if (prev.length >= pinLength) return prev;
      const newPin = prev + digit;

      if (newPin.length === pinLength) {
        const inputHash = simpleHash(newPin);
        if (inputHash === correctPinHash) {
          setError('');
          setTimeout(() => onUnlock(), 150);
        } else {
          buzzError();
          shake();
          setError('رمز اشتباه است');
          setAttempts(a => {
            const next = a + 1;
            if (next % FAILED_ATTEMPTS_PER_LOCKOUT === 0) {
              setLockoutLeft(LOCKOUT_SECONDS);
              setError(`تلاش‌های ناموفق زیاد است — ${LOCKOUT_SECONDS} ثانیه صبر کنید`);
              if (Platform.OS !== 'web') {
                void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
              }
            }
            return next;
          });
          setTimeout(() => {
            setPin('');
            setError('');
          }, 500);
        }
        return newPin;
      }
      return newPin;
    });
  }, [correctPinHash, onUnlock, buzzError, shake, pinLength, isLockedOut]);

  const handleDelete = useCallback(() => {
    if (Platform.OS !== 'web') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    setPin((prev: string) => prev.slice(0, -1));
    setError('');
  }, []);

  const dots = useMemo(() => (
    <View style={styles.dotsRow}>
      {Array.from({ length: pinLength }).map((_, i) => (
        <View
          key={i}
          style={[
            styles.dot,
            i < pin.length && styles.dotFilled,
            i === pinLength - 1 && error ? styles.dotError : null,
          ]}
        />
      ))}
    </View>
  ), [pin, error, pinLength]);

  const keypad = useMemo(() => {
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'bio', '0', 'delete'];
    return (
      <View style={styles.keypad}>
        {keys.map((key) => {
          if (key === 'bio') {
            // Keep the 3×4 grid aligned: show the biometric key only when usable.
            if (!biometricAvailable) {
              return <View key={key} style={styles.keyBtn} />;
            }
            return (
              <AnimatedKey
                key={key}
                style={[styles.keyBtnBio, isLockedOut && styles.keyBtnDisabled]}
                onPress={() => { void checkBiometric(); }}
                disabled={isLockedOut || isAuthenticating}
                accessibilityLabel={`ورود با ${bioLabel}`}
              >
                <BiometricIcon
                  color={isLockedOut ? colors.textMuted : colors.gold}
                  size={30}
                />
              </AnimatedKey>
            );
          }
          if (key === 'delete') {
            return (
              <AnimatedKey
                key={key}
                style={isLockedOut ? styles.keyBtnDisabled : null}
                onPress={handleDelete}
                disabled={pin.length === 0 || isLockedOut}
                accessibilityLabel="پاک کردن رقم آخر"
              >
                <Delete color={pin.length === 0 || isLockedOut ? colors.textMuted : colors.textSecondary} size={26} />
              </AnimatedKey>
            );
          }
          return (
            <AnimatedKey
              key={key}
              style={isLockedOut ? styles.keyBtnDisabled : null}
              onPress={() => handleKeyPress(key)}
              disabled={isLockedOut}
              accessibilityLabel={`کلید ${FA_DIGITS[key] ?? key}`}
            >
              <Text style={[styles.keyText, isLockedOut && styles.keyTextDisabled]}>
                {FA_DIGITS[key] ?? key}
              </Text>
            </AnimatedKey>
          );
        })}
      </View>
    );
  }, [handleKeyPress, handleDelete, checkBiometric, pin.length, biometricAvailable, isLockedOut, isAuthenticating, BiometricIcon, bioLabel]);

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        {/* App logo — same gold gradient badge as the splash screen, with a breathing glow. */}
        <View style={styles.logoWrap}>
          <Animated.View style={[styles.logoGlow, { opacity: pulseOpacity }]} pointerEvents="none" />
          <Animated.View style={{ opacity: logoOpacity, transform: [{ scale: logoScale }] }}>
            <LinearGradient
              colors={['#FFD700', '#F0A030', '#FFD700']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.logoGradient}
            >
              <Wallet color="#1a1a2e" size={40} strokeWidth={2.5} />
            </LinearGradient>
          </Animated.View>
        </View>

        <Text style={styles.title}>ورود امن</Text>
        <Text style={styles.subtitle}>
          {biometricAvailable
            ? `با ${bioLabel} یا رمز عبور وارد شوید`
            : 'رمز عبور خود را وارد کنید'}
        </Text>

        <Animated.View style={{ opacity: dotOpacity, transform: [{ translateX: shakeAnim }] }}>
          {dots}
        </Animated.View>

        {error ? (
          <Text style={styles.errorText}>{error}</Text>
        ) : (
          <View style={styles.errorPlaceholder} />
        )}

        {attempts > 0 && attempts % FAILED_ATTEMPTS_PER_LOCKOUT !== 0 && (
          <Text style={styles.warningText}>
            تلاش ناموفق: {attempts} — با دقت وارد کنید
          </Text>
        )}

        {isLockedOut && (
          <Text style={styles.warningText}>
            صفحه کلید تا {lockoutLeft} ثانیه قفل است
          </Text>
        )}

        {biometricAvailable && !isLockedOut && (
          <AnimatedKey
            style={styles.bioCta}
            onPress={() => { void checkBiometric(); }}
            disabled={isAuthenticating}
            accessibilityLabel={`ورود با ${bioLabel}`}
          >
            <View style={styles.bioCtaInner}>
              <BiometricIcon color={colors.gold} size={20} />
              <Text style={styles.bioCtaText}>
                {isAuthenticating ? 'در حال تأیید هویت…' : `ورود با ${bioLabel}`}
              </Text>
            </View>
          </AnimatedKey>
        )}
      </View>

      {keypad}
    </View>
  );
}

/**
 * Maps a failed `authenticateAsync` result to a clear Persian message so the user
 * knows exactly WHY biometrics failed (cancel / not enrolled / lockout / mismatch).
 */
function bioFailMessage(result: LocalAuthentication.LocalAuthenticationResult, label: string): string {
  const raw: unknown = (result as { error?: unknown }).error;
  const code = typeof raw === 'string'
    ? raw
    : raw && typeof raw === 'object' && 'code' in raw
      ? String((raw as { code: unknown }).code)
      : '';
  if (code.includes('cancel')) return 'تأیید لغو شد — می‌توانید دوباره امتحان کنید';
  if (code.includes('not_enrolled')) return `هیچ چهره‌ای ثبت نشده — ابتدا ${label} را در تنظیمات گوشی ثبت کنید`;
  if (code.includes('lockout')) return 'تلاش‌های ناموفق زیاد بود — چند لحظه صبر کنید و دوباره امتحان کنید';
  if (code.includes('not_available')) return `${label} در دسترس نیست — رمز را وارد کنید`;
  if (code.includes('fail')) return `شناسایی ${label} ناموفق بود — رمز را وارد کنید`;
  return `${label} ناموفق بود — رمز را وارد کنید`;
}

function simpleHash(input: string): string {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    const char = input.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return 'hash_' + Math.abs(hash).toString(36);
}

export { simpleHash, bioFailMessage };

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
  },
  content: {
    alignItems: 'center',
    marginBottom: spacing.xxl,
  },
  logoWrap: {
    width: 124,
    height: 124,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  logoGlow: {
    position: 'absolute',
    width: 122,
    height: 122,
    borderRadius: 61,
    backgroundColor: colors.gold + '22',
  },
  logoGradient: {
    width: 84,
    height: 84,
    borderRadius: 42,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: colors.gold,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 16,
    elevation: 8,
  },
  title: {
    fontSize: fontSize.xxl,
    fontWeight: '800' as const,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  subtitle: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    marginBottom: spacing.xxl,
    textAlign: 'center',
  },
  dotsRow: {
    flexDirection: 'row',
    gap: spacing.lg,
    marginBottom: spacing.sm,
  },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: 'transparent',
  },
  dotFilled: {
    backgroundColor: colors.gold,
    borderColor: colors.gold,
    shadowColor: colors.gold,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 8,
    elevation: 3,
  },
  dotError: {
    backgroundColor: colors.loss,
    borderColor: colors.loss,
  },
  errorText: {
    color: colors.loss,
    fontSize: fontSize.md,
    fontWeight: '600' as const,
    marginTop: spacing.md,
    textAlign: 'center',
    minHeight: 24,
  },
  errorPlaceholder: {
    height: 24,
    marginTop: spacing.md,
  },
  bioCta: {
    marginTop: spacing.lg,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.gold + '40',
    backgroundColor: colors.gold + '0F',
  },
  bioCtaInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xxl,
  },
  bioCtaText: {
    color: colors.gold,
    fontSize: fontSize.md,
    fontWeight: '700' as const,
  },
  warningText: {
    color: colors.orange,
    fontSize: fontSize.sm,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  keypad: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.md,
  },
  keyBtn: {
    width: 74,
    height: 74,
    borderRadius: 37,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  keyBtnPressed: {
    backgroundColor: colors.gold + '14',
    borderColor: colors.gold + '55',
  },
  keyBtnBio: {
    borderColor: colors.gold + '50',
    backgroundColor: colors.gold + '0A',
  },
  keyBtnDisabled: {
    opacity: 0.45,
  },
  keyText: {
    fontSize: fontSize.xxxl,
    fontWeight: '700' as const,
    color: colors.text,
  },
  keyTextDisabled: {
    color: colors.textMuted,
  },
});
