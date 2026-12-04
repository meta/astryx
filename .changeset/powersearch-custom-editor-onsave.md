---
'@astryxdesign/core': patch
---

[feat] PowerSearch: a `custom` operator's `Editor` now receives an optional `onSave(value)` beside `onChange`. Call it from your editor's own Enter or commit action to set the value and save the filter in one step, as Enter does in the built-in value editors; a call during a key event handles that key's Enter, so the filter saves once, and a `null` value saves nothing. An editor that commits after its key event returns should prevent that key's default. In a nested filter's row it sets the row's value, and the editor's Save applies it; in the sheet presentation it stages the value, and the value step's confirm action applies it. Editors that do not call it work as before.

@cixzhang
