/**
 * Parser for Iranian bank SMS messages (ثبت تراکنش از پیامک).
 *
 * Pure TypeScript with no React Native imports, so it can be exercised
 * directly with bun. All numeric parsing is defensive:
 * - The amount is taken ONLY from a برداشت/واریز labeled segment (or, as a
 *   fallback, the first "number + ریال/تومان" elsewhere) — NEVER from the
 *   حساب: label, whose number is the ACCOUNT number, not an amount.
 * - Bank SMS amounts are in ریال and the app works in تومان → ÷10.
 * - Persian/Arabic digits (۰-۹ / ٠-٩) and thousand separators (`,` and `٬`)
 *   are normalized before parsing.
 * - The account number is captured next to the حساب label as a STRING so
 *   leading zeros survive (0107450928452 stays intact).
 * - Labeled scans run across the whole text (not per line), so multi-line
 *   SMS and single-line pastes parse identically.
 */

export type SmsTransactionType = 'income' | 'expense';

export interface SmsParseResult {
  type: SmsTransactionType;
  /** Amount in تومان (SMS ریال values are divided by 10). */
  amount: number;
  confidence: 'high' | 'medium' | 'low';
  /** Account/card number from the حساب label — string, leading zeros kept. */
  accountNumber?: string;
  /** Shamsi date from the SMS, latin digits: 1405/07/11. */
  shamsiDate?: string;
}

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

/** Persian (۰-۹) and Arabic (٠-٩) digits → Latin. */
export function normalizeDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, d => String(PERSIAN_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, d => String(ARABIC_DIGITS.indexOf(d)));
}

/** Removes thousand separators (Latin comma, Arabic ٬), spaces and bidi marks. */
function stripSeparators(value: string): string {
  return value.replace(/[,٬\s\u200e\u200f\u202a-\u202e]/g, '');
}

/** A label introducing the account/card — its number is never an amount. */
const ACCOUNT_WORD = /(?:حساب|كارت|کارت)/;
/** برداشت: … / واریز: … / واريز: … (Persian AND Arabic yeh variants). */
const LABELED_COLON = /(برداشت|واریز|واريز)\s*[:：]\s*([^\n؛;]*)/g;
/** برداشت مبلغ … (no colon; the amount follows مبلغ). */
const LABELED_INLINE = /(برداشت|واریز|واريز)\s+مبلغ\s+([^\n؛;]*)/g;
const AMOUNT_WITH_UNIT = /(\d+(?:\.\d+)?)\s*(?:ریال|ريال|تومان)/;
const AMOUNT_WITH_UNIT_ALL = /(\d+(?:\.\d+)?)\s*(?:ریال|ريال|تومان)/g;
const BARE_NUMBER = /\d+(?:\.\d+)?/;
const SHAMSI_DATE = /\b(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})\b/;

/** Fallback keywords for bank formats without labeled amounts. */
const incomeWords = ['واریز', 'واریزي', 'واریزی', 'بستانکار', 'برداشت از پایا', 'انتقال به', 'دریافت', 'افزایش موجودی'];
const expenseWords = ['برداشت', 'خرید', 'کسر', 'بدهکار', 'انتقال از', 'پرداخت', 'کارتخوان', 'pos'];

/**
 * تومان value of the first amount in `text`. Numbers explicitly followed by
 * ریال/تومان are preferred; a bare number is assumed ریال → ÷10. Returns
 * null when there is no usable amount — a number next to the حساب/کارت label
 * is never accepted (that is the account number).
 */
function amountFromToken(text: string): number | null {
  const cleaned = stripSeparators(text);
  const withUnit = cleaned.match(AMOUNT_WITH_UNIT);
  if (withUnit?.[1]) {
    const value = Number(withUnit[1]);
    if (!Number.isFinite(value) || value <= 0) return null;
    return withUnit[0].includes('تومان') ? Math.round(value) : Math.round(value / 10);
  }
  if (ACCOUNT_WORD.test(cleaned)) return null;
  const bare = cleaned.match(BARE_NUMBER);
  if (!bare?.[0]) return null;
  const value = Number(bare[0]);
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.round(value / 10);
}

/**
 * Account number on the line: the digit run NEXT TO the حساب/کارت label first
 * (leading zeros preserved as a string), else the longest digit run.
 */
