---
'@astryxdesign/cli': patch
---

[fix] `upgrade --list --from` names a migration command that runs as given: it keeps `--path`, `--force`, `--codemod`, `--skip-codemod` and `--integration`, and is left out when `--from` is not a version.

@dante01yoon
