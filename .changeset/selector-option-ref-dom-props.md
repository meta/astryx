---
'@astryxdesign/core': patch
---

[feat] SelectorOption: a `ref` now reaches the option row, and so do DOM, data, ARIA, style, class and event props such as `id`, `data-*` and `onPointerDown`. `role`, `tabIndex`, `aria-selected`, `aria-disabled`, `aria-current` and `onClick` are not accepted, because the Selector option row and its listbox own the role, focus, state and press. Item's own `data-density` and `data-align` stay Item's.

@cixzhang
