---
'@astryxdesign/theme-neutral': patch
'@astryxdesign/cli': patch
---

[feat] Neutral uses softer control outlines and selection fills. The shared control border changes from `#848484` to `#D4D4D4` in light mode and from `#777777` to `#525252` in dark mode. Unchecked checkboxes and radio buttons keep their `#848484` / `#777777` edge, because the edge is their only cue. A field with a success, warning or error status draws its focus ring in `#848484` / `#777777`, because its status border does not change on focus. The muted accent changes from `#D4D4D4` to translucent black (`#0000000E`) in light mode and from `#474747` to translucent white (`#FFFFFF0C`) in dark mode. The tint blends with the background: it looks like `#F1F1F1` on white and `#262626` on the dark page background (`#1B1B1B`). To keep the earlier look in a custom theme, extend `neutralTheme` and set `--color-border-control` to `#848484` in light mode and `#777777` in dark mode, and `--color-accent-muted` to `#D4D4D4` in light mode and `#474747` in dark mode.
@rubyycheung
