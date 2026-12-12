import { describe, expect, it } from 'vitest'
import {
  EXAMPLES,
  REDACTED,
  analyze,
  applyFix,
  checkShared,
  defaultScenario,
  duration,
  guessKind,
  parseDirectives,
  parseResponse,
  read,
  redact,
  simulate,
  toShared,
  type Kind,
  type Scenario,
} from '../src/index.ts'

const DATE = 'Date: Sat, 12 Dec 2026 09:00:00 GMT'
const res = (...lines: string[]) => parseResponse(['HTTP/1.1 200 OK', DATE, ...lines].join('\n'))
const example = (id: string) => EXAMPLES.find((e) => e.id === id)!
const run = (id: string) => {
  const e = example(id)
  return analyze({ url: e.url, headers: e.headers })
}

describe('reading headers', () => {
  it('takes the last response of a redirect chain and strips curl -v prefixes', () => {
    const r = parseResponse('< HTTP/1.1 301 Moved\n< Location: /a\n\n< HTTP/2 200\n< cache-control: max-age=5\n')
    expect(r.status).toBe(200)
    expect(r.headers.map((h) => h.name)).toEqual(['cache-control'])
  })

  it('splits directives on commas outside quotes and unquotes values', () => {
    const d = parseDirectives('private="Set-Cookie, X-Id", max-age=60, No-Cache')
    expect(d.map((x) => [x.name, x.value])).toEqual([
      ['private', 'Set-Cookie, X-Id'],
      ['max-age', '60'],
      ['no-cache', null],
    ])
  })
})

describe('how each cache reads a response', () => {
  it('uses s-maxage for the CDN and max-age for the browser', () => {
    const r = res('Cache-Control: max-age=60, s-maxage=600')
    expect(read(r, 'browser').lifetime).toBe(60)
    expect(read(r, 'cdn').lifetime).toBe(600)
  })

  it('lets CDN-Cache-Control replace Cache-Control at the CDN only', () => {
    const r = res('Cache-Control: no-cache', 'CDN-Cache-Control: max-age=60')
    expect(read(r, 'cdn')).toMatchObject({ ruledBy: 'CDN-Cache-Control', lifetime: 60, revalidateAlways: false })
    expect(read(r, 'browser').revalidateAlways).toBe(true)
  })

  it('keeps private responses out of shared caches only', () => {
    const r = res('Cache-Control: private, max-age=300')
    expect(read(r, 'cdn').stores).toBe(false)
    expect(read(r, 'browser').lifetime).toBe(300)
  })

  it('refuses to share responses to authenticated requests unless allowed', () => {
    expect(read(res('Cache-Control: max-age=60'), 'cdn', { authorization: true }).stores).toBe(false)
    expect(read(res('Cache-Control: public, max-age=60'), 'cdn', { authorization: true }).stores).toBe(true)
  })

  it('computes Expires against Date and treats an invalid Expires as expired', () => {
    expect(read(res('Expires: Sat, 12 Dec 2026 10:00:00 GMT'), 'browser').lifetime).toBe(3600)
    expect(read(res('Expires: 0'), 'browser')).toMatchObject({ lifetime: 0, lifetimeFrom: 'expires' })
  })

  it('guesses a tenth of the time since Last-Modified, but not under no-cache', () => {
    const r = read(res('Last-Modified: Thu, 02 Dec 2026 09:00:00 GMT'), 'browser')
    expect(r).toMatchObject({ lifetimeFrom: 'heuristic', lifetime: 86_400 })
    expect(read(res('Cache-Control: no-cache', 'Last-Modified: Thu, 02 Dec 2026 09:00:00 GMT'), 'browser').lifetimeFrom).toBe('none')
  })

  it('does not store a 302 without an explicit lifetime', () => {
    const r = parseResponse(`HTTP/1.1 302 Found\n${DATE}\nLocation: /x`)
    expect(read(r, 'cdn').stores).toBe(false)
  })

  it('reads Vary into who may reuse a copy', () => {
    expect(read(res('Cache-Control: max-age=60', 'Vary: Accept-Encoding'), 'cdn').reuse).toBe('all')
    expect(read(res('Cache-Control: max-age=60', 'Vary: Cookie'), 'cdn').reuse).toBe('per-visitor')
    expect(read(res('Cache-Control: max-age=60', 'Vary: *'), 'cdn').reuse).toBe('never')
  })
})

