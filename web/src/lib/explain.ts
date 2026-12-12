// The Explain prompt. It carries the redacted headers, each layer's reading,
// the timeline totals and the findings, numbered so the answer can cite them.

import { KIND_NAMES, VERDICT_TEXT, duration, readingText, redact, type Report } from '@freshness/core'

export function buildPrompt(r: Report, headers: string): string {
  const t = r.current.totals
  const lines = [
    'You are helping a web developer understand how browsers and a CDN will cache one HTTP response.',
    `URL: ${r.url} (${KIND_NAMES[r.kind].toLowerCase()})`,
    'Response headers (secrets removed):',
    redact(headers),
    '',
    `Browser: ${readingText(r.current.browser)}.`,
    `CDN: ${readingText(r.current.cdn)}.`,
    `In a simulated story of ${t.visits} visits by two visitors with a deploy and an outage: ${t.old} visits got the old version after the deploy, ${t.errors} got errors, ${t.leaked} got another visitor's copy, ${t.originRequests} requests reached the server.`,
  ]
  if (r.scenario.deployAt !== null && r.kind !== 'fingerprinted') {
    lines.push(`After a deploy, returning visitors get the new version after ${duration(r.current.reach.returning)}, new visitors after ${duration(r.current.reach.fresh)}.`)
  }
  lines.push(`Verdict: ${VERDICT_TEXT[r.verdict]}.`, 'Findings:')
  r.findings.forEach((f, i) => lines.push(`F${i + 1} (${f.severity}): ${f.title}. ${f.detail}`))
  if (r.fix) lines.push('', 'Suggested headers:', r.fix.text)
  lines.push(
    '',
    'In plain English, under 180 words:',
    '1. What will actually happen to visitors with these headers, citing findings as [F1], [F2].',
    '2. What the suggested headers change and anything to check before shipping them (for example a CDN purge on deploy, or where cookies are set).',
    'Cite only findings that exist. Do not invent numbers. No headings, no bold.',
  )
  return lines.join('\n')
}

/** Findings the answer cites, split into ones that exist and ones that do not. */
export function citations(text: string, count: number): { known: number[]; unknown: number[] } {
  const seen = new Set<number>()
  for (const m of text.matchAll(/\bF(\d{1,3})\b/g)) seen.add(Number(m[1]))
  const all = [...seen].sort((a, b) => a - b)
  return { known: all.filter((n) => n >= 1 && n <= count), unknown: all.filter((n) => n < 1 || n > count) }
}
