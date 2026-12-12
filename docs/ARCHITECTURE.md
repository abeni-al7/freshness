# Freshness architecture

Freshness reads one HTTP response's headers and plays a short story through the caches that would see it: each visitor's browser, one shared CDN in front of the origin, and the origin itself. Everything that reads or simulates runs in the browser tab or the CLI. The only server stores shared cases.

```
 pasted headers ──► parseResponse ──► read(browser), read(cdn) ──► simulate(scenario) ──► findings ──► applyFix ──► simulate again
                     headers.ts        policy.ts                   simulate.ts             findings.ts   fix.ts
```

## Core (`core/src`, TypeScript, no dependencies)

- `headers.ts` parses what people paste: dev tools output, `curl -sI`, `curl -v` (lines starting `< `), or typed headers. With a redirect chain the last response wins. Cache-Control is split on commas outside quotes.
- `policy.ts` turns the headers into a `Reading` per layer, following RFC 9111. It answers: may this cache store the response, for how long is it fresh and where that number came from (a directive, Expires minus Date, or the 10% of age-since-Last-Modified heuristic), whether it must check before every use, how long it may serve stale while refreshing (RFC 5861) or when the server fails, and whether a copy may be reused for another visitor (Vary). The CDN follows `CDN-Cache-Control` or `Surrogate-Control` in place of Cache-Control when present (RFC 9213), and honours `s-maxage` and `private`.
- `kinds.ts` guesses what the resource is (page, fingerprinted file, file at a stable URL, public API response, personal page) from the URL and content type. The kind decides what "good" means, so the visitor can change it.
- `simulate.ts` replays visits through the layers. Copies carry their age: a copy that sat in the CDN for 50 minutes arrives in the browser 50 minutes old, which is why a page with `max-age=3600, s-maxage=86400` can keep visitors on an old version for a day. A deploy changes the version at the origin (never for fingerprinted URLs); an outage makes the origin fail. Personal resources are made per visitor, so a shared copy reaching the other visitor is a leak. `reachAfterDeploy` probes the timeline to find how long after a deploy each visitor first gets the new version.
- `findings.ts` turns readings and the timeline into findings, worst first: leaks between visitors, late deploys, failures during outages, wasted requests, contradictions, notes. Each quotes the header text it comes from and uses the timeline's numbers.
- `fix.ts` holds one header recipe per kind and applies it to the response, keeping validators and dropping old-style headers. The report runs the same scenario on the result so the page can show both timelines.
- `redact.ts` removes cookie values, request credentials and secret-looking headers. It runs before anything leaves the tab.
- `share.ts` defines the shared case and its checker; `cli.ts` is `freshness check`.

## Web (`web/`)

React and Vite. The analysis is fast (well under a millisecond for the default story), so it runs on the main thread on every edit.

## Server (`server/`, Go)

Stores shared cases for 30 days: inputs only (URL, kind, redacted headers, scenario). The page that opens a link runs the analysis again. It checks the Origin header, accepts only `application/json` under 64 kB, rate-limits per address, refuses headers with credentials or unredacted cookies, stores a re-encoded document with only known fields, and keeps a SHA-256 of the delete key. Postgres on Neon in production, memory locally.

## What is left out

One CDN and one browser per visitor; no intermediate proxies, no request directives (reload, `max-age=0` from the client), no partial content, and no CDN-specific defaults beyond the standard. Real CDNs differ: several refuse to store responses with Set-Cookie at all, and many ignore the heuristic lifetime. The findings say so where it matters.
