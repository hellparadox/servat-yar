import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchMarketData, MARKET_SYMBOLS, type MarketData } from '@/lib/navasan';
import { toPersianDigits, gregorianToShamsi } from '@/utils/jalali';
import type { MarketPrice } from '@/types';

/** One rendered market row: a live Navasan quote or the manual-price fallback. */
export interface MarketRow {
  id: string;
  nameFa: string;
  icon: string;
  price: number;
  changePercent: number;
  sparkline: number[];
  isLive: boolean;
}

const EMPTY_MARKET_DATA: MarketData = { fetchedAt: 0, isStale: true, items: {} };

/**
 * Shared live-market hook backed by the 'navasanPrices' React Query key.
 * Every screen using it shares ONE cached Navasan snapshot (fetched on mount,
 * auto-refreshed every 15 minutes) so prices can never disagree between
 * screens. Live quotes win; the manual prices from AppProvider cover the
 * offline / no-data case.
 */
export function useMarketData(manualPrices: MarketPrice[]) {
  const {
    data: liveMarketData,
    refetch: refetchMarket,
    isFetching: marketIsFetching,
  } = useQuery<MarketData>({
    queryKey: ['navasanPrices'],
    queryFn: fetchMarketData,
    refetchOnMount: 'always',
    refetchInterval: 15 * 60 * 1000,
    staleTime: 10 * 60 * 1000,
  });
  const marketData: MarketData = liveMarketData ?? EMPTY_MARKET_DATA;

  const rows = useMemo<MarketRow[]>(() => {
    return MARKET_SYMBOLS.map(symbol => {
      const live = marketData.items[symbol.key];
      const fallback = manualPrices.find(p => p.id === symbol.fallbackId);
      const price = live?.price ?? fallback?.price ?? 0;
      const changePercent = live?.changePercent ?? fallback?.changePercent ?? 0;
      const sparkline = live
        ? [live.price - live.change, live.price]
        : fallback?.sparkline ?? [price, price];
      return {
        id: symbol.fallbackId,
        nameFa: symbol.nameFa,
        icon: symbol.icon,
        price,
        changePercent,
        sparkline,
        isLive: Boolean(live),
      };
    }).filter(row => row.price > 0);
  }, [marketData.items, manualPrices]);

  const updatedLabel = useMemo(() => {
    if (!marketData.fetchedAt) return '';
    const d = new Date(marketData.fetchedAt);
    const { jy, jm, jd } = gregorianToShamsi(d.getFullYear(), d.getMonth() + 1, d.getDate());
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${toPersianDigits(`${jy}/${jm}/${jd}`)} — ${toPersianDigits(`${hh}:${mm}`)}`;
  }, [marketData.fetchedAt]);

  return { rows, marketData, updatedLabel, refetchMarket, marketIsFetching };
}
