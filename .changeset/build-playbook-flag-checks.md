---
'@astryxdesign/cli': patch
---

[fix] `astryx build` with no query now refuses an unknown `--type` or a `--limit` that is not a positive integer, as it does with a query and as its exit codes say. Before, `astryx build --type componet` or `astryx build --limit 0` printed the playbook and exited 0, so the typo went unnoticed. The `build()` function does the same: with no query it now throws `ERR_INVALID_ARGUMENT` for those options instead of returning the playbook. A known `--type` and a positive integer `--limit` still give the playbook, which they do not filter.

@dante01yoon
