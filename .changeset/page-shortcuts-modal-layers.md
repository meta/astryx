---
'@astryxdesign/core': patch
---

[fix] A keyboard shortcut an app registers with `useHotkeys`, such as `mod+k` for a command palette, no longer fires behind an open modal layer: a Dialog, a Drawer or BottomSheet with a scrim, a Lightbox or MobileNav, or a menu or popover shown as a bottom sheet. People pressing it while a dialog is open stay in the dialog instead of opening something they cannot reach. Shortcuts registered inside the topmost modal layer still fire. Menus and popovers in their anchored presentation, tooltips and hover cards don't hold page shortcuts, so nothing changes for them. Apps that passed `isDisabled: isModalOpen` to get this can drop it.

@cixzhang
