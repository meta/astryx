---
'@astryxdesign/core': patch
---

[perf] Core formats its translated messages with a small built-in ICU MessageFormat formatter instead of `intl-messageformat`, so a page that uses Core components loads about 8 KB (gzip) less JavaScript. Messages format the same: the shipped catalogs of all 31 locales give identical output. An app override that uses a number skeleton token the formatter does not read shows the number in the locale's default format and warns once in development.

@cixzhang
