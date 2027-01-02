---
'@astryxdesign/cli': patch
---

[fix] `integration verify` (and the deprecated `integration pack --check`) extracts the packed tarball on Windows when GNU tar, the one Git Bash provides, is first on the PATH, instead of failing with `extract_failed`, and writes the theme source path with forward slashes in the commands its messages suggest.

@HelloOjasMutreja
