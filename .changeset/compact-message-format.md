---
'@astryxdesign/core': patch
---

[perf] Core formats its translated messages with a small built-in ICU MessageFormat formatter instead of `intl-messageformat`, so a page that uses Core's translated components loads about 7 KB (gzip) less JavaScript. Messages format the same: the shipped catalogs of all 31 locales give identical output. For messages an app supplies, Core supports the MessageFormat syntax its own catalogs use: simple, `number` (named styles and the common skeleton tokens), `date` and `time` (named styles), `plural`, `selectordinal` and `select` arguments, `#`, `offset:`, tags with function values, and apostrophe quoting. Syntax outside that subset, such as rare skeleton tokens or date letters, unusual characters in names or keys, or loose tags, may format differently from `intl-messageformat` or throw; an unread skeleton token warns once in development.

@cixzhang
