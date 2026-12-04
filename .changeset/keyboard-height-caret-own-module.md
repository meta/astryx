---
'@astryxdesign/core': patch
---

[perf] The keyboard height reads the caret position from a module of its own, not from the selection lock. On a page whose lazily loaded code also uses the selection lock, as a page with a DropdownMenu or a Table does, the bundler then leaves the lock out of the page's first load, and first-load JavaScript drops by about 1.6 to 1.8 KB gzip, with esbuild and with Rolldown. This holds only where no other control on the page uses the selection lock at once. Beside a control that does, such as CheckboxInput, NumberInput or Slider, the lock stays in the first load, and the page changes by under 200 bytes. Other pages that load the keyboard height, such as a TextInput, ChatLayout or BottomSheet page, change by under 50 bytes minified. The keyboard height reads the same caret as before.

@vjeux
