// Must stay the FIRST import: supabase-js needs crypto.getRandomValues on RN (Hermes has none).
import 'react-native-get-random-values';
// Hermes has no WebCrypto either — supabase PKCE needs crypto.subtle.digest (SHA-256).
import '@/lib/crypto-subtle-polyfill';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppState, AppStateStatus, DeviceEventEmitter, Platform, StyleSheet, View } from "react-native";
import { colors } from "@/constants/theme";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { StatusBar } from "expo-status-bar";
import { AppProvider, useApp } from "@/providers/AppProvider";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import AnimatedSplash from "@/components/AnimatedSplash";
import SecurityLock from "@/components/SecurityLock";


void SplashScreen.preventAutoHideAsync();

// TEMP DEBUG: React logs "Maximum update depth exceeded" with the message only —
// surface the full JS + component stack so the looping component is identifiable
// in remote logs. No-op in release.
if (__DEV__) {
  const origError = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    const first = args[0];
    if (typeof first === "string" && first.includes("Maximum update depth")) {
      const err = args.find((a): a is Error => a instanceof Error);
      const componentStack = args.find((a) => typeof a === "string" && a.includes("\n    in ")) as string | undefined;
      origError(
        "MUDE_STACK>>> " +
          (err?.stack ?? "(no Error object)") +
          (componentStack ? "\nMUDE_COMPONENTS>>>" + componentStack : ""),
      );
    }
    origError(...args);
  };
}

const queryClient = new QueryClient();

// The address this page load was OPENED on, read once before the navigator
// rewrites it. While loading, the only open screen is sign-in, so the live URL
// reads "/sign-in" when loading ends; testing that live URL reloaded the page
// after every load, forever (one full cloud pull each time).
const WEB_ENTRY_PATH =
  Platform.OS === "web" && typeof window !== "undefined" ? window.location.pathname : "/";

