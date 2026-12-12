# 0004: Share the inputs, redacted; re-run on open

## Decision

A shared link stores the URL, kind, scenario and the headers after `redact`: cookie values become `<redacted>`, Cookie and Authorization lines are dropped, and headers whose names look secret (token, key, auth, session) lose their values. The server refuses any case that still has a Cookie or Authorization line or a Set-Cookie value that is not redacted. Results are not stored; the page that opens a link recomputes them.

The server also checks the Origin header against an allow list, because only the page should create links.

## Why

Pasted headers often come straight from a logged-in browser. A share link must not become a way to leak a session. Storing inputs instead of results keeps documents small and lets a fixed model correct old links.
