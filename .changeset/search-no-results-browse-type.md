---
'@astryxdesign/cli': patch
---

[fix] `astryx search <query> --type hook`, `--type template`, `--type doc` or `--type theme` that finds nothing now points to that domain's listing (`astryx hook --list`, `astryx template --list`, `astryx docs` or `astryx theme list`). Before, every no-match search said `Try a broader term, or browse: astryx component --list`, whatever `--type` was. An open search and `--type component` still point to `astryx component --list`, and an open search without `@astryxdesign/core` still points to `astryx docs`.

@dante01yoon
