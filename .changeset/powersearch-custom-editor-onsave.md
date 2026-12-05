---
'@astryxdesign/core': patch
---

[feat] PowerSearch: a `custom` operator's `Editor` now receives an optional `onSave(value)` beside `onChange`. In a top-level filter in the popover, a call sets the value and saves the filter in one step, and a call with a value from a keydown handler on your editor's own elements makes the popover skip its own Enter save, so the filter saves once; a `null` value saves nothing. Skip an Enter that confirms an IME composition, and to commit later (on keyup, or after an async step), prevent the Enter keydown's default in a keydown handler on your own elements. In a nested filter's row in the popover, a call with a value sets the row's value, and the nested editor's Apply saves it; in the sheet's built-in value step it stages the value, and the step's confirm action applies it. Editors that do not call it work as before.

@cixzhang
