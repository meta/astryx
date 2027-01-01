---
'@astryxdesign/cli': patch
---

[fix] --version --json now reads only root options before --, so a literal `--version` or `-V` after `--` (such as `astryx search --json -- --version`) no longer exits early with a version envelope, while `search --version --json` and `--base @astryxdesign/core --version --json` still return the version envelope.

@SajanGhimire1
