---
'@astryxdesign/core': patch
---

[fix] A theme that sets `--color-border` and not `--color-border-control` now gets a control edge that matches its border: text fields, checkboxes and radios use the theme's own border color instead of Core's darker default control edge. A control edge the theme sets, or inherits through `extends`, still wins, and a theme that sets neither keeps Core's control edge. A theme that wants Core's control edge with its own border sets `--color-border-control`.

@cixzhang
