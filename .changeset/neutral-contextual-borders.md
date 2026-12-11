---
'@astryxdesign/core': patch
'@astryxdesign/theme-neutral': patch
'@astryxdesign/cli': patch
---

[fix] Restore Neutral's previous subtle input edge colors in light and dark mode. Input shells use the original border color regardless of label visibility; their focus and validation colors are unchanged. The shared fallback token and checkbox and radio indicators are unchanged.
@rubyycheung