function accountNumberFromLine(line: string): string | undefined {
  const cleaned = stripSeparators(line.replace(/[-–—.]/g, ' '));
  const adjacent = cleaned.match(/(?:حساب|كارت|کارت)[:：]?(\d{4,})/);
  if (adjacent?.[1]) return adjacent[1];
  const runs = cleaned.match(/\d{4,}/g);
  if (!runs || runs.length === 0) return undefined;
  return runs.reduce((best, run) => (run.length > best.length ? run : best));
}

/** First "number ریال/تومان" in the whole text — for unlabeled formats. */
function fallbackAmount(normalized: string): number | null {
  const cleaned = stripSeparators(normalized);
  for (const match of cleaned.matchAll(AMOUNT_WITH_UNIT_ALL)) {
    const raw = match[1];
    if (!raw) continue;
    const value = Number(raw);
    if (!Number.isFinite(value) || value <= 0) continue;
    return (match[0] ?? '').includes('تومان') ? Math.round(value) : Math.round(value / 10);
  }
  return null;
}

/** First Shamsi date (1405/07/11 — also -, . separators, Persian digits). */
export function extractShamsiDate(message: string): string | undefined {
  const match = normalizeDigits(message).match(SHAMSI_DATE);
  if (!match?.[1] || !match[2] || !match[3]) return undefined;
  const jy = Number(match[1]);
  const jm = Number(match[2]);
  const jd = Number(match[3]);
  if (jy < 1300 || jy > 1500 || jm < 1 || jm > 12 || jd < 1 || jd > 31) return undefined;
  return `${jy}/${String(jm).padStart(2, '0')}/${String(jd).padStart(2, '0')}`;
}

/**
 * Parses a bank SMS into a transaction draft. `userAccountNumber` (the user's
 * saved account/card number) is only used to CONFIRM the SMS account — the
 * account value itself always comes from the SMS's حساب label.
 */
export function parseBankSms(message: string, userAccountNumber = ''): SmsParseResult | null {
  if (!message.trim()) return null;
  const normalized = normalizeDigits(message);

  const scanLabeled = (pattern: RegExp): { type: SmsTransactionType; amount: number } | null => {
    for (const match of normalized.matchAll(pattern)) {
      const keyword = match[1];
      const rest = match[2];
      if (!keyword || rest === undefined) continue;
      const amount = amountFromToken(rest);
      if (amount === null) continue;
      return { type: keyword === 'برداشت' ? 'expense' : 'income', amount };
    }
    return null;
  };

  const labeled = scanLabeled(LABELED_COLON) ?? scanLabeled(LABELED_INLINE);

  let amount: number;
  let type: SmsTransactionType;
  let confidence: SmsParseResult['confidence'];

  if (labeled) {
    ({ amount, type } = labeled);
    confidence = 'high';
  } else {
    const fallback = fallbackAmount(normalized);
    if (fallback === null) return null;
    amount = fallback;
    const lower = normalized.toLowerCase();
    const incomeScore = incomeWords.filter(word => lower.includes(word.toLowerCase())).length;
    const expenseScore = expenseWords.filter(word => lower.includes(word.toLowerCase())).length;
    type = incomeScore >= expenseScore ? 'income' : 'expense';
    confidence = Math.max(incomeScore, expenseScore) > 0 ? 'medium' : 'low';
  }

  // Account: from the حساب line when present; a single-line SMS is one line.
  const lines = normalized.split(/[\r\n]+/).map(line => line.trim()).filter(Boolean);
  let smsAccount: string | undefined;
  for (const line of lines) {
    if (!ACCOUNT_WORD.test(line)) continue;
    smsAccount = accountNumberFromLine(line);
    if (smsAccount) break;
  }

  const userAccount = stripSeparators(normalizeDigits(userAccountNumber.trim()));
  const accountMatches =
    userAccount.length > 0 && smsAccount !== undefined &&
    (smsAccount === userAccount || smsAccount.endsWith(userAccount) || userAccount.endsWith(smsAccount));

  return {
    type,
    amount,
    confidence,
    accountNumber: smsAccount ?? (accountMatches ? userAccount : undefined),
    shamsiDate: extractShamsiDate(normalized),
  };
}
