---
'@astryxdesign/cli': patch
---

[fix] `astryx template <name> --skeleton` reads the page from its parsed JSX instead of text lines, so each element keeps its own layout props, the outline starts at the page's own return, and a structural component or stack nests the layout it holds, with its JSX-valued props as slots. (#14726)
@imdreamrunner
