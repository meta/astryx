---
'@astryxdesign/theme-neutral': patch
'@astryxdesign/cli': patch
---

[feat] Outline the off Switch in Neutral

The off Switch changes from a filled gray track to a thin outline with a surface-colored interior, like an unchecked radio. Its solid thumb uses the secondary icon color. Disabled and loading off switches share this appearance: disabled still dims, and the spinner remains visible on the off thumb. This applies to the installed Neutral theme and its CLI template. Checked switches and shared field-border colors are unchanged.

To keep the previous look in a theme that extends Neutral, replace `switch.base[':not([data-checked])']` with `{ '--color-background-gray': 'var(--color-border-emphasized)', boxShadow: 'none' }`. Restore the surface-colored thumb by setting `--color-background-surface` to `inherit` under `components['switch-thumb'].base[':not([data-checked])']`. Restore the former spinner color by setting `--spinner-color` to `var(--color-accent)` under `spinner.base[':where(.astryx-switch:not([data-checked]) *)']`.

@rubyycheung
