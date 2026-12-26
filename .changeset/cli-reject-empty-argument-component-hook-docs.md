---
'@astryxdesign/cli': patch
---

[fix] `astryx component ""`, `astryx hook ""` and `astryx docs ""` (or `astryx docs <topic> ""`) now exit 1 with `ERR_INVALID_ARGUMENT`, as `template`, `swizzle` and `discover` already do. Before, they read the empty string as an omitted argument, exited 0 and dropped the rest of the command. With `--list`, or a non-empty `--category` on `component` and `hook`, a lone empty name is still treated as omitted. To list, leave the name out; to read one entry, name it.
@dante01yoon
