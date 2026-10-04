/**
 * Passthrough replacement for the @rork-ai/toolkit-sdk dev wrapper.
 *
 * Rork's metro transformer injects `RorkDevWrapper` from
 * `@rork-ai/toolkit-sdk/v53` or `/v54` in development. Those shims import
 * private react-native internals (`react-native/src/private/inspector/...`)
 * that were removed in React Native 0.86 (Expo SDK 55+), which breaks the
 * dev bundle. On newer SDKs, metro.config.js redirects the import to this
 * harmless passthrough instead.
 */
export function RorkDevWrapper({ children }: { children?: React.ReactNode }) {
  return children ?? null;
}

export default RorkDevWrapper;
