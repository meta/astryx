---
'@astryxdesign/richtext': patch
---

[fix] RichTextEditorLinkPopoverPlugin: Enter or Space on the popover's Edit button opens the link form with focus in its address field, as a click on Edit and Cmd/Ctrl+K do. Before, the key press closed the popover and focus left the editor.

@cixzhang
