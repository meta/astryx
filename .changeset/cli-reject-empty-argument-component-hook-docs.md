---
'@astryxdesign/cli': minor
---

[breaking] `astryx component`, `astryx hook` and `astryx docs` refuse an empty-string positional (`""`) with `ERR_INVALID_ARGUMENT`, as `template`, `swizzle` and `discover` already do, instead of reading it as omitted and dropping the rest of the command. With `--list`, or a non-empty `--category` on `component` and `hook`, a lone empty positional is still treated as omitted; in a `component` batch an empty selector stays an invalid row, as before.

Migration: remove the empty string from the invocation; to list, omit the argument.
@dante01yoon
