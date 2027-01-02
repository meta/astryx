---
'@astryxdesign/core': patch
---

[fix] `CodeBlock`: in C, C++ and Objective-C code, a number with digit separators, as in `1'000'000`, is colored as one number. Before, its first `'` started a string that could run to the next `'` on the line. A separator in an Objective-C `@` number still starts a string, and a hex float's signed exponent, as in `0x1'8p-3`, is colored apart as it is without separators.

@prathameshfuke
