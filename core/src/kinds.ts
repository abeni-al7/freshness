import { type Response, parseDirectives, value } from './headers.ts'

/**
 * What the resource is decides what good caching looks like for it.
 * - document: an HTML page at a stable URL; a deploy changes it.
 * - fingerprinted: a file whose URL changes when its content does (app-3fa9c1d2.js).
 * - asset: a file at a stable URL (logo.png, /styles.css).
 * - api: a public JSON or data response.
 * - personal: different for each signed-in visitor (an account page, /api/me).
 */
export type Kind = 'document' | 'fingerprinted' | 'asset' | 'api' | 'personal'

export const KINDS: Kind[] = ['document', 'fingerprinted', 'asset', 'api', 'personal']

export const KIND_NAMES: Record<Kind, string> = {
  document: 'Page (HTML)',
  fingerprinted: 'Fingerprinted file',
  asset: 'File at a stable URL',
  api: 'Public API response',
  personal: 'Personal page or response',
}

/** Typical body sizes, used when the headers carry no Content-Length. */
export const TYPICAL_BYTES: Record<Kind, number> = {
  document: 40_000,
  fingerprinted: 180_000,
  asset: 60_000,
  api: 6_000,
  personal: 30_000,
}

// A hash in the file name: app.3fa9c1d2.js, index-BzK3a8Qx.css, chunk-5f2e.min.js.
// It must contain a digit so names like "polyfills-legacy.js" do not count.
const FINGERPRINT = /[.\-_](?=[A-Za-z0-9_-]*\d)[A-Za-z0-9_-]{8,}\.(?:min\.)?(?:m?js|css|woff2?|ttf|otf|png|jpe?g|gif|webp|avif|svg|ico|wasm|map|json)$/
const HASH_QUERY = /[?&](?:v|ver|version|hash|h)=[A-Za-z0-9_-]{6,}/
const PERSONAL_PATH = /\/(?:account|accounts|me|profile|settings|cart|basket|checkout|dashboard|inbox|orders|billing|my)(?:\/|$|\?|\.)/i

export function pathOf(url: string): string {
  try {
    return new URL(url, 'https://example.com').pathname
  } catch {
    return url
  }
}

export function isFingerprinted(url: string): boolean {
  return FINGERPRINT.test(pathOf(url)) || HASH_QUERY.test(url)
}

/** A first guess at the kind from the URL and headers; the visitor can change it. */
export function guessKind(url: string, r: Response): Kind {
  const type = (value(r, 'content-type') ?? '').toLowerCase()
  const cc = parseDirectives(value(r, 'cache-control'))
  if (PERSONAL_PATH.test(pathOf(url)) || cc.some((d) => d.name === 'private' && d.value === null)) return 'personal'
  if (isFingerprinted(url)) return 'fingerprinted'
  if (type.includes('html')) return 'document'
  if (type.includes('json') || type.includes('xml') || /\/api\//.test(pathOf(url))) return 'api'
  if (/\.html?$/.test(pathOf(url)) || pathOf(url).endsWith('/')) return 'document'
  return 'asset'
}

export function bodyBytes(r: Response, kind: Kind): number {
  const n = Number(value(r, 'content-length'))
  return Number.isFinite(n) && n > 0 ? n : TYPICAL_BYTES[kind]
}
