---
'@astryxdesign/cli': patch
---

[experimental] `astryx experimental theme` is removed: the theme editor (`editor new`, `set`, `show`, `undo` and `how`), its previews (`preview add`, `app`, `list` and `remove`), and the group's copies of the theme commands (`add`, `remove`, `use`, `list`, `eject`, `compile`, `template` and `targets`). `@astryxdesign/cli/api/experimental` no longer exports the `themeEdit*` functions and their types; `render` stays. The experimental error codes that only the editor used stay in the error-code set, and no command uses them now. `astryx theme` and the other stable commands keep the commands, options and JSON of the latest release; their help, docs, results and the theme template no longer point to the editor. `doctor`'s fix for a copy the editor wrote rebuilds it from its working theme in `themes/<name>/`. Folders the editor made keep their protection: `theme eject` does not write into one, `theme template --overwrite` does not replace its files, and `theme build` warns when it writes there.

@josephfarina
