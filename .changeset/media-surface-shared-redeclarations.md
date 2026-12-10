---
'@astryxdesign/core': patch
---

[perf] A built theme's media surfaces write the base re-declarations both sides share once, apart from font sizes, in one rule for both sides, where each side and each dark-page copy wrote its own full list. The restatements under adaptation queries keep their copy in each side rule and dark-page copy. Neutral's theme CSS is about 20 KB smaller (57.5 KB to 37.2 KB raw). Every surface still gets the same values, with `light-dark()` kept or lowered.

@cixzhang
