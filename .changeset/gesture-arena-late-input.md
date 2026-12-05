---
'@astryxdesign/core': patch
---

[fix] Behind a blocked page, while a finger or pen is the latest contact, a deadline waits up to 50 ms at a time for input stamped before it, once its timer runs more than a frame late or that input reaches the page late. When a coalesced move reaches the page before a pending deadline runs, its samples stamped before the deadline run first, for every pointer, so a hold that the pointer had left before its deadline no longer begins. A late deadline lets input still queued run first. While the latest contact is a finger or a pen, it waits 50 ms when its timer runs more than 17 ms late, even with nothing queued. Each finger's or pen's input from before it that reaches the page more than 33 ms late keeps it waiting 50 ms more. While the latest contact is a mouse or a trackpad, no deadline waits 50 ms. A List reorder hold or a Pager's catch whose finger's drift or lift reaches the page during that wait now ends as it should.

@vjeux
