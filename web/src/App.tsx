import { ChevronDown, FileText, Link2, Sparkles } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { EXAMPLES, analyze, defaultScenario, parseResponse, toShared, type Kind, type Scenario } from '@freshness/core'
import { CustodyLog } from './components/CustodyLog.tsx'
import { FixPanel } from './components/Fix.tsx'
import { ExplainPanel, SharePanel } from './components/Panels.tsx'
import { Readings } from './components/Readings.tsx'
import { ResponsePanel } from './components/Response.tsx'
import { BlankVerdict, Findings, VerdictBand } from './components/Verdict.tsx'
import { load, sharedIdFromPath } from './lib/share.ts'

const DAY = 86_400
const OUTAGE = { from: DAY + 2 * 3600, to: DAY + 2 * 3600 + 1800 }

function exampleFromUrl() {
  const id = new URLSearchParams(location.search).get('e')
  return EXAMPLES.find((e) => e.id === id) ?? EXAMPLES[0]!
}

export function App() {
  const first = useMemo(exampleFromUrl, [])
  const [url, setUrl] = useState(first.url)
  const [headers, setHeaders] = useState(first.headers)
  const [kindChoice, setKindChoice] = useState<Kind | 'auto'>('auto')
  const [authorization, setAuthorization] = useState(false)
  const [deployAt, setDeployAt] = useState<number | null>(3600)
  const [outageOn, setOutageOn] = useState(true)
  const [which, setWhich] = useState<'current' | 'fix'>('current')
  const [tab, setTab] = useState<'share' | 'explain'>('share')
  const [lit, setLit] = useState<number[]>([])
  const [litFinding, setLitFinding] = useState<number | null>(null)
  const [menu, setMenu] = useState(false)
  const [sharedId, setSharedId] = useState<string | null>(null)
  const [loadError, setLoadError] = useState('')
  const [exampleId, setExampleId] = useState<string | null>(first.id)
  const tabsRef = useRef<HTMLElement>(null)

  // A shared link replays its case here.
  useEffect(() => {
    const id = sharedIdFromPath(location.pathname)
    if (!id) return
    load(id)
      .then(({ doc }) => {
        setUrl(doc.url)
        setHeaders(doc.headers)
        setKindChoice(doc.kind)
        setAuthorization(doc.authorization)
        setDeployAt(doc.scenario.deployAt)
        setOutageOn(doc.scenario.outage !== null)
        setSharedId(id)
        setExampleId(null)
      })
      .catch((e: Error) => setLoadError(e.message))
  }, [])

  // Only a built-in example goes in the address bar; pasted headers never do.
  useEffect(() => {
    if (sharedId) return
    const next = exampleId ? `/?e=${exampleId}` : '/'
    if (location.pathname + location.search !== next) history.replaceState(null, '', next)
  }, [exampleId, sharedId])

  const parsed = useMemo(() => parseResponse(headers), [headers])
  const blank = parsed.headers.length === 0
  const scenario: Scenario = useMemo(() => ({ ...defaultScenario(), deployAt, outage: outageOn ? OUTAGE : null }), [deployAt, outageOn])
  const report = useMemo(
    () => analyze({ url, headers, scenario, request: { authorization }, ...(kindChoice === 'auto' ? {} : { kind: kindChoice }) }),
    [url, headers, scenario, authorization, kindChoice],
  )
  const showFix = which === 'fix' && report.fix
  const run = showFix ? report.fix!.run : report.current

  useEffect(() => {
    if (!report.fix) setWhich('current')
  }, [report.fix])

  const edited = (fn: () => void) => {
    fn()
    setExampleId(null)
  }

  const openExample = (id: string) => {
    const e = EXAMPLES.find((x) => x.id === id)!
    setUrl(e.url)
    setHeaders(e.headers)
    setKindChoice('auto')
    setAuthorization(false)
    setExampleId(e.id)
    setSharedId(null)
    setWhich('current')
    setMenu(false)
    if (location.pathname !== '/') history.replaceState(null, '', `/?e=${e.id}`)
  }

  const showEntries = useCallback((entries: number[]) => {
    setWhich('current')
    setLit(entries)
    requestAnimationFrame(() => document.getElementById(`entry-${entries[0]}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
  }, [])

  const showFinding = useCallback((n: number) => {
    setLitFinding(n)
    document.getElementById(`finding-${n}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [])

  const openTab = (t: 'share' | 'explain') => {
    setTab(t)
    tabsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const example = EXAMPLES.find((e) => e.id === exampleId)

  return (
    <div className="app">
      <header className="topbar">
        <a className="wordmark" href="/" aria-label="Freshness home">
          <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
            <rect x="3" y="2" width="20" height="22" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="M7 8h12M7 12h12M7 16h7" stroke="currentColor" strokeWidth="1.5" />
            <path d="M3 19 L23 9" stroke="currentColor" strokeWidth="3" opacity="0.55" />
          </svg>
          Freshness
        </a>
        <p className="tagline">See what browsers and CDNs will do with your caching headers</p>
        <nav className="topbar-actions" aria-label="Page actions">
          <div className="menu-wrap">
            <button type="button" className="btn btn-bar" aria-expanded={menu} aria-haspopup="true" onClick={() => setMenu((m) => !m)}>
              Examples <ChevronDown size={16} aria-hidden="true" />
            </button>
            {menu && (
              <ul className="menu" onKeyDown={(e) => e.key === 'Escape' && setMenu(false)}>
                {EXAMPLES.map((e) => (
                  <li key={e.id}>
                    <button type="button" onClick={() => openExample(e.id)} autoFocus={e.id === EXAMPLES[0]!.id}>
                      <strong>{e.title}</strong>
                      <span>{e.story}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <button type="button" className="btn btn-bar" onClick={() => openTab('share')}>
            <Link2 size={16} aria-hidden="true" /> Share
          </button>
          <button type="button" className="btn btn-bar" onClick={() => openTab('explain')}>
            <Sparkles size={16} aria-hidden="true" /> Explain
          </button>
        </nav>
      </header>

      <main className="work">
        {loadError && (
          <p className="form-error page-error" role="alert">
            {loadError}
          </p>
        )}
        <div className="col-left">
          <ResponsePanel
            url={url}
            headers={headers}
            kind={kindChoice}
            guessed={report.guessedKind}
            authorization={authorization}
            parsed={parsed}
            onUrl={(v) => edited(() => setUrl(v))}
            onHeaders={(v) => edited(() => setHeaders(v))}
            onKind={(k) => edited(() => setKindChoice(k))}
            onAuthorization={(v) => edited(() => setAuthorization(v))}
          />
          {example && (
            <p className="example-story">
              <FileText size={14} aria-hidden="true" /> Example with a made-up host: {example.story}
            </p>
          )}
          <Readings browser={report.current.browser} cdn={report.current.cdn} blank={blank} />
          <section className="box tabs" ref={tabsRef} aria-label="Share and explain">
            <div className="tablist" role="tablist">
              <button type="button" role="tab" aria-selected={tab === 'share'} className={tab === 'share' ? 'is-on' : ''} onClick={() => setTab('share')}>
                Share
              </button>
              <button type="button" role="tab" aria-selected={tab === 'explain'} className={tab === 'explain' ? 'is-on' : ''} onClick={() => setTab('explain')}>
                Explain
              </button>
            </div>
            {tab === 'share' ? (
              <SharePanel sharedId={sharedId} makeDoc={(title) => toShared(report, headers, title)} />
            ) : (
              <ExplainPanel report={report} headers={headers} onFinding={showFinding} />
            )}
          </section>
        </div>
        <div className="col-right">
          {blank ? <BlankVerdict /> : <VerdictBand report={report} />}
          <CustodyLog
            run={run}
            scenario={report.scenario}
            which={showFix ? 'fix' : 'current'}
            hasFix={!!report.fix && !blank}
            onWhich={setWhich}
            deployAt={deployAt}
            outageOn={outageOn}
            onDeploy={setDeployAt}
            onOutage={setOutageOn}
            lit={showFix ? [] : lit}
            blank={blank}
          />
          {!blank && <Findings report={report} highlight={litFinding} onEntries={showEntries} />}
          {!blank && <FixPanel
            report={report}
            onReplay={() => {
              setWhich('fix')
              document.getElementById('custody-log')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }}
          />}
        </div>
      </main>
      <footer className="footer">
        <p>Freshness follows the HTTP caching standards (RFC 9111, 5861 and 9213) for one browser per visitor and one CDN. Real CDNs add their own rules; the findings say where that matters. Headers stay in this tab unless you share or explain them.</p>
      </footer>
    </div>
  )
}
