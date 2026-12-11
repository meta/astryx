---
'@astryxdesign/core': patch
---

[fix] DateInput: when an app narrows `min` or `max` under the bottom sheet's browsed month, the heading moves to the nearest month in range with the grid, as DateTimeInput's sheet already does, instead of naming a month the grid no longer shows. On a server-rendered page with no date chosen, a DateInput or DateTimeInput sheet now keeps the month the range moved it to, at hydration or after a narrowing, when the range widens again, as a browser-rendered sheet already does, instead of returning to today's month.

@cixzhang
