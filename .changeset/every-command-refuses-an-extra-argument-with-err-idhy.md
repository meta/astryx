---
'@astryxdesign/cli': patch
---

[fix] Every command refuses an extra argument with ERR_INVALID_ARGUMENT instead of dropping it, as the error-codes table says; a command group still answers an unknown word with ERR_UNKNOWN_SUBCOMMAND. (#14657)

Compatibility: a run that passed extra words and relied on them being ignored now exits 1 with ERR_INVALID_ARGUMENT. Quote a multi-word query, as in `astryx build "analytics dashboard"`, or drop the extra words.
@imdreamrunner
