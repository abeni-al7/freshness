// Problems worth fixing, worst first. Each finding quotes the headers it
// comes from and, where the timeline shows the effect, says what happened.

import { type Response, cookieNames, parseDirectives, value, values } from './headers.ts'
import { type Kind, isFingerprinted } from './kinds.ts'
import { type Reading, type Request, type Source, capturedAge } from './policy.ts'
import type { Scenario, Step } from './simulate.ts'
import { at, bytes, duration } from './format.ts'

export type Severity = 'leak' | 'stale' | 'outage' | 'waste' | 'conflict' | 'note'

export const SEVERITY_ORDER: Severity[] = ['leak', 'stale', 'outage', 'waste', 'conflict', 'note']

export interface Finding {
  id: string
  severity: Severity
  title: string
  detail: string
  evidence: Source[]
  fix: string
}

export interface Context {
  url: string
  response: Response
  kind: Kind
  request: Request
  browser: Reading
  cdn: Reading
  steps: Step[]
  scenario: Scenario
  /** Seconds after the deploy until a returning visitor and a new visitor get the new version. */
  reach: { returning: number; fresh: number }
  bytes: number
}

const DAY = 86_400
const SESSION_COOKIE = /sess|sid|auth|token|login|jwt|user/i

/** How long a deploy may take to reach visitors before it is worth a finding. */
const REACH_LIMIT: Partial<Record<Kind, number>> = { document: 300, api: 300, asset: DAY }

function cc(c: Context, name: string): Source | null {
  for (const header of ['Cache-Control', 'CDN-Cache-Control', 'Surrogate-Control']) {
    const d = parseDirectives(value(c.response, header.toLowerCase())).find((x) => x.name === name)
    if (d) return { header, text: d.text }
  }
  return null
}

function header(c: Context, name: string): Source | null {
  const h = c.response.headers.find((x) => x.name === name)
  return h ? { header: h.display, text: h.value } : null
}

function list(...s: (Source | null | undefined)[]): Source[] {
  const seen = new Set<string>()
  return s.filter((x): x is Source => {
    if (!x || seen.has(`${x.header}:${x.text}`)) return false
    seen.add(`${x.header}:${x.text}`)
    return true
  })
}

/** The Cache-Control line itself, for findings caused by something it lacks. */
function whole(c: Context, missing?: string): Source {
  const v = value(c.response, 'cache-control')
  const note = missing ? ` (no ${missing})` : ''
  return { header: 'Cache-Control', text: v ? `${v}${note}` : 'not sent' }
}

function lifetimeText(r: Reading): string {
  if (!r.stores) return 'does not keep it'
  if (r.revalidateAlways) return 'checks it on every use'
  if (r.lifetimeFrom === 'heuristic') return `guesses ${duration(r.lifetime)} from Last-Modified`
  return `keeps it fresh for ${duration(r.lifetime)}`
}

