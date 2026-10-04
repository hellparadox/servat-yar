import * as Crypto from 'expo-crypto';

/**
 * Minimal WebCrypto `crypto.subtle.digest` polyfill for Hermes (Expo Go).
 *
 * supabase/auth-js PKCE calls `crypto.subtle.digest('SHA-256', bytes)` to hash
 * the code verifier, but Hermes ships no WebCrypto — only `crypto.getRandomValues`
 * is polyfilled by react-native-get-random-values. We back `digest` with
 * expo-crypto's `digestStringAsync` (part of the Expo SDK, Expo Go-safe) and
 * return the hash as an ArrayBuffer per the WebCrypto spec.
 *
 * Import this module BEFORE supabase-js — it installs itself on import.
 */

type BufferData = ArrayBufferView | ArrayBuffer;

const ALGORITHM_MAP: Record<string, Crypto.CryptoDigestAlgorithm> = {
  'SHA-1': Crypto.CryptoDigestAlgorithm.SHA1,
  'SHA-256': Crypto.CryptoDigestAlgorithm.SHA256,
  'SHA-384': Crypto.CryptoDigestAlgorithm.SHA384,
  'SHA-512': Crypto.CryptoDigestAlgorithm.SHA512,
  MD5: Crypto.CryptoDigestAlgorithm.MD5,
};

/** Converts bytes to a latin-1 string so digestStringAsync can hash them. */
function toBinaryString(data: BufferData): string {
  const bytes =
    data instanceof ArrayBuffer
      ? new Uint8Array(data)
      : new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  let out = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    out += String.fromCharCode(...bytes.subarray(i, Math.min(i + CHUNK, bytes.length)));
  }
  return out;
}

async function digest(algorithm: string, data: BufferData): Promise<ArrayBuffer> {
  const mapped = ALGORITHM_MAP[algorithm.toUpperCase()];
  if (!mapped) {
    throw new Error(`crypto.subtle.digest: unsupported algorithm "${algorithm}"`);
  }
  const hex = await Crypto.digestStringAsync(mapped, toBinaryString(data), {
    encoding: Crypto.CryptoEncoding.HEX,
  });
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes.buffer as ArrayBuffer;
}

type SubtleLike = { digest?: (algorithm: string, data: BufferData) => Promise<ArrayBuffer> };

// Cast through `unknown`: globalThis.crypto is typed as the DOM `Crypto` when the
// dom lib is loaded, but on Hermes it does not exist at runtime until installed.
const host = globalThis as unknown as { crypto?: { subtle?: SubtleLike } };
if (!host.crypto || typeof host.crypto !== 'object') {
  host.crypto = {};
}
if (!host.crypto.subtle) {
  host.crypto.subtle = {};
}
if (typeof host.crypto.subtle.digest !== 'function') {
  host.crypto.subtle.digest = digest;
}
