---
'@astryxdesign/cli': patch
---

[fix] `astryx template <name> --skeleton` reads the page's layout from its parsed JSX instead of text lines. Each printed element shows its own layout props, and the outline no longer starts inside an Effect or a callback, prints a one-line page as empty, flattens a tree at a JSX prop, or drops a stack that sets no spacing. (#14726)
@imdreamrunner
