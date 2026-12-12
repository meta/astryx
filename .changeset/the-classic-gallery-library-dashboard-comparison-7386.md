---
'@astryxdesign/cli': patch
---

[fix] The `classic-gallery`, `library`, `dashboard-comparison` and `dashboard-progress` page templates build their frames from `AspectRatio` and `VStack` instead of raw `<div>`s, so they follow the agent docs’ “No `<div>`” rule; each renders pixel-identically. (#14756)
@imdreamrunner
