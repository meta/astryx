---
'@astryxdesign/core': patch
---

[fix] A modal Dialog in a same-origin frame no longer takes focus from the page that holds the frame when it closes. A person can focus a field on that page while the dialog is open, because a modal dialog makes only its own document inert. Before, the close moved focus back into the frame; now the field keeps it, as it already does for Drawer.

@cixzhang
