---
'@astryxdesign/cli': patch
---

[fix] `astryx theme add <slug> --no-fonts` records an intentional system-font fallback, leaves that theme's font stylesheet out of the generated module, and lets `astryx doctor` report the choice as passing. Later theme commands preserve the recorded choice; `theme remove <slug>` and then `theme add <slug>` load the fonts again. A theme package whose module imports its own fonts refuses `--no-fonts` and names the package. A CLI older than this one refuses a theme module that records the choice.

@bezabyte
