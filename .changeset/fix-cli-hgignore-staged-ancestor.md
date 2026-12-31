---
'@astryxdesign/cli': patch
---

[fix] A staged .hgignore whose nearest existing folder cannot be resolved now stops the run with ERR_CODEMOD_PROTECTION_SOURCE, naming the source, instead of a raw file-system error.

@SajanGhimire1
