---
'@astryxdesign/richtext': patch
---

[feat] New opt-in `RichTextEditorLinkPopoverPlugin`, passed through `RichTextEditor`'s `plugins` prop. With the caret in a link while the editor has focus, it shows a popover under the caret's line (under the link itself inside a table): the address without its web scheme (which opens the link in a new tab), then Open in new tab, Edit, and Remove. Edit, or Cmd/Ctrl+K with the caret in a link, shows the same link form as the toolbar's link popover; an empty address removes the link and keeps its text. With the caret in a link, Alt+F10 (Option+F10 on a Mac) moves focus into the popover, and Escape returns focus to the text with the caret kept; Tab in the text keeps its editor meaning. The popover overlays the document without reflowing it and renders beside the editable text, not inside it. Without the plugin, nothing changes. Only addresses with an `http`, `https`, `mailto`, or `tel` scheme open.

@emilyhorsman @ernestt
