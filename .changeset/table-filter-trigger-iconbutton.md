---
'@astryxdesign/core': patch
---

[fix] Table: the column filter trigger in a header cell is now Core's ghost `IconButton` in a 1.25rem-tall box that fits within the heading's line (20 px at the default text size), so it takes Button's own hover fill, focus ring, press and touch band instead of a hand-styled button, and its funnel glyph draws at 16 px at the default text size (was 12 px). Under a mouse the header row keeps its height where the heading fits beside the trigger; in a column too narrow for that, the heading wraps a line sooner (or, under `textOverflow="truncate"`, is cut sooner), since the trigger takes more of its room (at the default text size, 8 px more where icon-only buttons are square and 20 px more under butter, which pads them inline), and the row grows when that heading is its tallest. Under touch the trigger no longer grows to a 44 px box, so a filter-only header row that the 44 px box made taller is shorter than before, and Button's touch band takes the taps around it. Its name, popover and accent color when a filter is set are unchanged.

@cixzhang
