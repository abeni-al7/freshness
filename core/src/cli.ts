#!/usr/bin/env node
// freshness check <file|-> [--url URL] [--kind KIND] [--auth] [--fail-on LEVEL] [--format text|json|markdown]

import { readFileSync } from 'node:fs'
import { KINDS, type Kind } from './kinds.ts'
import { analyze, type Verdict } from './report.ts'
import { markdownReport, textReport } from './text.ts'

const ORDER: Verdict[] = ['leak', 'stale', 'outage', 'waste', 'fine']

const USAGE = `Usage: freshness check <headers-file | -> [options]

Reads response headers (curl -sI output, dev tools, or typed by hand) and
reports how browsers and CDNs will cache them.

  --url URL          the URL the headers came from (helps guess the kind)
  --kind KIND        ${KINDS.join(' | ')}
  --auth             the request carries an Authorization header
  --fail-on LEVEL    leak | stale | outage | waste (default stale); exit 1 at or above it
  --format FORMAT    text | json | markdown (default text)

Exit codes: 0 fine, 1 a finding at or above --fail-on, 2 bad usage or input.`

function fail(message: string): never {
  process.stderr.write(`${message}\n\n${USAGE}\n`)
  process.exit(2)
}

function main(argv: string[]): number {
  if (argv[0] !== 'check' || argv.includes('--help') || argv.includes('-h')) {
    process.stdout.write(`${USAGE}\n`)
    return argv[0] === 'check' || argv.includes('--help') ? 0 : 2
  }
  let file: string | null = null
  let url = 'https://example.com/'
  let kind: Kind | undefined
  let authorization = false
  let failOn: Verdict = 'stale'
  let format = 'text'
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i]!
    const next = () => argv[++i] ?? fail(`${a} needs a value`)
    if (a === '--url') url = next()
    else if (a === '--kind') {
      const k = next()
      if (!KINDS.includes(k as Kind)) fail(`unknown kind ${k}`)
      kind = k as Kind
    } else if (a === '--auth') authorization = true
    else if (a === '--fail-on') {
      const f = next()
      if (!ORDER.includes(f as Verdict) || f === 'fine') fail(`unknown level ${f}`)
      failOn = f as Verdict
    } else if (a === '--format') {
      format = next()
      if (!['text', 'json', 'markdown'].includes(format)) fail(`unknown format ${format}`)
    } else if (a.startsWith('--')) fail(`unknown option ${a}`)
    else if (file === null) file = a
    else fail('give one headers file')
  }
  if (file === null) fail('give a headers file, or - for standard input')
  let text: string
  try {
    text = readFileSync(file === '-' ? 0 : file, 'utf8')
  } catch (e) {
    fail(`cannot read ${file}: ${(e as Error).message}`)
  }
  if (!/^\s*[\w-]+\s*:/m.test(text)) fail('no headers found in the input')

  const report = analyze({ url, headers: text, ...(kind ? { kind } : {}), request: { authorization } })
  if (format === 'json') {
    const { current, fix, ...rest } = report
    process.stdout.write(`${JSON.stringify({ ...rest, current: { ...current, steps: undefined }, fix: fix && { text: fix.text, changes: fix.changes, totals: fix.run.totals } }, null, 2)}\n`)
  } else {
    process.stdout.write(`${format === 'markdown' ? markdownReport(report) : textReport(report)}\n`)
  }
  return ORDER.indexOf(report.verdict) <= ORDER.indexOf(failOn) ? 1 : 0
}

process.exitCode = main(process.argv.slice(2))
