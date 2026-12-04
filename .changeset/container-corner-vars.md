---
'@astryxdesign/core': patch
'@astryxdesign/cli': patch
---

[fix] A theme radius of different corners reaches a Card's or a Dialog's full-bleed child through the container's own corner variables: the theme pipeline writes each corner of a themed Card or Dialog radius there, and neither component keeps corner variables of its own. A full-bleed Table or a bleeding List still takes each corner as the container draws it. Pointer menu rows (DropdownMenu, its sub-menus and ContextMenu) keep their own corners again; menus are outside the container corner geometry. The authoring type `ComponentThemingDerivedVar` loses its `corners` flag: a `borderRadius` entry with `expand: 'container'` writes the corners instead.

@josephfarina @cixzhang
