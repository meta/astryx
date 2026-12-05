---
'@astryxdesign/core': patch
---

[feat] `useCollapsible` hands a separate button its disclosure wiring. It now also returns `triggerProps` (`onClick`, `aria-expanded` and `aria-controls`), `regionProps` (`{id}`) and `setIsOpen`. Spread `triggerProps` on a button elsewhere on the page and `regionProps` on the inline area or the `Drawer` it opens, and a screen reader hears whether that area is open, and `aria-controls` points at it, with no `aria-*` of your own. A caller that controls the state keeps it: `setIsOpen` and the trigger's click only call `onOpenChange`. `Drawer` puts a caller `id` on its root dialog, so the pointer names the open panel.

@cixzhang
