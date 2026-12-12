import { VERDICT_TEXT, bytes, duration, type Finding, type Report, type Severity } from '@freshness/core'
import { entriesFor } from '../lib/view.ts'

const VERDICT_LINE = {
  leak: 'A shared cache can hand one visitor’s response to another.',
  stale: 'After a deploy, visitors keep getting the old version.',
  outage: 'When your server fails, visitors get error pages a cache could have covered.',
  waste: 'Caches download or check far more than they need to.',
  fine: 'Nothing leaks, deploys arrive, and outages are covered for this story.',
}

/** Custody broke: red tape. Waste and quieter findings print in the form's own ink. */
const BROKEN: Severity[] = ['leak', 'stale', 'outage']

export const SEVERITY_LABEL: Record<Severity, string> = {
  leak: 'Leak',
  stale: 'Late deploy',
  outage: 'Outage',
  waste: 'Waste',
  conflict: 'Contradiction',
  note: 'Note',
}

function reachText(r: Report, which: 'returning' | 'fresh'): { text: string; bad: boolean } {
  if (r.kind === 'fingerprinted') return { text: 'not affected: the URL changes each build', bad: false }
  if (r.scenario.deployAt === null) return { text: 'no deploy in this story', bad: false }
  const s = r.current.reach[which]
  return { text: s === 0 ? 'at once' : `after ${duration(s)}`, bad: s > 300 }
}

export function BlankVerdict() {
  return (
    <section className="verdict is-blank" aria-labelledby="verdict-h">
      <div className="verdict-word">
        <h2 id="verdict-h">No headers read yet</h2>
        <p>Paste a response’s headers and this form fills in, visit by visit.</p>
      </div>
      <dl className="verdict-figures">
        {['Deploy reaches returning visitors', 'Deploy reaches new visitors', 'Visits that broke custody', 'Sent by your server'].map((l) => (
          <div key={l}>
            <dt>{l}</dt>
            <dd />
          </div>
        ))}
      </dl>
    </section>
  )
}

export function VerdictBand({ report }: { report: Report }) {
  const r = report
  const t = r.current.totals
  const broken = r.verdict !== 'fine' && r.verdict !== 'waste'
  const returning = reachText(r, 'returning')
  const fresh = reachText(r, 'fresh')
  return (
    <section className={`verdict${broken ? ' is-broken' : r.verdict === 'waste' ? ' is-waste' : ' is-fine'}`} aria-labelledby="verdict-h">
      <div className="verdict-word">
        <h2 id="verdict-h">{VERDICT_TEXT[r.verdict]}</h2>
        <p>{VERDICT_LINE[r.verdict]}</p>
      </div>
      <dl className="verdict-figures">
        <div>
          <dt>Deploy reaches returning visitors</dt>
          <dd className={returning.bad ? 'is-bad' : ''}>{returning.text}</dd>
        </div>
        <div>
          <dt>Deploy reaches new visitors</dt>
          <dd className={fresh.bad ? 'is-bad' : ''}>{fresh.text}</dd>
        </div>
        <div>
          <dt>Visits that broke custody</dt>
          <dd className={t.old + t.errors + t.leaked ? 'is-bad' : ''}>
            {t.old + t.errors + t.leaked} of {t.visits}
          </dd>
        </div>
        <div>
          <dt>Sent by your server</dt>
          <dd>
            {t.originRequests} {t.originRequests === 1 ? 'request' : 'requests'}, {bytes(t.bytesFromOrigin)}
          </dd>
        </div>
      </dl>
    </section>
  )
}

interface FindingsProps {
  report: Report
  highlight: number | null
  onEntries: (entries: number[]) => void
}

export function Findings({ report, highlight, onEntries }: FindingsProps) {
  if (!report.findings.length) {
    return (
      <section className="box findings-box" aria-labelledby="findings-h">
        <h2 id="findings-h" className="box-title">
          Findings
        </h2>
        <p className="empty">No findings. Change the story below to test other timings.</p>
      </section>
    )
  }
  return (
    <section className="box findings-box" aria-labelledby="findings-h">
      <h2 id="findings-h" className="box-title">
        Findings <span className="box-count">{report.findings.length}</span>
      </h2>
      <ol className="findings">
        {report.findings.map((f, i) => (
          <FindingItem key={f.id} f={f} n={i + 1} entries={entriesFor(f, report.current.steps)} lit={highlight === i + 1} onEntries={onEntries} />
        ))}
      </ol>
    </section>
  )
}

function FindingItem({ f, n, entries, lit, onEntries }: { f: Finding; n: number; entries: number[]; lit: boolean; onEntries: (e: number[]) => void }) {
  return (
    <li id={`finding-${n}`} className={`finding${BROKEN.includes(f.severity) ? ' is-broken' : ''}${lit ? ' is-lit' : ''}`}>
      <div className="finding-head">
        <span className="finding-n">F{n}</span>
        <span className={`sev sev-${f.severity}`}>{SEVERITY_LABEL[f.severity]}</span>
        <h3>{f.title}</h3>
      </div>
      <p>{f.detail}</p>
      {f.evidence.length > 0 && (
        <p className="evidence">
          <span className="evidence-label">From</span>
          {f.evidence.map((e, i) => (
            <code key={i} className="quote">
              {e.header}: {e.text}
            </code>
          ))}
        </p>
      )}
      <p className="finding-fix">
        <span className="evidence-label">Fix</span> {f.fix}
      </p>
      {entries.length > 0 && (
        <button type="button" className="entries" onClick={() => onEntries(entries)}>
          See {entries.length === 1 ? 'entry' : 'entries'} {entries.map((e) => `#${e}`).join(', ')} in the log
        </button>
      )}
    </li>
  )
}
