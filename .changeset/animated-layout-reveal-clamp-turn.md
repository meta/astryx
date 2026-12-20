---
'@astryxdesign/core': patch
---

[fix] Collapsible and TreeList: an item that opens or closes beside a moving neighbour, as in a single-open group, keeps its moving edge on the next item from the first moment. Before, its content could start to slide while the next item still stood in place, so a gap of up to 4 px opened under it for up to one frame (each open on a 120 Hz screen, or after a stall).
@cixzhang
