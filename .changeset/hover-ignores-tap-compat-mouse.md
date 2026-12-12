---
'@astryxdesign/core': patch
---

[fix] On a device whose pointers cannot hover, a finger tap no longer opens a HoverCard or Tooltip whose trigger the tap leaves under the finger, such as a hint that a sheet opens beneath it, and HoverCard and Tooltip count the focus that tap gives that trigger as touch. On a device that also has a mouse, a trackpad or a stylus that hovers, the same holds for a finger tap when the page already has a mounted HoverCard or Tooltip, or a pressable Core control. A mouse or pen still hovers, also right after a tap, and focus that script moves to a HoverCard trigger, or to a Tooltip on a text field, still opens it once the tap's click has run, or a second after a tap that sends none.

@cixzhang
