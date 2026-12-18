---
'@astryxdesign/cli': patch
---

[fix] `astryx build "<idea>" --type hook`, `--type doc` or `--type theme` now points at that kind's listing (`hook --list`, `docs`, `theme list`) when the kit comes back thin, as `astryx search --type` does, instead of `component --list` and `template --list`. This covers the JSON `hint.commands`, the FEW MATCHES section, and the "Try a broader term, or browse" line, which now names the hint's first command. Without `--type`, or with `--type component` or `--type template`, the output is unchanged.

@dante01yoon
