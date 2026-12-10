---
'@astryxdesign/cli': patch
---

[fix] A template’s `components` list (and the `# Components:` line of `--skeleton`) names only Astryx components that `astryx component` opens: chart parts, icons, React’s `Fragment`, local helpers and tags in comments are left out, and a part reads as its family root. (#14738)
@imdreamrunner
