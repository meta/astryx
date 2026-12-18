---
'@astryxdesign/cli': patch
---

[fix] `astryx doctor`'s `theme-fonts` check ignores `__localTokenOwners` metadata so custom `--font-family-*` tokens in `localTokens` no longer report the owning theme ID as an unloaded font family.

@m3tinbekar