function RootLayoutNav() {
  const { user, isLoading: authLoading } = useAuth();
  const { hasOnboarded, isLoading, securitySettings } = useApp();
  const [splashVisible, setSplashVisible] = useState(false); // bisect
  const [isLocked, setIsLocked] = useState(false);
  const nativeSplashHidden = useRef(false);
  const lastActiveTime = useRef<number>(Date.now());
  const appState = useRef<AppStateStatus>('active');

  // Web entry normalization: the hosted web preview can mount the app directly
  // at a deep path (e.g. the old /reports URL) with no navigation history, so
  // the app must always START at the tabs root. (Two root causes fixed here:
  // the route name "reports" collided with expo-router 58's web routing and
  // hijacked the initial route — renamed to financial-reports — and router
  // .replace() desyncs the stack on a direct web mount, so we hard-navigate
  // once per page load instead. Deep screens remain reachable through in-app
  // navigation, settings → reports, but never as the entry.) Native keeps its
  // own behavior (+native-intent.tsx already redirects system paths to '/').
  const webEntryChecked = useRef(false);
  useEffect(() => {
    if (Platform.OS !== "web" || webEntryChecked.current) return;
    if (authLoading || isLoading) return;
    webEntryChecked.current = true;
    const p = WEB_ENTRY_PATH;
    if (p !== "/" && p !== "" && !p.endsWith("/index.html")) {
      window.location.replace("/");
    }
  }, [authLoading, isLoading]);

  // Cold-launch entry normalization is STRUCTURAL, not effect-based: the native
  // side redirects system deep paths to "/" once per launch (+native-intent.tsx
  // redirectSystemPath), and every root modal screen guards itself at render
  // time (useIsInitialRoute in lib/navigation.ts). A previous
  // useEffect here called router.replace("/") whenever the root navigation
  // state changed — on a cold launch at a deep modal that re-armed on every
  // nav transition and could loop into "Maximum update depth exceeded" with
  // no tab bar visible. Never reintroduce an effect depending on navigation
  // state to normalize entry.

  const handleSplashFinish = useCallback(() => {
    setSplashVisible(false);
  }, []);

  // Hide native splash screen when animated splash is ready to show
  useEffect(() => {
    if (!isLoading && !nativeSplashHidden.current) {
      nativeSplashHidden.current = true;
      // Small delay so the animated splash renders first, then hide native one
      const timer = setTimeout(() => {
        void SplashScreen.hideAsync();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [isLoading]);

  // Security lock logic (signed-in users only)
  useEffect(() => {
    if (!user || !securitySettings.pinEnabled || !securitySettings.pinHash) return;

    const handleAppStateChange = (nextState: AppStateStatus) => {
      const timeout = securitySettings.autoLockTimeout || 5;
      
      if (appState.current.match(/active/) && nextState.match(/inactive|background/)) {
        // Going to background
        lastActiveTime.current = Date.now();
      }
      
      if (appState.current.match(/inactive|background/) && nextState === 'active') {
        // Coming back to foreground
        if (timeout === 0) {
          // Lock immediately
          setIsLocked(true);
        } else {
          const elapsed = (Date.now() - lastActiveTime.current) / 1000 / 60;
          if (elapsed >= timeout) {
            setIsLocked(true);
          }
        }
      }
      
      appState.current = nextState;
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);
    
    return () => {
      subscription.remove();
    };
  }, [user, securitySettings]);

  // Lock on cold start whenever a PIN is set — reopening the app must always require auth.
  // (Previously the lock only engaged after backgrounding past the auto-lock timeout,
  // which made the feature look broken after a fresh app open or a preview reload.)
  useEffect(() => {
    if (authLoading || isLoading) return;
    if (user && securitySettings.pinEnabled && securitySettings.pinHash) {
      setIsLocked(true);
    }
  }, [authLoading, isLoading, user, securitySettings.pinEnabled, securitySettings.pinHash]);

  const handleUnlock = useCallback(() => {
    setIsLocked(false);
  }, []);

  // "Lock now" from security-setup: instantly lock so the user can try the new lock screen.
  useEffect(() => {
    if (!user || !securitySettings.pinEnabled || !securitySettings.pinHash) return;
    const sub = DeviceEventEmitter.addListener('RORK_LOCK_NOW', () => {
      setIsLocked(true);
    });
    return () => sub.remove();
  }, [user, securitySettings.pinEnabled, securitySettings.pinHash]);

  const ready = !authLoading && !isLoading;

  // First screen is decided here (after navigator is mounted) via Stack.Protected —
  // individual screens never navigate on their own during startup. The guards all
  // read `ready` so nothing renders from stale half-loaded state; while loading the
  // loading backdrop below covers the (temporarily screen-less) navigator.
  return (
    <>
    <Stack screenOptions={{ headerShown: false }}>
      {/* EVERY screen needs a guard. expo-router keeps a guarded screen
          registered and redirects it to the first UNGUARDED route in file-name
          order, so an unguarded modal (add-debt) became the landing screen after
          sign-in and after sign-out. */}
      {/* While !ready this is the ONLY open guard, so the navigator always has
          at least one mounted screen — expo-router's RoutingQueueDrainer must be
          able to resolve the initial intent, and a screen-less Stack makes it
          re-process forever -> "Maximum update depth exceeded" (white screen).
          The placeholder sign-in render is invisible: the loading backdrop below
          covers the whole navigator until ready flips. */}
      <Stack.Protected guard={!ready || !user}>
        <Stack.Screen name="sign-in" options={{ headerShown: false, animation: "fade" }} />
      </Stack.Protected>
      <Stack.Protected guard={ready && !!user && !hasOnboarded}>
        <Stack.Screen name="onboarding" options={{ headerShown: false, animation: "fade" }} />
      </Stack.Protected>
      <Stack.Protected guard={ready && !!user && hasOnboarded}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="add-transaction" options={{ presentation: "modal", headerShown: false }} />
        <Stack.Screen name="edit-transaction" options={{ presentation: "modal", headerShown: false }} />
        <Stack.Screen name="add-gold" options={{ presentation: "modal", headerShown: false }} />
        <Stack.Screen name="add-installment" options={{ presentation: "modal", headerShown: false }} />
        <Stack.Screen name="add-savings-goal" options={{ presentation: "modal", headerShown: false }} />
        <Stack.Screen name="advisor-detail" options={{ presentation: "modal", headerShown: false }} />
        <Stack.Screen name="add-debt" options={{ presentation: "modal", headerShown: false }} />
        <Stack.Screen name="add-subscription" options={{ presentation: "modal", headerShown: false }} />
        <Stack.Screen name="add-price-alert" options={{ presentation: "modal", headerShown: false }} />
        <Stack.Screen name="currency-converter" options={{ presentation: "modal", headerShown: false }} />
        <Stack.Screen name="sms-bank" options={{ presentation: "modal", headerShown: false }} />
        <Stack.Screen name="settings" options={{ presentation: "modal", headerShown: false }} />
        <Stack.Screen name="security-setup" options={{ presentation: "modal", headerShown: false }} />
        <Stack.Screen name="financial-reports" options={{ presentation: "modal", headerShown: false }} />
        <Stack.Screen name="financial-calendar" options={{ presentation: "modal", headerShown: false }} />
        <Stack.Screen name="monthly-comparison" options={{ presentation: "modal", headerShown: false }} />
        <Stack.Screen name="balance-forecast" options={{ presentation: "modal", headerShown: false }} />
        <Stack.Screen name="loan-calculator" options={{ presentation: "modal", headerShown: false }} />
      </Stack.Protected>
    </Stack>
    {/* Loading backdrop: covers the navigator while auth/app data load (the
        native splash stays up until then, so this is only a safety net). */}
    {!ready && <View style={styles.loadingBackdrop} />}
    {/* Animated splash overlay (rendered on top, navigator stays mounted). */}
    {splashVisible && (
      <View style={StyleSheet.absoluteFill}>
        <AnimatedSplash onFinish={handleSplashFinish} />
      </View>
    )}
    {/* Security lock overlay: signed-in users with a PIN see it on top of the
        app instead of INSTEAD of it, so the navigation root never unmounts. */}
    {user && securitySettings.pinEnabled && securitySettings.pinHash && isLocked && (
      <View style={StyleSheet.absoluteFill}>
        <SecurityLock
          correctPinHash={securitySettings.pinHash}
          pinLength={securitySettings.pinLength ?? 5}
          biometricEnabled={securitySettings.biometricEnabled}
          onUnlock={handleUnlock}
        />
      </View>
    )}
    </>
  );
}

const styles = StyleSheet.create({
  loadingBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.background,
  },
});

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <GestureHandlerRootView style={{ flex: 1 }}>
          <AppProvider>
            <StatusBar style="light" />
            <RootLayoutNav />
            {/* SyncNotice removed for bisect */}
          </AppProvider>
        </GestureHandlerRootView>
      </AuthProvider>
    </QueryClientProvider>
  );
}
