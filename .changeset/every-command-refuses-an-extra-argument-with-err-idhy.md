---
'@astryxdesign/cli': patch
---

[fix] Outside `astryx help` and runs with `--help`, `-h`, `--version` or `-V`, which keep their answer, a command refuses an extra argument with ERR_INVALID_ARGUMENT instead of dropping it, as the error-codes table says; a command group keeps its words and handles one that names no subcommand as before. (#14657)

Compatibility: any other run that passed extra words and relied on them being ignored now exits 1 with ERR_INVALID_ARGUMENT. Quote a multi-word query, as in `astryx build "analytics dashboard"`, or drop the extra words.
@imdreamrunner
