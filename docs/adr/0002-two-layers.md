# 0002: Two layers, standard behaviour only

## Decision

The simulation has a browser per visitor and one shared CDN. The CDN follows the standards (RFC 9111, 5861, 9213), not any vendor's defaults.

## Why

Two layers are enough to show the effects people get wrong: age adding up across layers, shared copies reaching the wrong visitor, and one stale layer hiding behind another. Vendor defaults change and differ (some never cache responses with Set-Cookie, some ignore heuristic freshness), and modelling one would mislead users of the others.

## Consequences

Where vendors differ in a way that matters, the finding says so in words rather than in the timeline.
