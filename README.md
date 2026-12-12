# Freshness

See what browsers and CDNs will do with your caching headers, visit by visit, before you deploy them.

Paste a URL's response headers (from dev tools or `curl -sI`). Freshness reads them the way each cache does under the HTTP caching standards, then plays a short story through each visitor's browser and one shared CDN: a visitor coming back, a second visitor 40 seconds later, a deploy an hour in, and your server down for half an hour the next day. The custody log shows every visit: what the browser did, what the CDN did, whether your server was asked, and what the visitor got. A red strip marks every entry where custody broke: an old version after the deploy, an error page, or one visitor's page handed to another.

From that it reports how long a deploy takes to reach returning and new visitors, and lists findings worst first, each quoting the header text it comes from. It then suggests headers for the kind of resource (page, fingerprinted file, file at a stable URL, public API, personal page) and replays the same story on them so you can compare.

**Live:** https://freshness-cache.vercel.app (open an example, or paste your own headers; they stay in the tab)

![Freshness on a page cached for a year](docs/media/freshness-demo.gif)

## Examples

| Headers | What happens | Suggested |
| --- | --- | --- |
| `public, max-age=31536000, immutable` on `/` | Returning visitors keep the old page for a year after a deploy | `no-cache` with the ETag, plus `CDN-Cache-Control: max-age=60, stale-if-error=86400`: a deploy reaches everyone within a minute |
| `public, max-age=60` on `/account/orders` | Visitor B is served visitor A's page 40 seconds later | `private, no-cache` |
| `public, s-maxage=300` with `Set-Cookie: sessionid=...` | The CDN may keep the session cookie with the page | Set cookies on a separate uncached request |
| `no-cache` on `index-BzK3a8Qx.js` | Every visit checks a file that cannot change | `public, max-age=31536000, immutable` |
| `public, max-age=30, must-revalidate` on an API | A 30-minute outage turns into error pages | `stale-if-error=86400` without must-revalidate |
| Vercel's default for this very page, `public, max-age=0, must-revalidate` | Same as above if the origin ever failed | |

## Use it

In the browser: paste headers, check the guessed kind, read the verdict and the log, switch the log to the suggested headers, copy them. Change the deploy time or turn the outage off to test other timings. Share makes a 30-day link with cookie values and credentials removed; Explain asks Gemini with your own key.

In CI:

```sh
curl -sI https://example.com/ | node core/src/cli.ts check - --url https://example.com/            # exit 1 on a late deploy or worse
node core/src/cli.ts check headers.txt --kind personal --fail-on leak
node core/src/cli.ts check headers.txt --format markdown                                         # for a pull request comment
```

## Run it locally

```sh
npm install
npm test                        # core and web tests
cd server && go test ./...      # share server
cd server && go run ./cmd/freshness-api   # in-memory store on :8798
cd web && npm run dev           # http://localhost:5188
```

## How it is built

- `core/`: TypeScript, no dependencies. Header parser, per-layer readings following RFC 9111, 5861 and 9213, a two-layer timeline where copies carry their age between layers, findings, fixes by kind, redaction, the CLI.
- `web/`: React and Vite. The design is a carbonless chain-of-custody form: one form ink, a canary copy for the CDN, a pink copy for the browser, and red tamper tape only where custody broke.
- `server/`: Go and Neon Postgres. Stores shared cases (inputs only, redacted) for 30 days behind an origin check, body limit, rate limits and a hashed delete key.

[Architecture](docs/ARCHITECTURE.md), [decision records](docs/adr/), [deploying](docs/DEPLOY.md).

The built-in examples use made-up hosts. Real CDNs add their own rules on top of the standards; where that changes the answer, the finding says so.
