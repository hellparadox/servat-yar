import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '@/lib/supabase';
import { getValidAccessToken } from '@/lib/authToken';
import {
  Transaction, TransactionType, CurrencyType, GoldItem, CoinItem, SilverItem,
  Installment, Bill, Subscription, SavingsGoal, Debt, PriceAlert, Account, Transfer,
} from '@/types';

type Row = Record<string, unknown>;

interface EntitySync {
  table: string;
  toRows: (data: unknown[], userId: string) => Row[];
  fromRows: (rows: Row[]) => unknown[];
}

/** Storage keys that are mirrored to a Supabase table (camelCase ↔ snake_case). */
const REGISTRY: Record<string, EntitySync> = {
  wp_transactions: {
    table: 'transactions',
    toRows: (data, userId) => (data as Transaction[]).map(t => ({
      id: t.id,
      user_id: userId,
      type: t.type,
      amount: t.amount,
      currency: t.currency,
      category: t.category,
      category_icon: t.categoryIcon,
      description: t.description,
      date: t.date,
      shamsi_date: t.shamsiDate,
      is_recurring: t.isRecurring,
      recurring_interval: t.recurringInterval ?? null,
      // Omitted when unknown, so a stale local copy can never blank the server value.
      ...(t.accountId ? { account_id: t.accountId } : {}),
    })),
    fromRows: rows => rows.map(r => ({
      id: String(r.id),
      type: r.type as TransactionType,
      amount: Number(r.amount) || 0,
      currency: (r.currency ?? 'toman') as CurrencyType,
      category: String(r.category ?? ''),
      categoryIcon: String(r.category_icon ?? ''),
      description: String(r.description ?? ''),
      date: String(r.date ?? ''),
      shamsiDate: String(r.shamsi_date ?? ''),
      isRecurring: Boolean(r.is_recurring),
      recurringInterval: (r.recurring_interval as Transaction['recurringInterval']) ?? undefined,
      accountId: r.account_id ? String(r.account_id) : undefined,
      updatedAt: String(r.updated_at ?? ''),
    })),
  },
  wp_gold_items: {
    table: 'gold_items',
    toRows: (data, userId) => (data as GoldItem[]).map(g => ({
      id: g.id,
      user_id: userId,
      name: g.name,
      type: g.type,
      karat: g.karat,
      weight: g.weight,
      purchase_price: g.purchasePrice,
      purchase_date: g.purchaseDate,
      shamsi_purchase_date: g.shamsiPurchaseDate,
    })),
    fromRows: rows => rows.map(r => ({
      id: String(r.id),
      name: String(r.name ?? ''),
      type: (r.type ?? 'jewelry') as GoldItem['type'],
      karat: (Number(r.karat) || 18) as GoldItem['karat'],
      weight: Number(r.weight) || 0,
      purchasePrice: Number(r.purchase_price) || 0,
      purchaseDate: String(r.purchase_date ?? ''),
      shamsiPurchaseDate: String(r.shamsi_purchase_date ?? ''),
      updatedAt: String(r.updated_at ?? ''),
    })),
  },
  wp_coin_items: {
    table: 'coin_items',
    toRows: (data, userId) => (data as CoinItem[]).map(c => ({
      id: c.id,
      user_id: userId,
      name: c.name,
      type: c.type,
      quantity: c.quantity,
      purchase_price: c.purchasePrice,
      purchase_date: c.purchaseDate,
      shamsi_purchase_date: c.shamsiPurchaseDate,
    })),
    fromRows: rows => rows.map(r => ({
      id: String(r.id),
      name: String(r.name ?? ''),
      type: (r.type ?? 'full') as CoinItem['type'],
      quantity: Number(r.quantity) || 0,
      purchasePrice: Number(r.purchase_price) || 0,
      purchaseDate: String(r.purchase_date ?? ''),
      shamsiPurchaseDate: String(r.shamsi_purchase_date ?? ''),
      updatedAt: String(r.updated_at ?? ''),
    })),
  },
  wp_silver_items: {
    table: 'silver_items',
    toRows: (data, userId) => (data as SilverItem[]).map(s => ({
      id: s.id,
      user_id: userId,
      name: s.name,
      weight: s.weight,
      purchase_price: s.purchasePrice,
      purchase_date: s.purchaseDate,
      shamsi_purchase_date: s.shamsiPurchaseDate,
    })),
    fromRows: rows => rows.map(r => ({
      id: String(r.id),
      name: String(r.name ?? ''),
      weight: Number(r.weight) || 0,
      purchasePrice: Number(r.purchase_price) || 0,
      purchaseDate: String(r.purchase_date ?? ''),
      shamsiPurchaseDate: String(r.shamsi_purchase_date ?? ''),
      updatedAt: String(r.updated_at ?? ''),
    })),
  },
  wp_installments: {
    table: 'installments',
    toRows: (data, userId) => (data as Installment[]).map(i => ({
      id: i.id,
      user_id: userId,
      lender_name: i.lenderName,
      total_amount: i.totalAmount,
      monthly_payment: i.monthlyPayment,
      total_installments: i.totalInstallments,
      paid_installments: i.paidInstallments,
      due_day: i.dueDay,
      interest_rate: i.interestRate ?? null,
      notes: i.notes,
      start_date: i.startDate,
      shamsi_start_date: i.shamsiStartDate,
    })),
    fromRows: rows => rows.map(r => ({
      id: String(r.id),
      lenderName: String(r.lender_name ?? ''),
      totalAmount: Number(r.total_amount) || 0,
      monthlyPayment: Number(r.monthly_payment) || 0,
      totalInstallments: Number(r.total_installments) || 0,
      paidInstallments: Number(r.paid_installments) || 0,
      dueDay: Number(r.due_day) || 1,
      interestRate: (r.interest_rate as number | null) ?? undefined,
      notes: String(r.notes ?? ''),
      startDate: String(r.start_date ?? ''),
      shamsiStartDate: String(r.shamsi_start_date ?? ''),
      updatedAt: String(r.updated_at ?? ''),
    })),
  },
  wp_bills: {
    table: 'bills',
    toRows: (data, userId) => (data as Bill[]).map(b => ({
      id: b.id,
      user_id: userId,
      name: b.name,
      type: b.type,
      amount: b.amount,
      due_date: b.dueDate,
      shamsi_due_date: b.shamsiDueDate,
      is_paid: b.isPaid,
      is_recurring: b.isRecurring,
      reminder_days: b.reminderDays,
    })),
    fromRows: rows => rows.map(r => ({
      id: String(r.id),
      name: String(r.name ?? ''),
      type: (r.type ?? 'custom') as Bill['type'],
      amount: Number(r.amount) || 0,
      dueDate: String(r.due_date ?? ''),
      shamsiDueDate: String(r.shamsi_due_date ?? ''),
      isPaid: Boolean(r.is_paid),
      isRecurring: Boolean(r.is_recurring),
      reminderDays: Number(r.reminder_days) || 0,
      updatedAt: String(r.updated_at ?? ''),
    })),
  },
  wp_subscriptions: {
    table: 'subscriptions',
    toRows: (data, userId) => (data as Subscription[]).map(s => ({
      id: s.id,
      user_id: userId,
      name: s.name,
      amount: s.amount,
      billing_cycle: s.billingCycle,
      next_payment_date: s.nextPaymentDate,
      shamsi_next_payment_date: s.shamsiNextPaymentDate,
      is_active: s.isActive,
    })),
    fromRows: rows => rows.map(r => ({
      id: String(r.id),
      name: String(r.name ?? ''),
      amount: Number(r.amount) || 0,
      billingCycle: (r.billing_cycle ?? 'monthly') as Subscription['billingCycle'],
      nextPaymentDate: String(r.next_payment_date ?? ''),
      shamsiNextPaymentDate: String(r.shamsi_next_payment_date ?? ''),
      isActive: Boolean(r.is_active),
      updatedAt: String(r.updated_at ?? ''),
    })),
  },
  wp_savings_goals: {
    table: 'savings_goals',
    toRows: (data, userId) => (data as SavingsGoal[]).map(g => ({
      id: g.id,
      user_id: userId,
      name: g.name,
      target_amount: g.targetAmount,
      current_amount: g.currentAmount,
      deadline: g.deadline,
      shamsi_deadline: g.shamsiDeadline,
      category: g.category,
      icon: g.icon,
    })),
    fromRows: rows => rows.map(r => ({
      id: String(r.id),
      name: String(r.name ?? ''),
      targetAmount: Number(r.target_amount) || 0,
      currentAmount: Number(r.current_amount) || 0,
      deadline: String(r.deadline ?? ''),
      shamsiDeadline: String(r.shamsi_deadline ?? ''),
      category: String(r.category ?? ''),
      icon: String(r.icon ?? '🎯'),
      updatedAt: String(r.updated_at ?? ''),
    })),
  },
  wp_debts: {
    table: 'debts',
    toRows: (data, userId) => (data as Debt[]).map(d => ({
      id: d.id,
      user_id: userId,
      person_name: d.personName,
      amount: d.amount,
      paid_amount: d.paidAmount,
      type: d.type,
      date: d.date,
      shamsi_date: d.shamsiDate,
      due_date: d.dueDate ?? null,
      shamsi_due_date: d.shamsiDueDate ?? null,
      is_settled: d.isSettled,
    })),
    fromRows: rows => rows.map(r => ({
      id: String(r.id),
      personName: String(r.person_name ?? ''),
      amount: Number(r.amount) || 0,
      paidAmount: Number(r.paid_amount) || 0,
      type: (r.type ?? 'owed') as Debt['type'],
      date: String(r.date ?? ''),
      shamsiDate: String(r.shamsi_date ?? ''),
      dueDate: (r.due_date as string | null) ?? undefined,
      shamsiDueDate: (r.shamsi_due_date as string | null) ?? undefined,
      isSettled: Boolean(r.is_settled),
      updatedAt: String(r.updated_at ?? ''),
    })),
  },
  wp_accounts: {
    table: 'accounts',
    toRows: (data, userId) => (data as Account[]).map(a => ({
      id: a.id,
      user_id: userId,
      name: a.name,
      balance: a.balance,
    })),
    fromRows: rows => rows.map(r => ({
      id: String(r.id),
      name: String(r.name ?? ''),
      balance: Number(r.balance) || 0,
      updatedAt: String(r.updated_at ?? ''),
    })),
  },
  wp_transfers: {
    table: 'transfers',
    toRows: (data, userId) => (data as Transfer[]).map(t => ({
      id: t.id,
      user_id: userId,
      from_account_id: t.fromAccountId,
      to_account_id: t.toAccountId,
      amount: t.amount,
      date: t.date,
      shamsi_date: t.shamsiDate,
      note: t.note ?? null,
    })),
    fromRows: rows => rows.map(r => ({
      id: String(r.id),
      fromAccountId: String(r.from_account_id ?? ''),
      toAccountId: String(r.to_account_id ?? ''),
      amount: Number(r.amount) || 0,
      date: String(r.date ?? ''),
      shamsiDate: String(r.shamsi_date ?? ''),
      note: (r.note as string | null) ?? undefined,
      createdAt: String(r.created_at ?? ''),
    })),
  },
  wp_price_alerts: {
    table: 'price_alerts',
    toRows: (data, userId) => (data as PriceAlert[]).map(a => ({
      id: a.id,
      user_id: userId,
      asset: a.asset,
      target_price: a.targetPrice,
      condition: a.condition,
      is_active: a.isActive,
    })),
    fromRows: rows => rows.map(r => ({
      id: String(r.id),
      asset: String(r.asset ?? ''),
      targetPrice: Number(r.target_price) || 0,
      condition: (r.condition ?? 'above') as PriceAlert['condition'],
      isActive: Boolean(r.is_active),
      updatedAt: String(r.updated_at ?? ''),
    })),
  },
};

