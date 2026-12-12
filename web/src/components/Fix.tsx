import { Check, Copy } from 'lucide-react'
import { bytes, duration, type Report, type Run } from '@freshness/core'
import { useCopied } from './useCopied.ts'

function reach(r: Run, show: boolean, which: 'returning' | 'fresh'): [string, number] {
  if (!show) return ['not affected', 0]
  const s = r.reach[which]
  return [s === 0 ? 'at once' : duration(s), s]
}

const n = (v: number): [string, number] => [String(v), v]

export function FixPanel({ report, onReplay }: { report: Report; onReplay: () => void }) {
  const { copied, copy } = useCopied()
  const fix = report.fix
  if (!fix) return null
  const show = report.scenario.deployAt !== null && report.kind !== 'fingerprinted'
  const a = report.current
  const b = fix.run
  // Every measure here is better when smaller.
  const rows: [string, [string, number], [string, number]][] = [
    ['Deploy reaches returning visitors', reach(a, show, 'returning'), reach(b, show, 'returning')],
    ['Deploy reaches new visitors', reach(a, show, 'fresh'), reach(b, show, 'fresh')],
    ['Visits given another visitor’s copy', n(a.totals.leaked), n(b.totals.leaked)],
    ['Visits on the old version', n(a.totals.old), n(b.totals.old)],
    ['Error pages during the outage', n(a.totals.errors), n(b.totals.errors)],
    ['Requests to your server', n(a.totals.originRequests), n(b.totals.originRequests)],
    ['Sent by your server', [bytes(a.totals.bytesFromOrigin), a.totals.bytesFromOrigin], [bytes(b.totals.bytesFromOrigin), b.totals.bytesFromOrigin]],
  ]
  return (
    <section className="box fix" aria-labelledby="fix-h" id="suggested">
      <h2 id="fix-h" className="box-title">
        Suggested headers
      </h2>
      <div className="fix-grid">
        <div className="fix-main">
          <pre className="fix-code">{fix.text}</pre>
          <div className="inline-row">
            <button type="button" className="btn btn-ink" onClick={() => copy(fix.text)}>
              {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
              {copied ? 'Copied' : 'Copy headers'}
            </button>
            <button type="button" className="btn btn-quiet" onClick={onReplay}>
              Replay the log with these
            </button>
          </div>
          <p className="fix-why">{fix.why}</p>
          <ul className="changes">
            {fix.changes.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>
        <table className="compare">
          <caption>The same story, before and after</caption>
          <thead>
            <tr>
              <th scope="col" />
              <th scope="col" className="num">
                Yours
              </th>
              <th scope="col" className="num">
                Suggested
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, x, y]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                <td className="num">{x[0]}</td>
                <td className={`num${y[1] < x[1] ? ' is-better' : y[1] > x[1] ? ' is-worse' : ''}`}>
                  {y[0]}
                  {y[1] < x[1] && <span className="sr-only"> (better)</span>}
                  {y[1] > x[1] && <span className="sr-only"> (more)</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
