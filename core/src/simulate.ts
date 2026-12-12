// Plays a sequence of visits through two cache layers: each visitor's
// browser, then one shared CDN, then the origin. A deploy changes the
// resource at the origin; an outage makes the origin fail for a while.
// Every visit records what each layer did, which version the visitor got,
// and how many bytes moved.

import type { Kind } from './kinds.ts'
import type { Reading } from './policy.ts'

export type Who = 'A' | 'B'

export interface Visit {
  /** Seconds from the start. */
  at: number
  who: Who
}

export interface Scenario {
  visits: Visit[]
  /** When the resource changes at the origin, in seconds; null for never. */
  deployAt: number | null
  /** When the origin fails; null for never. */
  outage: { from: number; to: number } | null
}

/** What one cache did for one request. */
export type Outcome =
  | 'hit' // fresh copy, nobody asked
  | 'stale' // stale copy served, refreshed in the background
  | 'stale-error' // stale copy served because the server failed
  | 'revalidated' // asked upstream, got 304, kept the copy
  | 'refetched' // asked upstream, got a new body
  | 'miss' // had no copy
  | 'pass' // not allowed to keep a copy, passed the request on
  | 'error' // could not answer
  | 'idle' // not asked

export type OriginOutcome = 'sent' | 'not-modified' | 'down' | 'idle'

export interface Served {
  version: number
  /** For personal resources, whose copy it is. */
  owner: Who | null
}

export interface Step {
  visit: Visit
  browser: Outcome
  cdn: Outcome
  origin: OriginOutcome
  /** The CDN and origin work happened after the visitor was answered. */
  background: boolean
  served: Served | null
  bytesToVisitor: number
  bytesFromOrigin: number
  originRequests: number
  /** The visitor got the version from before the deploy after it happened. */
  old: boolean
  /** The visitor got a personal copy made for someone else. */
  leaked: boolean
}

export interface Setup {
  browser: Reading
  cdn: Reading
  kind: Kind
  bytes: number
}

/** Size of a 304 or a request's headers, roughly. */
export const HEADER_BYTES = 300

interface Copy extends Served {
  storedAt: number
  ageAtStore: number
}

interface Answer {
  status: 200 | 304 | 'error'
  copy: Served
  age: number
}

interface Cond extends Served {}

interface Trace {
  browser: Outcome
  cdn: Outcome
  origin: OriginOutcome
  background: boolean
  bytesFromOrigin: number
  originRequests: number
}

class Run {
  private browsers = new Map<Who, Map<string, Copy>>()
  private cdn = new Map<string, Copy>()
  private readonly setup: Setup
  private readonly scenario: Scenario

  constructor(setup: Setup, scenario: Scenario) {
    this.setup = setup
    this.scenario = scenario
  }

  visit(v: Visit): Step {
    const trace: Trace = { browser: 'idle', cdn: 'idle', origin: 'idle', background: false, bytesFromOrigin: 0, originRequests: 0 }
    const store = this.browsers.get(v.who) ?? new Map<string, Copy>()
    this.browsers.set(v.who, store)
    const upstream = (t: number, who: Who, cond: Cond | null) => this.layer('cdn', this.cdn, this.setup.cdn, t, who, cond, trace, (t2, w2, c2) => this.origin(t2, w2, c2, trace))
    const answer = this.layer('browser', store, this.setup.browser, v.at, v.who, null, trace, upstream)
    const served = answer.status === 'error' ? null : answer.copy
    const local = trace.browser === 'hit' || trace.browser === 'stale' || trace.browser === 'stale-error'
    const deployed = this.scenario.deployAt !== null && v.at >= this.scenario.deployAt && this.setup.kind !== 'fingerprinted'
    return {
      visit: v,
      browser: trace.browser,
      cdn: trace.cdn,
      origin: trace.origin,
      background: trace.background,
      served,
      bytesToVisitor: local || !served ? 0 : trace.browser === 'revalidated' ? HEADER_BYTES : this.setup.bytes,
      bytesFromOrigin: trace.bytesFromOrigin,
      originRequests: trace.originRequests,
      old: !!served && deployed && served.version === 1,
      leaked: !!served && served.owner !== null && served.owner !== v.who,
    }
  }

