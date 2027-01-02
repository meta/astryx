---
'@astryxdesign/core': patch
---

[fix] `Timestamp`: a relative or `auto` timestamp reads a new `value` against the current clock, not the clock read when the timestamp first rendered. A relative timestamp that has been on screen for a while and is then given the current time now reads "now" instead of a future phrase such as "in 3 hours". A live timestamp also refreshes the new value at its own tier.
@xkjr