export interface CloudData {
  accounts: Account[];
  transfers: Transfer[];
  transactions: Transaction[];
  goldItems: GoldItem[];
  coinItems: CoinItem[];
  silverItems: SilverItem[];
  installments: Installment[];
  bills: Bill[];
  subscriptions: Subscription[];
  savingsGoals: SavingsGoal[];
  debts: Debt[];
  priceAlerts: PriceAlert[];
}

const ENTITY_KEYS = [
  'wp_accounts', 'wp_transfers',
  'wp_transactions', 'wp_gold_items', 'wp_coin_items', 'wp_silver_items',
  'wp_installments', 'wp_bills', 'wp_subscriptions', 'wp_savings_goals',
  'wp_debts', 'wp_price_alerts',
] as const;

/** True when the storage key is mirrored to a Supabase table. */
export function isEntityKey(key: string): boolean {
  return Object.prototype.hasOwnProperty.call(REGISTRY, key);
}

/**
 * Full-table sync for one entity: upserts every local row, then removes cloud
 * rows the user deleted locally. RLS scopes all reads/writes to the owner, so
 * passing userId is belt-and-braces for the upsert payload.
 */
export async function syncTableToCloud(
  key: string,
  data: unknown[],
  userId: string,
  opts?: { skipDeleteMissing?: boolean },
): Promise<void> {
  const entity = REGISTRY[key];
  if (!entity || !userId) return;

  const rows = entity.toRows(data, userId);
  const rowIds = rows.map(r => String(r.id));

  // Pending-push bookkeeping: every id in this save is marked unconfirmed
  // BEFORE the push, so a concurrent/failed pull always keeps these user
  // rows. A successful push below prunes the marks back down. On upsert
  // failure the marks survive — the next save retries exactly these rows
  // (retrying a failed push of a user-created row on a flaky network is
  // expected behavior; the bug was WHAT got retried, not the retry).
  const pending = await loadPendingIds(entity.table);
  for (const id of rowIds) pending.add(id);
  await savePendingIds(entity.table, pending);

  if (rows.length > 0) {
    // A bulk upsert writes NULL into any column that only some rows carry, so
    // rows with different column sets (account_id present/absent) go separately.
    const batches = new Map<string, Row[]>();
    for (const row of rows) {
      const shape = Object.keys(row).join(',');
      batches.set(shape, [...(batches.get(shape) ?? []), row]);
    }
    for (const batch of batches.values()) {
      const { error } = await supabase.from(entity.table).upsert(batch);
      if (error) {
        console.error(`Cloud upsert failed (${entity.table}):`, error.message);
        return;
      }
    }
    // These rows now verifiably exist on the server.
    await markIdsSynced(entity.table, rows);
  }

  // Delete cloud rows that no longer exist locally (skipped for the one-time
  // migration push — dashboard-inserted rows must survive it).
  if (!opts?.skipDeleteMissing) {
    const ids = rows.map(r => String(r.id));
    const { error: deleteError } = ids.length > 0
      ? await supabase.from(entity.table).delete().not('id', 'in', `(${ids.join(',')})`)
      : await supabase.from(entity.table).delete().neq('id', '__none__');
    if (deleteError) {
      console.error(`Cloud delete failed (${entity.table}):`, deleteError.message);
    }
  }

  // Push confirmed: these ids are on the server — no longer pending.
  await savePendingIds(entity.table, rowIds);
}