  private origin(t: number, who: Who, cond: Cond | null, trace: Trace): Answer {
    trace.originRequests++
    const o = this.scenario.outage
    if (o && t >= o.from && t < o.to) {
      trace.origin = 'down'
      return { status: 'error', copy: { version: 0, owner: null }, age: 0 }
    }
    const changes = this.setup.kind !== 'fingerprinted'
    const version = changes && this.scenario.deployAt !== null && t >= this.scenario.deployAt ? 2 : 1
    const owner = this.setup.kind === 'personal' ? who : null
    const copy = { version, owner }
    if (cond && same(cond, copy)) {
      trace.origin = 'not-modified'
      trace.bytesFromOrigin += HEADER_BYTES
      return { status: 304, copy, age: 0 }
    }
    trace.origin = 'sent'
    trace.bytesFromOrigin += this.setup.bytes
    return { status: 200, copy, age: 0 }
  }

  private layer(
    name: 'browser' | 'cdn',
    store: Map<string, Copy>,
    r: Reading,
    t: number,
    who: Who,
    cond: Cond | null,
    trace: Trace,
    upstream: (t: number, who: Who, cond: Cond | null) => Answer,
  ): Answer {
    const set = (o: Outcome) => {
      if (trace[name] === 'idle') trace[name] = o
    }
    const validators = !!(r.etag || r.lastModified)
    const answer = (copy: Served, age: number): Answer => ({
      status: cond && validators && same(cond, copy) ? 304 : 200,
      copy: { version: copy.version, owner: copy.owner },
      age,
    })

    if (!r.stores) {
      set('pass')
      return upstream(t, who, cond)
    }
    const key = r.reuse === 'per-visitor' ? who : '*'
    const copy = r.reuse === 'never' ? undefined : store.get(key)
    const keep = (a: Answer) => {
      if (a.status === 200) store.set(key, { ...a.copy, storedAt: t, ageAtStore: a.age })
    }

    if (!copy) {
      const up = upstream(t, who, null)
      if (up.status === 'error') {
        set('error')
        return up
      }
      keep(up)
      set('miss')
      return answer(up.copy, up.age)
    }

    const age = copy.ageAtStore + (t - copy.storedAt)
    if (!r.revalidateAlways && age < r.lifetime) {
      set('hit')
      return answer(copy, age)
    }
    const staleFor = r.revalidateAlways ? age : age - r.lifetime
    if (!r.revalidateAlways && !r.mustRevalidate && staleFor < r.swr) {
      set('stale')
      trace.background = true
      this.refresh(store, key, copy, r, t, who, upstream, validators)
      return answer(copy, age)
    }

    const up = upstream(t, who, validators ? { version: copy.version, owner: copy.owner } : null)
    if (up.status === 'error') {
      if (!r.mustRevalidate && staleFor < r.sie) {
        set('stale-error')
        return answer(copy, age)
      }
      set('error')
      return up
    }
    if (up.status === 304) {
      copy.storedAt = t
      copy.ageAtStore = up.age
      set('revalidated')
      return answer(copy, up.age)
    }
    keep(up)
    set('refetched')
    return answer(up.copy, up.age)
  }

  private refresh(
    store: Map<string, Copy>,
    key: string,
    copy: Copy,
    r: Reading,
    t: number,
    who: Who,
    upstream: (t: number, who: Who, cond: Cond | null) => Answer,
    validators: boolean,
  ): void {
    const up = upstream(t, who, validators ? { version: copy.version, owner: copy.owner } : null)
    if (up.status === 304) {
      copy.storedAt = t
      copy.ageAtStore = up.age
    } else if (up.status === 200) {
      store.set(key, { ...up.copy, storedAt: t, ageAtStore: up.age })
    }
  }
}

