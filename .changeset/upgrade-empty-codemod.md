---
'@astryxdesign/cli': patch
---

[fix] `astryx upgrade --from <version> --codemod ""` exits 1 with `ERR_INVALID_ARGUMENT` instead of running the range's default codemods as if `--codemod` were not given. With `--list` or `--registry`, which refuse any other `--codemod`, an empty one is refused the same way.
@dante01yoon
