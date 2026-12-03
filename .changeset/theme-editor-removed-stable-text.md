---
'@astryxdesign/cli': patch
---

[fix] Stable commands no longer point to the removed experimental theme editor's commands; only the protections for folders an earlier editor made still name it. The root help now points to `docs author-a-theme`. The `theme` help, `docs theme` (its sections keep their names), the agent docs, `init`'s next steps, the `theme eject` and `theme palette generate` results, the theme template, and `theme`'s answer to a word it does not know name only stable commands. `theme build` no longer warns about a theme the editor made, and it answers a missing file that the editor writes as not found. When the working theme of a theme copy that an earlier editor wrote is still in `themes/<name>/`, `doctor`'s fix for the copy builds that working theme into the copy's folder, then the copy's own entry; for a copy with one color mode, it first asks the working theme to declare that mode when it does not, and names the mode when the copy's files say it. Stable commands, their options and JSON keep the shape of the latest release. Folders the editor made keep their protection: `theme eject` refuses such a folder as its target (a subfolder of one is written, with a warning), `theme template --overwrite` does not replace its files, and `theme build` warns when `--out` puts the outputs of a source outside that folder there.

@josephfarina
