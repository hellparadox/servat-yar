import { router } from "expo-router";
import { Platform } from "react-native";

/**
 * Structural subset of expo-router's root NavigationContainerRef that we need
 * for a full navigation-state reset. The real ref (returned by
 * useNavigationContainerRef()) is assigned from the root layout at startup.
 */
export type RootNavRef = {
  isReady: () => boolean;
  getState: () => { index: number; routes: { name: string }[] } | undefined;
  reset: (state: { index: number; routes: { name: string }[] }) => void;
};

let rootNavRef: RootNavRef | null = null;

/** Called once from the root layout so non-component code can reset the stack. */
export function setRootNavRef(ref: RootNavRef) {
  rootNavRef = ref;
}

/**
 * Full navigation-state reset to the (tabs) root (dashboard tab by default).
 * Unlike router.replace(), this rebuilds the stack from scratch, so a
 * directly-mounted modal is cleanly discarded instead of replaced in place.
 */
export function resetToTabsRoot() {
  if (rootNavRef && rootNavRef.isReady()) {
    rootNavRef.reset({ index: 0, routes: [{ name: "(tabs)" }] });
  } else {
    // Navigator not mounted yet — best effort.
    router.replace("/");
  }
}

/**
 * Close a modal-style screen safely.
 *
 * Screens like Reports can be opened directly (deep link, notification,
 * refreshed web preview) with no navigation history; calling router.back()
 * there is a no-op that leaves the user stuck (GO_BACK warning). When there
 * is history we go back as usual; otherwise, on native we do a FULL stack
 * reset to the (tabs) root — router.replace("/") on a directly-mounted modal
 * leaves a desynced stack. On web we keep the historical router.replace("/")
 * path (the web preview additionally hard-navigates to "/" at entry).
 */
export function dismissToRoot() {
  if (router.canGoBack()) {
    router.back();
  } else if (Platform.OS === "web") {
    router.replace("/");
  } else {
    resetToTabsRoot();
  }
}
