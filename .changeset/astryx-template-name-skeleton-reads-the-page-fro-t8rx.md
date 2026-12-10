---
'@astryxdesign/cli': patch
---

[fix] `astryx template <name> --skeleton` reads the page from its parsed JSX: each element keeps its own layout props, the outline starts at the page’s own return (one-line returns included), a JSX-valued prop prints as a slot with its subtree (JSX reached through a `const` or a helper the page calls included), nesting follows the tree, and stacks without spacing stay with their alignment. (#14726)
@imdreamrunner
