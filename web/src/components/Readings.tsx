import { duration, type Reading, type Source } from '@freshness/core'

const LAYER = {
  browser: { name: 'Browser', note: 'each visitor’s own cache', tint: 'is-browser' },
  cdn: { name: 'CDN', note: 'one shared cache for everyone', tint: 'is-cdn' },
}

function Quote({ s }: { s: Source | null }) {
  if (!s) return null
  return (
    <code className="quote" title={s.header}>
      {s.text}
    </code>
  )
}

function freshText(r: Reading): string {
  if (r.revalidateAlways) return 'Checks before every use'
  if (r.lifetimeFrom === 'heuristic') return `About ${duration(r.lifetime)}, guessed`
  if (r.lifetime <= 0) return 'Stale at once, so it checks every time'
  return duration(r.lifetime)
}

/** How one holder reads the response: the carbon copy it keeps. */
function Copy({ r }: { r: Reading }) {
  const l = LAYER[r.layer]
  const validators = [r.etag && 'ETag', r.lastModified && 'Last-Modified'].filter(Boolean).join(' and ')
  return (
    <div className={`copy ${l.tint}`}>
      <h3 className="copy-head">
        {l.name} <span className="copy-note">{l.note}</span>
      </h3>
      <dl className="copy-rows">
        <dt>Keeps a copy</dt>
        <dd>
          {r.stores ? 'Yes' : 'No'}. {r.storeWhy} <Quote s={r.storeSource} />
        </dd>
        {r.stores && (
          <>
            <dt>Fresh for</dt>
            <dd>
              {freshText(r)} <Quote s={r.lifetimeSource} />
            </dd>
            <dt>After that</dt>
            <dd>
              {r.swr > 0 && !r.mustRevalidate ? `Serves it stale for ${duration(r.swr)} while it refreshes. ` : ''}
              {r.sie > 0 && !r.mustRevalidate ? `Serves it for ${duration(r.sie)} past freshness if the server fails. ` : ''}
              {r.mustRevalidate ? 'Must check with the server; never serves it stale, even in an outage.' : r.swr || r.sie ? '' : 'Checks with the server before using it again.'}
            </dd>
            <dt>Checks with</dt>
            <dd>{validators || 'Nothing: every check downloads the whole body'}</dd>
            <dt>Reuses it for</dt>
            <dd>{r.reuse === 'all' ? 'Every visitor' : r.reuse === 'per-visitor' ? `Only the same visitor (Vary: ${r.varyBy.join(', ')})` : 'Nobody (Vary: *)'}</dd>
          </>
        )}
        {r.ruledBy !== 'Cache-Control' && (
          <>
            <dt>Follows</dt>
            <dd>{r.ruledBy}, in place of Cache-Control</dd>
          </>
        )}
      </dl>
    </div>
  )
}

export function Readings({ browser, cdn }: { browser: Reading; cdn: Reading }) {
  return (
    <section className="box readings" aria-labelledby="readings-h">
      <h2 id="readings-h" className="box-title">
        How each cache reads it
      </h2>
      <div className="copies">
        <Copy r={browser} />
        <Copy r={cdn} />
      </div>
    </section>
  )
}
