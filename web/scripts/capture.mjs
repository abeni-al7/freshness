// Captures the states the finish review looks at:
//   node scripts/capture.mjs [url] [out-dir]

import { chromium } from 'playwright'

const url = (process.argv[2] ?? 'http://localhost:5188/').replace(/\/$/, '')
const out = process.argv[3] ?? '../.impeccable/review'
const errors = []
const browser = await chromium.launch()

async function page(width, height, path = '/') {
  const p = await browser.newPage({ viewport: { width, height } })
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await p.goto(url + path)
  await p.evaluate(() => document.fonts.ready)
  await p.locator('.verdict').waitFor({ timeout: 20000 })
  await p.waitForTimeout(250)
  return p
}

const shot = (p, name, opts = {}) => p.screenshot({ path: `${out}/${name}.png`, ...opts })

const d = await page(1440, 900, '/?e=year-long-page')
await shot(d, 'desktop')
await shot(d, 'desktop-full', { fullPage: true })
await d.locator('.log').screenshot({ path: `${out}/desktop-log.png` })
await d.getByRole('tab', { name: 'Suggested headers' }).click()
await d.waitForTimeout(150)
await d.locator('.log').screenshot({ path: `${out}/desktop-log-fixed.png` })
await d.locator('.fix').screenshot({ path: `${out}/desktop-fix.png` })
await d.getByRole('button', { name: 'Examples' }).click()
await d.evaluate(() => window.scrollTo(0, 0))
await shot(d, 'desktop-examples')
await d.keyboard.press('Escape')

for (const [id, name] of [
  ['account-page', 'desktop-leak'],
  ['api-no-fallback', 'desktop-outage'],
  ['bundle-no-cache', 'desktop-waste'],
  ['good-page', 'desktop-fine'],
  ['pragma-expires', 'desktop-pragma'],
]) {
  const p = await page(1440, 900, `/?e=${id}`)
  await shot(p, name, { fullPage: true })
  await p.close()
}

const leak = await page(1440, 900, '/?e=account-page')
await leak.getByRole('button', { name: /See entr/ }).first().click()
await leak.waitForTimeout(700)
await shot(leak, 'desktop-entries')
await leak.getByRole('button', { name: 'Share' }).first().click()
await leak.waitForTimeout(500)
await leak.locator('.tabs').screenshot({ path: `${out}/desktop-share.png` })
await leak.getByRole('tab', { name: 'Explain' }).click()
await leak.locator('.tabs').screenshot({ path: `${out}/desktop-explain.png` })

const empty = await page(1440, 900, '/')
await empty.locator('.headers-input').fill('')
await empty.waitForTimeout(150)
await shot(empty, 'desktop-empty', { fullPage: true })

const t = await page(1024, 768, '/?e=year-long-page')
await shot(t, 'tablet', { fullPage: true })
const m = await page(390, 844, '/?e=account-page')
await shot(m, 'mobile')
await shot(m, 'mobile-full', { fullPage: true })
const mobileOverflow = await m.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

await browser.close()
console.log(JSON.stringify({ errors, mobileOverflow }))