/** Fetches every entity table for the signed-in user; null when offline/error. */
export async function fetchCloudData(userId: string): Promise<CloudData | null> {
  if (!userId) return null;
  // HARD GUARD: never run a pull without a valid token. Without one the request
  // executes as `anon` and RLS returns ZERO rows with HTTP 200 — indistinguishable
  // from a genuinely empty server, and a 0-row "success" would make pullCloudData
  // WIPE locally-synced rows. A missing token fails the pull explicitly instead,
  // so local data is always kept.
  const token = await getValidAccessToken();
  if (!token) {
    console.error('Cloud fetch skipped: no valid access token');
    return null;
  }
  const tables = ENTITY_KEYS.map(k => REGISTRY[k].table);
  try {
    // Explicit user_id filter on every pull — the session's user id is resolved
    // at runtime by RLS from the same JWT, this is belt-and-braces so the fetch
    // can never read another user's rows even if policies change.
    const results = await Promise.all(
      tables.map(table => supabase.from(table).select('*').eq('user_id', userId)),
    );
    for (let i = 0; i < results.length; i++) {
      const res = results[i];
      if (res.error) {
        console.error(`Cloud fetch failed (${tables[i]}):`, res.error.message);
        return null;
      }
    }
    const data: CloudData = {
      accounts: REGISTRY['wp_accounts'].fromRows(results[0].data as Row[]) as Account[],
      transfers: REGISTRY['wp_transfers'].fromRows(results[1].data as Row[]) as Transfer[],
      transactions: REGISTRY['wp_transactions'].fromRows(results[2].data as Row[]) as Transaction[],
      goldItems: REGISTRY['wp_gold_items'].fromRows(results[3].data as Row[]) as GoldItem[],
      coinItems: REGISTRY['wp_coin_items'].fromRows(results[4].data as Row[]) as CoinItem[],
      silverItems: REGISTRY['wp_silver_items'].fromRows(results[5].data as Row[]) as SilverItem[],
      installments: REGISTRY['wp_installments'].fromRows(results[6].data as Row[]) as Installment[],
      bills: REGISTRY['wp_bills'].fromRows(results[7].data as Row[]) as Bill[],
      subscriptions: REGISTRY['wp_subscriptions'].fromRows(results[8].data as Row[]) as Subscription[],
      savingsGoals: REGISTRY['wp_savings_goals'].fromRows(results[9].data as Row[]) as SavingsGoal[],
      debts: REGISTRY['wp_debts'].fromRows(results[10].data as Row[]) as Debt[],
      priceAlerts: REGISTRY['wp_price_alerts'].fromRows(results[11].data as Row[]) as PriceAlert[],
    };
    const counts = tables.map((t, i) => `${t}=${(results[i].data as Row[]).length}`).join(', ');
    console.log(`Cloud pull OK: ${counts}`);
    return data;
  } catch (err) {
    console.error('Cloud fetch failed:', err instanceof Error ? err.message : err);
    return null;
  }
}

