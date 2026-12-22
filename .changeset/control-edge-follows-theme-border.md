---
'@astryxdesign/core': patch
---

[feat] Who changes on upgrade: a theme that sets `--color-border` and not `--color-border-control`, including a seed-generated theme whose author sets the border. Such a theme now gets a control edge that matches its border: text fields, checkboxes and radios use the theme's own border color instead of the control edge they had before. This holds at the theme root, on `onDark` and `onLight` surfaces and in adaptation rules that set the border, and for a theme generated from a color seed, or extending one, whose author sets the border. A control edge the theme sets, or inherits through `extends`, still wins. A theme that sets neither token keeps its control edge: Core's, or its color seed's computed edge. A border built from the control edge (for example a `color-mix()` of `var(--color-border-control)`) leaves the control edge as it was. An adaptation rule whose border could refer to `--color-border-control`, alone or with another rule, keeps the theme root's control edge wherever it matches; set `--color-border-control` in that rule to give it its own edge. A theme that wants Core's control edge with its own border sets `--color-border-control`.

@cixzhang
