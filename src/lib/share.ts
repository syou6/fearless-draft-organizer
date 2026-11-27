/**
 * Shareable links: the whole series is serialized, base64url-encoded and stored
 * in a single URL query parameter. Decoding re-validates the data by replaying
 * every action through the draft rules (see deserializeSeries).
 */
import { deserializeSeries, serializeSeries } from './draft';
import type { SeriesState } from './draft';

export const SHARE_PARAM = 's';

const BASE64URL_PATTERN = /^[A-Za-z0-9_-]*$/;
const CHUNK_SIZE = 0x8000;

/** UTF-8 encodes `text` and returns URL-safe base64 without padding. */
export function base64UrlEncode(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += CHUNK_SIZE) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK_SIZE));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Inverse of base64UrlEncode. Throws a descriptive Error on malformed input. */
export function base64UrlDecode(value: string): string {
  if (!BASE64URL_PATTERN.test(value) || value.length % 4 === 1) {
    throw new Error('Invalid share data: not valid base64url.');
  }
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  let binary: string;
  try {
    binary = atob(padded);
  } catch {
    throw new Error('Invalid share data: not valid base64url.');
  }
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new Error('Invalid share data: not valid UTF-8.');
  }
}

function defaultBaseUrl(): string {
  if (typeof window !== 'undefined') return window.location.href;
  return 'http://localhost/';
}

/** Full URL (base URL without its query or hash, plus `?s=<data>`) that encodes the series. */
export function buildShareUrl(series: SeriesState, baseUrl: string = defaultBaseUrl()): string {
  const url = new URL(baseUrl);
  url.search = '';
  url.hash = '';
  url.searchParams.set(SHARE_PARAM, base64UrlEncode(serializeSeries(series)));
  return url.toString();
}

/** Decodes and validates a share parameter value. Throws if it is corrupted or tampered with. */
export function parseShareParam(value: string): SeriesState {
  return deserializeSeries(base64UrlDecode(value));
}

/** Reads the share parameter from `?s=` or, as a fallback, from `#s=`. Returns null if absent. */
export function readShareParamFromLocation(): string | null {
  if (typeof window === 'undefined') return null;
  const fromQuery = new URLSearchParams(window.location.search).get(SHARE_PARAM);
  if (fromQuery) return fromQuery;
  const fromHash = new URLSearchParams(window.location.hash.replace(/^#/, '')).get(SHARE_PARAM);
  return fromHash || null;
}
