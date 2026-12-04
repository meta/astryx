---
'@astryxdesign/core': patch
---

[fix] A sortable Table column's header now holds a separate Sort button beside its label: Core's ghost `IconButton` in a 20 px box like the header's filter trigger, with Button's own hover fill, focus ring, press and touch band; its default glyph draws at 16 px (was 12 px). Under a mouse the header row keeps its height; under touch the Sort control no longer grows, so the header row is shorter than before, and Button's touch band takes the taps around it. When a theme hides the sort glyph, the button keeps its size. The button is the header's one sort tab stop (the label and the cell add none), and a click elsewhere in the header cell, padding included, now sorts; a click on another control in the cell does not. A header can now hold its own control, such as a button or link, beside the Sort button: assistive technology can operate it, and a click on it does not sort. The development warning for such a header is gone. The Sort button is named by the column label and describes what its next press does.

@cixzhang
