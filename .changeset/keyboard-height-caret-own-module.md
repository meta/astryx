---
'@astryxdesign/core': patch
---

[perf] The keyboard height reads the caret position from a module of its own, not from the selection lock. A page that loads the keyboard height, as a DropdownMenu or a Table does, no longer loads the selection lock with it. First-load JavaScript drops by about 1.6 KB gzip on such a page, with esbuild and with Rolldown. A text-only page built with esbuild drops by about 1.7 KB. A page that loads the selection lock for another of its uses loads up to 80 bytes more. The keyboard height reads the same caret as before.

@vjeux
