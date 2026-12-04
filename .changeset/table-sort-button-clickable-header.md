---
'@astryxdesign/core': patch
---

[fix] A sortable Table column's header now holds a separate Sort button beside its label: Core's ghost `IconButton` in a 1.25rem-tall box that fits within the heading's line (20 px at the default text size), like the header's filter trigger, with Button's own hover fill, focus ring, press and touch band; its default glyph draws at 16 px (was 12 px). The header row keeps its height where the heading fits beside the button; in a column too narrow for that, the heading wraps a line sooner, since the button takes more of its room than the old glyph. Button's touch band takes the taps around the button. When a theme hides the sort glyph, the button keeps its size. The button is the header's one sort tab stop (the label and the cell add none), a click on the label sorts as before, and under touch a tap elsewhere in the header cell, padding included, now sorts too; a press on a button, link or form control in the cell does not. A header can now hold its own control, such as a button or link, beside the Sort button: assistive technology can operate it, and a click on it does not sort. The development warning for such a header is gone. The Sort button is named by the column label and describes what its next press does.

@cixzhang
