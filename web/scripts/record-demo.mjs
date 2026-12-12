// Records the demo video from a running site:
//   node scripts/record-demo.mjs [url] [out-dir]
// Writes a .webm; docs/media holds the mp4 and gif made from it with ffmpeg.

import { chromium } from 'playwright'

const url = (process.argv[2] ?? 'https://freshness-cache.vercel.app/').replace(/\/$/, '')
const out = process.argv[3] ?? 'demo-out'
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
const scrollTo = (page, selector) =>
  page.evaluate((s) => {
    const el = document.querySelector(s)
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 76, behavior: 'smooth' })
  }, selector)

const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  permissions: ['clipboard-read', 'clipboard-write'],
  recordVideo: { dir: out, size: { width: 1440, height: 900 } },
})
const page = await context.newPage()
await page.goto(url + '/?e=year-long-page')
await page.evaluate(() => document.fonts.ready)
await page.locator('.verdict').waitFor()
await pause(3200)

// A year-long max-age on the home page: every visit after the deploy is old.
await scrollTo(page, '.log')
await pause(3600)

// Replay the same story with the suggested headers.
await page.getByRole('tab', { name: 'Suggested headers' }).click()
await pause(3400)
await scrollTo(page, '.fix')
await pause(3200)

// An account page the CDN may share: visitor B gets A's orders.
await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }))
await pause(800)
await page.getByRole('button', { name: 'Examples' }).click()
await pause(1400)
await page.getByRole('button', { name: /account page the CDN can share/ }).click()
await page.locator('.verdict').waitFor()
await pause(2600)
await page.getByRole('button', { name: /See entr/ }).first().click()
await pause(3200)

// Typing a fix: private stops the leak as you type.
await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }))
await pause(800)
const box = page.locator('.headers-input')
const text = await box.inputValue()
await box.fill(text.replace('cache-control: public, max-age=60', 'cache-control: private, max-age=60'))
await pause(3600)

await context.close()
await browser.close()
console.log(`video written to ${out}`)
