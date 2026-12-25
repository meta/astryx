---
'@astryxdesign/core': patch
'@astryxdesign/cli': patch
'@astryxdesign/theme-neutral': patch
---

[feat] Adds `--opacity-data-dimmed`, the opacity at which a chart series recedes while a reader highlights another series. Its Core value is `0.4`. It is a member of the data group, so `dataVars` carries it, a theme can set it through `tokens`, and `astryx docs tokens` lists it. The data group now has 57 variables: 56 colors and this opacity.

Upgrade: `DataTokenName` now includes `--opacity-data-dimmed`. A theme that types a value as `Record<DataTokenName, …>` must set the new token or exclude it, for example with ``Extract<DataTokenName, `--color-data-${string}`>`` for a chart palette. Neutral's chart palette, and the copy `astryx theme eject neutral` writes, now use that type. Code that reads every `dataTokenDefaults` entry as a chart color now also gets this opacity; keep to the `--color-data-` names.

@marie-lucas
