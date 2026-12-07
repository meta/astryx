---
'@astryxdesign/core': patch
---

[perf] A built theme's media surfaces write the scheme-dependent tokens they re-declare once, in one rule for both sides, where each side and each dark-page copy wrote its own full list. Neutral's theme CSS is about 20 KB smaller (57.5 KB to 37.2 KB raw). Every surface still gets the same values, with `light-dark()` kept or lowered.

@cixzhang
