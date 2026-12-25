---
'@astryxdesign/cli': patch
---

[fix] `astryx upgrade --skip-codemod <name>` now stops with `ERR_UNKNOWN_CODEMOD` before it changes any file when the name is a likely typo of one of the upgrade's codemods, and names the codemod it probably means: "`foo-bra` isn't a codemod in this upgrade. Did you mean `foo-bar`?". Before, a misspelled name was ignored and the codemod it meant to hold back ran. Any other name that matches none of the upgrade's codemods, such as a codemod of another release, prints a warning and the run goes on as before. An empty name exits 1 with `ERR_INVALID_ARGUMENT`. Reported by @abhiramshaji-cyber.
