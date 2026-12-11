---
'@astryxdesign/cli': patch
---

[fix] Refuse paths in `assertWithin()` when symlink canonicalization fails (such as a symlink loop), returning `ERR_PATH_TRAVERSAL` instead of falling back to the uncanonicalized path.

@SajanGhimire1
