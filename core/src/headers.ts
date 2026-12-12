// Reads a block of HTTP response headers as people paste them: from browser
// dev tools, `curl -sI`, `curl -v` (lines starting "< "), or typed by hand.

export interface Header {
  /** Lower-case name. */
  name: string
  /** Name as written. */
  display: string
  value: string
}

export interface Response {
  status: number | null
  headers: Header[]
}

const STATUS = /^HTTP\/[\d.]+\s+(\d{3})/i
const LINE = /^([!#$%&'*+\-.^_`|~0-9A-Za-z]+)\s*:\s?(.*)$/

/**
 * Parses pasted headers. When the text holds several responses (a redirect
 * chain from `curl -sIL`), the last one wins, as it is the one a cache stores.
 */
export function parseResponse(text: string): Response {
  let status: number | null = null
  let headers: Header[] = []
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/^[<>]\s?/, '').trimEnd()
    const s = STATUS.exec(line)
    if (s) {
      status = Number(s[1])
      headers = []
      continue
    }
    const m = LINE.exec(line)
    if (!m) continue
    const display = m[1]!
    headers.push({ name: display.toLowerCase(), display, value: m[2]!.trim() })
  }
  return { status, headers }
}

/** All values of one header, in order. */
export function values(r: Response, name: string): string[] {
  return r.headers.filter((h) => h.name === name).map((h) => h.value)
}

/** One header's values joined the way HTTP combines repeated fields. */
export function value(r: Response, name: string): string | null {
  const v = values(r, name)
  return v.length ? v.join(', ') : null
}

export interface Directive {
  name: string
  /** Value without quotes; null when the directive has none. */
  value: string | null
  /** The directive as written, for quoting back. */
  text: string
}

/** Splits a Cache-Control style list on commas that are not inside quotes. */
export function parseDirectives(field: string | null): Directive[] {
  if (!field) return []
  const out: Directive[] = []
  let i = 0
  while (i < field.length) {
    let j = i
    let quoted = false
    while (j < field.length && (quoted || field[j] !== ',')) {
      if (field[j] === '"' && field[j - 1] !== '\\') quoted = !quoted
      j++
    }
    const text = field.slice(i, j).trim()
    i = j + 1
    if (!text) continue
    const eq = text.indexOf('=')
    const name = (eq < 0 ? text : text.slice(0, eq)).trim().toLowerCase()
    let v = eq < 0 ? null : text.slice(eq + 1).trim()
    if (v !== null && v.startsWith('"') && v.endsWith('"') && v.length >= 2) v = v.slice(1, -1).replace(/\\(.)/g, '$1')
    out.push({ name, value: v, text })
  }
  return out
}

/** Seconds from a delta-seconds value, or null if it is not one. */
export function deltaSeconds(v: string | null): number | null {
  if (v === null || !/^\d+$/.test(v)) return null
  return Math.min(Number(v), 2 ** 31)
}

/** Milliseconds since the epoch for an HTTP date, or null when it does not parse. */
export function httpDate(v: string | null): number | null {
  if (!v) return null
  if (/^-?\d+$/.test(v.trim())) return null
  const t = Date.parse(v)
  return Number.isNaN(t) ? null : t
}

/** Field names listed in Vary, lower case; "*" stays "*". */
export function varyFields(r: Response): string[] {
  return values(r, 'vary')
    .flatMap((v) => v.split(','))
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
}

/** Cookie names set by the response, without their values. */
export function cookieNames(r: Response): string[] {
  return values(r, 'set-cookie').map((c) => c.split('=')[0]!.trim())
}
