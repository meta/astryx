---
'@astryxdesign/cli': patch
---

[fix] `astryx upgrade --codemod ""` now exits 1 with `ERR_INVALID_ARGUMENT` before it writes anything. Before, it ran the default codemods as if `--codemod` were not given. To run the defaults, leave `--codemod` out; to run one codemod, name it.
@dante01yoon
