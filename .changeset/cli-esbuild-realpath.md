---
'@astryxdesign/cli': patch
---

[fix] `astryx experimental export` names a native esbuild once when pnpm links the same copy into your project and into its hidden hoist: the `build:` reason and the missing-esbuild error no longer repeat it.

@vjeux
