---
'@astryxdesign/theme-neutral': patch
'@astryxdesign/cli': patch
---

[feat] Outline the off Switch in Neutral

The off Switch changes from a filled gray track with a surface-colored thumb to a transparent track with a thin contrasting outline and a solid secondary-gray thumb. Disabled and loading off switches share the outline. A disabled switch still dims, and the spinner remains visible on the off thumb. This applies to the installed Neutral theme and its CLI template. The on state and shared field-border colors are unchanged.

To keep the previous look in a theme that extends Neutral, override `switch.base[':not([data-checked])']`: set `--color-background-gray` back to `var(--color-border-emphasized)`, clear `--color-background-surface` with `inherit`, and set `boxShadow` to `none`. To restore the former off spinner color, set `--spinner-color` to `var(--color-accent)` under `spinner.base[':where(.astryx-switch:not([data-checked]) *)']`.

@rubyycheung
