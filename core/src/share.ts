// The shape of a shared case. It carries the inputs, never the results:
// whoever opens the link runs the analysis again in their own tab. Headers
// are redacted before they leave, and the server checks that they were.

import { KINDS, type Kind } from './kinds.ts'
import { REDACTED, redact } from './redact.ts'
import type { Report } from './report.ts'
import type { Scenario } from './simulate.ts'

export const SHARE_VERSION = 1

export const SHARE_LIMITS = {
  title: 120,
  url: 2000,
  headers: 8000,
  headerLines: 80,
  visits: 40,
  /** Two years, in seconds. */
  horizon: 2 * 365 * 86_400,
}

export interface SharedCase {
  v: number
  title: string
  url: string
  kind: Kind
  headers: string
  scenario: Scenario
  authorization: boolean
}

export function toShared(r: Report, headers: string, title: string): SharedCase {
  return {
    v: SHARE_VERSION,
    title: title.slice(0, SHARE_LIMITS.title),
    url: r.url.slice(0, SHARE_LIMITS.url),
    kind: r.kind,
    headers: redact(headers).slice(0, SHARE_LIMITS.headers),
    scenario: r.scenario,
    authorization: r.request.authorization,
  }
}

const int = (n: unknown, max: number) => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= max

/** Returns a reason the document is not a valid shared case, or null. Mirrors the server's check. */
export function checkShared(x: unknown): string | null {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return 'not an object'
  const d = x as Record<string, unknown>
  const allowed = new Set(['v', 'title', 'url', 'kind', 'headers', 'scenario', 'authorization'])
  for (const k of Object.keys(d)) if (!allowed.has(k)) return `unknown field ${k}`
  if (d.v !== SHARE_VERSION) return 'unsupported version'
  if (typeof d.title !== 'string' || [...d.title].length > SHARE_LIMITS.title) return 'title'
  if (typeof d.url !== 'string' || !d.url || d.url.length > SHARE_LIMITS.url) return 'url'
  if (typeof d.kind !== 'string' || !KINDS.includes(d.kind as Kind)) return 'kind'
  if (typeof d.authorization !== 'boolean') return 'authorization'
  if (typeof d.headers !== 'string' || d.headers.length > SHARE_LIMITS.headers) return 'headers'
  const lines = d.headers.split('\n')
  if (lines.length > SHARE_LIMITS.headerLines) return 'too many header lines'
  for (const line of lines) {
    const lower = line.toLowerCase()
    if (/^(cookie|authorization|proxy-authorization)\s*:/.test(lower)) return 'headers carry credentials'
    if (/^set-cookie\s*:/.test(lower) && !new RegExp(`^set-cookie\\s*:\\s*[^=;]+=${REDACTED}(;|$)`, 'i').test(line)) return 'cookie value not redacted'
  }
  const s = d.scenario as Record<string, unknown> | null
  if (!s || typeof s !== 'object') return 'scenario'
  if (!Array.isArray(s.visits) || s.visits.length === 0 || s.visits.length > SHARE_LIMITS.visits) return 'visits'
  for (const v of s.visits as unknown[]) {
    const o = v as Record<string, unknown>
    if (!o || typeof o !== 'object' || Object.keys(o).length !== 2 || !int(o.at, SHARE_LIMITS.horizon) || (o.who !== 'A' && o.who !== 'B')) return 'visit'
  }
  if (s.deployAt !== null && !int(s.deployAt, SHARE_LIMITS.horizon)) return 'deployAt'
  if (s.outage !== null) {
    const o = s.outage as Record<string, unknown>
    if (!o || typeof o !== 'object' || !int(o.from, SHARE_LIMITS.horizon) || !int(o.to, SHARE_LIMITS.horizon) || (o.to as number) <= (o.from as number)) return 'outage'
  }
  if (Object.keys(s).some((k) => !['visits', 'deployAt', 'outage'].includes(k))) return 'scenario field'
  return null
}
