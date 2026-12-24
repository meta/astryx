---
'@astryxdesign/core': patch
---

[fix] `SegmentedControl` answers ArrowDown and ArrowUp, as the WAI-ARIA radio group pattern does: ArrowDown moves to the next enabled segment and ArrowUp to the previous, in document order, selecting it and wrapping at the ends, and its keyboard hint names all four arrows outside a `Toolbar`. Before, both keys did nothing, though each segment is announced as a radio button. ArrowLeft and ArrowRight are unchanged and still follow the visual direction. Inside a vertical `Toolbar`, ArrowDown and ArrowUp still move between the toolbar's controls.

@ricardoyang00
