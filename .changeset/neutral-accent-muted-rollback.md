---
'@astryxdesign/theme-neutral': patch
'@astryxdesign/cli': patch
---

[feat] Neutral uses softer control outlines and selection fills. The shared control border changes from `#848484` to `#D4D4D4` in light mode and from `#777777` to `#525252` in dark mode. Unchecked checkbox and radio outlines retain their earlier contrast. The muted accent changes from `#D4D4D4` to `#F1F1F1` in light mode and from `#474747` to `#262626` in dark mode. To keep the earlier look in a custom theme, extend `neutralTheme` and set `--color-border-control` to `#848484` in light mode and `#777777` in dark mode, and `--color-accent-muted` to `#D4D4D4` in light mode and `#474747` in dark mode.
@rubyycheung