export function findings(c: Context): Finding[] {
  const out: Finding[] = []
  const add = (f: Finding) => out.push(f)
  const { browser, cdn, kind, steps } = c
  const leaks = steps.filter((s) => s.leaked)
  const cookies = cookieNames(c.response)

  // Leaks between visitors.
  if (kind === 'personal' && cdn.stores && cdn.reuse === 'all') {
    const first = leaks[0]
    const checksFirst = cdn.revalidateAlways
    add({
      id: 'personal-shared',
      severity: first || !checksFirst ? 'leak' : 'conflict',
      title: 'The CDN may hand one visitor’s page to another',
      detail: first
        ? `Nothing marks this response private, so the CDN keeps the copy it made for visitor ${first.served!.owner} and serves it to visitor ${first.visit.who} at ${at(first.visit.at)}.`
        : checksFirst
          ? 'no-cache does not keep a response out of shared caches; it only makes them check with your server before reuse. A server that answers that check with 304 for the wrong user (a weak ETag built from the template, for example) would leak the page.'
          : 'Nothing marks this response private, so a shared cache may keep one visitor’s copy and serve it to the next.',
      evidence: list(cc(c, 'public'), cc(c, 's-maxage'), cc(c, 'max-age'), cc(c, 'no-cache'), header(c, 'cache-control')).slice(0, 2),
      fix: 'Send Cache-Control: private (or no-store for sensitive pages).',
    })
  }
  if (kind !== 'personal' && cdn.stores && cookies.length) {
    const session = cookies.some((n) => SESSION_COOKIE.test(n))
    add({
      id: 'set-cookie-shared',
      severity: session ? 'leak' : 'conflict',
      title: 'A response that sets a cookie can be kept by the CDN',
      detail: `It sets ${cookies.join(', ')}. HTTP lets a shared cache store it with the cookie, so every visitor served the copy gets the same cookie${session ? ', which for a session cookie means the same session' : ''}. Some CDNs refuse to cache such responses instead, which quietly sends every request to your server.`,
      evidence: list(header(c, 'set-cookie'), cc(c, 'public'), cc(c, 's-maxage')),
      fix: 'Set cookies on a separate, uncached request, or mark this response private.',
    })
  }
  if (c.request.authorization && cdn.stores) {
    add({
      id: 'authorization-shared',
      severity: 'leak',
      title: 'A response to a signed-in request may be shared',
      detail: 'Shared caches do not keep responses to requests with Authorization unless the response says they may. This one does, so one user’s answer can be served to another.',
      evidence: list(cc(c, 'public'), cc(c, 's-maxage'), cc(c, 'must-revalidate')),
      fix: 'Drop public and s-maxage from responses to authenticated requests, or send private.',
    })
  }

  // Deploys that arrive late.
  const limit = REACH_LIMIT[kind]
  if (limit !== undefined && c.scenario.deployAt !== null && (c.reach.returning > limit || c.reach.fresh > limit)) {
    const worst = Math.max(c.reach.returning, c.reach.fresh)
    const who = c.reach.returning >= c.reach.fresh ? 'returning visitors' : 'new visitors, served by the CDN,'
    add({
      id: 'deploy-late',
      severity: 'stale',
      title: `After a deploy, ${who} keep the old version for up to ${duration(worst)}`,
      detail: `The browser ${lifetimeText(browser)} and the CDN ${lifetimeText(cdn)}. A returning visitor first gets the new version ${duration(c.reach.returning)} after the deploy; a visitor with nothing cached after ${duration(c.reach.fresh)}.`,
      evidence: list(browser.lifetimeSource, cdn.lifetimeSource !== browser.lifetimeSource ? cdn.lifetimeSource : null, cc(c, 'stale-while-revalidate')),
      fix: kind === 'asset' ? 'Put a content hash in the file name, or shorten the lifetime and add an ETag.' : 'Let browsers check every time (no-cache with an ETag) and keep the CDN copy short or purge it on deploy.',
    })
  }
  if (browser.immutable && kind !== 'fingerprinted') {
    add({
      id: 'immutable-stable-url',
      severity: 'stale',
      title: 'immutable on a URL whose content changes',
      detail: `immutable tells browsers never to check this URL while it is fresh, not even on reload. ${isFingerprinted(c.url) ? '' : 'The URL has no content hash, so '}a deploy cannot reach a browser that has it until the copy expires.`,
      evidence: list(cc(c, 'immutable'), browser.lifetimeSource),
      fix: 'Use immutable only on fingerprinted file names.',
    })
  }
  if (browser.lifetimeFrom === 'heuristic' && kind !== 'fingerprinted') {
    add({
      id: 'heuristic',
      severity: kind === 'document' || kind === 'api' ? 'stale' : 'note',
      title: `No lifetime given, so caches guess one: about ${duration(browser.lifetime)}`,
      detail: 'Without max-age or Expires, caches may treat the response as fresh for a tenth of the time since it was last modified. A page last changed months ago is kept for days without a check.',
      evidence: list(browser.lifetimeSource),
      fix: 'Send an explicit Cache-Control.',
    })
  }

  // Outages.
  const o = c.scenario.outage
  const failed = o ? steps.filter((s) => !s.served && s.visit.at >= o.from && s.visit.at < o.to) : []
  if (kind !== 'personal' && failed.length) {
    add({
      id: 'outage-errors',
      severity: 'outage',
      title: `During the outage, ${failed.length === 1 ? 'a visitor got' : `${failed.length} visits got`} an error page`,
      detail: `${cdn.stores ? 'The CDN had a copy but ' : 'The CDN keeps no copy, so it '}${cdn.stores ? (cdn.mustRevalidate ? 'must-revalidate forbids serving it once it is stale' : 'nothing allows it to serve a stale copy when your server fails') : 'can only pass the error on'}. First error at ${at(failed[0]!.visit.at)}.`,
      evidence: (() => {
        const e = list(cc(c, 'must-revalidate'), cc(c, 'proxy-revalidate'), cc(c, 'no-store'))
        return e.length ? e : [whole(c, 'stale-if-error')]
      })(),
      fix: 'Add stale-if-error=86400 (and drop must-revalidate) so caches can keep serving the last good copy.',
    })
  }

  // Wasted work.
  if (kind === 'fingerprinted' && (!browser.stores || browser.revalidateAlways || browser.lifetime < 30 * DAY)) {
    const reqs = steps.reduce((n, s) => n + s.originRequests, 0)
    add({
      id: 'fingerprint-short',
      severity: 'waste',
      title: browser.stores && !browser.revalidateAlways && browser.lifetime > 0 ? `A fingerprinted file kept for only ${duration(browser.lifetime)}` : 'A fingerprinted file that is never reused without a check',
      detail: `The file name carries a content hash, so it never changes at this URL. Every check is wasted: the timeline makes ${reqs} ${reqs === 1 ? 'request' : 'requests'} to your server for a file that cannot change.`,
      evidence: list(browser.lifetimeSource, cc(c, 'no-cache'), cc(c, 'no-store')),
      fix: 'Send Cache-Control: public, max-age=31536000, immutable.',
    })
  }
  const validators = !!(browser.etag || browser.lastModified)
  const checksOften = browser.stores && (browser.revalidateAlways || browser.lifetime < 3600)
  if (!validators && checksOften && kind !== 'fingerprinted') {
    const full = steps.filter((s) => s.browser === 'refetched').length
    add({
      id: 'no-validator',
      severity: 'waste',
      title: 'Every check downloads the whole body again',
      detail: `There is no ETag or Last-Modified, so when the copy needs checking the server cannot answer “not modified”. In the timeline ${full} ${full === 1 ? 'visit' : 'visits'} downloaded ${bytes(c.bytes)} again where a 304 of about 300 bytes would do.`,
      evidence: list(cc(c, 'no-cache'), browser.lifetimeSource),
      fix: 'Send an ETag (or Last-Modified).',
    })
  }
  if (!browser.stores && (kind === 'fingerprinted' || kind === 'asset')) {
    add({
      id: 'no-store-asset',
      severity: 'waste',
      title: 'A static file that browsers may not keep',
      detail: 'no-store sends the whole file on every page view. It is meant for sensitive data, not for files every visitor shares.',
      evidence: list(browser.storeSource),
      fix: kind === 'fingerprinted' ? 'Send public, max-age=31536000, immutable.' : 'Send a short max-age with an ETag.',
    })
  }
  if (cdn.reuse === 'never' || browser.reuse === 'never') {
    add({
      id: 'vary-star',
      severity: 'waste',
      title: 'Vary: * stops every cache from reusing it',
      detail: 'A stored copy can only be reused for a request whose listed headers match; * matches nothing.',
      evidence: list(header(c, 'vary')),
      fix: 'List the request headers that really change the response, usually Accept-Encoding.',
    })
  } else if (cdn.reuse === 'per-visitor' && kind !== 'personal') {
    const misses = steps.filter((s) => s.cdn === 'miss').length
    const by = cdn.varyBy.filter((v) => v === 'cookie' || v === 'authorization' || v === 'user-agent')
    add({
      id: 'vary-fragments',
      severity: 'waste',
      title: `Vary: ${by.join(', ')} gives the CDN one copy per visitor`,
      detail: `Every visitor sends a different ${by.join(' or ')}, so the CDN almost never reuses a copy: ${misses} of ${steps.length} visits missed it.`,
      evidence: list(header(c, 'vary')),
      fix: 'Remove those names from Vary; if the response really differs per visitor, mark it private.',
    })
  }

  // Headers that contradict themselves.
  const directives = parseDirectives(value(c.response, 'cache-control'))
  const named = (n: string) => directives.filter((d) => d.name === n)
  for (const n of ['max-age', 's-maxage']) {
    const ds = named(n)
    if (ds.length > 1 && new Set(ds.map((d) => d.value)).size > 1) {
      add({ id: `duplicate-${n}`, severity: 'conflict', title: `${n} appears twice with different values`, detail: 'Caches may use the first value or treat the response as stale. Which one wins depends on the cache.', evidence: ds.map((d) => ({ header: 'Cache-Control', text: d.text })), fix: `Send ${n} once.` })
    }
    const bad = ds.find((d) => d.value === null || !/^\d+$/.test(d.value))
    if (bad) add({ id: `invalid-${n}`, severity: 'conflict', title: `${bad.text} is not a number of seconds`, detail: 'Caches treat an invalid lifetime as already expired.', evidence: [{ header: 'Cache-Control', text: bad.text }], fix: `Write ${n}=<seconds>.` })
  }
  if (named('public').length && named('private').some((d) => d.value === null)) {
    add({ id: 'public-private', severity: 'conflict', title: 'Both public and private', detail: 'Caches resolve this differently; most treat private as the stronger rule.', evidence: list(cc(c, 'public'), cc(c, 'private')), fix: 'Keep the one you mean.' })
  }
  if (named('no-store').length && (named('max-age').length || named('s-maxage').length || named('immutable').length)) {
    add({ id: 'no-store-and-lifetime', severity: 'conflict', title: 'no-store with a lifetime', detail: 'no-store wins, so the other directives do nothing. Often a sign that someone meant no-cache.', evidence: list(cc(c, 'no-store'), cc(c, 'max-age'), cc(c, 'immutable')), fix: 'Remove the lifetime, or replace no-store with no-cache if copies may be kept.' })
  }
  const expires = value(c.response, 'expires')
  if (expires !== null && !named('max-age').length && /^-?\d+$/.test(expires.trim())) {
    add({ id: 'expires-number', severity: 'conflict', title: `Expires: ${expires} is not a date`, detail: 'Caches treat an invalid Expires as already expired. It works by accident; max-age says it plainly.', evidence: list(header(c, 'expires')), fix: 'Use Cache-Control: max-age=<seconds> (or no-cache).' })
  }
  if (values(c.response, 'pragma').length && !directives.length) {
    add({ id: 'pragma-only', severity: 'conflict', title: 'Pragma: no-cache without Cache-Control', detail: 'Pragma is an HTTP/1.0 request header. Caches ignore it on responses, so this response is cached as if it were not there.', evidence: list(header(c, 'pragma')), fix: 'Send Cache-Control: no-cache.' })
  }

  // Notes.
  const age = capturedAge(c.response)
  if (age > 0) {
    const staleAlready = cdn.stores && !cdn.revalidateAlways && cdn.lifetime > 0 && age > cdn.lifetime
    add({
      id: 'captured-age',
      severity: staleAlready ? 'conflict' : 'note',
      title: staleAlready ? `The copy you captured was already stale (Age ${duration(age)})` : `These headers came through a cache (Age ${duration(age)})`,
      detail: staleAlready
        ? `Its age is past the CDN lifetime of ${duration(cdn.lifetime)}, so a cache served it stale, through stale-while-revalidate, stale-if-error or its own settings. The timeline starts from your server, with no age.`
        : 'A cache had held this copy for that long. The timeline starts from your server, with no age.',
      evidence: list(header(c, 'age'), header(c, 'x-cache'), header(c, 'cf-cache-status')),
      fix: 'Nothing to change; capture from the origin to see its own headers.',
    })
  }
  if (cdn.ruledBy !== 'Cache-Control' && cdn.stores) {
    add({ id: 'targeted', severity: 'note', title: `The CDN follows ${cdn.ruledBy}`, detail: `It ignores Cache-Control and ${lifetimeText(cdn)}; browsers never see ${cdn.ruledBy}.`, evidence: list(header(c, cdn.ruledBy.toLowerCase())), fix: 'Nothing to change.' })
  }
  if (named('max-age').length && expires !== null && !/^-?\d+$/.test(expires.trim())) {
    add({ id: 'expires-ignored', severity: 'note', title: 'max-age overrides Expires', detail: 'Caches that understand max-age ignore Expires, which is every cache in use today.', evidence: list(header(c, 'expires')), fix: 'Expires can go.' })
  }

  // Every finding quotes the response: when no single directive caused it, quote the line it is missing from.
  for (const f of out) if (!f.evidence.length) f.evidence = [whole(c)]
  return out.sort((a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity))
}
