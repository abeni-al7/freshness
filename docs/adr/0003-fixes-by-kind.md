# 0003: Suggested headers come from the kind of resource

## Decision

Each kind (page, fingerprinted file, file at a stable URL, public API, personal page) has one recipe. The fix replaces Cache-Control (and adds CDN-Cache-Control for pages), removes Expires, Pragma and Surrogate-Control, drops per-visitor names from Vary unless the resource is personal, stops setting cookies on shared responses, and adds an ETag placeholder when there is no validator. The same story runs on the result, and tests check that every example's fix clears the leak, late-deploy and outage findings.

## Why

"Correct" caching depends on what the resource is. A year with `immutable` is right for `app-3fa9c1d2.js` and wrong for `/`. Guessing the kind and letting the user change it keeps the advice concrete.
