---
'@astryxdesign/cli': patch
---

[fix] `astryx theme add <slug> --no-fonts` records an intentional system-font fallback, leaves that theme's font stylesheet out of the generated module, and lets `astryx doctor` report the choice as passing. Later theme commands preserve the recorded choice; `theme remove <slug>` and then `theme add <slug>` load the fonts again (with `--package` when the theme comes from a package and another package or a local theme uses the same name; for the default theme beside others, `theme use` another theme first and `theme use <slug>` at the end). `--no-fonts` takes only a theme's name: with a shared theme (a folder, archive or URL), `--list`, or no name, it is refused, and a shared theme added under that name loads its fonts. A theme package whose module statically imports a stylesheet that loads its fonts refuses `--no-fonts` and names the package, and `astryx doctor` fails a recorded fallback whose theme module has come to import such a stylesheet. A CLI older than this one refuses a theme module that records the choice.

@bezabyte
