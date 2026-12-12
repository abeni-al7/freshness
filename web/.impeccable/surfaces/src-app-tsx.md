---
version: 1
slug: "src-app-tsx"
primary_target: "src/App.tsx"
related_targets: []
---

# Freshness web app

Scope: the single page at web/src/App.tsx. Mode: Operate. Audience: frontend and platform engineers setting caching headers, their reviewers, and whoever is on call after a deploy did not show up or a page leaked. Job: in two minutes, know whether these headers leak between visitors, keep deploys away, fail in an outage or waste requests, and leave with headers to paste. Content: the pasted headers and URL with the resource kind, each layer's reading, the verdict with deploy reach, findings worst first quoting their header text, the visit-by-visit log, the suggested headers replayed on the same story, share and explain. Constraints: headers never leave the tab unless shared (redacted) or explained; examples labelled as made-up hosts; standard behaviour only, vendor differences said in words.

Owner away ("continue without stopping"); direction taken from the roll unattended, no decision page served.

## Direction contract

THESIS: A cached response is a copy handed from holder to holder, and caching bugs are custody failures: a copy kept past its date, released without a check, or handed to the wrong person. Freshness keeps a chain-of-custody log for the response across origin, CDN and browser. Refuses the category default: a header grader with an A to F score and a rule list.

OWN-WORLD: Carbonless multi-part custody forms. White form stock ground; every rule, label and box printed in one form ink, deep teal (#0e4a5c family); entries typed in a typewriter monospace in black. The three holders take the three carbon copy tints: origin the white top copy, CDN the canary copy, browser the pink copy. Tamper-tape red is reserved for broken custody only (a leak, an old version after a deploy, an error) and is never decoration. Barlow Semi Condensed for the form's labels and UI, Courier Prime for headers and entries. Square corners, ruled boxes, no shadows.

STORY: The engineer pastes headers (or opens an example) with the URL, checks the guessed kind, reads the verdict and how long a deploy takes to reach returning and new visitors, reads findings with the header text quoted, follows the custody log entry by entry, switches the log to the suggested headers to see the same story fixed, copies them, and shares or explains.

FIRST VIEWPORT: Form-ink top bar: wordmark, Examples, Share, Explain. Left 5 of 12: Response panel (URL, kind select, headers in mono, Authorization toggle), then "How each cache reads it" with Browser and CDN boxes in their carbon tints. Right 7: verdict band (verdict, deploy reach for returning and new visitors, totals), findings worst first, then the custody log (signature) with a Your headers / Suggested headers switch and the story controls (deploy time, outage). Below: the suggested headers with what changed and why, Copy. Primary action: edit the headers; everything reruns as you type.

FORM: Chain-of-custody form, candidate 6 of 7, seed:3c16b6e3969f5377. Signature move: the custody log, one numbered entry per visit with columns for browser (pink), CDN (canary) and origin (white), each cell stating what that holder did with the copy, handoff arrows whose stroke weight follows the bytes moved, and a tamper-tape strip across any entry where custody broke. Raises: red reserved for one job only (from the terminal wayfinding yellow); every entry carries a docket number that findings cite (from the convention catalog's table codes); dense ruled boxes with small printed labels (from the high-density web); one hairline ruling system at one device pixel (from the centre-rail setting); bytes as a stroke-weight ramp (from the star atlas's magnitude ramp). All six challengers declined.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
