---
'@astryxdesign/core': patch
---

[perf] PowerSearch: value-only matches (operators with `isValueOnlyMatchAllowed: true`) now come from an opt-in import. Pass `valueOnlyMatches: powerSearchValueOnlyMatches` in the config, imported from `@astryxdesign/core`. A page whose configs do not pass it ships none of the matcher's code, and PowerSearch no longer loads it on first focus. An opt-in in a config without the matcher lists no value-only match and warns once in development.

@cixzhang
