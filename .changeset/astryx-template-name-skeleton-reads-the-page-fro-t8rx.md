---
'@astryxdesign/cli': patch
---

[fix] `astryx template <name> --skeleton` reads the page's layout from its parsed JSX instead of text lines, so it no longer finds the page by the first `return (`, ends a tag at the first `>`, puts a slot element's props on its parent, or skips a stack for setting no spacing. (#14726)
@imdreamrunner
