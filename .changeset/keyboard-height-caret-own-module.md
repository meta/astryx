---
'@astryxdesign/core': patch
---

[perf] The keyboard height reads the caret position from a module of its own, not from the selection lock. On a page whose lazily loaded code also uses the selection lock, as a page with a DropdownMenu or a Table does, the bundler no longer puts the whole lock in the page's first load: first-load JavaScript drops by about 1.6 to 1.8 KB gzip there, with esbuild and with Rolldown. Other pages that load the keyboard height, such as a TextInput, ChatLayout or BottomSheet page, change by under 50 bytes minified. A page that uses the selection lock itself loads up to 80 bytes more. The keyboard height reads the same caret as before.

@vjeux
