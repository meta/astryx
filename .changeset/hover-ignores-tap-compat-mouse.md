---
'@astryxdesign/core': patch
---

[fix] On a device whose pointers cannot hover, a tap no longer opens a HoverCard or Tooltip whose trigger the tap leaves under the finger, such as a hint that a sheet opens beneath it, and HoverCard and Tooltip count the focus that tap gives that trigger as touch. On a device that also has a mouse, a trackpad or a stylus that hovers, the same holds when the page already listens for pointer events before the tap. A mouse or pen still hovers, also right after a tap, and focus that script moves to a trigger still opens it once the tap's click has run, or a second after a tap that sends none.

@cixzhang
