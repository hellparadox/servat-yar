import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useMutation } from '@tanstack/react-query';
import createContextHook from '@nkzw/create-context-hook';
import {
  Transaction, GoldItem, CoinItem, SilverItem, Installment, Bill,
  Subscription, SavingsGoal, Debt, MarketPrice, PriceAlert, RiskProfile, InvestmentHorizon, SharedUser,
  SecuritySettings, Reminder, Account, Transfer,
} from '@/types';
import {
  sampleMarketPrices,
} from '@/constants/mockData';
import * as SecureStore from 'expo-secure-store';
import { useAuth } from '@/hooks/useAuth';
import {
  deleteAllCloudData, isCloudSeeded, isEntityKey, pullCloudData, seedCloudFromLocal,
  clearPendingId, syncProfile, syncTableToCloud,
} from '@/lib/cloudSync';
import { subscribeRealtime } from '@/lib/realtime';
import { formatShamsiDate, getShamsiMonthDays, getShamsiToday, shamsiToGregorian } from '@/utils/jalali';
import { supabase } from '@/lib/supabase';

const STORAGE_KEYS = {
  accounts: 'wp_accounts',
  transfers: 'wp_transfers',
  transactions: 'wp_transactions',
  goldItems: 'wp_gold_items',
  coinItems: 'wp_coin_items',
  silverItems: 'wp_silver_items',
  installments: 'wp_installments',
  bills: 'wp_bills',
  subscriptions: 'wp_subscriptions',
  savingsGoals: 'wp_savings_goals',
  debts: 'wp_debts',
  marketPrices: 'wp_market_prices',
  priceAlerts: 'wp_price_alerts',
  riskProfile: 'wp_risk_profile',
  investmentHorizon: 'wp_investment_horizon',
  userName: 'wp_user_name',
  hasOnboarded: 'wp_has_onboarded',
  monthlyBudget: 'wp_monthly_budget',
  showGregorian: 'wp_show_gregorian',
  primaryAccountNumber: 'wp_primary_account_number',
  initialBalance: 'wp_initial_balance',
  sharedUsers: 'wp_shared_users',
  securitySettings: 'wp_security_settings',
  reminders: 'wp_reminders',
};

/** Set after a full data wipe: the app must then boot EMPTY — no demo re-seed. */
const WIPED_KEY = 'wp_data_wiped';

async function loadData<T>(key: string, fallback: T): Promise<T> {
  try {
    const stored = await AsyncStorage.getItem(key);
    if (stored) return JSON.parse(stored);
    await AsyncStorage.setItem(key, JSON.stringify(fallback));
    return fallback;
  } catch {
    console.log('Error loading data for key:', key);
    return fallback;
  }
}

async function saveData<T>(key: string, data: T): Promise<T> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(data));
  } catch {
    console.log('Error saving data for key:', key);
  }
  return data;
}

/**
 * A stored date string is only usable when it parses to a real date.
 * `new Date('')`, `new Date(undefined)` and garbage strings are Invalid Date:
 * setMonth() on them stays invalid and toISOString() throws RangeError
 * ("Date value out of bounds"), which used to crash generateReminders.
 */
function parseValidDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Next upcoming Shamsi due date for an installment whose startDate is missing
 * or invalid: the closest future month carrying `dueDay` (this month when the
 * day has not passed yet, next month otherwise), clamped to the month length.
 * Both the Gregorian dueDate and the Shamsi string come from that same date.
 */
function nextShamsiDueFromDay(dueDay: number): { dueDate: string; shamsiDueDate: string } | null {
  if (!Number.isFinite(dueDay) || dueDay < 1) return null;
  const today = getShamsiToday();
  let jy = today.jy;
  let jm = today.jm;
  if (Math.min(dueDay, getShamsiMonthDays(jy, jm)) < today.jd) {
    jm += 1;
    if (jm > 12) { jm = 1; jy += 1; }
  }
  const jd = Math.min(Math.floor(dueDay), getShamsiMonthDays(jy, jm));
  const g = shamsiToGregorian(jy, jm, jd);
  const date = new Date(Date.UTC(g.gy, g.gm - 1, g.gd));
  if (Number.isNaN(date.getTime()) || !Number.isFinite(g.gy) || !Number.isFinite(g.gm) || !Number.isFinite(g.gd)) return null;
  return {
    dueDate: date.toISOString().split('T')[0],
    shamsiDueDate: formatShamsiDate(jy, jm, jd),
  };
}