function same(a: Served, b: Served): boolean {
  return a.version === b.version && a.owner === b.owner
}

export function simulate(setup: Setup, scenario: Scenario): Step[] {
  const run = new Run(setup, scenario)
  return [...scenario.visits].sort((a, b) => a.at - b.at).map((v) => run.visit(v))
}

/** The version a visitor would get on a visit at time t, after the scenario's earlier visits. */
function probe(setup: Setup, scenario: Scenario, who: Who, t: number): Step {
  const run = new Run(setup, scenario)
  for (const v of [...scenario.visits].sort((a, b) => a.at - b.at)) {
    if (v.at >= t) break
    run.visit(v)
  }
  return run.visit({ at: t, who })
}

const YEAR = 365 * 86_400
const GRID = [0, 1, 5, 15, 30, 60, 120, 300, 600, 1800, 3600, 7200, 21_600, 43_200, 86_400, 172_800, 259_200, 604_800, 1_209_600, 2_592_000, 7_776_000, 15_552_000, YEAR, 2 * YEAR]

/**
 * How long after the deploy until this visitor first gets the new version,
 * in seconds. Infinity when not within two years. Assumes they do not visit
 * in between, which is the worst case for stale-while-revalidate.
 */
export function reachAfterDeploy(setup: Setup, scenario: Scenario, who: Who): number {
  if (scenario.deployAt === null || setup.kind === 'fingerprinted') return 0
  const d = scenario.deployAt
  const ok = (dt: number) => {
    const s = probe(setup, { ...scenario, outage: null }, who, d + dt)
    return !!s.served && s.served.version === 2
  }
  let prev = 0
  for (const g of GRID) {
    if (ok(g)) {
      if (g === 0) return 0
      let lo = prev
      let hi = g
      while (hi - lo > 1) {
        const mid = Math.floor((lo + hi) / 2)
        if (ok(mid)) hi = mid
        else lo = mid
      }
      return hi
    }
    prev = g
  }
  return Infinity
}

export interface Totals {
  visits: number
  /** Visits answered without touching the network. */
  local: number
  originRequests: number
  bytesFromOrigin: number
  bytesToVisitors: number
  old: number
  leaked: number
  errors: number
}

export function totals(steps: Step[]): Totals {
  return {
    visits: steps.length,
    local: steps.filter((s) => s.browser === 'hit' || s.browser === 'stale' || s.browser === 'stale-error').length,
    originRequests: steps.reduce((n, s) => n + s.originRequests, 0),
    bytesFromOrigin: steps.reduce((n, s) => n + s.bytesFromOrigin, 0),
    bytesToVisitors: steps.reduce((n, s) => n + s.bytesToVisitor, 0),
    old: steps.filter((s) => s.old).length,
    leaked: steps.filter((s) => s.leaked).length,
    errors: steps.filter((s) => !s.served).length,
  }
}

const M = 60
const H = 3600
const D = 86_400

/** The default story: a returning visitor, a second visitor, a deploy, an outage. */
export function defaultScenario(): Scenario {
  return {
    visits: [
      { at: 0, who: 'A' },
      { at: 30, who: 'A' },
      { at: 40, who: 'B' },
      { at: 5 * M, who: 'B' },
      { at: 20 * M, who: 'A' },
      { at: 2 * H, who: 'A' },
      { at: 2 * H + 10 * M, who: 'B' },
      { at: 26 * H, who: 'A' },
      { at: 26 * H + 5 * M, who: 'B' },
      { at: 4 * D, who: 'A' },
      { at: 9 * D, who: 'B' },
    ],
    deployAt: 1 * H,
    outage: { from: 26 * H, to: 26 * H + 30 * M },
  }
}
