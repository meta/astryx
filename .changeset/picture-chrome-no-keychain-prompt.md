---
'@astryxdesign/cli': patch
---

[fix] When `astryx experimental export --pictures` takes its pictures with an installed Google Chrome or Chromium, the browser no longer asks the macOS keychain or the Linux password store for access. Before, each browser start could open a keychain dialog.

@dante01yoon