export const [AppProvider, useApp] = createContextHook(() => { // eslint-disable-line rork/general-context-optimization
  const { user } = useAuth();

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [goldItems, setGoldItems] = useState<GoldItem[]>([]);
  const [coinItems, setCoinItems] = useState<CoinItem[]>([]);
  const [silverItems, setSilverItems] = useState<SilverItem[]>([]);
  const [installments, setInstallments] = useState<Installment[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [savingsGoals, setSavingsGoals] = useState<SavingsGoal[]>([]);
  const [debts, setDebts] = useState<Debt[]>([]);
  const [marketPrices, setMarketPrices] = useState<MarketPrice[]>(sampleMarketPrices);
  const [priceAlerts, setPriceAlerts] = useState<PriceAlert[]>([]);
  const [riskProfile, setRiskProfileState] = useState<RiskProfile>('moderate');
  const [investmentHorizon, setInvestmentHorizonState] = useState<InvestmentHorizon>('medium');
  const [userName, setUserNameState] = useState<string>('کاربر');
  const [hasOnboarded, setHasOnboardedState] = useState<boolean>(false);
  const [monthlyBudget, setMonthlyBudgetState] = useState<number>(50000000);
  const [showGregorian, setShowGregorianState] = useState<boolean>(true);
  const [primaryAccountNumber, setPrimaryAccountNumberState] = useState<string>('');
  const [initialBalance, setInitialBalanceState] = useState<number>(0);
  const [sharedUsers, setSharedUsers] = useState<SharedUser[]>([]);
  const [securitySettings, setSecuritySettingsState] = useState<SecuritySettings>({
    pinEnabled: false,
    pinHash: '',
    biometricEnabled: false,
    autoLockTimeout: 5,
  });
  const [reminders, setReminders] = useState<Reminder[]>([]);

  // Brief NON-BLOCKING cloud-sync failure notice: a failed pull (network/auth
  // error) must never crash or wipe local data — it surfaces as a transient
  // toast (see components/SyncNotice) while the local dataset stays intact.
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const syncNoticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showSyncNotice = useCallback((message: string) => {
    setSyncNotice(message);
    if (syncNoticeTimer.current) clearTimeout(syncNoticeTimer.current);
    syncNoticeTimer.current = setTimeout(() => setSyncNotice(null), 4000);
  }, []);

  const dataQuery = useQuery({
    queryKey: ['appData', user?.id ?? 'local'],
    // Fallback pull while signed in (60s): covers anything the realtime
    // channel might miss (drops, races) without user action.
    refetchInterval: user ? 60_000 : false,
    // The editor's iframe preview fires window-focus events constantly; each
    // one triggered a full pull. The app syncs via realtime + interval instead.
    refetchOnWindowFocus: false,
    staleTime: 30_000,
    queryFn: async () => {
      // NO sample/demo fallbacks — the local store is a pure cache of the
      // user's Supabase tables. A fresh boot starts empty until the pull below
      // mirrors the server; the app never invents a financial row.
      const results = await Promise.all([
        loadData<Account[]>(STORAGE_KEYS.accounts, []),
        loadData<Transfer[]>(STORAGE_KEYS.transfers, []),
        loadData<Transaction[]>(STORAGE_KEYS.transactions, []),
        loadData<GoldItem[]>(STORAGE_KEYS.goldItems, []),
        loadData<CoinItem[]>(STORAGE_KEYS.coinItems, []),
        loadData<SilverItem[]>(STORAGE_KEYS.silverItems, []),
        loadData<Installment[]>(STORAGE_KEYS.installments, []),
        loadData<Bill[]>(STORAGE_KEYS.bills, []),
        loadData<Subscription[]>(STORAGE_KEYS.subscriptions, []),
        loadData<SavingsGoal[]>(STORAGE_KEYS.savingsGoals, []),
        loadData<Debt[]>(STORAGE_KEYS.debts, []),
        loadData<MarketPrice[]>(STORAGE_KEYS.marketPrices, sampleMarketPrices),
        loadData<PriceAlert[]>(STORAGE_KEYS.priceAlerts, []),
        loadData<RiskProfile>(STORAGE_KEYS.riskProfile, 'moderate'),
        loadData<InvestmentHorizon>(STORAGE_KEYS.investmentHorizon, 'medium'),
        loadData<string>(STORAGE_KEYS.userName, 'کاربر'),
        loadData<boolean>(STORAGE_KEYS.hasOnboarded, false),
        loadData<number>(STORAGE_KEYS.monthlyBudget, 50000000),
        loadData<boolean>(STORAGE_KEYS.showGregorian, true),
        loadData<string>(STORAGE_KEYS.primaryAccountNumber, ''),
        loadData<number>(STORAGE_KEYS.initialBalance, 0),
        loadData<SharedUser[]>(STORAGE_KEYS.sharedUsers, []),
        loadData<SecuritySettings>(STORAGE_KEYS.securitySettings, {
          pinEnabled: false,
          pinHash: '',
          biometricEnabled: false,
          autoLockTimeout: 5,
        }),
        loadData<Reminder[]>(STORAGE_KEYS.reminders, []),
      ]);
      let [acc, tr, t, g, c, si, i, b, sub, sg, d, mp, pa, rp, ih, un, ho] = results;
      const secSettings = results[22] as SecuritySettings;

      // Try to load PIN from SecureStore as backup
      let pinHash = secSettings.pinHash;
      if (!pinHash && secSettings.pinEnabled) {
        try {
          const stored = await SecureStore.getItemAsync('wealthpilot_pin_hash');
          if (stored) pinHash = stored;
        } catch { /* ignore */ }
      }

      // Server→local pull on every launch/refetch: merges cloud rows into local
      // storage by id (newer updated_at wins) so rows added directly in Supabase
      // appear in the app. Falls back to local when offline. The one-time seed is
      // upsert-only so dashboard-inserted rows always survive it.
      if (user) {
        try {
          await syncProfile(user);
          const merged = await pullCloudData(user.id);
          if (merged) {
            acc = merged.accounts;
            tr = merged.transfers;
            t = merged.transactions;
            g = merged.goldItems;
            c = merged.coinItems;
            si = merged.silverItems;
            i = merged.installments;
            b = merged.bills;
            sub = merged.subscriptions;
            sg = merged.savingsGoals;
            d = merged.debts;
            pa = merged.priceAlerts;
          } else {
            // Pull failed (network/auth): keep the local dataset, notify briefly.
            showSyncNotice('همگام‌سازی ابری ناموفق بود — داده‌های محلی باقی ماند');
          }
          if (!(await isCloudSeeded(user.id))) {
            await seedCloudFromLocal({
              accounts: acc as Account[],
              transfers: tr as Transfer[],
              transactions: t as Transaction[],
              goldItems: g as GoldItem[],
              coinItems: c as CoinItem[],
              silverItems: si as SilverItem[],
              installments: i as Installment[],
              bills: b as Bill[],
              subscriptions: sub as Subscription[],
              savingsGoals: sg as SavingsGoal[],
              debts: d as Debt[],
              priceAlerts: pa as PriceAlert[],
            }, user.id);
          }
        } catch (err) {
          console.error('Cloud data sync failed:', err instanceof Error ? err.message : err);
          showSyncNotice('همگام‌سازی ابری ناموفق بود — داده‌های محلی باقی ماند');
        }
      }

      return {
        acc: acc as Account[],
        tr: tr as Transfer[],
        t: t as Transaction[],
        g: g as GoldItem[],
        c: c as CoinItem[],
        si: si as SilverItem[],
        i: i as Installment[],
        b: b as Bill[],
        sub: sub as Subscription[],
        sg: sg as SavingsGoal[],
        d: d as Debt[],
        mp: mp as MarketPrice[],
        pa: pa as PriceAlert[],
        rp: rp as RiskProfile,
        ih: ih as InvestmentHorizon,
        un: un as string,
        ho: ho as boolean,
        mb: results[17] as number,
        sg2: results[18] as boolean,
        pan: results[19] as string,
        ib: results[20] as number,
        su: results[21] as SharedUser[],
        sec: { ...secSettings, pinHash },
        rem: results[23] as Reminder[],
      };
    },
  });

  // Each refetch returns a NEW data object (fresh array identities) even when
  // not a single row changed. Applying it blindly re-rendered every screen
  // every ~4s during the realtime reconnect loop (visible as UI churn / flicker).
  // Apply only when the payload actually differs from the last applied one.
  const lastAppliedSig = useRef<string | null>(null);
  useEffect(() => {
    if (!dataQuery.data) return;
    const sig = JSON.stringify(dataQuery.data);
    if (sig === lastAppliedSig.current) return;
    lastAppliedSig.current = sig;
    const data = dataQuery.data;
    setAccounts(data.acc);
      setTransfers(data.tr);
      setTransactions(data.t);
      setGoldItems(data.g);
      setCoinItems(data.c);
      setSilverItems(data.si);
      setInstallments(data.i);
      setBills(data.b);
      setSubscriptions(data.sub);
      setSavingsGoals(data.sg);
      setDebts(data.d);
      setMarketPrices(data.mp);
      setPriceAlerts(data.pa);
      setRiskProfileState(data.rp);
      setInvestmentHorizonState(data.ih);
      setUserNameState(data.un);
      setHasOnboardedState(data.ho);
      setMonthlyBudgetState(data.mb);
      setShowGregorianState(data.sg2);
      setPrimaryAccountNumberState(data.pan);
      setInitialBalanceState(data.ib);
      setSharedUsers(data.su);
      setSecuritySettingsState(data.sec);
    setReminders(data.rem);
  }, [dataQuery.data]);

  // Foreground pull: re-run the load (incl. the server→local pull) whenever the
  // app returns to the foreground, so dashboard-side edits show up without a
  // manual restart.
  const appStateRef = useRef<AppStateStatus>('active');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active' && appStateRef.current !== 'active') {
        void dataQuery.refetch();
      }
      appStateRef.current = state;
    });
    return () => subscription.remove();
  }, [dataQuery]);

  // Realtime sync: any insert/update/delete on the user's Supabase tables
  // (from any external client) triggers a debounced full pull → merged rows
  // reach every screen within seconds, no relaunch or manual refresh needed.
  // onReconnect does a full catch-up pull after the channel drops.
  const refetchRef = useRef<() => void>(() => {});
  // Skip when a pull is already in flight: React Query v5 refetch() cancels
  // and restarts the running fetch, so overlapping triggers (realtime burst +
  // interval + reconnect) would serialize into extra full pulls.
  refetchRef.current = () => {
    if (!dataQuery.isFetching) void dataQuery.refetch();
  };
  // Realtime reconnect catch-up cooldown: on unstable networks the realtime
  // socket can drop+rejoin every few seconds; each rejoin fired a full
  // 12-table pull — a refetch storm. Catch-up pulls are capped to one per 30s
  // (real changes still arrive via onChange, which is never throttled).
  const lastCatchupPull = useRef(0);
  // Server-side deletion fast path: a realtime DELETE removes the row from
  // local state + storage instantly (before the next pull), so no later local
  // save can re-push ("resurrect") a server-deleted row. The next full pull
  // still runs and is authoritative (it also maintains the synced-id sets).
  const handleRealtimeDelete = useCallback((table: string, id: string) => {
    const remove = <T extends { id: string }>(
      setter: (fn: (prev: T[]) => T[]) => void,
      storageKey: string,
    ) =>
      setter(prev => {
        const next = prev.filter(row => row.id !== id);
        void saveData(storageKey, next);
        return next;
      });
    switch (table) {
      case 'accounts': remove(setAccounts, STORAGE_KEYS.accounts); break;
      case 'transfers': remove(setTransfers, STORAGE_KEYS.transfers); break;
      case 'transactions': remove(setTransactions, STORAGE_KEYS.transactions); break;
      case 'gold_items': remove(setGoldItems, STORAGE_KEYS.goldItems); break;
      case 'coin_items': remove(setCoinItems, STORAGE_KEYS.coinItems); break;
      case 'silver_items': remove(setSilverItems, STORAGE_KEYS.silverItems); break;
      case 'installments': remove(setInstallments, STORAGE_KEYS.installments); break;
      case 'bills': remove(setBills, STORAGE_KEYS.bills); break;
      case 'subscriptions': remove(setSubscriptions, STORAGE_KEYS.subscriptions); break;
      case 'savings_goals': remove(setSavingsGoals, STORAGE_KEYS.savingsGoals); break;
      case 'debts': remove(setDebts, STORAGE_KEYS.debts); break;
      case 'price_alerts': remove(setPriceAlerts, STORAGE_KEYS.priceAlerts); break;
    }
    void clearPendingId(table, id);
  }, []);
  const realtimeUserId = user?.id;
  useEffect(() => {
    if (!realtimeUserId) return;
    return subscribeRealtime(realtimeUserId, {
      onChange: () => refetchRef.current(),
      onDelete: handleRealtimeDelete,
      onReconnect: () => {
        const now = Date.now();
        if (now - lastCatchupPull.current < 30_000) return;
        lastCatchupPull.current = now;
        refetchRef.current();
      },
    });
    // Dep is ONLY the user id: the user object identity changes on every auth
    // token refresh, which must never tear down and re-create the channel.
  }, [realtimeUserId, handleRealtimeDelete]);

  /** Pull-to-refresh hook: re-runs the full load incl. the server→local pull. */
  const refresh = useCallback(async (): Promise<void> => {
    await dataQuery.refetch();
  }, [dataQuery]);

  const saveMutation = useMutation({
    mutationFn: async ({ key, data }: { key: string; data: unknown }) => {
      await saveData(key, data);
      // Mirror entity tables to Supabase (RLS scopes every row to its owner).
      if (user && isEntityKey(key) && Array.isArray(data)) {
        await syncTableToCloud(key, data, user.id);
      }
      return data;
    },
  });

  const addTransaction = useCallback((t: Transaction) => {
    setTransactions(prev => {
      const updated = [t, ...prev];
      saveMutation.mutate({ key: STORAGE_KEYS.transactions, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const updateTransaction = useCallback((id: string, updates: Partial<Transaction>) => {
    setTransactions(prev => {
      const updated = prev.map(t => t.id === id ? { ...t, ...updates } : t);
      saveMutation.mutate({ key: STORAGE_KEYS.transactions, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const deleteTransaction = useCallback((id: string) => {
    setTransactions(prev => {
      const updated = prev.filter(t => t.id !== id);
      saveMutation.mutate({ key: STORAGE_KEYS.transactions, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const addGoldItem = useCallback((item: GoldItem) => {
    setGoldItems(prev => {
      const updated = [...prev, item];
      saveMutation.mutate({ key: STORAGE_KEYS.goldItems, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const deleteGoldItem = useCallback((id: string) => {
    setGoldItems(prev => {
      const updated = prev.filter(g => g.id !== id);
      saveMutation.mutate({ key: STORAGE_KEYS.goldItems, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const addCoinItem = useCallback((item: CoinItem) => {
    setCoinItems(prev => {
      const updated = [...prev, item];
      saveMutation.mutate({ key: STORAGE_KEYS.coinItems, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const deleteCoinItem = useCallback((id: string) => {
    setCoinItems(prev => {
      const updated = prev.filter(c => c.id !== id);
      saveMutation.mutate({ key: STORAGE_KEYS.coinItems, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const updateCoinItem = useCallback((id: string, updates: Partial<CoinItem>) => {
    setCoinItems(prev => {
      const updated = prev.map(c => c.id === id ? { ...c, ...updates } : c);
      saveMutation.mutate({ key: STORAGE_KEYS.coinItems, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const updateGoldItem = useCallback((id: string, updates: Partial<GoldItem>) => {
    setGoldItems(prev => {
      const updated = prev.map(g => g.id === id ? { ...g, ...updates } : g);
      saveMutation.mutate({ key: STORAGE_KEYS.goldItems, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const updateSilverItem = useCallback((id: string, updates: Partial<SilverItem>) => {
    setSilverItems(prev => {
      const updated = prev.map(s => s.id === id ? { ...s, ...updates } : s);
      saveMutation.mutate({ key: STORAGE_KEYS.silverItems, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const addSilverItem = useCallback((item: SilverItem) => {
    setSilverItems(prev => {
      const updated = [...prev, item];
      saveMutation.mutate({ key: STORAGE_KEYS.silverItems, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const deleteSilverItem = useCallback((id: string) => {
    setSilverItems(prev => {
      const updated = prev.filter(s => s.id !== id);
      saveMutation.mutate({ key: STORAGE_KEYS.silverItems, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const addInstallment = useCallback((item: Installment) => {
    setInstallments(prev => {
      const updated = [...prev, item];
      saveMutation.mutate({ key: STORAGE_KEYS.installments, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const updateInstallment = useCallback((id: string, updates: Partial<Installment>) => {
    setInstallments(prev => {
      const updated = prev.map(i => i.id === id ? { ...i, ...updates } : i);
      saveMutation.mutate({ key: STORAGE_KEYS.installments, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const deleteInstallment = useCallback((id: string) => {
    setInstallments(prev => {
      const updated = prev.filter(i => i.id !== id);
      saveMutation.mutate({ key: STORAGE_KEYS.installments, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const addBill = useCallback((bill: Bill) => {
    setBills(prev => {
      const updated = [...prev, bill];
      saveMutation.mutate({ key: STORAGE_KEYS.bills, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const toggleBillPaid = useCallback((id: string) => {
    setBills(prev => {
      const updated = prev.map(b => b.id === id ? { ...b, isPaid: !b.isPaid } : b);
      saveMutation.mutate({ key: STORAGE_KEYS.bills, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const deleteBill = useCallback((id: string) => {
    setBills(prev => {
      const updated = prev.filter(b => b.id !== id);
      saveMutation.mutate({ key: STORAGE_KEYS.bills, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const addSubscription = useCallback((sub: Subscription) => {
    setSubscriptions(prev => {
      const updated = [...prev, sub];
      saveMutation.mutate({ key: STORAGE_KEYS.subscriptions, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const toggleSubscription = useCallback((id: string) => {
    setSubscriptions(prev => {
      const updated = prev.map(s => s.id === id ? { ...s, isActive: !s.isActive } : s);
      saveMutation.mutate({ key: STORAGE_KEYS.subscriptions, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const deleteSubscription = useCallback((id: string) => {
    setSubscriptions(prev => {
      const updated = prev.filter(s => s.id !== id);
      saveMutation.mutate({ key: STORAGE_KEYS.subscriptions, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const addSavingsGoal = useCallback((goal: SavingsGoal) => {
    setSavingsGoals(prev => {
      const updated = [...prev, goal];
      saveMutation.mutate({ key: STORAGE_KEYS.savingsGoals, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const updateSavingsGoal = useCallback((id: string, updates: Partial<SavingsGoal>) => {
    setSavingsGoals(prev => {
      const updated = prev.map(g => g.id === id ? { ...g, ...updates } : g);
      saveMutation.mutate({ key: STORAGE_KEYS.savingsGoals, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const deleteSavingsGoal = useCallback((id: string) => {
    setSavingsGoals(prev => {
      const updated = prev.filter(g => g.id !== id);
      saveMutation.mutate({ key: STORAGE_KEYS.savingsGoals, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const addDebt = useCallback((debt: Debt) => {
    setDebts(prev => {
      const updated = [...prev, debt];
      saveMutation.mutate({ key: STORAGE_KEYS.debts, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const updateDebt = useCallback((id: string, updates: Partial<Debt>) => {
    setDebts(prev => {
      const updated = prev.map(d => d.id === id ? { ...d, ...updates } : d);
      saveMutation.mutate({ key: STORAGE_KEYS.debts, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const deleteDebt = useCallback((id: string) => {
    setDebts(prev => {
      const updated = prev.filter(d => d.id !== id);
      saveMutation.mutate({ key: STORAGE_KEYS.debts, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const updateMarketPrice = useCallback((id: string, newPrice: number) => {
    setMarketPrices(prev => {
      const updated = prev.map(p => {
        if (p.id !== id) return p;
        const change = newPrice - p.price;
        const percent = (change / p.price) * 100;
        return { ...p, price: newPrice, change24h: change, changePercent: percent, sparkline: [...p.sparkline.slice(1), newPrice] };
      });
      saveMutation.mutate({ key: STORAGE_KEYS.marketPrices, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const addPriceAlert = useCallback((alert: PriceAlert) => {
    setPriceAlerts(prev => {
      const updated = [...prev, alert];
      saveMutation.mutate({ key: STORAGE_KEYS.priceAlerts, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const togglePriceAlert = useCallback((id: string) => {
    setPriceAlerts(prev => {
      const updated = prev.map(a => a.id === id ? { ...a, isActive: !a.isActive } : a);
      saveMutation.mutate({ key: STORAGE_KEYS.priceAlerts, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const deletePriceAlert = useCallback((id: string) => {
    setPriceAlerts(prev => {
      const updated = prev.filter(a => a.id !== id);
      saveMutation.mutate({ key: STORAGE_KEYS.priceAlerts, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const addAccount = useCallback((name: string, balance: number) => {
    const account: Account = { id: `acc-${Date.now()}`, name: name.trim(), balance };
    setAccounts(prev => {
      const updated = [...prev, account];
      saveMutation.mutate({ key: STORAGE_KEYS.accounts, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const renameAccount = useCallback((id: string, name: string) => {
    setAccounts(prev => {
      const updated = prev.map(a => a.id === id ? { ...a, name: name.trim() } : a);
      saveMutation.mutate({ key: STORAGE_KEYS.accounts, data: updated });
      return updated;
    });
  }, [saveMutation]);

  /** Local delete; the full-array cloud sync removes the server row too.
   * Callers must confirm first and only delete balance-0 accounts. */
  const deleteAccount = useCallback((id: string) => {
    setAccounts(prev => {
      const updated = prev.filter(a => a.id !== id);
      saveMutation.mutate({ key: STORAGE_KEYS.accounts, data: updated });
      return updated;
    });
  }, [saveMutation]);

  /**
   * Transfer between the user's own accounts. NEVER touches the transactions
   * table — income/expense totals and reports are unaffected.
   *
   * Locally atomic: balances + the transfers row update in one synchronous
   * pass and persist together. Server-side atomic: the perform_transfer RPC
   * applies both balance changes and the transfers row in ONE transaction
   * (row-locks the accounts, validates amount/balance/identity inside it).
   * If the RPC fails (e.g. offline), the balances are absolute values pushed
   * through the regular pending-push queue, so a later retry converges to
   * the same end state.
   */
  const transferMoney = useCallback(async (params: {
    fromAccountId: string;
    toAccountId: string;
    amount: number;
    date: string;
    shamsiDate: string;
    note?: string;
  }): Promise<{ ok: boolean; error?: string; warning?: string }> => {
    const { fromAccountId, toAccountId, amount, date, shamsiDate, note } = params;
    if (fromAccountId === toAccountId) return { ok: false, error: 'حساب مبدأ و مقصد باید متفاوت باشند' };
    if (!(amount > 0)) return { ok: false, error: 'مبلغ باید بزرگ‌تر از صفر باشد' };
    const source = accounts.find(a => a.id === fromAccountId);
    const dest = accounts.find(a => a.id === toAccountId);
    if (!source || !dest) return { ok: false, error: 'حساب یافت نشد' };
    if (source.balance < amount) return { ok: false, error: 'موجودی حساب مبدأ کافی نیست' };

    const transfer: Transfer = {
      id: `trf-${Date.now()}`,
      fromAccountId,
      toAccountId,
      amount,
      date,
      shamsiDate,
      note: note?.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    const nextAccounts = accounts.map(a => {
      if (a.id === fromAccountId) return { ...a, balance: a.balance - amount };
      if (a.id === toAccountId) return { ...a, balance: a.balance + amount };
      return a;
    });
    const nextTransfers = [transfer, ...transfers];

    setAccounts(nextAccounts);
    setTransfers(nextTransfers);

    let warning: string | undefined;
    try {
      const { error } = await supabase.rpc('perform_transfer', {
        p_transfer_id: transfer.id,
        p_from_account_id: fromAccountId,
        p_to_account_id: toAccountId,
        p_amount: amount,
        p_date: date,
        p_shamsi_date: shamsiDate,
        p_note: note?.trim() || null,
      });
      if (error) throw new Error(error.message);
      // The server already applied it; only refresh the local cache. Pushing the
      // balances as well could race the RPC and apply the transfer twice.
      await saveData(STORAGE_KEYS.accounts, nextAccounts);
      await saveData(STORAGE_KEYS.transfers, nextTransfers);
    } catch (err) {
      // Local state is applied and queued for retry — surface but never crash.
      saveMutation.mutate({ key: STORAGE_KEYS.accounts, data: nextAccounts });
      saveMutation.mutate({ key: STORAGE_KEYS.transfers, data: nextTransfers });
      warning = err instanceof Error ? err.message : 'انتقال در صف همگام‌سازی قرار گرفت';
      console.error('Transfer RPC failed (queued for retry):', warning);
    }
    return { ok: true, warning };
  }, [accounts, transfers, saveMutation]);

  const setRiskProfile = useCallback((profile: RiskProfile) => {
    setRiskProfileState(profile);
    saveMutation.mutate({ key: STORAGE_KEYS.riskProfile, data: profile });
  }, [saveMutation]);

  const setInvestmentHorizon = useCallback((horizon: InvestmentHorizon) => {
    setInvestmentHorizonState(horizon);
    saveMutation.mutate({ key: STORAGE_KEYS.investmentHorizon, data: horizon });
  }, [saveMutation]);

  const setUserName = useCallback((name: string) => {
    setUserNameState(name);
    saveMutation.mutate({ key: STORAGE_KEYS.userName, data: name });
  }, [saveMutation]);

  const setHasOnboarded = useCallback((val: boolean) => {
    setHasOnboardedState(val);
    saveMutation.mutate({ key: STORAGE_KEYS.hasOnboarded, data: val });
  }, [saveMutation]);

  const setMonthlyBudget = useCallback((val: number) => {
    setMonthlyBudgetState(val);
    saveMutation.mutate({ key: STORAGE_KEYS.monthlyBudget, data: val });
  }, [saveMutation]);

  const setShowGregorian = useCallback((val: boolean) => {
    setShowGregorianState(val);
    saveMutation.mutate({ key: STORAGE_KEYS.showGregorian, data: val });
  }, [saveMutation]);

  const setPrimaryAccountNumber = useCallback((val: string) => {
    setPrimaryAccountNumberState(val);
    saveMutation.mutate({ key: STORAGE_KEYS.primaryAccountNumber, data: val });
  }, [saveMutation]);

  const setInitialBalance = useCallback((val: number) => {
    setInitialBalanceState(val);
    saveMutation.mutate({ key: STORAGE_KEYS.initialBalance, data: val });
  }, [saveMutation]);

  const addSharedUser = useCallback((user: Omit<SharedUser, 'id' | 'createdAt' | 'isActive'>) => {
    setSharedUsers(prev => {
      const updated: SharedUser[] = [
        {
          ...user,
          id: `shared-${Date.now()}`,
          isActive: true,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ];
      saveMutation.mutate({ key: STORAGE_KEYS.sharedUsers, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const updateSharedUser = useCallback((id: string, updates: Partial<SharedUser>) => {
    setSharedUsers(prev => {
      const updated = prev.map(user => user.id === id ? { ...user, ...updates } : user);
      saveMutation.mutate({ key: STORAGE_KEYS.sharedUsers, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const deleteSharedUser = useCallback((id: string) => {
    setSharedUsers(prev => {
      const updated = prev.filter(user => user.id !== id);
      saveMutation.mutate({ key: STORAGE_KEYS.sharedUsers, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const setSecuritySettings = useCallback((settings: SecuritySettings) => {
    setSecuritySettingsState(settings);
    saveMutation.mutate({ key: STORAGE_KEYS.securitySettings, data: settings });
  }, [saveMutation]);

  const addReminder = useCallback((reminder: Reminder) => {
    setReminders(prev => {
      const updated = [...prev, reminder];
      saveMutation.mutate({ key: STORAGE_KEYS.reminders, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const updateReminder = useCallback((id: string, updates: Partial<Reminder>) => {
    setReminders(prev => {
      const updated = prev.map(r => r.id === id ? { ...r, ...updates } : r);
      saveMutation.mutate({ key: STORAGE_KEYS.reminders, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const deleteReminder = useCallback((id: string) => {
    setReminders(prev => {
      const updated = prev.filter(r => r.id !== id);
      saveMutation.mutate({ key: STORAGE_KEYS.reminders, data: updated });
      return updated;
    });
  }, [saveMutation]);

  const generateReminders = useCallback(() => {
    const newReminders: Reminder[] = [];
    const now = new Date();
    
    // Bills
    bills.filter(b => !b.isPaid).forEach(b => {
      // A bill with an unparseable stored dueDate is skipped, never fatal.
      if (!parseValidDate(b.dueDate)) return;
      const existing = reminders.find(r => r.referenceId === b.id && r.type === 'bill');
      if (!existing) {
        newReminders.push({
          id: `rem-bill-${b.id}`,
          title: `پرداخت ${b.name}`,
          body: `مبلغ ${b.amount.toLocaleString()} تومان - موعد ${b.shamsiDueDate}`,
          amount: b.amount,
          dueDate: b.dueDate,
          shamsiDueDate: b.shamsiDueDate,
          type: 'bill',
          referenceId: b.id,
          isPaid: false,
          notifyBeforeDays: b.reminderDays || 1,
        });
      }
    });

    // Subscriptions
    subscriptions.filter(s => s.isActive).forEach(s => {
      if (!parseValidDate(s.nextPaymentDate)) return;
      const existing = reminders.find(r => r.referenceId === s.id && r.type === 'subscription');
      if (!existing) {
        newReminders.push({
          id: `rem-sub-${s.id}`,
          title: `تمدید ${s.name}`,
          body: `مبلغ ${s.amount.toLocaleString()} تومان - موعد ${s.shamsiNextPaymentDate}`,
          amount: s.amount,
          dueDate: s.nextPaymentDate,
          shamsiDueDate: s.shamsiNextPaymentDate,
          type: 'subscription',
          referenceId: s.id,
          isPaid: false,
          notifyBeforeDays: 1,
        });
      }
    });

    // Installments
    installments.forEach(i => {
      if (i.paidInstallments < i.totalInstallments) {
        const existing = reminders.find(r => r.referenceId === i.id && r.type === 'installment');
        if (!existing) {
          const start = parseValidDate(i.startDate);
          let dueDate: string;
          let shamsiDueDate: string;
          if (start) {
            const nextDueDate = new Date(start.getTime());
            nextDueDate.setMonth(nextDueDate.getMonth() + (Number.isFinite(i.paidInstallments) ? i.paidInstallments : 0));
            if (Number.isNaN(nextDueDate.getTime())) return;
            dueDate = nextDueDate.toISOString().split('T')[0];
            shamsiDueDate = i.shamsiStartDate;
          } else {
            // Missing/invalid startDate: still remind, based on dueDay alone.
            const next = nextShamsiDueFromDay(i.dueDay);
            if (!next) return;
            dueDate = next.dueDate;
            shamsiDueDate = next.shamsiDueDate;
          }
          newReminders.push({
            id: `rem-inst-${i.id}`,
            title: `قسط ${i.lenderName}`,
            body: `مبلغ ${i.monthlyPayment.toLocaleString()} تومان`,
            amount: i.monthlyPayment,
            dueDate,
            shamsiDueDate,
            type: 'installment',
            referenceId: i.id,
            isPaid: false,
            notifyBeforeDays: 2,
          });
        }
      }
    });

    // Debts
    debts.filter(d => !d.isSettled && d.dueDate).forEach(d => {
      if (!parseValidDate(d.dueDate)) return;
      const existing = reminders.find(r => r.referenceId === d.id && r.type === 'debt');
      if (!existing) {
        newReminders.push({
          id: `rem-debt-${d.id}`,
          title: d.type === 'receivable' ? `وصول طلب از ${d.personName}` : `پرداخت بدهی به ${d.personName}`,
          body: `مبلغ ${d.amount.toLocaleString()} تومان`,
          amount: d.amount - d.paidAmount,
          dueDate: d.dueDate!,
          shamsiDueDate: d.shamsiDueDate || '',
          type: 'debt',
          referenceId: d.id,
          isPaid: false,
          notifyBeforeDays: 1,
        });
      }
    });

    if (newReminders.length > 0) {
      setReminders(prev => {
        const updated = [...prev, ...newReminders];
        saveMutation.mutate({ key: STORAGE_KEYS.reminders, data: updated });
        return updated;
      });
    }
  }, [bills, subscriptions, installments, debts, reminders, saveMutation]);

  /**
   * Full data wipe (Settings → «پاک کردن تمام داده‌ها»): cloud rows first — if any
   * delete fails (e.g. offline) we abort BEFORE touching local data, otherwise
   * surviving cloud rows would resurrect on the next boot. Then every local wp_*
   * key is removed, then in-memory state resets. The auth session, the profiles
   * row and the per-user cloud-seeded flag are kept — the flag makes the next
   * boot fetch the now-empty cloud instead of re-seeding anything.
   */
  const wipeAllData = useCallback(async (): Promise<void> => {
    if (user) {
      await deleteAllCloudData(user.id);
    }

    const keys = await AsyncStorage.getAllKeys();
    const removable = keys.filter(k => k.startsWith('wp_') && !k.startsWith('wp_cloud_seeded_'));
    await AsyncStorage.multiRemove(removable);
    await AsyncStorage.setItem(WIPED_KEY, '1');

    try {
      await SecureStore.deleteItemAsync('wealthpilot_pin_hash');
    } catch { /* not stored */ }

    setAccounts([]);
    setTransfers([]);
    setTransactions([]);
    setGoldItems([]);
    setCoinItems([]);
    setSilverItems([]);
    setInstallments([]);
    setBills([]);
    setSubscriptions([]);
    setSavingsGoals([]);
    setDebts([]);
    setPriceAlerts([]);
    setRiskProfileState('moderate');
    setInvestmentHorizonState('medium');
    setUserNameState('کاربر');
    setHasOnboardedState(false);
    setMonthlyBudgetState(50000000);
    setShowGregorianState(true);
    setPrimaryAccountNumberState('');
    setInitialBalanceState(0);
    setSharedUsers([]);
    setSecuritySettingsState({ pinEnabled: false, pinHash: '', biometricEnabled: false, autoLockTimeout: 5 });
    setReminders([]);
  }, [user]);

  const totalIncome = useMemo(() =>
    transactions.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0),
    [transactions]
  );

  const totalExpense = useMemo(() =>
    transactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0),
    [transactions]
  );

  const goldValue = useMemo(() => {
    const gold18kPrice = marketPrices.find(p => p.id === 'mp3')?.price ?? 4200000;
    return goldItems.reduce((sum, item) => {
      const purityFactor = item.karat / 24;
      return sum + (item.weight * gold18kPrice * purityFactor / 0.75);
    }, 0);
  }, [goldItems, marketPrices]);

  const coinValue = useMemo(() => {
    const coinPrice = marketPrices.find(p => p.id === 'mp4')?.price ?? 42000000;
    const priceMap: Record<string, number> = {
      full: coinPrice,
      half: coinPrice * 0.52,
      quarter: coinPrice * 0.27,
      gerami: coinPrice * 0.12,
    };
    return coinItems.reduce((sum, item) => sum + (priceMap[item.type] ?? 0) * item.quantity, 0);
  }, [coinItems, marketPrices]);

  const silverValue = useMemo(() => {
    const silverPrice = marketPrices.find(p => p.id === 'mp5')?.price ?? 52000;
    return silverItems.reduce((sum, item) => sum + (item.weight * silverPrice), 0);
  }, [silverItems, marketPrices]);

  const netWorth = useMemo(() => {
    const cashBalance = initialBalance + totalIncome - totalExpense;
    return cashBalance + goldValue + coinValue + silverValue;
  }, [initialBalance, totalIncome, totalExpense, goldValue, coinValue, silverValue]);

  const financialHealthScore = useMemo(() => {
    let score = 0;

    const savingsRatio = totalIncome > 0 ? (totalIncome - totalExpense) / totalIncome : 0;
    if (savingsRatio >= 0.3) score += 25;
    else if (savingsRatio >= 0.2) score += 20;
    else if (savingsRatio >= 0.1) score += 15;
    else if (savingsRatio >= 0) score += 8;
    else score += 0;

    const totalDebt = debts.filter(d => d.type === 'owed' && !d.isSettled).reduce((s, d) => s + (d.amount - d.paidAmount), 0);
    const totalInstallmentDebt = installments.reduce((s, i) => s + ((i.totalInstallments - i.paidInstallments) * i.monthlyPayment), 0);
    const allDebt = totalDebt + totalInstallmentDebt;
    const debtToIncomeRatio = totalIncome > 0 ? allDebt / (totalIncome * 12) : 0;
    if (debtToIncomeRatio <= 0.1) score += 25;
    else if (debtToIncomeRatio <= 0.3) score += 20;
    else if (debtToIncomeRatio <= 0.5) score += 12;
    else if (debtToIncomeRatio <= 0.8) score += 5;
    else score += 0;

    const hasGold = goldItems.length > 0 || coinItems.length > 0;
    const hasSilver = silverItems.length > 0;
    const hasCash = (totalIncome - totalExpense) > 0;
    const assetTypes = [hasGold, hasSilver, hasCash].filter(Boolean).length;
    if (assetTypes >= 3) score += 25;
    else if (assetTypes === 2) score += 18;
    else if (assetTypes === 1) score += 10;
    else score += 0;

    const goalsWithProgress = savingsGoals.filter(g => g.currentAmount / g.targetAmount >= 0.5).length;
    const totalGoals = savingsGoals.length;
    const unpaidBills = bills.filter(b => !b.isPaid).length;
    if (totalGoals > 0 && goalsWithProgress === totalGoals && unpaidBills === 0) score += 25;
    else if (totalGoals > 0 && goalsWithProgress >= totalGoals * 0.5) score += 18;
    else if (totalGoals > 0) score += 10;
    else if (unpaidBills === 0) score += 15;
    else score += 5;

    return Math.min(Math.max(Math.round(score), 0), 100);
  }, [totalIncome, totalExpense, debts, installments, goldItems, coinItems, silverItems, savingsGoals, bills]);

  return {
    accounts, addAccount, renameAccount, deleteAccount, transfers, transferMoney,
    transactions, addTransaction, updateTransaction, deleteTransaction,
    goldItems, addGoldItem, updateGoldItem, deleteGoldItem,
    coinItems, addCoinItem, deleteCoinItem, updateCoinItem,
    silverItems, addSilverItem, updateSilverItem, deleteSilverItem,
    installments, addInstallment, updateInstallment, deleteInstallment,
    bills, addBill, toggleBillPaid, deleteBill,
    subscriptions, addSubscription, toggleSubscription, deleteSubscription,
    savingsGoals, addSavingsGoal, updateSavingsGoal, deleteSavingsGoal,
    debts, addDebt, updateDebt, deleteDebt,
    marketPrices, updateMarketPrice,
    priceAlerts, addPriceAlert, togglePriceAlert, deletePriceAlert,
    riskProfile, setRiskProfile,
    investmentHorizon, setInvestmentHorizon,
    userName, setUserName,
    hasOnboarded, setHasOnboarded,
    monthlyBudget, setMonthlyBudget,
    showGregorian, setShowGregorian,
    primaryAccountNumber, setPrimaryAccountNumber,
    initialBalance, setInitialBalance,
    sharedUsers, addSharedUser, updateSharedUser, deleteSharedUser,
    securitySettings, setSecuritySettings, wipeAllData,
    reminders, addReminder, updateReminder, deleteReminder, generateReminders,
    totalIncome, totalExpense, goldValue, coinValue, silverValue, netWorth,
    financialHealthScore,
    refresh,
    syncNotice,
    isLoading: dataQuery.isLoading,
  };
});
