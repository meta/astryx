---
'@astryxdesign/core': patch
---

[fix] On a device whose pointers cannot hover, a finger tap no longer opens a HoverCard or Tooltip whose trigger the tap leaves under the finger, such as a hint that a sheet opens beneath it, and HoverCard and Tooltip count the focus that tap gives that trigger as touch. On a device that also has a mouse, a trackpad or a stylus that hovers, the same holds for a finger tap where the same document already has a mounted HoverCard or Tooltip, or a pressable Core control in the top-level document. A mouse or pen still hovers, also right after a tap, and the tap's arrival stops counting once its click has run, or after a second when the tap sends no click or came in a frame whose first hover trigger it adds; a new press or key ends it sooner.

@cixzhang
