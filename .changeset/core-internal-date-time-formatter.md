---
'@astryxdesign/core': patch
---

[chore] The internal calendar-system entry also gives Charts Core's cached date-time formatter, so Charts' time-axis labels share Core's cache instead of keeping their own. Nothing an app sees changes; the entry is internal and outside the public API.

@marie-lucas