describe('guessing what the resource is', () => {
  const g = (url: string, ...lines: string[]): Kind => guessKind(url, res(...lines))
  it('spots content hashes in file names, with a digit in the hash', () => {
    expect(g('https://a.com/assets/index-BzK3a8Qx.js')).toBe('fingerprinted')
    expect(g('https://a.com/app.3fa9c1d2.css')).toBe('fingerprinted')
    expect(g('https://a.com/polyfills-legacy.js')).toBe('asset')
  })
  it('reads pages, APIs and personal paths', () => {
    expect(g('https://a.com/', 'Content-Type: text/html')).toBe('document')
    expect(g('https://a.com/v1/prices', 'Content-Type: application/json')).toBe('api')
    expect(g('https://a.com/account/orders', 'Content-Type: text/html')).toBe('personal')
  })
})

describe('the timeline', () => {
  const setup = (lines: string[], kind: Kind = 'document') => {
    const r = res(...lines)
    return { browser: read(r, 'browser'), cdn: read(r, 'cdn'), kind, bytes: 10_000 }
  }
  const scenario = (visits: [number, 'A' | 'B'][], deployAt: number | null = null, outage: Scenario['outage'] = null): Scenario => ({
    visits: visits.map(([at, who]) => ({ at, who })),
    deployAt,
    outage,
  })

  it('serves fresh copies from the browser and stale ones after revalidating', () => {
    const steps = simulate(setup(['Cache-Control: max-age=60', 'ETag: "x"']), scenario([[0, 'A'], [30, 'A'], [90, 'A']]))
    expect(steps.map((s) => s.browser)).toEqual(['miss', 'hit', 'revalidated'])
    expect(steps[2]!.bytesToVisitor).toBe(300)
  })

  it('counts the age a copy picked up in the CDN against the browser lifetime', () => {
    // The CDN keeps it for an hour; the browser for 10 minutes counted from the origin.
    const steps = simulate(setup(['Cache-Control: max-age=600, s-maxage=3600', 'ETag: "x"']), scenario([[0, 'B'], [550, 'A'], [700, 'A']]))
    expect(steps[1]).toMatchObject({ browser: 'miss', cdn: 'hit' })
    // 550 s old at the CDN plus 150 s in the browser: past 600, so the browser checks.
    expect(steps[2]!.browser).toBe('revalidated')
  })

  it('serves stale during stale-while-revalidate; with two layers the new version takes two visits', () => {
    const steps = simulate(setup(['Cache-Control: max-age=60, stale-while-revalidate=600', 'ETag: "x"']), scenario([[0, 'A'], [100, 'A'], [130, 'A'], [140, 'A']], 90))
    // The browser refreshes from the CDN, which is itself stale and refreshes from the origin behind the scenes.
    expect(steps[1]).toMatchObject({ browser: 'stale', cdn: 'stale', background: true, old: true })
    expect(steps[2]).toMatchObject({ browser: 'stale', old: true })
    expect(steps[3]).toMatchObject({ browser: 'hit', old: false })
  })

  it('serves stale on error only when stale-if-error allows and must-revalidate does not forbid', () => {
    const outage = { from: 100, to: 200 }
    const ok = simulate(setup(['Cache-Control: max-age=60, stale-if-error=600']), scenario([[0, 'A'], [150, 'A']], null, outage))
    // The CDN is the one that holds on: it serves its stale copy and the browser takes it as a normal answer.
    expect(ok[1]).toMatchObject({ cdn: 'stale-error', origin: 'down' })
    expect(ok[1]!.served).not.toBeNull()
    const strict = simulate(setup(['Cache-Control: max-age=60, stale-if-error=600, must-revalidate']), scenario([[0, 'A'], [150, 'A']], null, outage))
    expect(strict[1]!.served).toBeNull()
  })

  it('hands a personal page made for A to B when the CDN may share it', () => {
    const steps = simulate(setup(['Cache-Control: public, max-age=60'], 'personal'), scenario([[0, 'A'], [40, 'B']]))
    expect(steps[1]).toMatchObject({ cdn: 'hit', leaked: true })
    const safe = simulate(setup(['Cache-Control: private, max-age=60'], 'personal'), scenario([[0, 'A'], [40, 'B']]))
    expect(safe[1]!.leaked).toBe(false)
  })

  it('never changes a fingerprinted URL on deploy', () => {
    const steps = simulate(setup(['Cache-Control: max-age=31536000, immutable'], 'fingerprinted'), scenario([[0, 'A'], [7200, 'A']], 3600))
    expect(steps[1]).toMatchObject({ browser: 'hit', old: false })
  })
})

