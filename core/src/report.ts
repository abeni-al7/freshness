import { type Finding, type Severity, findings } from './findings.ts'
import { type Fixed, applyFix } from './fix.ts'
import { parseResponse, type Response } from './headers.ts'
import { type Kind, bodyBytes, guessKind } from './kinds.ts'
import { type Reading, type Request, read } from './policy.ts'
import { type Scenario, type Step, type Totals, defaultScenario, reachAfterDeploy, simulate, totals } from './simulate.ts'

export interface Input {
  url: string
  headers: string
  /** Overrides the guess from the URL and headers. */
  kind?: Kind
  scenario?: Scenario
  request?: Request
}

export interface Run {
  browser: Reading
  cdn: Reading
  steps: Step[]
  totals: Totals
  reach: { returning: number; fresh: number }
}

export type Verdict = 'leak' | 'stale' | 'outage' | 'waste' | 'fine'

export interface Report {
  url: string
  response: Response
  kind: Kind
  guessedKind: Kind
  bytes: number
  scenario: Scenario
  request: Request
  current: Run
  findings: Finding[]
  verdict: Verdict
  /** The suggested headers and the same scenario run on them; null when nothing needs fixing. */
  fix: (Fixed & { run: Run; findings: Finding[] }) | null
}

function run(response: Response, kind: Kind, bytes: number, scenario: Scenario, request: Request): Run {
  const browser = read(response, 'browser', request)
  const cdn = read(response, 'cdn', request)
  const setup = { browser, cdn, kind, bytes }
  const steps = simulate(setup, scenario)
  return {
    browser,
    cdn,
    steps,
    totals: totals(steps),
    reach: { returning: reachAfterDeploy(setup, scenario, 'A'), fresh: reachAfterDeploy(setup, scenario, 'B') },
  }
}

const VERDICT_FROM: Partial<Record<Severity, Verdict>> = { leak: 'leak', stale: 'stale', outage: 'outage', waste: 'waste' }

export function verdictOf(fs: Finding[]): Verdict {
  for (const f of fs) {
    const v = VERDICT_FROM[f.severity]
    if (v) return v
  }
  return 'fine'
}

export function analyze(input: Input): Report {
  const response = parseResponse(input.headers)
  const guessedKind = guessKind(input.url, response)
  const kind = input.kind ?? guessedKind
  const bytes = bodyBytes(response, kind)
  const scenario = input.scenario ?? defaultScenario()
  const request = input.request ?? { authorization: false }
  const ctx = (r: Response, x: Run) => ({ url: input.url, response: r, kind, request, browser: x.browser, cdn: x.cdn, steps: x.steps, scenario, reach: x.reach, bytes })

  const current = run(response, kind, bytes, scenario, request)
  const fs = findings(ctx(response, current))
  const verdict = verdictOf(fs)

  let fix: Report['fix'] = null
  if (verdict !== 'fine') {
    const fixed = applyFix(response, kind)
    const fixedRun = run(fixed.response, kind, bytes, scenario, request)
    fix = { ...fixed, run: fixedRun, findings: findings(ctx(fixed.response, fixedRun)) }
  }
  return { url: input.url, response, kind, guessedKind, bytes, scenario, request, current, findings: fs, verdict, fix }
}