const seedFlagKey = (userId: string) => `wp_cloud_seeded_${userId}`;
/**
 * Per-table set of row ids CONFIRMED present on the server. Populated by
 * successful upserts and by every pull (a fetched row is on the server by
 * definition); consumed by pullCloudData to detect server-side deletions.
 * `stored: false` means this table has never been pulled before (bootstrap).
 */
const syncedIdsKey = (table: string) => `wp_synced_ids_${table}`;

async function loadSyncedIds(table: string): Promise<{ ids: Set<string>; stored: boolean }> {
  try {
    const raw = await AsyncStorage.getItem(syncedIdsKey(table));
    if (raw === null) return { ids: new Set<string>(), stored: false };
    const parsed = JSON.parse(raw) as unknown;
    return { ids: new Set(Array.isArray(parsed) ? parsed.map(String) : []), stored: true };
  } catch {
    return { ids: new Set<string>(), stored: true };
  }
}

async function saveSyncedIds(table: string, ids: Iterable<string>): Promise<void> {
  try {
    await AsyncStorage.setItem(syncedIdsKey(table), JSON.stringify([...ids]));
  } catch { /* non-fatal */ }
}

/**
 * Per-table set of row ids created/edited IN THE APP that are not yet
 * CONFIRMED present on the server (pending push). A pull keeps pending rows
 * (user work in flight — never silently dropped) and deletes every OTHER
 * local row absent from the server, so the local store is an exact mirror
 * of the server plus at most these in-flight rows. Phantom/default rows can
 * therefore never survive a pull.
 */
