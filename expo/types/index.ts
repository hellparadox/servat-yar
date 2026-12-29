export type CurrencyType = 'toman' | 'usd' | 'eur' | 'gbp' | 'aed' | 'gold_gram' | 'silver_gram' | 'btc' | 'eth' | 'usdt';

export type TransactionType = 'income' | 'expense' | 'transfer';

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  currency: CurrencyType;
  category: string;
  categoryIcon: string;
  description: string;
  date: string;
  shamsiDate: string;
  isRecurring: boolean;
  /** Bank account the money moved in/out of; undefined for older unassigned rows. */
  accountId?: string;
  recurringInterval?: 'daily' | 'weekly' | 'monthly' | 'yearly';
  /** Cloud row version — set when the row is pulled from Supabase (merge support). */
  updatedAt?: string;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  type: TransactionType;
}

export interface GoldItem {
  id: string;
  name: string;
  type: 'jewelry' | 'coin' | 'bar';
  karat: 18 | 21 | 22 | 24;
  weight: number;
  purchasePrice: number;
  purchaseDate: string;
  shamsiPurchaseDate: string;
  /** Cloud row version — set when the row is pulled from Supabase (merge support). */
  updatedAt?: string;
}

export interface CoinItem {
  id: string;
  name: string;
  type: 'full' | 'half' | 'quarter' | 'gerami';
  quantity: number;
  purchasePrice: number;
  purchaseDate: string;
  shamsiPurchaseDate: string;
  /** Cloud row version — set when the row is pulled from Supabase (merge support). */
  updatedAt?: string;
}

export interface SilverItem {
  id: string;
  name: string;
  weight: number;
  purchasePrice: number;
  purchaseDate: string;
  shamsiPurchaseDate: string;
  /** Cloud row version — set when the row is pulled from Supabase (merge support). */
  updatedAt?: string;
}

export interface Installment {
  id: string;
  lenderName: string;
  totalAmount: number;
  monthlyPayment: number;
  totalInstallments: number;
  paidInstallments: number;
  dueDay: number;
  interestRate?: number;
  notes: string;
  startDate: string;
  shamsiStartDate: string;
  /** Cloud row version — set when the row is pulled from Supabase (merge support). */
  updatedAt?: string;
}

export interface Bill {
  id: string;
  name: string;
  type: 'electricity' | 'gas' | 'water' | 'phone' | 'internet' | 'insurance' | 'rent' | 'custom';
  amount: number;
  dueDate: string;
  shamsiDueDate: string;
  isPaid: boolean;
  isRecurring: boolean;
  reminderDays: number;
  /** Cloud row version — set when the row is pulled from Supabase (merge support). */
  updatedAt?: string;
}

export interface Subscription {
  id: string;
  name: string;
  amount: number;
  billingCycle: 'monthly' | 'yearly';
  nextPaymentDate: string;
  shamsiNextPaymentDate: string;
  isActive: boolean;
  /** Cloud row version — set when the row is pulled from Supabase (merge support). */
  updatedAt?: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  deadline: string;
  shamsiDeadline: string;
  category: string;
  icon: string;
  /** Cloud row version — set when the row is pulled from Supabase (merge support). */
  updatedAt?: string;
}

export interface Debt {
  id: string;
  personName: string;
  amount: number;
  paidAmount: number;
  type: 'owed' | 'receivable';
  date: string;
  shamsiDate: string;
  dueDate?: string;
  shamsiDueDate?: string;
  isSettled: boolean;
  /** Cloud row version — set when the row is pulled from Supabase (merge support). */
  updatedAt?: string;
}

export interface PriceAlert {
  id: string;
  asset: string;
  targetPrice: number;
  condition: 'above' | 'below';
  isActive: boolean;
  /** Cloud row version — set when the row is pulled from Supabase (merge support). */
  updatedAt?: string;
}

export interface MarketPrice {
  id: string;
  name: string;
  nameFa: string;
  price: number;
  change24h: number;
  changePercent: number;
  icon: string;
  sparkline: number[];
}

export interface SharedUser {
  id: string;
  name: string;
  phoneOrEmail: string;
  permission: 'view' | 'edit';
  isActive: boolean;
  createdAt: string;
}

export type RiskProfile = 'conservative' | 'moderate' | 'aggressive';
export type InvestmentHorizon = 'short' | 'medium' | 'long';

export interface SecuritySettings {
  pinEnabled: boolean;
  pinHash: string;
  /** Length of the stored PIN (4–6). Older saves without this field fall back to 5. */
  pinLength?: number;
  biometricEnabled: boolean;
  autoLockTimeout: number;
}

export interface Account {
  id: string;
  name: string;
  /** Current balance in toman. */
  balance: number;
  /** Cloud row version — set when the row is pulled from Supabase (merge support). */
  updatedAt?: string;
}

export interface Transfer {
  id: string;
  fromAccountId: string;
  toAccountId: string;
  /** Moved amount in toman (> 0). */
  amount: number;
  /** Gregorian date, YYYY-MM-DD. */
  date: string;
  shamsiDate: string;
  note?: string;
  createdAt?: string;
}

export interface Reminder {
  id: string;
  title: string;
  body: string;
  amount: number;
  dueDate: string;
  shamsiDueDate: string;
  type: 'bill' | 'installment' | 'subscription' | 'debt';
  referenceId: string;
  isPaid: boolean;
  notifyBeforeDays: number;
  notificationId?: string;
}

export interface ReportPeriod {
  label: string;
  startDate: string;
  endDate: string;
}

export interface CategorySummary {
  categoryId: string;
  categoryName: string;
  icon: string;
  color: string;
  total: number;
  percent: number;
  count: number;
}

export interface MonthlySummary {
  month: string;
  shamsiMonth: string;
  income: number;
  expense: number;
  net: number;
}
