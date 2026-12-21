---
'@astryxdesign/core': patch
---

[fix] Collapsible: an item that opens or closes beside a moving neighbour, as in a single-open group, keeps its moving edge on the next item from the first moment. Before, an opening item's content could start to show before the next item moved, running up to 4 px into the space above it, and a closing item's content could start to hide before the next item arrived, for up to one frame (each open on a 120 Hz screen, or after a stall).
@cixzhang
