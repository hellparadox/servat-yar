import { useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { DEFAULT_TREND_SETTINGS, TrendSettings } from '@/lib/trend';

// wp_ prefix: cleared by the full data wipe like the other local settings.
const KEY = 'wp_trend_settings';

export function useTrendSettings() {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ['trendSettings'],
    staleTime: Infinity,
    queryFn: async (): Promise<TrendSettings> => {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        return { ...DEFAULT_TREND_SETTINGS, ...(raw ? (JSON.parse(raw) as Partial<TrendSettings>) : {}) };
      } catch {
        return DEFAULT_TREND_SETTINGS;
      }
    },
  });
  const settings = query.data ?? DEFAULT_TREND_SETTINGS;
  const save = useCallback((patch: Partial<TrendSettings>) => {
    const next = { ...(client.getQueryData<TrendSettings>(['trendSettings']) ?? DEFAULT_TREND_SETTINGS), ...patch };
    client.setQueryData(['trendSettings'], next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(err => console.log('Error saving trend settings', err));
  }, [client]);
  return { settings, save };
}
