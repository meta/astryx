---
'@astryxdesign/core': patch
---

[chore] Option lists such as `Selector` and `Typeahead` share Core's input listeners while a keyboard move holds the highlight; a page handler that calls `stopPropagation()` on a pointer move or press on the window, or `stopImmediatePropagation()` on the document, no longer keeps the highlight held
@abhiramshaji-cyber
