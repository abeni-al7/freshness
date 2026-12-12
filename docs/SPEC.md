# Freshness spec

## The problem

HTTP caching is decided by a handful of headers (`Cache-Control`, `Expires`, `Age`, `ETag`, `Last-Modified`, `Vary`, `Surrogate-Control`/`CDN-Cache-Control`) read differently by the browser, a CDN and any shared proxy in between. Mistakes are expensive in both directions: a logged-in page cached at the CDN and served to the next visitor, an `index.html` marked `immutable` so a deploy never reaches users, a `max-age=0` without validators so every visit re-downloads, a `Vary: Cookie` that turns the CDN into a pass-through. Today people paste headers into a header checker that grades them A to F, or reason it out from RFC 9111 by hand. Nothing shows what each cache will actually serve, request by request, over time.

## What Freshness does

Paste the response headers of one or more resources (or pick an example). Everything runs in the browser.

1. **Per-layer reading:** for the browser (private cache) and the CDN (shared cache, honouring `s-maxage`, `CDN-Cache-Control`, `Surrogate-Control`, `private`): whether it may store the response, its freshness lifetime and where that number came from (which directive, or the heuristic of 10% of the time since `Last-Modified`), whether it may serve stale and for how long, and how it revalidates.
2. **Timeline:** a simulated sequence of requests (a visitor returning after 30 s, 20 min, 2 h, a day and more; a second visitor 40 s after the first; a deploy an hour in that changes the resource; the origin failing for half an hour the next day; all of it editable). For each request and each layer: hit, revalidated (304), miss, stale served, stale served while revalidating, or error passed through. Bytes transferred and origin requests are totalled.
3. **Findings:** rule-based, worst first: personalised response storable by shared caches; HTML or a non-fingerprinted URL marked `immutable` or with a long max-age (deploys will not reach users for N hours, measured on the timeline); no validator with short freshness (full re-download every time); `Vary` on high-cardinality headers; `no-cache` confused with `no-store`; conflicting directives; `Expires` in the past or unparsable; `Age` larger than the lifetime.
4. **Fix:** a suggested header set per resource kind (fingerprinted asset, HTML document, API response, private page), with the timeline re-run on it side by side.
5. **Explain** (user's Gemini key) and **share** (headers and settings, 30 days).

## CLI

`freshness check headers.txt --url https://example.com/app.js`, or `curl -sI URL | freshness check - --url URL`, with `--fail-on` for CI.

## Done means

A developer pastes the headers of their `index.html` (`Cache-Control: public, max-age=31536000, immutable`), sees "deploys will not reach returning visitors for up to a year" with the timeline showing the browser serving the old page after the deploy, gets `Cache-Control: no-cache` plus an `ETag` as the fix, and sees the fixed timeline revalidate with a 304 after the deploy.