const pendingIdsKey = (table: string) => `wp_pending_push_${table}`;

async function loadPendingIds(table: string): Promise<Set<string>> {
  try {
    const raw = await AsyncStorage.getItem(pendingIdsKey(table));
    if (raw === null) return new Set<string>();
    const parsed = JSON.parse(raw) as unknown;
    return new Set(Array.isArray(parsed) ? parsed.map(String) : []);
  } catch {
    return new Set<string>();
  }
}

async function savePendingIds(table: string, ids: Iterable<string>): Promise<void> {
  try {
    await AsyncStorage.setItem(pendingIdsKey(table), JSON.stringify([...ids]));
  } catch { /* non-fatal */ }
}

/** Clears one row's pending-push mark when its server deletion arrives via realtime. */
export async function clearPendingId(table: string, id: string): Promise<void> {
  const pending = await loadPendingIds(table);
  if (!pending.delete(String(id))) return;
  await savePendingIds(table, pending);
}

/** Records row ids as confirmed-present on the server after a successful upsert. */
async function markIdsSynced(table: string, rows: Row[]): Promise<void> {
  if (rows.length === 0) return;
  const { ids } = await loadSyncedIds(table);
  for (const r of rows) ids.add(String(r.id));
  await saveSyncedIds(table, ids);
}

export async function isCloudSeeded(userId: string): Promise<boolean> {
  return (await AsyncStorage.getItem(seedFlagKey(userId))) === '1';
}

export async function markCloudSeeded(userId: string): Promise<void> {
  await AsyncStorage.setItem(seedFlagKey(userId), '1');
}

