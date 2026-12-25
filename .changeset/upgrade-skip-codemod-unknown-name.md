---
'@astryxdesign/cli': patch
---

[fix] `astryx upgrade --skip-codemod <name>` now exits 1 with `ERR_UNKNOWN_CODEMOD` before it changes any file when the name matches no codemod in the version range, and the message lists the range's codemods. Before, a misspelled name was ignored and the codemod it meant to hold back ran. An empty name exits 1 with `ERR_INVALID_ARGUMENT`. Check the spelling with `astryx upgrade --list`; to skip several codemods, repeat the flag. Reported by @abhiramshaji-cyber.
