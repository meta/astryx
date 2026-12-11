---
'@astryxdesign/cli': patch
---

[fix] A template’s `components` list (and the `# Components:` line of `--skeleton`) names Astryx components by the name `astryx component` opens, plus each icon placeholder it renders as a tag, aliased or filled, as the icon that draws it: chart parts, other icons imported straight from a library (unless an icon set's copy imports the same icon for a placeholder the page renders), member tags, React’s `Fragment`, local helpers and tags in comments are left out, and a part with no doc of its own, imported from its family's module, reads as that family's root. (#14738)
@imdreamrunner
