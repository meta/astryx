---
'@astryxdesign/core': patch
---

[docs] In the Chinese (`--zh`) and dense (`--dense`) docs, every overlay that translates a doc's props now has an entry for each component and each prop the English doc lists, apart from the standard `ref`, `xstyle`, `className`, `style` and `data-testid` (43 docs, including Stack, PowerSearch's token and editor, MarkdownPluginNodeRenderer and MobileNavToggle); the zh props left in English are translated, ComplexSelector's dense descriptions now print, and dense entries that named no prop are removed. Overlays that translate only usage text are unchanged. (#14745)
@imdreamrunner
