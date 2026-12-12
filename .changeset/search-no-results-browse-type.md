---
'@astryxdesign/cli': patch
---

[fix] `astryx search <query> --type hook`, `--type template`, `--type doc` or `--type theme` that finds nothing now points to that domain's listing (`astryx hook --list`, `astryx template`, `astryx docs` or `astryx theme list`). Before, a no-match search with any `--type` said `Try a broader term, or browse: astryx component --list`. An open search and `--type component` still point to `astryx component --list`, and an open search without `@astryxdesign/core` still points to `astryx docs`.

@dante01yoon
