---
'@astryxdesign/cli': patch
---

[chore] Internal: the command that lists each `astryx search --type` domain now lives in one table, `LISTING_COMMANDS` in `api/search/_query.mjs`, which search's no-match browse line reads. Search output does not change.

@dante01yoon
