---
'@astryxdesign/core': patch
---

[fix] A disabled Item whose root is a link (`as` a link component, with `href`) stays in the keyboard tab order. It takes the link role and `aria-disabled`, goes nowhere, and keeps focus when it becomes disabled while focused. A caller's `tabIndex` still decides its place.

@cixzhang
