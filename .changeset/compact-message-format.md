---
'@astryxdesign/core': patch
---

[perf] Core formats its translated messages with a small built-in ICU MessageFormat formatter instead of `intl-messageformat`, so a page that uses Core's translated components loads about 7 KB (gzip) less JavaScript. Messages format the same: the shipped catalogs of all 31 locales give identical output. For messages an app supplies, three things differ: a number or date skeleton token the formatter does not read is left out, with a warning once in development; a tag's function result is joined into the text; and a simple argument that is not a string or number shows as its text.

@cixzhang
