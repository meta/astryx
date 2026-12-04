---
'@astryxdesign/core': patch
---

[fix] A sortable Table column's header now holds a separate Sort button beside its label: Core's ghost `IconButton`, sized to 20 px like the header's filter trigger, so the header row keeps its height. When a theme hides the sort glyph, the button keeps its size. The button is the header's one sort tab stop (the label and the cell add none), and the click target is now the whole header cell, padding included. A header can now hold its own control, such as a button or link, beside the Sort button: assistive technology can operate it, and a click on it does not sort. The development warning for such a header is gone. The Sort button is named by the column label and describes what its next press does.

@cixzhang
