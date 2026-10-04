import { supabase } from './supabase';

/** All mirrored entity tables that must stream live changes. */
export const REALTIME_TABLES = [
  'transactions', 'gold_items', 'coin_items', 'silver_items', 'installments',
  'bills', 'subscriptions', 'savings_goals', 'debts', 'price_alerts',
] as const;

/** Channel statuses treated as a connection loss (realtime-js auto-rejoins). */
const ERROR_STATUSES = ['CHANNEL_ERROR', 'TIMED_OUT', 'CLOSED'];

export interface RealtimeHandlers {
  /** Fired (debounced) for every insert/update/delete on any subscribed table. */
  onChange: () => void;
  /** Fired IMMEDIATELY for every DELETE with the table and deleted row id. */
  onDelete?: (table: string, id: string) => void;
  /** Fired once when the channel re-subscribes after a connection loss. */
  onReconnect?: () => void;
}

/**
 * Subscribes to Supabase Realtime postgres_changes for every entity table,
 * scoped to one user. Events are filtered server-side by the channel filter
 * AND by RLS (the realtime service evaluates the same `user_id()` policies
 * with the app's JWT), so other users' rows never reach this client.
 *
 * The supabase client was created with an `accessToken` callback, which the
 * realtime socket also uses — every (re)join re-reads a fresh Rork JWT.
 *
 * Returns an unsubscribe function. Change events are debounced (1.2s) so
 * bursts — including the app's own saves — collapse into a single pull.
 */
export function subscribeRealtime(userId: string, handlers: RealtimeHandlers): () => void {
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let sawConnectionLoss = false;

  const debouncedChange = () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      handlers.onChange();
    }, 1200);
  };

  const channel = supabase.channel(`wp-realtime-${userId}`);
  for (const table of REALTIME_TABLES) {
    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table, filter: `user_id=eq.${userId}` },
      payload => {
        // Deletions are forwarded instantly (not debounced) so the row leaves
        // local state before any save could re-push it to the server.
        // `old` carries the row's primary key (default replica identity).
        if (payload.eventType === 'DELETE') {
          const oldId = payload.old?.id;
          if (oldId !== undefined && oldId !== null) handlers.onDelete?.(table, String(oldId));
        }
        debouncedChange();
      },
    );
  }

  channel.subscribe(status => {
    if (status === 'SUBSCRIBED') {
      // Full catch-up pull only when recovering from a drop — never on the
      // first subscribe (the launch queryFn already pulls).
      if (sawConnectionLoss) {
        sawConnectionLoss = false;
        handlers.onReconnect?.();
      }
    } else if (ERROR_STATUSES.includes(status)) {
      sawConnectionLoss = true;
    }
  });

  return () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    void supabase.removeChannel(channel);
  };
}
