---
'@astryxdesign/cli': patch
---

[fix] A command without subcommands refuses an extra argument with ERR_INVALID_ARGUMENT instead of dropping it, as the error-codes table says, outside `astryx help` and runs with `--help`, `-h`, `--version` or `-V`, which keep their answer. A command group keeps its words and handles them as before. (#14657)

Compatibility: any other run of a command without subcommands that passed extra words and relied on them being ignored now exits 1 with ERR_INVALID_ARGUMENT. Quote a multi-word query, as in `astryx build "analytics dashboard"`, or drop the extra words.
@imdreamrunner
