---
'@astryxdesign/cli': patch
---

[fix] `astryx template <name>` with a `--type` other than `page` or `block` now refuses the type, as `--list` does, instead of calling an existing template unknown. An empty `--type` is now refused too, where main ignored it: `astryx template dashboard --type ""` printed the template and `astryx template --list --type ""` listed every template, both with exit 0.
@dante01yoon
