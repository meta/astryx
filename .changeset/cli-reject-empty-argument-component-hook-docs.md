---
'@astryxdesign/cli': patch
---

[fix] `astryx component`, `astryx hook` and `astryx docs` refuse an empty-string positional (`""`) with `ERR_INVALID_ARGUMENT`, as `template`, `swizzle` and `discover` already do, instead of reading it as omitted and dropping the rest of the command. With `--list`, or a non-empty `--category` on `component` and `hook`, an empty positional is still treated as omitted, as `template --list` does.
@dante01yoon
