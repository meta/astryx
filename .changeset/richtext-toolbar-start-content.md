---
'@astryxdesign/richtext': patch
---

[feat] RichTextEditorToolbar: a new `startContent` prop renders items at the start of the toolbar, before the undo and redo controls and a divider, as the counterpart to `endContent`. The items render inside the `role="toolbar"` element, so they join its roving tab stop and the arrow keys reach them with every other control; the same control placed beside the toolbar is a second Tab stop. A toolbar that passes no `startContent` renders exactly as before, with no extra divider. Verify: pass `startContent={<MyButton />}`, then press Tab once to enter the toolbar and the arrow keys to reach the control.

@potatowagon
