---
'@astryxdesign/cli': patch
---

[fix] Stable commands no longer name the removed experimental theme editor. The root help now points to `docs author-a-theme`. The `theme` help, `docs theme` (its sections keep their names), the agent docs, `init`'s next steps, the `theme eject` and `theme palette generate` results, the theme template, and `theme`'s answer to a word it does not know name only stable commands. `theme build` no longer warns about a theme the editor made, and it answers a missing file that the editor writes as not found. `doctor`'s fix for a theme copy that an earlier editor wrote builds its working theme in `themes/<name>/` into the copy's folder, then the copy's own entry, when that working theme is still there. `doctor`'s fix for a font the app does not load names the install command as its other fixes do. Commands, options and JSON keep the shape of the latest release. Folders the editor made keep their protection: `theme eject` refuses such a folder as its target (a subfolder of one is written, with a warning), `theme template --overwrite` does not replace its files, and `theme build` warns when `--out` puts another source's outputs there.

@josephfarina
