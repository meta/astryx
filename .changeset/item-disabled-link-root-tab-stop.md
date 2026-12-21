---
'@astryxdesign/core': patch
---

[fix] A disabled Item whose root is a link that renders a plain anchor (`as` a link component, with `href`) stays in the keyboard tab order. It takes `aria-disabled`, and the link role when the caller gives no role of its own; it goes nowhere, and keeps focus when it becomes disabled while focused. A caller's `tabIndex` still decides its place.

@cixzhang
