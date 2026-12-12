# 0001: Show what each cache does over time instead of grading headers

## Context

Header checkers give a letter grade or a list of rules. People still ship `max-age=31536000` on `index.html`, because a rule like "long max-age on HTML" does not say what happens: the next deploy does not reach returning visitors for a year.

## Decision

Freshness runs a short story (a visitor returning, a second visitor, a deploy, an outage) through the browser and CDN and reports what each layer did and which version each visitor got. Findings quote numbers from that run: "returning visitors keep the old version for up to 23 h", "visitor B was served A's page at 40 s".

## Consequences

The model has to be right about the parts of RFC 9111 that matter (age carried between layers, stale-while-revalidate at two layers, stale-if-error against must-revalidate). Tests pin those cases. The story is editable so people can check their own timing.
