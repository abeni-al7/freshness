import type { Finding } from './findings.ts'
import { duration, bytes } from './format.ts'
import { KIND_NAMES } from './kinds.ts'
import type { Reading } from './policy.ts'
import type { Report, Run, Verdict } from './report.ts'

export const VERDICT_TEXT: Record<Verdict, string> = {
  leak: 'Leaks between visitors',
  stale: 'Deploys arrive late',
  outage: 'Fails when the server does',
  waste: 'Wastes requests',
  fine: 'Fine',
}

/** One line on what a cache does with the response. */
export function readingText(r: Reading): string {
  if (!r.stores) return `does not keep it. ${r.storeWhy}`
  const parts: string[] = []
  if (r.revalidateAlways) parts.push('keeps it but checks before every use')
  else if (r.lifetimeFrom === 'heuristic') parts.push(`guesses a lifetime of ${duration(r.lifetime)}`)
  else if (r.lifetime > 0) parts.push(`keeps it fresh for ${duration(r.lifetime)}`)
  else parts.push('keeps it, already stale, so it checks before every use')
  if (r.swr) parts.push(`then serves it stale for ${duration(r.swr)} while refreshing`)
  if (r.sie && !r.mustRevalidate) parts.push(`and for ${duration(r.sie)} past that if the server fails`)
  if (r.reuse === 'per-visitor') parts.push('one copy per visitor (Vary)')
  if (r.reuse === 'never') parts.push('but never reuses it (Vary: *)')
  return parts.join(', ')
}

function sources(f: Finding): string {
  return f.evidence.map((e) => `${e.header}: ${e.text}`).join('; ')
}

function runLine(x: Run): string {
  const t = x.totals
  return `${t.local} of ${t.visits} visits answered by the browser alone, ${t.originRequests} requests to the server, ${bytes(t.bytesFromOrigin)} from the server, ${t.old} old after the deploy, ${t.errors} errors, ${t.leaked} leaked.`
}

export function textReport(r: Report): string {
  const lines = [
    `${r.url} (${KIND_NAMES[r.kind]})`,
    `Verdict: ${VERDICT_TEXT[r.verdict]}`,
    '',
    `Browser: ${readingText(r.current.browser)}`,
    `CDN:     ${readingText(r.current.cdn)}`,
    `Timeline: ${runLine(r.current)}`,
  ]
  if (r.scenario.deployAt !== null && r.kind !== 'fingerprinted') {
    lines.push(`After a deploy: returning visitors get it in ${duration(r.current.reach.returning)}, new visitors in ${duration(r.current.reach.fresh)}.`)
  }
  for (const f of r.findings) {
    lines.push('', `[${f.severity}] ${f.title}`, `  ${f.detail}`)
    if (f.evidence.length) lines.push(`  From: ${sources(f)}`)
    lines.push(`  Fix: ${f.fix}`)
  }
  if (r.fix) {
    lines.push('', 'Suggested headers:', ...r.fix.text.split('\n').map((l) => `  ${l}`), '', `  ${r.fix.why}`, `  Timeline with these: ${runLine(r.fix.run)}`)
  }
  return lines.join('\n')
}

export function markdownReport(r: Report): string {
  const lines = [
    `### Freshness: ${VERDICT_TEXT[r.verdict]}`,
    '',
    `\`${r.url}\` read as ${KIND_NAMES[r.kind].toLowerCase()}.`,
    '',
    `- **Browser** ${readingText(r.current.browser)}`,
    `- **CDN** ${readingText(r.current.cdn)}`,
  ]
  if (r.findings.length) {
    lines.push('', '| | Finding | From |', '| --- | --- | --- |')
    for (const f of r.findings) lines.push(`| ${f.severity} | ${f.title.replace(/\|/g, '\\|')} | ${f.evidence.map((e) => `\`${e.text.replace(/\|/g, '\\|')}\``).join(' ') || ''} |`)
  }
  if (r.fix) lines.push('', 'Suggested headers:', '', '```http', r.fix.text, '```', '', r.fix.why)
  return lines.join('\n')
}
