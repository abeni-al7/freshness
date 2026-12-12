/** A duration in seconds, in words a person would use: "30 s", "5 min", "2 h", "3 days", "1 year". */
export function duration(s: number): string {
  if (!Number.isFinite(s)) return 'more than 2 years'
  if (s < 1) return 'no time'
  if (s < 90) return `${Math.round(s)} s`
  if (s < 90 * 60) return `${Math.round(s / 60)} min`
  if (s < 36 * 3600) return `${round1(s / 3600)} h`
  if (s < 60 * 86_400) return plural(round1(s / 86_400), 'day')
  if (s < 360 * 86_400) return plural(round1(s / (30 * 86_400)), 'month')
  return plural(round1(s / (365 * 86_400)), 'year')
}

function round1(n: number): number {
  return n >= 10 ? Math.round(n) : Math.round(n * 10) / 10
}

export function plural(n: number, word: string): string {
  return `${n.toLocaleString('en-US')} ${word}${n === 1 ? '' : 's'}`
}

export function bytes(n: number): string {
  if (n < 1000) return `${n} B`
  if (n < 1_000_000) return `${round1(n / 1000)} kB`
  return `${round1(n / 1_000_000)} MB`
}

/** A point on the timeline: "0 s", "+5 min", "+1 day 2 h". */
export function at(s: number): string {
  const d = Math.floor(s / 86_400)
  const h = Math.floor((s % 86_400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  const parts: string[] = []
  if (d) parts.push(`${d} d`)
  if (h) parts.push(`${h} h`)
  if (m) parts.push(`${m} min`)
  if (sec && !d && !h) parts.push(`${sec} s`)
  return parts.length ? parts.join(' ') : '0 s'
}
