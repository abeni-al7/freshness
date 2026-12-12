// How each cache reads one response, following RFC 9111 (HTTP caching),
// RFC 5861 (stale-while-revalidate, stale-if-error) and RFC 9213 (targeted
// fields such as CDN-Cache-Control).

import {
  type Directive,
  type Response,
  deltaSeconds,
  httpDate,
  parseDirectives,
  value,
  varyFields,
} from './headers.ts'

export type Layer = 'browser' | 'cdn'

/** Where a number or a decision came from, quoted from the headers. */
export interface Source {
  header: string
  text: string
}

export type LifetimeFrom = 'directive' | 'expires' | 'heuristic' | 'none'

export interface Reading {
  layer: Layer
  /** The header this cache follows for its rules. */
  ruledBy: string
  stores: boolean
  /** Plain sentence on why it may or may not store the response. */
  storeWhy: string
  storeSource: Source | null
  /** Seconds the stored copy is fresh, counted from when the origin sent it. */
  lifetime: number
  lifetimeFrom: LifetimeFrom
  lifetimeSource: Source | null
  /** no-cache: stored, but checked with the server before every use. */
  revalidateAlways: boolean
  /** Seconds past freshness a copy may be served while it is refreshed in the background. */
  swr: number
  /** Seconds past freshness a copy may be served when the server fails. */
  sie: number
  mustRevalidate: boolean
  immutable: boolean
  etag: string | null
  lastModified: string | null
  /** Who may be served a stored copy: anyone, only the visitor it was stored for (Vary), or nobody (Vary: *). */
  reuse: 'all' | 'per-visitor' | 'never'
  varyBy: string[]
}

export interface Request {
  /** The request carries an Authorization header. */
  authorization: boolean
}

// RFC 9110 section 15.1: status codes a cache may store and give a heuristic lifetime.
const HEURISTIC_STATUS = new Set([200, 203, 204, 206, 300, 301, 308, 404, 405, 410, 414, 501])

/** Request headers that differ between two visitors in the simulation. */
export const PER_VISITOR = new Set(['cookie', 'authorization', 'user-agent'])

function find(list: Directive[], name: string): Directive | undefined {
  return list.find((d) => d.name === name)
}

function source(header: string, d: Directive): Source {
  return { header, text: d.text }
}

export function read(r: Response, layer: Layer, req: Request = { authorization: false }): Reading {
  const cc = parseDirectives(value(r, 'cache-control'))
  const cdnCc = parseDirectives(value(r, 'cdn-cache-control'))
  const surrogate = parseDirectives(value(r, 'surrogate-control'))
  const shared = layer === 'cdn'

  // A CDN follows a field aimed at it in place of Cache-Control.
  let ruledBy = 'Cache-Control'
  let list = cc
  if (shared && cdnCc.length) {
    ruledBy = 'CDN-Cache-Control'
    list = cdnCc
  } else if (shared && surrogate.length) {
    ruledBy = 'Surrogate-Control'
    list = surrogate
  }
  const targeted = ruledBy !== 'Cache-Control'

  const status = r.status ?? 200
  const etag = value(r, 'etag')
  const lastModified = value(r, 'last-modified')
  const vary = varyFields(r)
  const reuse: Reading['reuse'] = vary.includes('*') ? 'never' : vary.some((v) => PER_VISITOR.has(v)) ? 'per-visitor' : 'all'

  const noStore = find(list, 'no-store')
  const priv = find(list, 'private')
  const pub = find(list, 'public')
  const noCache = find(list, 'no-cache')
  const mustRevalidate = find(list, 'must-revalidate') ?? (shared ? find(list, 'proxy-revalidate') : undefined)
  const sMaxAge = shared && !targeted ? find(list, 's-maxage') : undefined
  const maxAge = find(list, 'max-age')

  const base = {
    layer,
    ruledBy,
    etag,
    lastModified,
    reuse,
    varyBy: vary,
    immutable: !!find(list, 'immutable'),
    mustRevalidate: !!mustRevalidate,
    revalidateAlways: !!noCache && noCache.value === null,
    swr: deltaSeconds(find(list, 'stale-while-revalidate')?.value ?? null) ?? 0,
    sie: deltaSeconds(find(list, 'stale-if-error')?.value ?? null) ?? 0,
  }
  const notStored = (why: string, src: Source | null): Reading => ({
    ...base,
    stores: false,
    storeWhy: why,
    storeSource: src,
    lifetime: 0,
    lifetimeFrom: 'none',
    lifetimeSource: null,
    revalidateAlways: false,
    swr: 0,
    sie: 0,
  })

  if (noStore) return notStored('no-store forbids keeping a copy.', source(ruledBy, noStore))
  if (shared && priv && priv.value === null) return notStored('private keeps it out of shared caches.', source(ruledBy, priv))
  if (shared && req.authorization && !pub && !sMaxAge && !mustRevalidate) {
    return notStored('The request carries Authorization, and nothing in the response allows a shared cache to keep it.', null)
  }

  // Freshness lifetime, most specific first (RFC 9111 section 4.2.1).
  let lifetime = 0
  let lifetimeFrom: LifetimeFrom = 'none'
  let lifetimeSource: Source | null = null
  const explicit = sMaxAge ?? maxAge
  const date = httpDate(value(r, 'date'))
  const expires = value(r, 'expires')
  if (explicit) {
    lifetime = deltaSeconds(explicit.value) ?? 0
    lifetimeFrom = 'directive'
    lifetimeSource = source(ruledBy, explicit)
  } else if (expires !== null && !targeted) {
    const at = httpDate(expires)
    lifetime = at === null ? 0 : Math.max(0, Math.round((at - (date ?? at)) / 1000))
    lifetimeFrom = 'expires'
    lifetimeSource = { header: 'Expires', text: expires }
  } else if (lastModified && HEURISTIC_STATUS.has(status) && !base.revalidateAlways) {
    const lm = httpDate(lastModified)
    if (lm !== null && date !== null && date > lm) {
      lifetime = Math.round((date - lm) / 10_000)
      lifetimeFrom = 'heuristic'
      lifetimeSource = { header: 'Last-Modified', text: lastModified }
    }
  }

  const storable = lifetimeFrom !== 'none' || HEURISTIC_STATUS.has(status) || !!pub || (!shared && !!priv)
  if (!storable) return notStored(`A ${status} response needs an explicit lifetime before a cache keeps it.`, null)

  let storeWhy = shared ? 'Shared caches may keep a copy.' : 'The browser may keep a copy.'
  let storeSource: Source | null = null
  if (pub) {
    storeWhy = 'public allows every cache to keep a copy.'
    storeSource = source(ruledBy, pub)
  } else if (!shared && priv) {
    storeWhy = 'private allows the browser, and only the browser, to keep a copy.'
    storeSource = source(ruledBy, priv)
  } else if (shared && !priv) {
    storeWhy = 'Nothing marks it private, so shared caches may keep a copy.'
  }

  return { ...base, stores: true, storeWhy, storeSource, lifetime, lifetimeFrom, lifetimeSource }
}

/** The Age header, if the captured response came through a cache. */
export function capturedAge(r: Response): number {
  return deltaSeconds(value(r, 'age')) ?? 0
}
