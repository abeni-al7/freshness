import { ArrowLeft, Check, CircleSlash, Clock, Download, RefreshCw, ShieldAlert, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { at, bytes, duration, HEADER_BYTES, type OriginOutcome, type Outcome, type Run, type Scenario, type Step } from '@freshness/core'
import { breakOf, logRows } from '../lib/view.ts'

// Short words in the cells; the full sentence is the cell's title and the legend below.
const OUTCOME: Record<Outcome, { text: string; full: string; icon: ReactNode }> = {
  hit: { text: 'Fresh copy', full: 'Had a fresh copy and used it without asking', icon: <Check size={14} aria-hidden="true" /> },
  stale: { text: 'Stale, refreshing', full: 'Served its stale copy and refreshed it behind the scenes', icon: <Clock size={14} aria-hidden="true" /> },
  'stale-error': { text: 'Stale, server down', full: 'Served its stale copy because the server failed', icon: <ShieldAlert size={14} aria-hidden="true" /> },
  revalidated: { text: '304, kept', full: 'Checked upstream, got 304 Not Modified and kept its copy', icon: <RefreshCw size={14} aria-hidden="true" /> },
  refetched: { text: 'New body', full: 'Checked upstream and got a whole new body', icon: <Download size={14} aria-hidden="true" /> },
  miss: { text: 'Fetched', full: 'Had no copy and fetched one', icon: <Download size={14} aria-hidden="true" /> },
  pass: { text: 'Passed on', full: 'May not keep a copy, so passed the request on', icon: <CircleSlash size={14} aria-hidden="true" /> },
  error: { text: 'Failed', full: 'Could not answer', icon: <X size={14} aria-hidden="true" /> },
  idle: { text: 'Not asked', full: 'Not asked', icon: null },
}

const ORIGIN: Record<OriginOutcome, string> = {
  sent: 'Sent body',
  'not-modified': 'Sent 304',
  down: 'Down',
  idle: 'Not asked',
}

/** Arrow weight follows the bytes that moved on that leg: none, a 304, or a body. */
function Handoff({ size, behind }: { size: number; behind?: boolean }) {
  if (size <= 0) return <span className="handoff is-none" aria-hidden="true" />
  const w = size <= HEADER_BYTES ? 1 : Math.min(5, 1.75 + Math.log10(size / 1000) * 1.4)
  return (
    <span className={`handoff${behind ? ' is-behind' : ''}`} title={`${bytes(size)}${behind ? ', behind the scenes' : ''}`}>
      <svg width="44" height="14" viewBox="0 0 44 14" aria-hidden="true">
        <line x1="42" y1="7" x2="8" y2="7" strokeWidth={w} strokeDasharray={behind ? '3 3' : undefined} />
        <path d="M9 2 L3 7 L9 12" strokeWidth={Math.max(1, w * 0.7)} fill="none" />
      </svg>
      <span className="handoff-size">{bytes(size)}</span>
    </span>
  )
}

function Cell({ o, tint, label }: { o: Outcome; tint: string; label: string }) {
  const d = OUTCOME[o]
  return (
    <td className={`holder ${tint}${o === 'idle' ? ' is-idle' : ''}${o === 'error' ? ' is-error' : ''}`} title={d.full} data-label={label}>
      <span className="outcome">
        {d.icon}
        {d.text}
      </span>
    </td>
  )
}

function served(s: Step): string {
  if (!s.served) return 'Error page'
  const v = `v${s.served.version}`
  return s.served.owner ? `${v}, ${s.served.owner}’s copy` : v
}

interface Props {
  run: Run
  scenario: Scenario
  which: 'current' | 'fix'
  hasFix: boolean
  onWhich: (w: 'current' | 'fix') => void
  deployAt: number | null
  outageOn: boolean
  onDeploy: (s: number | null) => void
  onOutage: (on: boolean) => void
  lit: number[]
  /** No headers read yet: print the form with its entries left blank. */
  blank?: boolean
}

const DEPLOY_CHOICES: [string, number | null][] = [
  ['No deploy', null],
  ['10 min in', 600],
  ['1 h in', 3600],
  ['1 day in', 86_400],
]

export function CustodyLog(p: Props) {
  const rows = logRows(p.run, p.scenario)
  const cols = 8
  return (
    <section className="box log" aria-labelledby="log-h" id="custody-log">
      <div className="log-head">
        <h2 id="log-h" className="box-title">
          Custody log
        </h2>
        {p.hasFix && (
          <div className="seg" role="tablist" aria-label="Which headers to replay">
            <button type="button" role="tab" aria-selected={p.which === 'current'} className={p.which === 'current' ? 'is-on' : ''} onClick={() => p.onWhich('current')}>
              Your headers
            </button>
            <button type="button" role="tab" aria-selected={p.which === 'fix'} className={p.which === 'fix' ? 'is-on' : ''} onClick={() => p.onWhich('fix')}>
              Suggested headers
            </button>
          </div>
        )}
      </div>
      <div className="story">
        <label className="story-field">
          <span>Deploy</span>
          <select className="select" value={p.deployAt ?? ''} onChange={(e) => p.onDeploy(e.target.value === '' ? null : Number(e.target.value))}>
            {DEPLOY_CHOICES.map(([label, v]) => (
              <option key={label} value={v ?? ''}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={p.outageOn} onChange={(e) => p.onOutage(e.target.checked)} />
          Server down for 30 min the next day
        </label>
        <p className="story-note">Two visitors, A and B, eleven visits over nine days. Your server sends v1 until the deploy and v2 after it. Each entry is one visit, read right to left as the copy travels from your server to the visitor. Arrows grow with the bytes they carry; red tape marks an entry where custody broke.</p>
      </div>
      <div className="table-scroll">
        <table className="log-table">
          <thead>
            <tr>
              <th scope="col" className="num">#</th>
              <th scope="col">When</th>
              <th scope="col">Visitor got</th>
              <th scope="col" className="col-browser">Browser</th>
              <th scope="col" aria-label="Handoff to the browser" />
              <th scope="col" className="col-cdn">CDN</th>
              <th scope="col" aria-label="Handoff to the CDN" />
              <th scope="col" className="col-origin">Your server</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              if (row.type === 'deploy') {
                return (
                  <tr key="deploy" className="event-row">
                    <td colSpan={cols}>
                      <span className="event">Deploy at {at(row.at)}: your server now sends the new version</span>
                    </td>
                  </tr>
                )
              }
              if (row.type === 'outage') {
                return (
                  <tr key={`outage-${row.edge}`} className="event-row">
                    <td colSpan={cols}>
                      <span className="event">{row.edge === 'start' ? `Your server goes down at ${at(row.from)} for ${duration(row.to - row.from)}` : `Your server is back at ${at(row.to)}`}</span>
                    </td>
                  </tr>
                )
              }
              const s = row.step
              if (p.blank) {
                return (
                  <tr key={row.n} className="visit-row is-blank">
                    <td className="num entry-n">#{row.n}</td>
                    <td className="when">
                      {at(s.visit.at)}
                      <span className={`who who-${s.visit.who}`}>{s.visit.who}</span>
                    </td>
                    <td className="got" />
                    <td className="holder is-browser" data-label="Browser" />
                    <td className="leg" />
                    <td className="holder is-cdn" data-label="CDN" />
                    <td className="leg" />
                    <td className="holder is-origin" data-label="Your server" />
                  </tr>
                )
              }
              const broke = breakOf(s)
              const toBrowser = s.browser === 'hit' || s.browser === 'stale' || s.browser === 'stale-error' ? 0 : s.bytesToVisitor
              const toCdn = s.bytesFromOrigin
              return (
                <tr key={row.n} id={`entry-${row.n}`} className={`visit-row${broke ? ' is-broken' : ''}${p.lit.includes(row.n) ? ' is-lit' : ''}`}>
                  <td className="num entry-n">#{row.n}</td>
                  <td className="when">
                    {at(s.visit.at)}
                    <span className={`who who-${s.visit.who}`}>{s.visit.who}</span>
                  </td>
                  <td className="got">
                    {served(s)}
                    {broke && <span className="tape">{broke}</span>}
                  </td>
                  <Cell o={s.browser} tint="is-browser" label="Browser" />
                  <td className="leg">
                    <Handoff size={toBrowser} />
                  </td>
                  <Cell o={s.cdn} tint="is-cdn" label="CDN" />
                  <td className="leg">
                    <Handoff size={toCdn} behind={s.background} />
                  </td>
                  <td className={`holder is-origin${s.origin === 'down' ? ' is-down' : s.origin === 'idle' ? ' is-idle' : ''}`} data-label="Your server">
                    <span className="outcome">
                      {s.origin === 'idle' ? null : s.origin === 'down' ? <X size={14} aria-hidden="true" /> : <ArrowLeft size={14} aria-hidden="true" />}
                      {ORIGIN[s.origin]}
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
