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

import { useRootNavigationState } from "expo-router";

/**
 * True when this screen is the root stack's INITIAL route — a direct mount
 * (deep link, notification, page refresh, Expo Go relaunching at a saved URL)
 * with no navigation history behind it. Decided from the navigation STATE:
 * calling the imperative router (router.canGoBack()) during the first render
 * throws "The imperative router is unavailable before the first render has
 * finished", because expo-router only installs the imperative router after
 * the first render commits. Returns null while the navigator is not mounted
 * yet — callers treat that as "not initial" and render the screen (the root
 * layout's loading backdrop covers those first frames).
 */
export function useIsInitialRoute(screenName: string): boolean | null {
  const nav = useRootNavigationState();
  if (!nav) return null;
  const index = nav.index ?? 0;
  return index === 0 && nav.routes[0]?.name === screenName;
}
