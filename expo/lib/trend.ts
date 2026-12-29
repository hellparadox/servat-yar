/**
 * Pure calculations behind the «روند» tab. No React Native imports so it can be
 * verified with bun (scripts/test-trend.ts). All amounts are toman. Days are
 * integer day numbers (days since 1970-01-01). Bad records are skipped, never fatal.
 */
import jalaali from 'jalaali-js';
import type { Account, Bill, Installment, Transaction, Transfer } from '@/types';

export interface TrendSettings {
  /** Shamsi day of month; null = derive from the last salary deposit. */
  salaryDay: number | null;
  /** null = use the latest recorded rent payment. */
  rentAmount: number | null;
  rentDay: number | null;
  savingsTarget: number;
}

export const DEFAULT_TREND_SETTINGS: TrendSettings = { salaryDay: null, rentAmount: null, rentDay: null, savingsTarget: 0 };

export interface TrendInput {
  transactions: Transaction[];
  transfers: Transfer[];
  accounts: Account[];
  installments: Installment[];
  bills: Bill[];
  /** Current value of recorded gold + coin + silver. */
  assetsValue: number;
  today: number;
  settings: TrendSettings;
}

/** 'all' or an account id. */
export type AccountFilter = string;

export interface Entry {
  id: string;
  day: number;
  type: 'income' | 'expense' | 'transfer';
  amount: number;
  category: string;
  description: string;
  accountId: string | null;
}

const DAY_MS = 86_400_000;

export function latinDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

const fromGregorian = (y: number, m: number, d: number) => Math.round(Date.UTC(y, m - 1, d) / DAY_MS);

