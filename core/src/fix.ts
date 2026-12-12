// A suggested set of caching headers for each kind of resource, applied to
// the pasted response so the timeline can be run again on it.

import { type Header, type Response, varyFields } from './headers.ts'
import type { Kind } from './kinds.ts'
import { PER_VISITOR } from './policy.ts'

export interface Recipe {
  cacheControl: string
  cdnCacheControl: string | null
  why: string
}

export const RECIPES: Record<Kind, Recipe> = {
  document: {
    cacheControl: 'no-cache',
    cdnCacheControl: 'max-age=60, stale-if-error=86400',
    why: 'Browsers check with the CDN on every visit and get a 304 when nothing changed. The CDN keeps the page for a minute, so a deploy reaches everyone within a minute (purge the CDN on deploy to make it immediate), and it keeps serving the last good page for a day if the server fails.',
  },
  fingerprinted: {
    cacheControl: 'public, max-age=31536000, immutable',
    cdnCacheControl: null,
    why: 'The URL changes whenever the content does, so a copy can never be out of date. Keep it for a year and tell browsers not to check it even on reload.',
  },
  asset: {
    cacheControl: 'public, max-age=300, stale-while-revalidate=600, stale-if-error=86400',
    cdnCacheControl: null,
    why: 'The URL stays the same across deploys, so copies must expire. Five minutes of freshness plus ten minutes of background refresh keeps most visits local while a change still spreads within a quarter of an hour. Fingerprinting the file name would let it be cached for a year.',
  },
  api: {
    cacheControl: 'public, max-age=0, s-maxage=30, stale-while-revalidate=30, stale-if-error=86400',
    cdnCacheControl: null,
    why: 'Browsers check every time; the CDN answers for 30 seconds and refreshes in the background, which takes repeated load off the server while data stays at most a minute old. If the server fails, the CDN serves the last good answer for up to a day.',
  },
  personal: {
    cacheControl: 'private, no-cache',
    cdnCacheControl: null,
    why: 'private keeps it out of every shared cache, so nobody else can be handed this page. no-cache lets the browser keep a copy for back and forward navigation but check it before reuse. Use no-store instead for pages with data that must not stay on a shared computer.',
  },
}

const CACHING = new Set(['cache-control', 'cdn-cache-control', 'etag', 'last-modified', 'vary'])

const DROP = new Set(['cache-control', 'cdn-cache-control', 'surrogate-control', 'expires', 'pragma'])

export interface Fixed {
  response: Response
  /** The caching headers as text, ready to paste into server config. */
  text: string
  /** What changed, in words. */
  changes: string[]
  why: string
}

export function applyFix(r: Response, kind: Kind): Fixed {
  const recipe = RECIPES[kind]
  const changes: string[] = []
  const kept: Header[] = []
  for (const h of r.headers) {
    if (DROP.has(h.name)) continue
    if (h.name === 'age') continue
    if (h.name === 'vary') continue
    if (h.name === 'set-cookie' && kind !== 'personal') continue
    kept.push(h)
  }
  const add = (display: string, value: string) => kept.push({ name: display.toLowerCase(), display, value })

  add('Cache-Control', recipe.cacheControl)
  const before = r.headers.find((h) => h.name === 'cache-control')?.value
  changes.push(before ? `Cache-Control: ${before} becomes ${recipe.cacheControl}` : `Add Cache-Control: ${recipe.cacheControl}`)
  if (recipe.cdnCacheControl) {
    add('CDN-Cache-Control', recipe.cdnCacheControl)
    changes.push(`Add CDN-Cache-Control: ${recipe.cdnCacheControl} (read by CDNs only)`)
  }
  for (const name of ['expires', 'pragma', 'surrogate-control', 'cdn-cache-control']) {
    const h = r.headers.find((x) => x.name === name)
    if (h && !(name === 'cdn-cache-control' && recipe.cdnCacheControl)) changes.push(`Remove ${h.display}: ${h.value}`)
  }

  if (kind !== 'personal' && r.headers.some((h) => h.name === 'set-cookie')) {
    changes.push('Stop setting cookies on this response: start the session on a separate request that is never cached')
  }

  const vary = varyFields(r)
  const keepVary = vary.filter((v) => v !== '*' && (kind === 'personal' || !PER_VISITOR.has(v)))
  if (keepVary.length) add('Vary', keepVary.map(title).join(', '))
  const dropped = vary.filter((v) => !keepVary.includes(v))
  if (dropped.length) changes.push(`Vary no longer lists ${dropped.map(title).join(', ')}`)

  const hasValidator = r.headers.some((h) => h.name === 'etag' || h.name === 'last-modified')
  if (!hasValidator && kind !== 'fingerprinted') {
    add('ETag', '"<hash of the body>"')
    changes.push('Add an ETag so a check can be answered with a 304 instead of the whole body')
  }

  const response: Response = { status: r.status, headers: kept }
  // Only the headers that decide caching; the rest of the response is unchanged.
  const text = kept
    .filter((h) => CACHING.has(h.name))
    .map((h) => `${h.display}: ${h.value}`)
    .join('\n')
  return { response, text, changes, why: recipe.why }
}

function title(name: string): string {
  return name.replace(/(^|-)([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase())
}
