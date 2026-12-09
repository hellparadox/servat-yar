import { router } from "expo-router";

/**
 * Close a modal-style screen safely.
 *
 * Screens like Reports can be opened directly (deep link, notification,
 * refreshed web preview) with no navigation history; calling router.back()
 * there is a no-op that leaves the user stuck (GO_BACK warning). When there
 * is history we go back as usual, otherwise we replace("/") — the real route
 * that resolves through the (tabs) group to the dashboard.
 *
 * IMPORTANT: never dispatch a navigation-state RESET with a route named
 * "(tabs)" — it is a group name inside a Stack.Protected guard, not a direct
 * route in the root Stack, so no navigator handles it ("The action 'RESET'
 * ... was not handled by any navigator"). router.replace("/") is the correct
 * primitive on both platforms.
 */
export function dismissToRoot() {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace("/");
  }
}
