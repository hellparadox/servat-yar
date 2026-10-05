import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Live market data service backed by the Navasan API (https://api.navasan.tech).
 *
 * Design goals:
 * - ONE request per refresh (the /latest endpoint without an item returns all items).
 * - Never throws: on any failure the last successful snapshot is served from
 *   AsyncStorage with `isStale: true`, so the Market tab always has rows to show.
 * - The API ships no percent-change field, so the daily percent is derived from
 *   the absolute `change` (previous = value - change).
 */

const NAVASAN_API_KEY = process.env.EXPO_PUBLIC_NAVASAN_API_KEY ?? 'freeNyZyrPbxe948WSnplO4mFmo6R1Bv';
const NAVASAN_URL = 'https://api.navasan.tech/latest/';
const CACHE_KEY = 'wp_market_live_cache';
const FETCH_TIMEOUT_MS = 12_000;

/** A single mapped symbol with its display meta and the sample-row id used as offline fallback. */
export interface MarketSymbol {
  key: string;
  nameFa: string;
  icon: string;
  fallbackId: string;
}

/** Market tab rows (Navasan has no silver item — omitted per spec). */
export const MARKET_SYMBOLS: MarketSymbol[] = [
  { key: 'usd', nameFa: 'دلار آمریکا', icon: 'DollarSign', fallbackId: 'mp1' },
  { key: 'eur', nameFa: 'یورو', icon: 'Euro', fallbackId: 'mp2' },
  { key: '18ayar', nameFa: 'طلای ۱۸ عیار (گرم)', icon: 'Gem', fallbackId: 'mp3' },
  { key: 'sekkeh', nameFa: 'سکه تمام بهار آزادی', icon: 'Coins', fallbackId: 'mp4' },
  { key: 'btc', nameFa: 'بیت‌کوین', icon: 'Bitcoin', fallbackId: 'mp6' },
  { key: 'eth', nameFa: 'اتریوم', icon: 'Hexagon', fallbackId: 'mp7' },
];

/** One live quote for a symbol. */
export interface NavasanQuote {
  price: number;
  change: number;
  changePercent: number;
  sourceDate: string;
}

/** Full snapshot served to the Market tab. */
export interface MarketData {
  fetchedAt: number;
  isStale: boolean;
  items: Record<string, NavasanQuote>;
}

interface NavasanRawItem {
  value?: string | number;
  change?: string | number;
  date?: string;
}

type NavasanRawResponse = Record<string, NavasanRawItem | undefined>;

function toNumber(v: string | number | undefined): number {
  const n = typeof v === 'number' ? v : parseFloat(v ?? '');
  return Number.isFinite(n) ? n : 0;
}

/** Builds a quote; the daily % is derived since the API only provides the absolute change. */
function buildQuote(raw: NavasanRawItem): NavasanQuote | null {
  const price = toNumber(raw.value);
  if (price <= 0) return null;
  const change = toNumber(raw.change);
  const previous = price - change;
  const changePercent = previous > 0 ? (change / previous) * 100 : 0;
  return { price, change, changePercent, sourceDate: raw.date ?? '' };
}

async function readCache(): Promise<MarketData | null> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MarketData;
    if (!parsed || typeof parsed.fetchedAt !== 'number' || !parsed.items) return null;
    return { ...parsed, isStale: true };
  } catch {
    return null;
  }
}

async function writeCache(data: MarketData): Promise<void> {
  try {
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify({ fetchedAt: data.fetchedAt, items: data.items }));
  } catch {
    // cache is best-effort; never surface storage errors to the UI
  }
}

/**
 * Fetches live prices from Navasan. NEVER rejects: on any failure it serves the
 * last cached snapshot (`isStale: true`), or an empty item set so callers can
 * render their static fallback rows. The cache is written only on success.
 */
export async function fetchMarketData(): Promise<MarketData> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    const response = await fetch(`${NAVASAN_URL}?api_key=${encodeURIComponent(NAVASAN_API_KEY)}`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!response.ok) throw new Error(`Navasan HTTP ${response.status}`);
    const json = (await response.json()) as NavasanRawResponse;
    const items: Record<string, NavasanQuote> = {};
    for (const symbol of MARKET_SYMBOLS) {
      const raw = json[symbol.key];
      if (!raw) continue;
      const quote = buildQuote(raw);
      if (!quote) continue;
      // Navasan returns the Bahar Azadi coin in هزار تومان; scale to تومان so the UI renders «میلیون تومان».
      if (symbol.key === 'sekkeh') {
        quote.price *= 1000;
        quote.change *= 1000;
      }
      items[symbol.key] = quote;
    }
    if (Object.keys(items).length === 0) throw new Error('Navasan: no usable items');
    const data: MarketData = { fetchedAt: Date.now(), isStale: false, items };
    void writeCache(data);
    return data;
  } catch (err) {
    console.warn('Navasan fetch failed, serving cache:', err instanceof Error ? err.message : err);
    const cached = await readCache();
    if (cached) return cached;
    return { fetchedAt: 0, isStale: true, items: {} };
  }
}
