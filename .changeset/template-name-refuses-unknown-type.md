---
'@astryxdesign/cli': patch
---

[fix] `astryx template <name>` with a `--type` other than `page` or `block` now refuses the type, as `--list` does, instead of calling an existing template unknown.
@dante01yoon
