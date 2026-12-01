---
'@astryxdesign/core': patch
---

[fix] A touch gesture's deadline now runs after the input stamped before it. Behind a blocked page, a late deadline lets input still queued run first. While the latest contact is a finger or a pen, it waits 50 ms when its timer runs more than 17 ms late, even with nothing queued. Each finger's or pen's input from before it that comes late starts or extends that wait. While the latest contact is a mouse or a trackpad, no deadline waits 50 ms. A deadline that falls among a coalesced move's samples runs between them. A List reorder hold or a Pager's catch whose finger drifted or lifted in time now ends as it should.

@vjeux
