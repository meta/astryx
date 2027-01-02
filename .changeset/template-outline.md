---
'@astryxdesign/cli': patch
---

[feat] `astryx template <name> <path>` prints where the written file's parts are, by line: its imports, data, styles, parts and the page that holds the frame, when the file has 150 lines or more. Its JSON receipt carries `lines` and `outline` for every copy. An agent can then read the page and the data it replaces instead of reading the whole file in pieces.

@josephfarina
