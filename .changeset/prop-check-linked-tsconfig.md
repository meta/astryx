---
'@astryxdesign/cli': patch
---

[fix] `doctor integration components` compares an integration linked into node_modules from a workspace or `npm link` folder outside node_modules from that real folder. Before, it read the package through the link, so a relative `extends` in its `tsconfig.json` could fail (every component listed as not compared because the config "has an error") or pick up another config, such as the app's own, and read the package's types with the wrong options.

@dante01yoon
