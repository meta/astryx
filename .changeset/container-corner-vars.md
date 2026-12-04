---
'@astryxdesign/core': patch
'@astryxdesign/cli': patch
---

[fix] A theme radius of different corners reaches a Card's or a Dialog's full-bleed child through the container's own corner variables: the theme pipeline writes each corner of a themed Card or Dialog radius there, and neither component keeps corner variables of its own. A full-bleed Table or a bleeding List still takes each corner as the container draws it. Pointer menu rows (DropdownMenu, its sub-menus and ContextMenu) take one radius again, the menu's radius less its padding, when the theme writes the menu's `borderRadius` as one length; a `borderRadius` of more than one value (even equal ones) draws every row square, and a corner longhand such as `borderStartStartRadius` on its own, with no `borderRadius`, leaves the rows at the default radius, except in a drilled-in sub-menu view with its own header or footer, whose rows keep the default corners. This is how rows drew before 0.7.17. Menus are outside the container corner geometry. The `corners` flag of the authoring type `ComponentThemingDerivedVar` keeps its shape and now names a rounded container host's radius entry, whose corners go to the container's corner variables.

@josephfarina @cixzhang
