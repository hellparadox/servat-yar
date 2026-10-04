import {
  ActivityIndicator, KeyboardAvoidingView, Platform, StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Wallet, Cloud, ShieldCheck } from 'lucide-react-native';
import { useAuth } from '@/hooks/useAuth';
import { colors, spacing, borderRadius, fontSize } from '@/constants/theme';

export default function SignInScreen() {
  const { isSigningIn, error, signIn, clearError } = useAuth();

  const handleGoogle = () => {
    clearError();
    void signIn('google');
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.inner}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.logoWrap}>
          <LinearGradient
            colors={['#FFD700', '#F0A030', '#FFD700']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.logoGradient}
          >
            <Wallet color="#1a1a2e" size={44} strokeWidth={2.5} />
          </LinearGradient>
        </View>

        <Text style={styles.title}>ثروت‌یار</Text>
        <Text style={styles.subtitle}>مدیریت هوشمند دارایی‌های شما</Text>

        <View style={styles.features}>
          <View style={styles.featureRow}>
            <Cloud color={colors.gold} size={18} />
            <Text style={styles.featureText}>داده‌های شما امن در فضای ابری ذخیره می‌شود</Text>
          </View>
          <View style={styles.featureRow}>
            <ShieldCheck color={colors.gold} size={18} />
            <Text style={styles.featureText}>دسترسی هر کاربر فقط به داده‌های خودش</Text>
          </View>
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity onPress={clearError}>
              <Text style={styles.errorDismiss}>بستن</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        <TouchableOpacity
          style={[styles.googleBtn, isSigningIn && styles.btnDisabled]}
          onPress={handleGoogle}
          disabled={isSigningIn}
          activeOpacity={0.8}
        >
          {isSigningIn ? (
            <ActivityIndicator color="#4285F4" />
          ) : (
            <>
              <Text style={styles.googleG}>G</Text>
              <Text style={styles.googleBtnText}>ورود با گوگل</Text>
            </>
          )}
        </TouchableOpacity>

        <Text style={styles.footer}>با ورود، داده‌های شما به‌صورت رمزنگاری‌شده همگام‌سازی می‌شود</Text>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  inner: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
  },
  logoWrap: {
    marginBottom: spacing.xxl,
  },
  logoGradient: {
    width: 104,
    height: 104,
    borderRadius: 52,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.gold,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 24,
    elevation: 12,
  },
  title: {
    fontSize: fontSize.display,
    fontWeight: 'bold',
    color: colors.text,
  },
  subtitle: {
    fontSize: fontSize.lg,
    color: colors.textSecondary,
    marginTop: spacing.sm,
    marginBottom: spacing.xxl,
  },
  features: {
    alignSelf: 'stretch',
    marginBottom: spacing.xxl,
    gap: spacing.md,
  },
  featureRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  featureText: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    flex: 1,
    textAlign: 'right',
  },
  errorBox: {
    alignSelf: 'stretch',
    backgroundColor: 'rgba(255, 82, 82, 0.12)',
    borderWidth: 1,
    borderColor: colors.loss,
    borderRadius: borderRadius.md,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  errorText: {
    color: colors.lossLight,
    fontSize: fontSize.md,
    flex: 1,
    textAlign: 'right',
  },
  errorDismiss: {
    color: colors.loss,
    fontWeight: '600',
    marginLeft: spacing.sm,
  },
  googleBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    backgroundColor: colors.white,
    paddingVertical: spacing.lg + 2,
    paddingHorizontal: spacing.xxl,
    borderRadius: borderRadius.full,
    alignSelf: 'stretch',
    shadowColor: '#4285F4',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  googleG: {
    fontSize: fontSize.xxl,
    fontWeight: 'bold',
    color: '#4285F4',
  },
  googleBtnText: {
    fontSize: fontSize.xl,
    fontWeight: '700',
    color: '#1a1a2e',
  },
  footer: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
    marginTop: spacing.xxl,
    textAlign: 'center',
  },
});
