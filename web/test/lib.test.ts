import { describe, expect, it } from 'vitest'
import { EXAMPLES, analyze } from '@freshness/core'
import { buildPrompt, citations } from '../src/lib/explain.ts'
import { breakOf, entriesFor, logRows } from '../src/lib/view.ts'

const report = (id: string) => {
  const e = EXAMPLES.find((x) => x.id === id)!
  return { r: analyze({ url: e.url, headers: e.headers }), headers: e.headers }
}

describe('the custody log', () => {
  it('places the deploy and the outage among the visits in time order', () => {
    const { r } = report('year-long-page')
    const rows = logRows(r.current, r.scenario)
    const kinds = rows.map((x) => (x.type === 'visit' ? `v${x.n}` : x.type === 'deploy' ? 'D' : `O-${x.edge}`))
    expect(kinds.indexOf('D')).toBe(kinds.indexOf('v6') - 1)
    expect(kinds.indexOf('O-start')).toBeLessThan(kinds.indexOf('v8'))
    expect(kinds.indexOf('O-end')).toBeGreaterThan(kinds.indexOf('v9'))
  })

  it('names what broke on an entry', () => {
    const { r } = report('account-page')
    const leak = r.current.steps.find((s) => s.leaked)!
    expect(breakOf(leak)).toBe('A’s page to B')
  })

  it('points each finding at the entries that show it', () => {
    const { r } = report('account-page')
    const leak = r.findings.find((f) => f.id === 'personal-shared')!
    expect(entriesFor(leak, r.current.steps)).toEqual([3])
  })
})

describe('explain', () => {
  it('never sends cookie values or credentials', () => {
    const headers = 'HTTP/2 200\nset-cookie: sid=topsecret; Path=/\nauthorization: Bearer abc\ncache-control: public, max-age=60'
    const r = analyze({ url: 'https://a.com/', headers })
    const prompt = buildPrompt(r, headers)
    expect(prompt).not.toMatch(/topsecret|Bearer abc/)
    expect(prompt).toContain('F1')
  })

  it('separates citations of real findings from invented ones', () => {
    expect(citations('See [F1] and F2, also F9.', 2)).toEqual({ known: [1, 2], unknown: [9] })
  })
})
