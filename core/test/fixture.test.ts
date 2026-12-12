// Keeps the Go server's test fixture in step with the TypeScript share format.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { EXAMPLES, analyze, toShared } from '../src/index.ts'

const path = join(dirname(fileURLToPath(import.meta.url)), '../../server/internal/api/testdata/year-long-case.json')

it('server fixture matches the share format', () => {
  const e = EXAMPLES[0]!
  const doc = JSON.stringify(toShared(analyze({ url: e.url, headers: e.headers }), e.headers, 'Shop home page'), null, 2) + '\n'
  if (process.env.UPDATE_FIXTURE) {
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, doc)
  }
  expect(readFileSync(path, 'utf8')).toBe(doc)
})
