---
'@astryxdesign/core': patch
---

[perf] Core formats its translated messages with a small built-in ICU MessageFormat formatter instead of `intl-messageformat`, so a page that uses Core's translated components loads about 7 KB (gzip) less JavaScript. Messages format the same: the shipped catalogs of all 31 locales give identical output. For messages an app supplies, Core supports a stated subset of ICU MessageFormat 1, which formats as `intl-messageformat` does: simple arguments, `number` with its named styles and the common skeleton tokens, `date` and `time` with their named styles, `plural`, `selectordinal` and `select`, `#`, `offset:`, tags and apostrophe quoting. Two things change for every message: a tag function's result, and a simple argument that is not a string or number, come back as text, so a tag function that returns a React element now gives `[object Object]` where `intl-messageformat` returned the element. Syntax outside the subset, such as rare skeleton tokens or date letters, unusual punctuation in names or keys, stray tags, tag names that do not start with an ASCII letter or that hold characters other than ASCII letters, digits, `_`, `-` and `.`, or spaces inside a tag's brackets, may format differently or throw; an unread skeleton token warns once in development. Core's own catalogs use only simple, `number`, `plural`, `select` and `#`.

@cixzhang
