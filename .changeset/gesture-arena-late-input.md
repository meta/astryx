---
'@astryxdesign/core': patch
---

[fix] Behind a blocked page, a gesture deadline now waits for a finger's or pen's input stamped before it, and for every pointer, a coalesced move's samples stamped before a deadline run before it. A late deadline lets input still queued run first. While the latest contact is a finger or a pen, it waits 50 ms when its timer runs more than 17 ms late, even with nothing queued. Each finger's or pen's input from before it that reaches the page more than 33 ms late keeps it waiting 50 ms more. While the latest contact is a mouse or a trackpad, no deadline waits 50 ms. For every pointer, a mouse included, a deadline that falls among a coalesced move's samples runs between them, so a hold that the pointer had already left no longer begins. A List reorder hold or a Pager's catch whose finger's drift or lift reaches the page during that wait now ends as it should.

@vjeux
