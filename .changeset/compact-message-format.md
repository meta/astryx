---
'@astryxdesign/core': patch
---

[perf] Core formats its translated messages with a small built-in ICU MessageFormat formatter instead of `intl-messageformat`, so a page that uses Core's translated components loads about 7 KB (gzip) less JavaScript. Messages format the same: the shipped catalogs of all 31 locales give identical output. For messages an app supplies, some cases differ: a number or date skeleton token the formatter does not read is left out, with a warning once in development; a tag function that returns something other than text, or a simple argument that is not a string or number, gives text where `intl-messageformat` returns the value or an array of parts; and some loose syntax that `intl-messageformat` rejects (a `.` or `-` in an argument name or selector key, an exact `=1` option in a `select`, a stray or mismatched tag) formats instead of throwing.

@cixzhang