describe('findings and fixes on the examples', () => {
  it('a page cached for a year: deploys take a year, the fix brings it under a minute', () => {
    const r = run('year-long-page')
    expect(r.verdict).toBe('stale')
    expect(r.findings.map((f) => f.id)).toEqual(['deploy-late', 'immutable-stable-url'])
    expect(duration(r.current.reach.returning)).toBe('1 year')
    expect(r.fix!.text).toContain('Cache-Control: no-cache')
    expect(r.fix!.run.reach.returning).toBeLessThanOrEqual(60)
    expect(r.fix!.run.totals.old).toBe(0)
  })

  it('an account page: B gets A’s page in the timeline; private fixes it', () => {
    const r = run('account-page')
    expect(r.kind).toBe('personal')
    expect(r.findings[0]).toMatchObject({ id: 'personal-shared', severity: 'leak' })
    expect(r.findings[0]!.detail).toContain('serves it to visitor B')
    expect(r.current.totals.leaked).toBeGreaterThan(0)
    expect(r.fix!.run.totals.leaked).toBe(0)
    expect(r.fix!.findings.filter((f) => f.severity === 'leak')).toEqual([])
  })

  it('a cookie on a shared page is a leak when it is a session cookie, and the fix stops setting it', () => {
    const r = run('cookie-on-home')
    expect(r.findings[0]).toMatchObject({ id: 'set-cookie-shared', severity: 'leak' })
    expect(r.fix!.changes.some((c) => c.startsWith('Stop setting cookies'))).toBe(true)
    expect(r.fix!.findings.filter((f) => f.severity === 'leak')).toEqual([])
  })

  it('a hashed bundle under no-cache wastes every visit; the fix answers from the browser', () => {
    const r = run('bundle-no-cache')
    expect(r.findings.map((f) => f.id)).toContain('fingerprint-short')
    expect(r.fix!.run.totals.originRequests).toBe(1)
  })

  it('an API with must-revalidate fails during the outage; stale-if-error covers it', () => {
    const r = run('api-no-fallback')
    expect(r.verdict).toBe('outage')
    expect(r.current.totals.errors).toBe(2)
    expect(r.fix!.run.totals.errors).toBe(0)
  })

  it('old-style headers: Pragma and Expires: 0 are called out', () => {
    const ids = run('pragma-expires').findings.map((f) => f.id)
    expect(ids).toContain('pragma-only')
    expect(ids).toContain('expires-number')
  })

  it('a page set up well passes', () => {
    const r = run('good-page')
    expect(r.verdict).toBe('fine')
    expect(r.fix).toBeNull()
  })

  it('every example’s fix clears the problem it was built for', () => {
    for (const e of EXAMPLES) {
      const r = analyze({ url: e.url, headers: e.headers })
      if (!r.fix) continue
      expect(r.fix.findings.filter((f) => ['leak', 'stale', 'outage'].includes(f.severity)), e.id).toEqual([])
    }
  })

  it('fixes keep validators and add an ETag placeholder only when there is none', () => {
    const f = applyFix(res('Cache-Control: max-age=60', 'Last-Modified: Thu, 02 Dec 2026 09:00:00 GMT'), 'document')
    expect(f.text).toContain('Last-Modified')
    expect(f.text).not.toContain('ETag')
    expect(applyFix(res('Cache-Control: max-age=60'), 'api').text).toContain('ETag')
  })
})

describe('redaction and sharing', () => {
  const raw = [
    'HTTP/2 200',
    'set-cookie: sessionid=abc123secret; Path=/; HttpOnly',
    'cookie: a=b',
    'authorization: Bearer xyz',
    'x-api-key: k-999',
    'cache-control: max-age=60',
  ].join('\n')

  it('removes cookie values, credentials and secret-looking headers', () => {
    const out = redact(raw)
    expect(out).not.toMatch(/abc123secret|xyz|k-999|a=b/)
    expect(out).toContain(`set-cookie: sessionid=${REDACTED}; Path=/; HttpOnly`)
    expect(out).toContain('cache-control: max-age=60')
  })

  it('builds a case the checker accepts and rejects tampered ones', () => {
    const r = analyze({ url: 'https://a.com/', headers: raw })
    const doc = toShared(r, raw, 'Home page')
    expect(checkShared(doc)).toBeNull()
    expect(checkShared({ ...doc, headers: 'set-cookie: sid=live' })).toBe('cookie value not redacted')
    expect(checkShared({ ...doc, headers: 'Authorization: Bearer x' })).toBe('headers carry credentials')
    expect(checkShared({ ...doc, extra: 1 })).toBe('unknown field extra')
    expect(checkShared({ ...doc, scenario: { ...doc.scenario, visits: [{ at: -1, who: 'A' }] } })).toBe('visit')
    expect(checkShared({ ...doc, kind: 'other' })).toBe('kind')
  })

  it('the default scenario fits within the share limits', () => {
    const s = defaultScenario()
    expect(s.visits.length).toBeLessThanOrEqual(40)
  })
})
