---
'@astryxdesign/core': patch
---

[fix] DateInput: when an app narrows `min` or `max` under the bottom sheet's browsed month, the heading moves to the nearest month in range with the grid, instead of naming a month the grid no longer shows. The sheet keeps that month when the range widens again. DateTimeInput's browser-rendered sheet already did both. On a server-rendered page with no date chosen, a DateTimeInput sheet now also keeps the month the range moved it to, at hydration or after a narrowing, instead of returning to today's month.

@cixzhang
