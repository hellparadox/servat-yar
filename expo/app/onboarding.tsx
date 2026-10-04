import React, { useState, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Animated, Dimensions, Platform, TextInput,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import {
  Wallet, BarChart3, Shield, ChevronLeft, Check,
} from 'lucide-react-native';
import { useApp } from '@/providers/AppProvider';
import { colors, spacing, borderRadius, fontSize } from '@/constants/theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface OnboardingStep {
  icon: React.ComponentType<{ color: string; size: number }>;
  title: string;
  subtitle: string;
  description: string;
  gradient: [string, string];
  accentColor: string;
}

const steps: OnboardingStep[] = [
  {
    icon: Wallet,
    title: 'ثروت‌یار',
    subtitle: 'مدیریت هوشمند مالی',
    description: 'تمام دارایی‌های خود را از نقدینگی، طلا، نقره، ارز و رمزارز در یک‌جا مدیریت کنید و همیشه از وضعیت مالی خود باخبر باشید.',
    gradient: ['#2a2a4a', '#1a1a2e'],
    accentColor: colors.gold,
  },
  {
    icon: BarChart3,
    title: 'گزارش‌های هوشمند',
    subtitle: 'تحلیل درآمد و هزینه',
    description: 'با نمودارهای زیبا و گزارش‌های ماهانه شمسی، الگوی هزینه‌هایتان را بشناسید و پس‌انداز بیشتری داشته باشید.',
    gradient: ['#1a2a3a', '#1a1a2e'],
    accentColor: colors.profit,
  },
  {
    icon: Shield,
    title: 'مشاور سرمایه‌گذاری',
    subtitle: 'تصمیم‌گیری آگاهانه',
    description: 'با ابزارهای شبیه‌سازی سود، ماشین‌حساب طلا و هشدارهای قیمت، بهترین تصمیمات مالی را بگیرید.',
    gradient: ['#2a1a3a', '#1a1a2e'],
    accentColor: colors.purple,
  },
];

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { setUserName, setHasOnboarded } = useApp();

  const [currentStep, setCurrentStep] = useState(0);
  const [name, setName] = useState('');
  const scrollX = useRef(new Animated.Value(0)).current;
  const fadeAnims = useRef(steps.map(() => new Animated.Value(0))).current;

  React.useEffect(() => {
    Animated.timing(fadeAnims[currentStep], {
      toValue: 1,
      duration: 500,
      useNativeDriver: true,
    }).start();
  }, [currentStep, fadeAnims]);

  const handleNext = useCallback(() => {
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    if (currentStep < steps.length - 1) {
      const nextStep = currentStep + 1;
      setCurrentStep(nextStep);
      Animated.timing(scrollX, {
        toValue: nextStep * SCREEN_WIDTH,
        duration: 400,
        useNativeDriver: true,
      }).start();
    }
  }, [currentStep, scrollX]);

  const handleFinish = useCallback(() => {
    if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (name.trim()) {
      setUserName(name.trim());
    }
    setHasOnboarded(true);
    router.replace('/');
  }, [name, setUserName, setHasOnboarded, router]);

  const isLastStep = currentStep === steps.length - 1;

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={styles.stepsContainer}>
        {steps.map((step, index) => {
          const Icon = step.icon;
          const isActive = index === currentStep;

          return (
            <Animated.View
              key={index}
              style={[
                styles.stepPage,
                {
                  opacity: isActive ? fadeAnims[index] : 0,
                  position: isActive ? 'relative' as const : 'absolute' as const,
                  zIndex: isActive ? 1 : 0,
                },
              ]}
            >
              <LinearGradient
                colors={step.gradient}
                style={styles.stepGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              >
                <View style={[styles.iconContainer, { backgroundColor: step.accentColor + '20' }]}>
                  <View style={[styles.iconInner, { backgroundColor: step.accentColor + '30' }]}>
                    <Icon color={step.accentColor} size={48} />
                  </View>
                </View>

                <Text style={[styles.stepTitle, { color: step.accentColor }]}>{step.title}</Text>
                <Text style={styles.stepSubtitle}>{step.subtitle}</Text>
                <Text style={styles.stepDescription}>{step.description}</Text>
              </LinearGradient>
            </Animated.View>
          );
        })}
      </View>

      {isLastStep && (
        <View style={styles.nameSection}>
          <Text style={styles.nameLabel}>نام شما چیست؟</Text>
          <TextInput
            style={styles.nameInput}
            value={name}
            onChangeText={setName}
            placeholder="مثال: علی"
            placeholderTextColor={colors.textMuted}
            textAlign="right"
          />
        </View>
      )}

      <View style={styles.footer}>
        <View style={styles.dotsContainer}>
          {steps.map((_, index) => (
            <View
              key={index}
              style={[
                styles.dot,
                {
                  backgroundColor: index === currentStep ? steps[currentStep].accentColor : colors.textMuted,
                  width: index === currentStep ? 24 : 8,
                },
              ]}
            />
          ))}
        </View>

        <View style={styles.buttonsRow}>
          {!isLastStep ? (
            <>
              <TouchableOpacity style={styles.skipBtn} onPress={handleFinish}>
                <Text style={styles.skipText}>رد شدن</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.nextBtn, { backgroundColor: steps[currentStep].accentColor }]}
                onPress={handleNext}
              >
                <ChevronLeft color="#fff" size={20} />
                <Text style={styles.nextText}>بعدی</Text>
              </TouchableOpacity>
            </>
          ) : (
            <TouchableOpacity
              style={[styles.finishBtn, { backgroundColor: colors.gold }]}
              onPress={handleFinish}
            >
              <Check color={colors.background} size={20} />
              <Text style={styles.finishText}>شروع کنید</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  stepsContainer: {
    flex: 1,
  },
  stepPage: {
    flex: 1,
    width: '100%',
  },
  stepGradient: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xl * 1.5,
  },
  iconContainer: {
    width: 140,
    height: 140,
    borderRadius: 70,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xl * 1.5,
  },
  iconInner: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepTitle: {
    fontSize: 34,
    fontWeight: '800' as const,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  stepSubtitle: {
    fontSize: fontSize.xl,
    fontWeight: '600' as const,
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  stepDescription: {
    fontSize: fontSize.lg,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 28,
  },
  nameSection: {
    paddingHorizontal: spacing.xl * 1.5,
    paddingBottom: spacing.lg,
  },
  nameLabel: {
    fontSize: fontSize.md,
    fontWeight: '600' as const,
    color: colors.textSecondary,
    textAlign: 'right',
    marginBottom: spacing.sm,
  },
  nameInput: {
    backgroundColor: colors.inputBg,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    color: colors.text,
    fontSize: fontSize.xl,
    fontWeight: '600' as const,
    borderWidth: 1,
    borderColor: colors.gold + '40',
    textAlign: 'right',
  },
  footer: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.lg,
    gap: spacing.lg,
  },
  dotsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },
  buttonsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
  },
  skipBtn: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
  },
  skipText: {
    fontSize: fontSize.md,
    color: colors.textMuted,
  },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl * 1.5,
    paddingVertical: spacing.lg,
    borderRadius: borderRadius.full,
  },
  nextText: {
    fontSize: fontSize.lg,
    fontWeight: '700' as const,
    color: '#fff',
  },
  finishBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
    borderRadius: borderRadius.full,
  },
  finishText: {
    fontSize: fontSize.lg,
    fontWeight: '700' as const,
    color: colors.background,
  },
});
