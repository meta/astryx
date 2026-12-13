---
'@astryxdesign/cli': patch
---

[fix] `astryx component`, `astryx hook` and `astryx docs` refuse an empty-string positional (`""`) with `ERR_INVALID_ARGUMENT`, as `template`, `swizzle` and `discover` already do, instead of reading it as omitted and dropping the rest of the command. `--list` (and `--category` for `component` and `hook`) still ignore the positional.
@dante01yoon
