---
'@astryxdesign/richtext': patch
---

[docs] RichTextEditor: the `getEditor()` docs say that an update you run through it that changes the content or a format while focus is elsewhere moves focus into the editor, as it does in Lexical. Pass `{tag: SKIP_DOM_SELECTION_TAG}` to keep focus where it is; `SKIP_SELECTION_FOCUS_TAG` alone is not enough.

@cixzhang
