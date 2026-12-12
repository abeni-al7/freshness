// Pasted headers can carry secrets: session cookies, bearer tokens, API keys.
// Anything that leaves the tab (a share link, Explain) goes through here first.

const DROP = new Set(['cookie', 'authorization', 'proxy-authorization'])
const SECRET_NAME = /token|secret|api-?key|auth|session|signature|credential|password/i

export const REDACTED = '<redacted>'

export function redact(text: string): string {
  const out: string[] = []
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/^[<>]\s?/, '').trimEnd()
    const m = /^([!#$%&'*+\-.^_`|~0-9A-Za-z]+)\s*:\s?(.*)$/.exec(line)
    if (!m) {
      if (/^HTTP\/[\d.]+\s+\d{3}/i.test(line)) out.push(line)
      continue
    }
    const name = m[1]!
    const lower = name.toLowerCase()
    if (DROP.has(lower)) continue
    if (lower === 'set-cookie') {
      // Keep the cookie's name and attributes, never its value.
      const [pair, ...attrs] = m[2]!.split(';')
      const cookie = pair!.split('=')[0]!.trim()
      out.push(`${name}: ${[`${cookie}=${REDACTED}`, ...attrs.map((a) => a.trim())].join('; ')}`)
      continue
    }
    out.push(SECRET_NAME.test(lower) ? `${name}: ${REDACTED}` : `${name}: ${m[2]}`)
  }
  return out.join('\n')
}
