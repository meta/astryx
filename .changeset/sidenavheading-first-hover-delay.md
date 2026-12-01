---
'@astryxdesign/core': patch
---

[fix] `SideNavHeading`'s menu waits the menu hover delay (150 ms, as `TopNavMenu` does) before a mouse or pen hover opens it, so a pointer passing over the heading no longer pops the menu open. A click, a tap and the keyboard still open it at once. Moving from another open menu in the same navigation also waits the delay for now.

@cixzhang
