---
'@astryxdesign/cli': minor
---

[breaking] `astryx doctor --built` fails when output that uses Astryx carries none of Core's component styles; import `@astryxdesign/core/astryx.css`.
@imdreamrunner

CLN-0036 (`architecture:cli-surface` INV39, DEC-25).

Old usage:
`astryx doctor --built <path>` on a build whose Astryx components get none of Core's component styles, so every component renders unstyled. The `built-astryx-styles` check warned, and the command exited 0 when nothing else failed.

Replacement:
The check fails, with the same message and fix, and `doctor --built` exits 1. It is still info, not checked, when the path holds no built stylesheet or page, or when the app compiles Core's styles from source (`withAstryx()`, `astryxStylex()`, an `@astryx;` rule, or an `@stylex;` rule while the PostCSS config loads `@astryxdesign/build`). Plain `astryx doctor` does not change: its `core-stylesheets` check still warns.

Migration:
Import Core's stylesheets once, in the app's global stylesheet, then build again:

```css
@import '@astryxdesign/core/reset.css';
@import '@astryxdesign/core/astryx.css';
```

Or import both in the app's entry module, `reset.css` first. A script or CI job that runs `doctor --built` now stops on such a build instead of delivering it unstyled.

Codemod:
None. The change is in the CLI's own exit code: no source, configuration, or project file of an app changes, so `astryx upgrade` has nothing to rewrite.
