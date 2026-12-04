---
'@astryxdesign/core': patch
---

[feat] PowerSearch: a `custom` operator's `Editor` now receives an optional `onSave(value)` beside `onChange`. Call it from your editor's own Enter or commit action to set the value and save the filter in one step, as Enter does in the built-in text, number and time editors; a call from the editor's own Enter keydown handler handles that Enter, so the filter saves once, and a `null` value saves nothing. Commit on the Enter keydown, not on keypress. An editor that commits later (on keyup, or after an async step) should prevent the Enter keydown's default in a keydown handler on its own elements, because a document or window listener that bubbles runs after the popover's Enter handler. Otherwise, when a value is already staged and the Enter is not on a button, the popover's Enter saves it and closes the editor, so a keyup commit never runs, and a commit after an async step saves again, or in a nested filter's row is lost. In a nested filter's row it sets the row's value, and the editor's Apply saves it; in the sheet presentation it stages the value, and the value step's confirm action applies it. Editors that do not call it work as before.

@cixzhang