export function dayToShamsi(day: number): { jy: number; jm: number; jd: number } {
  const d = new Date(day * DAY_MS);
  return jalaali.toJalaali(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

export function monthLength(jy: number, jm: number): number {
  return jalaali.jalaaliMonthLength(jy, jm);
}

export function shamsiToDay(jy: number, jm: number, jd: number): number {
  const g = jalaali.toGregorian(jy, jm, jd);
  return fromGregorian(g.gy, g.gm, g.gd);
}

export function todayNumber(now: Date = new Date()): number {
  return fromGregorian(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/** Parses '1405/09/22' (Latin or Persian digits). */
export function parseShamsi(value: string | null | undefined): number | null {
  const m = latinDigits(String(value ?? '')).trim().match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  if (!m) return null;
  const [jy, jm, jd] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (jy < 1200 || jy > 1600 || !jalaali.isValidJalaaliDate(jy, jm, jd)) return null;
  return shamsiToDay(jy, jm, jd);
}

/** ISO date first, Shamsi string as fallback; null when neither is usable. */
export function parseDay(iso: string | null | undefined, shamsi?: string | null): number | null {
  const m = String(iso ?? '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) {
    const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
    const day = fromGregorian(y, mo, d);
    const back = new Date(day * DAY_MS);
    if (y > 1900 && y < 2200 && back.getUTCMonth() + 1 === mo && back.getUTCDate() === d) return day;
  }
  return parseShamsi(shamsi);
}

export function formatDay(day: number): string {
  const { jy, jm, jd } = dayToShamsi(day);
  return `${jy}/${String(jm).padStart(2, '0')}/${String(jd).padStart(2, '0')}`;
}

/** Same day of the next Shamsi month, clamped to its length. */
export function addShamsiMonth(day: number, wantedDay?: number): number {
  const s = dayToShamsi(day);
  const jm = s.jm === 12 ? 1 : s.jm + 1;
  const jy = s.jm === 12 ? s.jy + 1 : s.jy;
  return shamsiToDay(jy, jm, Math.min(wantedDay ?? s.jd, monthLength(jy, jm)));
}

/** First day >= `from` whose Shamsi day-of-month is `jd` (clamped to the month). */
export function nextMonthDay(from: number, jd: number): number {
  const s = dayToShamsi(from);
  const here = shamsiToDay(s.jy, s.jm, Math.min(jd, monthLength(s.jy, s.jm)));
  return here >= from ? here : addShamsiMonth(shamsiToDay(s.jy, s.jm, 1), jd);
}

/** Latest day <= `from` whose Shamsi day-of-month is `jd`. */
function previousMonthDay(from: number, jd: number): number {
  const s = dayToShamsi(from);
  const here = shamsiToDay(s.jy, s.jm, Math.min(jd, monthLength(s.jy, s.jm)));
  if (here <= from) return here;
  const jm = s.jm === 1 ? 12 : s.jm - 1;
  const jy = s.jm === 1 ? s.jy - 1 : s.jy;
  return shamsiToDay(jy, jm, Math.min(jd, monthLength(jy, jm)));
}

const sum = <T,>(list: T[], pick: (item: T) => number) => list.reduce((s, i) => s + pick(i), 0);
const finite = (n: unknown): number => (Number.isFinite(Number(n)) ? Number(n) : 0);

/** Valid toman transactions, without opening balances and rows marked as not counted. */
export function normalizeEntries(transactions: Transaction[], accounts: Account[]): Entry[] {
  const known = new Set(accounts.map(a => a.id));
  const out: Entry[] = [];
  for (const t of transactions) {
    if (!t) continue;
    const currency = String(t.currency ?? '');
    if (currency && currency !== 'toman' && currency !== 'تومان') continue;
    const amount = Number(t.amount);
    const day = parseDay(t.date, t.shamsiDate);
    if (day === null || !Number.isFinite(amount) || amount <= 0) continue;
    if (t.type !== 'income' && t.type !== 'expense' && t.type !== 'transfer') continue;
    const category = String(t.category ?? '');
    const description = String(t.description ?? '');
    if (category === 'موجودی اولیه' || description.includes('در جمع حساب نشده')) continue;
    out.push({
      id: t.id, day, type: t.type, amount, category, description,
      accountId: t.accountId && known.has(t.accountId) ? t.accountId : null,
    });
  }
  return out;
}

export const isSalary = (e: Entry) => e.type === 'income' && (e.category === 'salary' || e.category === 'حقوق');
export const isRent = (e: Entry) =>
  e.type === 'expense' && !e.description.includes('ودیعه') &&
  (e.category === 'اجاره' || e.category === 'rent' || e.description.includes('اجاره'));
export const isInstallmentPayment = (e: Entry) =>
  e.type === 'expense' && !isRent(e) &&
  (e.category === 'installment' || e.category === 'قسط وام' || e.description.includes('قسط وام'));

/** Entries that belong to the filter (rows without an account only count in «all»). */
export function inFilter(entries: Entry[], filter: AccountFilter): Entry[] {
  return filter === 'all' ? entries : entries.filter(e => e.accountId === filter);
}

export interface Model {
  input: TrendInput;
  entries: Entry[];
}

export function buildModel(input: TrendInput): Model {
  return { input, entries: normalizeEntries(input.transactions, input.accounts) };
}

/** Effect of one day on the filtered balance. Internal moves net to zero in «all». */
function dailyEffects(model: Model, filter: AccountFilter): Map<number, number> {
  const map = new Map<number, number>();
  const add = (day: number, v: number) => map.set(day, (map.get(day) ?? 0) + v);
  const ids = model.input.accounts.map(a => a.id);
  for (const e of model.entries) {
    if (e.type === 'transfer') {
      if (filter === 'all' || !e.accountId) continue;
      if (e.accountId === filter) add(e.day, -e.amount);
      else if (ids.length === 2 && ids.includes(filter)) add(e.day, e.amount);
    } else if (filter === 'all' || e.accountId === filter) {
      add(e.day, e.type === 'income' ? e.amount : -e.amount);
    }
  }
  if (filter !== 'all') {
    for (const t of model.input.transfers) {
      const day = parseDay(t.date, t.shamsiDate);
      const amount = Number(t.amount);
      if (day === null || !(amount > 0)) continue;
      if (t.fromAccountId === filter) add(day, -amount);
      if (t.toAccountId === filter) add(day, amount);
    }
  }
  return map;
}

export function currentBalance(model: Model, filter: AccountFilter): number {
  return sum(model.input.accounts.filter(a => filter === 'all' || a.id === filter), a => finite(a.balance));
}

/** End-of-day balances for from..to, computed backwards from the current balance. */
export function balanceSeries(model: Model, filter: AccountFilter, from: number, to: number): { day: number; value: number }[] {
  const effects = dailyEffects(model, filter);
  // Anything dated after `to` is removed first (includes future-dated rows).
  let value = currentBalance(model, filter);
  for (const [day, v] of effects) if (day > to) value -= v;
  const out: { day: number; value: number }[] = [];
  for (let day = to; day >= from; day--) {
    out.push({ day, value });
    value -= effects.get(day) ?? 0;
  }
  return out.reverse();
}

/** Balance change across the range: end of `to` minus end of the day before `from`. */
export function balanceChange(model: Model, filter: AccountFilter, from: number, to: number): number {
  const s = balanceSeries(model, filter, from - 1, to);
  return s[s.length - 1].value - s[0].value;
}

export function flow(model: Model, filter: AccountFilter, from: number, to: number) {
  const list = inFilter(model.entries, filter).filter(e => e.day >= from && e.day <= to);
  const income = sum(list.filter(e => e.type === 'income'), e => e.amount);
  const expense = sum(list.filter(e => e.type === 'expense'), e => e.amount);
  return { income, expense, net: income - expense };
}

export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / Math.abs(previous)) * 100;
}

export function compare(model: Model, filter: AccountFilter, days: number) {
  const { today } = model.input;
  const current = flow(model, filter, today - days + 1, today);
  const previous = flow(model, filter, today - 2 * days + 1, today - days);
  return {
    current, previous,
    change: {
      income: percentChange(current.income, previous.income),
      expense: percentChange(current.expense, previous.expense),
      net: percentChange(current.net, previous.net),
    },
  };
}

export function dailyStats(model: Model, filter: AccountFilter, from: number, to: number) {
  const net = new Map<number, number>();
  let expense = 0;
  for (const e of inFilter(model.entries, filter)) {
    if (e.day < from || e.day > to || e.type === 'transfer') continue;
    if (e.type === 'expense') expense += e.amount;
    net.set(e.day, (net.get(e.day) ?? 0) + (e.type === 'income' ? e.amount : -e.amount));
  }
  const values = [...net.values()];
  return {
    average: expense / Math.max(1, to - from + 1),
    positiveDays: values.filter(v => v > 0).length,
    negativeDays: values.filter(v => v < 0).length,
  };
}

export function topExpenses(model: Model, filter: AccountFilter, from: number, to: number) {
  const list = inFilter(model.entries, filter).filter(e => e.type === 'expense' && e.day >= from && e.day <= to);
  const total = sum(list, e => e.amount);
  const byCategory = new Map<string, number>();
  for (const e of list) byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + e.amount);
  return {
    total,
    top: [...list].sort((a, b) => b.amount - a.amount).slice(0, 5),
    categories: [...byCategory]
      .map(([category, amount]) => ({ category, amount, share: total ? (amount / total) * 100 : 0 }))
      .sort((a, b) => b.amount - a.amount),
  };
}

/** Daily spend of the current Shamsi month. */
export function monthHeatmap(model: Model, filter: AccountFilter) {
  const { today } = model.input;
  const s = dayToShamsi(today);
  const first = shamsiToDay(s.jy, s.jm, 1);
  const spend = new Map<number, number>();
  for (const e of inFilter(model.entries, filter)) {
    if (e.type === 'expense') spend.set(e.day, (spend.get(e.day) ?? 0) + e.amount);
  }
  const days = Array.from({ length: monthLength(s.jy, s.jm) }, (_, i) => ({
    jd: i + 1, spend: spend.get(first + i) ?? 0, future: first + i > today,
  }));
  // Column of the first day, Saturday = 0.
  const offset = (new Date(first * DAY_MS).getUTCDay() + 1) % 7;
  return { jy: s.jy, jm: s.jm, offset, days, max: Math.max(0, ...days.map(d => d.spend)) };
}

export interface Cycle { start: number; end: number; total: number; passed: number; left: number }

/** From the last salary deposit to one Shamsi month later (or the configured salary day). */
export function salaryCycle(model: Model): Cycle | null {
  const { today, settings } = model.input;
  const salaries = model.entries.filter(e => isSalary(e) && e.day <= today);
  const last = salaries.length ? Math.max(...salaries.map(e => e.day)) : null;
  const wanted = settings.salaryDay;
  let start: number;
  let end: number;
  if (last !== null) {
    start = last;
    // With a configured day, a deposit a few days early must not create a tiny cycle.
    end = wanted ? nextMonthDay(start + 11, wanted) : addShamsiMonth(start);
  } else if (wanted) {
    start = previousMonthDay(today, wanted);
    end = addShamsiMonth(start, wanted);
  } else {
    return null;
  }
  if (today >= end) {
    // No deposit recorded for the newer cycle: roll forward by salary day.
    const jd = wanted ?? dayToShamsi(start).jd;
    start = previousMonthDay(today, jd);
    end = addShamsiMonth(start, jd);
  }
  return { start, end, total: end - start, passed: today - start + 1, left: end - today - 1 };
}

/** Rent, installments and bills still to be paid from today until `end` (exclusive). */
export function pendingBefore(model: Model, cycle: Cycle) {
  const { today, settings, installments, bills } = model.input;
  const inCycle = model.entries.filter(e => e.day >= cycle.start && e.day <= today);
  const rents = model.entries.filter(e => isRent(e) && e.day <= today).sort((a, b) => b.day - a.day);
  const rentAmount = settings.rentAmount ?? rents[0]?.amount ?? 0;
  const rentDay = settings.rentDay ?? (rents[0] ? dayToShamsi(rents[0].day).jd : null);
  const rent = !inCycle.some(isRent) && rentAmount > 0 && rentDay && nextMonthDay(today, rentDay) < cycle.end ? rentAmount : 0;

  const paid = inCycle.filter(isInstallmentPayment).map(e => e.amount);
  let installment = 0;
  for (const i of installments) {
    const amount = finite(i.monthlyPayment);
    const dueDay = finite(i.dueDay);
    if (!(finite(i.paidInstallments) < finite(i.totalInstallments)) || amount <= 0 || dueDay < 1 || dueDay > 31) continue;
    if (nextMonthDay(today, dueDay) >= cycle.end) continue;
    const match = paid.indexOf(amount);
    if (match >= 0) { paid.splice(match, 1); continue; }
    installment += amount;
  }

  let bill = 0;
  for (const b of bills) {
    if (b.isPaid) continue;
    const due = parseDay(b.dueDate, b.shamsiDueDate);
    if (due !== null && due < cycle.end) bill += finite(b.amount);
  }
  return { rent, installment, bill };
}

export function cycleReport(model: Model) {
  const cycle = salaryCycle(model);
  if (!cycle) return null;
  const { today } = model.input;
  const list = model.entries.filter(e => e.day >= cycle.start && e.day <= today);
  const expenses = list.filter(e => e.type === 'expense');
  const salary = sum(list.filter(isSalary), e => e.amount);
  const spent = sum(expenses, e => e.amount);
  const rentPaid = sum(expenses.filter(isRent), e => e.amount);
  const installmentPaid = sum(expenses.filter(isInstallmentPayment), e => e.amount);
  const daily = spent - rentPaid - installmentPaid;
  const pending = pendingBefore(model, cycle);
  // Salary left for day-to-day spending once fixed costs are set aside.
  const pool = salary - rentPaid - installmentPaid - pending.rent - pending.installment;
  const free = pool - daily;
  const dailyBudget = Math.max(0, free) / Math.max(1, cycle.left);
  const pace = daily / Math.max(1, cycle.passed);
  const projected = free - pace * cycle.left;
  const daysEarly = projected >= 0 ? 0 : free <= 0 ? cycle.left : cycle.left - Math.floor(free / pace);

  const perDay = new Map<number, number>();
  for (const e of expenses) {
    if (!isRent(e) && !isInstallmentPayment(e)) perDay.set(e.day, (perDay.get(e.day) ?? 0) + e.amount);
  }
  const allowed: number[] = [];
  const actual: number[] = [];
  let running = 0;
  for (let day = cycle.start; day <= today; day++) {
    running += perDay.get(day) ?? 0;
    actual.push(running);
    allowed.push((Math.max(0, pool) * (day - cycle.start + 1)) / cycle.total);
  }

  return {
    cycle, salary, spent, rentPaid, installmentPaid, daily, pending, pool, free,
    remaining: salary - spent,
    dailyBudget, allowed, actual,
    /** Positive = spent less than allowed so far. */
    ahead: (Math.max(0, pool) * cycle.passed) / cycle.total - daily,
    pace, projected, daysEarly,
    savings: sum(list.filter(e => e.type === 'income'), e => e.amount) - spent,
  };
}

/** Balance minus everything due before the next salary (or within 30 days without one). */
export function safeBalance(model: Model) {
  const { today } = model.input;
  const cycle = salaryCycle(model) ?? { start: today, end: today + 30, total: 30, passed: 1, left: 29 };
  const pending = pendingBefore(model, cycle);
  const total = currentBalance(model, 'all');
  return { total, ...pending, safe: total - pending.rent - pending.installment - pending.bill };
}

export function remainingInstallments(installments: Installment[]): number {
  return sum(installments, i => Math.max(0, finite(i.totalInstallments) - finite(i.paidInstallments)) * Math.max(0, finite(i.monthlyPayment)));
}

export function netWorthSeries(model: Model, days: number) {
  const { today, assetsValue, installments } = model.input;
  const remaining = remainingInstallments(installments);
  const payments = model.entries.filter(isInstallmentPayment);
  return balanceSeries(model, 'all', today - days + 1, today).map(p => ({
    day: p.day,
    value: p.value + assetsValue - remaining - sum(payments.filter(e => e.day > p.day && e.day <= today), e => e.amount),
  }));
}
