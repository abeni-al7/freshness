// Small derivations the page needs on top of the core report.

import type { Finding, Run, Scenario, Step } from '@freshness/core'

/** Log entries (1-based) a finding is about, so it can cite them. */
export function entriesFor(f: Finding, steps: Step[]): number[] {
  const pick = (test: (s: Step) => boolean) => steps.flatMap((s, i) => (test(s) ? [i + 1] : []))
  switch (f.id) {
    case 'personal-shared':
    case 'set-cookie-shared':
    case 'authorization-shared':
      return pick((s) => s.leaked)
    case 'deploy-late':
    case 'immutable-stable-url':
    case 'heuristic':
      return pick((s) => s.old)
    case 'outage-errors':
      return pick((s) => !s.served)
    case 'no-validator':
      return pick((s) => s.browser === 'refetched')
    case 'fingerprint-short':
      return pick((s) => s.originRequests > 0)
    case 'vary-fragments':
      return pick((s) => s.cdn === 'miss')
    default:
      return []
  }
}

/** What broke on an entry, if anything, in words for the tamper strip. */
export function breakOf(s: Step): string | null {
  if (s.leaked) return `${s.served!.owner}’s page to ${s.visit.who}`
  if (!s.served) return 'Error'
  if (s.old) return 'Old after deploy'
  return null
}

export type Row = { type: 'visit'; n: number; step: Step } | { type: 'deploy'; at: number } | { type: 'outage'; from: number; to: number; edge: 'start' | 'end' }

/** Visit rows with the deploy and the outage placed among them in time order. */
export function logRows(run: Run, scenario: Scenario): Row[] {
  const rows: (Row & { at: number; order: number })[] = run.steps.map((step, i) => ({ type: 'visit', n: i + 1, step, at: step.visit.at, order: 1 }))
  if (scenario.deployAt !== null) rows.push({ type: 'deploy', at: scenario.deployAt, order: 0 })
  if (scenario.outage) {
    rows.push({ type: 'outage', from: scenario.outage.from, to: scenario.outage.to, edge: 'start', at: scenario.outage.from, order: 0 })
    rows.push({ type: 'outage', from: scenario.outage.from, to: scenario.outage.to, edge: 'end', at: scenario.outage.to, order: 0 })
  }
  return rows.sort((a, b) => a.at - b.at || a.order - b.order)
}
