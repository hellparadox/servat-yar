// Must stay the FIRST import: supabase-js needs crypto.getRandomValues on RN (Hermes has none).
import 'react-native-get-random-values';
// Hermes has no WebCrypto either — supabase PKCE needs crypto.subtle.digest (SHA-256).
import '@/lib/crypto-subtle-polyfill';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack, useNavigationContainerRef } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppState, AppStateStatus, DeviceEventEmitter, Platform } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { StatusBar } from "expo-status-bar";
import { AppProvider, useApp } from "@/providers/AppProvider";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import AnimatedSplash from "@/components/AnimatedSplash";
import SecurityLock from "@/components/SecurityLock";
import { setRootNavRef, type RootNavRef } from "@/lib/navigation";


void SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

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
  // Give lib/navigation.ts access to the root navigation ref so dismissToRoot()
  // can do a full stack reset on native when there is no history.
  const navRef = useNavigationContainerRef();
  useEffect(() => {
    setRootNavRef(navRef as unknown as RootNavRef);
  }, [navRef]);

  const webEntryChecked = useRef(false);
  useEffect(() => {
    if (Platform.OS !== "web" || webEntryChecked.current) return;
    if (authLoading || isLoading) return;
    webEntryChecked.current = true;
    const p = window.location.pathname;
    if (p !== "/" && p !== "" && !p.endsWith("/index.html")) {
      window.location.replace("/");
    }
  }, [authLoading, isLoading]);

  // Native entry normalization (web untouched): on a cold launch the initial
  // route can be a deep modal screen (push notification, Expo Go relaunching
  // at a saved URL, deep link). There is no hard location change on native,
  // and router.replace() leaves a desynced stack — so once loading has
  // settled, if the top of the root stack is a deep screen rather than the
  // tabs/sign-in/onboarding, we reset the whole navigation state to the
  // (tabs) root. When the user is signed out or has not onboarded, the
  // Stack.Protected guards below already force the correct entry screen.
  const nativeEntryChecked = useRef(false);
  useEffect(() => {
    if (Platform.OS === "web" || nativeEntryChecked.current) return;
    if (authLoading || isLoading) return;
    if (!user || !hasOnboarded) return;
    const tryRun = (attempt: number) => {
      if (nativeEntryChecked.current) return;
      if (!navRef.isReady()) {
        if (attempt < 20) setTimeout(() => tryRun(attempt + 1), 150);
        return;
      }
      nativeEntryChecked.current = true;
      const state = navRef.getState();
      const top = state?.routes[state.index]?.name;
      if (top && !["(tabs)", "sign-in", "onboarding"].includes(top)) {
        navRef.reset({ index: 0, routes: [{ name: "(tabs)" }] });
      }
    };
    tryRun(0);
  }, [authLoading, isLoading, user, hasOnboarded, navRef]);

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

  // Still loading auth or app data - show nothing (native splash stays visible)
  if (authLoading || isLoading) {
    return null;
  }

  // Show security lock if enabled (signed-in users only)
  if (user && securitySettings.pinEnabled && securitySettings.pinHash && isLocked) {
    return (
      <SecurityLock
        correctPinHash={securitySettings.pinHash}
        pinLength={securitySettings.pinLength ?? 5}
        biometricEnabled={securitySettings.biometricEnabled}
        onUnlock={handleUnlock}
      />
    );
  }

  // Show animated splash screen
  if (splashVisible) {
    return <AnimatedSplash onFinish={handleSplashFinish} />;
  }

  // First screen is decided here (after navigator is mounted) via Stack.Protected —
  // individual screens never navigate on their own during startup.
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!user}>
        <Stack.Screen name="sign-in" options={{ headerShown: false, animation: "fade" }} />
      </Stack.Protected>
      <Stack.Protected guard={!!user && !hasOnboarded}>
        <Stack.Screen name="onboarding" options={{ headerShown: false, animation: "fade" }} />
      </Stack.Protected>
      <Stack.Protected guard={!!user && hasOnboarded}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Screen name="add-transaction" options={{ presentation: "modal", headerShown: false }} />
      <Stack.Screen name="edit-transaction" options={{ presentation: "modal", headerShown: false }} />
      <Stack.Screen name="add-gold" options={{ presentation: "modal", headerShown: false }} />
      <Stack.Screen name="add-installment" options={{ presentation: "modal", headerShown: false }} />
      <Stack.Screen name="add-bill" options={{ presentation: "modal", headerShown: false }} />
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
    </Stack>
  );
}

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
