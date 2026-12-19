---
'@astryxdesign/cli': minor
---

[breaking] `astryx upgrade --from <version> --codemod ""` exits 1 with `ERR_INVALID_ARGUMENT` instead of running the range's default codemods as if `--codemod` were not given. With `--list` or `--registry`, which refuse any other `--codemod`, an empty one is refused the same way.

Migration: no codemod applies, because the fix is to how the command is called, not to project code. To run the default codemods, leave `--codemod` out; to run one codemod, name it.
@dante01yoon
