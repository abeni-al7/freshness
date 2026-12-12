import { useId } from 'react'
import { KINDS, KIND_NAMES, type Kind, type Response } from '@freshness/core'

interface Props {
  url: string
  headers: string
  kind: Kind | 'auto'
  guessed: Kind
  authorization: boolean
  parsed: Response
  onUrl: (v: string) => void
  onHeaders: (v: string) => void
  onKind: (k: Kind | 'auto') => void
  onAuthorization: (v: boolean) => void
}

/** The form's first box: what was captured, from where, and what kind of thing it is. */
export function ResponsePanel(p: Props) {
  const id = useId()
  const count = p.parsed.headers.length
  return (
    <section className="box response" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="box-title">
        Response
      </h2>
      <div className="field">
        <label htmlFor={`${id}-u`} className="field-label">
          URL
        </label>
        <input id={`${id}-u`} className="mono-input" value={p.url} onChange={(e) => p.onUrl(e.target.value)} spellCheck={false} autoComplete="off" placeholder="https://example.com/" />
      </div>
      <div className="field">
        <label htmlFor={`${id}-k`} className="field-label">
          What it is
        </label>
        <select id={`${id}-k`} className="select" value={p.kind} onChange={(e) => p.onKind(e.target.value as Kind | 'auto')}>
          <option value="auto">{KIND_NAMES[p.guessed]} (guessed from the URL and type)</option>
          {KINDS.map((k) => (
            <option key={k} value={k}>
              {KIND_NAMES[k]}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor={`${id}-h2`} className="field-label">
          Response headers
        </label>
        <textarea
          id={`${id}-h2`}
          className="headers-input"
          value={p.headers}
          onChange={(e) => p.onHeaders(e.target.value)}
          spellCheck={false}
          autoComplete="off"
          rows={10}
          aria-describedby={`${id}-s`}
          placeholder={'Paste from dev tools or curl -sI\ncache-control: max-age=600\netag: "abc"'}
        />
        <p id={`${id}-s`} className="field-note">
          {count === 0 ? 'No headers read yet. Paste them one per line as name: value.' : `Read ${count} ${count === 1 ? 'header' : 'headers'}${p.parsed.status ? `, status ${p.parsed.status}` : ''}. They stay in this tab.`}
        </p>
      </div>
      <label className="check">
        <input type="checkbox" checked={p.authorization} onChange={(e) => p.onAuthorization(e.target.checked)} />
        The request sends an Authorization header
      </label>
    </section>
  )
}