/** One-time migration: pushes the local dataset to the user's empty cloud space.
 * Upsert-only — this NEVER deletes cloud rows, so data inserted directly in
 * Supabase survives a fresh install or a missing seed flag. */
export async function seedCloudFromLocal(local: CloudData, userId: string): Promise<void> {
  // Nothing local to seed (fresh install, or data already wiped): skip the
  // upserts entirely — seeding must never perform a write without a real
  // change, and an empty push would still touch every table server-side.
  const total = Object.values(local).reduce((n, rows) => n + (rows?.length ?? 0), 0);
  if (total === 0) {
    await markCloudSeeded(userId);
    return;
  }
  await Promise.all([
    syncTableToCloud('wp_accounts', local.accounts, userId, { skipDeleteMissing: true }),
    syncTableToCloud('wp_transfers', local.transfers, userId, { skipDeleteMissing: true }),
    syncTableToCloud('wp_transactions', local.transactions, userId, { skipDeleteMissing: true }),
    syncTableToCloud('wp_gold_items', local.goldItems, userId, { skipDeleteMissing: true }),
    syncTableToCloud('wp_coin_items', local.coinItems, userId, { skipDeleteMissing: true }),
    syncTableToCloud('wp_silver_items', local.silverItems, userId, { skipDeleteMissing: true }),
    syncTableToCloud('wp_installments', local.installments, userId, { skipDeleteMissing: true }),
    syncTableToCloud('wp_bills', local.bills, userId, { skipDeleteMissing: true }),
    syncTableToCloud('wp_subscriptions', local.subscriptions, userId, { skipDeleteMissing: true }),
    syncTableToCloud('wp_savings_goals', local.savingsGoals, userId, { skipDeleteMissing: true }),
    syncTableToCloud('wp_debts', local.debts, userId, { skipDeleteMissing: true }),
    syncTableToCloud('wp_price_alerts', local.priceAlerts, userId, { skipDeleteMissing: true }),
  ]);
  await markCloudSeeded(userId);
}

/**
 * Deletes EVERY entity row for the user across all mirrored Supabase tables.
 * RLS scopes each delete to the owning user; the profiles row is untouched.
 * Throws on the first table that fails so callers can abort the local wipe
 * (otherwise surviving cloud rows would resurrect on the next boot).
 */
export async function deleteAllCloudData(userId: string): Promise<void> {
  const tables = ENTITY_KEYS.map(k => REGISTRY[k].table);
  const results = await Promise.all(
    tables.map(table => supabase.from(table).delete().eq('user_id', userId)),
  );
  for (let i = 0; i < results.length; i++) {
    const res = results[i];
    if (res.error) {
      throw new Error(`حذف ابری ناموفق بود (${tables[i]}): ${res.error.message}`);
    }
  }
}

/** Keeps the profiles row in sync after sign-in. Writes ONLY when the row
 * actually differs — an unconditional upsert with a fresh updated_at on every
 * pull kept the row churning (and would keep any profiles-triggered realtime
 * listener firing) even when nothing changed. */
