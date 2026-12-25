---
'@astryxdesign/cli': patch
---

[fix] `astryx upgrade --skip-codemod <name>` now exits 1 with `ERR_UNKNOWN_CODEMOD` before it changes any file when no codemod of any version has that name, in Core or an installed integration, so a misspelled name no longer lets the codemod it meant to hold back run. A real codemod from another version is still accepted and gets a one-line note that it is not part of this upgrade, so a script that always skips the same codemod keeps working. An empty name exits 1 with `ERR_INVALID_ARGUMENT`. Check the spelling with `astryx upgrade --list`; to skip several codemods, repeat the flag. Reported by @abhiramshaji-cyber.
