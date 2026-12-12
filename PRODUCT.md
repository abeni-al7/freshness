# Product

<!-- impeccable:product-schema 1 -->

> Inferred from the owner's brief ("use the default choices"; the owner is away and asked for the work to continue without them); no interview was run. Facts marked (inferred) are open to correction.

## Platform

web

## Stack

delegated: a TypeScript core package (header parser, RFC 9111 cache readings per layer, a two-layer timeline simulator, findings, fixes by resource kind, redaction) that runs in the browser, in a Node CLI and in tests. React + Vite frontend, static. A small Go API stores shared cases for 30 days in Neon Postgres. Gemini is called from the browser with the user's own key.

## Users

Frontend and platform engineers who set caching headers in a framework, a CDN rule or a server config, and the reviewer of that pull request. Also the person on call after "the deploy did not show up" or "a user saw someone else's account page". They know Cache-Control exists; few can say what `max-age=3600, s-maxage=86400` does to a returning visitor after a deploy. (inferred)

## Product Purpose

Freshness takes the response headers of a URL and shows, visit by visit, what each visitor's browser and the CDN do with them: hit, check with a 304, download again, serve stale, fail, or hand one visitor's page to another. It says how long a deploy takes to reach returning and new visitors, names the problems worst first with the header text they come from, and suggests headers for the kind of resource with the same story replayed on them. Success: in two minutes an engineer knows whether their headers leak, keep deploys away, fall over in an outage or waste requests, and has headers to paste.

## Positioning

Header checkers grade and list rules. MDN explains directives one at a time. CDN dashboards show hit ratios after the fact. Freshness plays the headers forward in time across the layers, so the consequence is visible before deploy.

## Operating Context

A browser tab beside a pull request that touches headers, or beside an incident channel. Headers are pasted from dev tools or `curl -sI`. A shared link goes into the PR or the incident notes. In CI the same check runs as `curl -sI URL | freshness check - --fail-on stale`.

## Capabilities and Constraints

- Headers up to 8,000 characters; analysis is instant and runs in the page.
- Headers never leave the tab unless the user shares (redacted: no cookie values, no credentials) or asks for an explanation.
- Two layers (browser and one CDN) following the standards; vendor differences are stated in words.
- Built-in examples are real failure shapes with made-up hosts.
- AI is optional and uses the user's own Gemini key.

## Evidence on Hand

No users or testimonials. Behaviour is fixed by tests: a page with `max-age=31536000, immutable` keeps returning visitors on the old version for a year and the fix brings it under a minute; an account page with `public, max-age=60` is served to visitor B at 40 seconds; must-revalidate turns a 30-minute outage into error pages and stale-if-error covers it.

## Product Principles

1. Show what happens, visit by visit, not a grade.
2. Every claim quotes the header text it comes from.
3. A fix is shown working on the same story before it is offered.
4. Nothing sensitive leaves the tab.

## Accessibility & Inclusion

WCAG 2.2 AA. The timeline is a table underneath, not only a picture. Outcomes are told by words and shapes, never colour alone. Reduced motion respected. Keyboard reachable throughout.
