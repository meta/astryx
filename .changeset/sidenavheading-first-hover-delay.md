---
'@astryxdesign/core': patch
---

[fix] `SideNavHeading`'s menu waits the menu hover delay (150 ms, as `TopNavMenu` does) before a mouse or pen hover opens it, so a pointer passing over the heading no longer pops the menu open. A click, a tap and the keyboard still open it at once. Moving from another open menu in the same navigation also waits the delay for now. In the expanded rail, a click on the open panel's heading within 500 ms of a hover-open now keeps the menu open, and a later click closes it for good: before, the pointer resting on the heading reopened it. `TopNavHeading`'s open panel heading button works the same way: within 500 ms of a hover-open a click keeps the menu open, and a later click closes it for good.

@cixzhang
