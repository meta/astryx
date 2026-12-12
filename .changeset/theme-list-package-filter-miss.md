---
'@astryxdesign/cli': patch
---

[fix] `astryx theme list --package <package>` and `astryx theme add --list --package <package>` no longer say "No themes are available in this project." when the filter matches no theme. The text says no themes match the `--package` value and names the list command to run without the filter. The JSON stays `data: []` and the exit code stays 0.

@dante01yoon
