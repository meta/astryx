---
'@astryxdesign/core': patch
---

[fix] On iOS, CommandPalette names the highlighted command, its position and "selected" when it is, on each arrow move, as Selector and MultiSelector do, because iOS VoiceOver does not follow `aria-activedescendant`. In a modal palette the dialog's polite live region now exists from the moment the dialog mounts.

@cixzhang
