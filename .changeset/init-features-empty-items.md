---
'@astryxdesign/cli': patch
---

[fix] `astryx init --features` now skips empty items from a stray comma (such as `agents,`) instead of failing with an unknown feature that has an empty name. A list of only commas and spaces (such as `,`) is refused with ERR_INVALID_ARGUMENT instead of ERR_UNKNOWN_FEATURE.

@dante01yoon
