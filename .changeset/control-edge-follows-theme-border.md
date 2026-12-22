---
'@astryxdesign/core': patch
---

[feat] A theme that sets `--color-border` and not `--color-border-control` now gets a control edge that matches its border: text fields, checkboxes and radios use the theme's own border color instead of Core's darker default control edge. A theme generated from a color seed that also sets `--color-border` gets the same. A control edge the theme sets, or inherits through `extends`, still wins; a theme that sets neither keeps Core's control edge; and a border built from the control edge (for example a `color-mix()` of `var(--color-border-control)`) does not change it. A theme that wants Core's control edge with its own border sets `--color-border-control`.

@cixzhang
