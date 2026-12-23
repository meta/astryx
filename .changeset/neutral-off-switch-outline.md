---
'@astryxdesign/theme-neutral': patch
'@astryxdesign/cli': patch
'@astryxdesign/core': patch
---

[feat] Share a stronger control border in Neutral

Neutral's control border changes from `#d4d4d4` / `#525252` to `#848484` / `#777777` in light and dark mode. Unchecked checkboxes, unchecked radios, and the off Switch share that border. The off Switch has a surface-colored interior like an unchecked radio and a solid secondary-color thumb. Disabled off switches still dim, loading off switches still show a spinner, and on switches keep their existing colors.

TextInput and TextArea with a visible placeholder keep the softer emphasized border. Fields without that cue retain the stronger control edge. The installed Neutral theme and its CLI template use the same mapping. Core defaults are unchanged.

To restore the previous shared border in a derived Neutral theme, set `--color-border-control` to `['#d4d4d4', '#525252']`. To also restore the old Switch appearance, replace `components.switch.base[':not([data-checked])']` with `{ '--color-background-gray': 'var(--color-border-emphasized)', boxShadow: 'none' }`; set `--color-background-surface` to `inherit` under `components['switch-thumb'].base[':not([data-checked])']` and set `--spinner-color` to `var(--color-accent)` under `components.spinner.base[':where(.astryx-switch:not([data-checked]) *)']`.

@rubyycheung