export async function syncProfile(user: { id: string; email?: string; name?: string; picture?: string }): Promise<void> {
  const { data: existing, error: readError } = await supabase
    .from('profiles')
    .select('email, name, avatar_url')
    .eq('id', user.id)
    .maybeSingle();
  if (readError) {
    console.error('Profile read failed:', readError.message);
    return;
  }
  const next = {
    email: user.email ?? null,
    name: user.name ?? null,
    avatar_url: user.picture ?? null,
  };
  const current = existing as typeof next | null;
  if (
    current &&
    current.email === next.email &&
    current.name === next.name &&
    current.avatar_url === next.avatar_url
  ) {
    return; // unchanged — no write
  }
  const { error } = await supabase.from('profiles').upsert(
    {
      id: user.id,
      ...next,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' },
  );
  if (error) console.error('Profile sync failed:', error.message);
}

/** True when cloud timestamp `a` is strictly newer than local timestamp `b`. */
function isNewer(a: string, b: string): boolean {
  const ta = Date.parse(a);
  const tb = Date.parse(b);
  if (Number.isNaN(ta)) return false;
  if (Number.isNaN(tb)) return true;
  return ta > tb;
}

type MergeableRow = { id: string; updatedAt?: string };

const MERGE_FIELDS: Array<{ field: keyof CloudData; storageKey: string }> = [
  { field: 'accounts', storageKey: 'wp_accounts' },
  { field: 'transfers', storageKey: 'wp_transfers' },
  { field: 'transactions', storageKey: 'wp_transactions' },
  { field: 'goldItems', storageKey: 'wp_gold_items' },
  { field: 'coinItems', storageKey: 'wp_coin_items' },
  { field: 'silverItems', storageKey: 'wp_silver_items' },
  { field: 'installments', storageKey: 'wp_installments' },
  { field: 'bills', storageKey: 'wp_bills' },
  { field: 'subscriptions', storageKey: 'wp_subscriptions' },
  { field: 'savingsGoals', storageKey: 'wp_savings_goals' },
  { field: 'debts', storageKey: 'wp_debts' },
  { field: 'priceAlerts', storageKey: 'wp_price_alerts' },
];

/**
 * Server→local pull: fetches every user row and MERGES into local storage by id.
 * Cloud-only rows are added; a cloud row overwrites its local copy when it is
 * strictly newer (updated_at) OR when the local copy carries no timestamp
 * (locally-created rows are pushed immediately, so cloud is at least as new —
 * this is what makes rows inserted directly in Supabase appear in the app).
 *
 * EXACT SERVER MIRROR rule: after a successful pull the local store equals
 * the server rows plus ONLY pending-push user creations (created/edited in
 * the app, not yet confirmed on the server). Every other local row absent
 * from the fetch is deleted — server rows deleted remotely, AND any phantom/
 * default/synthetic row that ever ended up in local storage. (The previous
 * rule "rows never synced are always kept" let phantom rows survive forever
 * and was the root cause of ghost entries like a debt that never existed on
 * the server.) A pending row that is also in the synced set is NOT kept: the
 * synced set is server-confirmed truth, so a server-side deletion wins.
 * Merged arrays are persisted back so the mirror survives offline boots.
 * Returns null when the fetch fails — nothing is written in that case.
 */
export async function pullCloudData(userId: string): Promise<CloudData | null> {
  const cloud = await fetchCloudData(userId);
  if (!cloud) return null;

  const merged: Record<string, unknown> = { ...cloud };
  for (const { field, storageKey } of MERGE_FIELDS) {
    const table = REGISTRY[storageKey].table;
    let local: MergeableRow[] = [];
    try {
      const raw = await AsyncStorage.getItem(storageKey);
      if (raw) local = JSON.parse(raw) as MergeableRow[];
    } catch {
      local = [];
    }
    if (!Array.isArray(local)) local = [];

    const { ids: synced } = await loadSyncedIds(table);
    const byId = new Map(local.map(row => [String(row.id), row]));
    const result: MergeableRow[] = [...local];
    const cloudRows = cloud[field] as unknown as MergeableRow[];
    for (const cloudRow of cloudRows) {
      const localRow = byId.get(String(cloudRow.id));
      const cloudWins =
        !localRow || !localRow.updatedAt || isNewer(cloudRow.updatedAt ?? '', localRow.updatedAt);
      if (!cloudWins) continue;
      const idx = result.findIndex(row => String(row.id) === String(cloudRow.id));
      if (idx >= 0) result[idx] = cloudRow;
      else result.push(cloudRow);
    }

    // EXACT SERVER MIRROR: drop every local row absent from this fetch,
    // except pending-push user creations (kept and retried by the next save).
    const cloudIds = new Set(cloudRows.map(row => String(row.id)));
    const pending = await loadPendingIds(table);
    let dropped = 0;
    for (let i = result.length - 1; i >= 0; i--) {
      const row = result[i];
      if (cloudIds.has(String(row.id))) continue;
      const isPendingUserRow = pending.has(String(row.id)) && !synced.has(String(row.id));
      if (isPendingUserRow) continue;
      synced.delete(String(row.id));
      pending.delete(String(row.id));
      result.splice(i, 1);
      dropped++;
    }
    if (dropped > 0) console.log(`Cloud pull mirror (${table}): dropped ${dropped} local row(s) absent from server`);
    // The synced set now mirrors exactly what the server holds; pending rows
    // stay unmarked until a push confirms them.
    await saveSyncedIds(table, cloudIds);
    await savePendingIds(table, pending);

    await AsyncStorage.setItem(storageKey, JSON.stringify(result));
    merged[field] = result;
  }
  return merged as unknown as CloudData;
}
