import { router } from "expo-router";

/**
 * Close a modal-style screen safely.
 *
 * Screens like Reports can be opened directly (deep link, notification,
 * refreshed web preview) with no navigation history; calling router.back()
 * there is a no-op that leaves the user stuck (GO_BACK warning). When there
 * is history we go back as usual, otherwise we land on the dashboard.
 */
export function dismissToRoot() {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace("/");
  }
}
