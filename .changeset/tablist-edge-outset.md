---
'@astryxdesign/core': patch
---

[feat] TabList: add `edge` with `padded`, `outset` and `bleed`. `edge="outset"` puts the first and last tab label on the content line of the container around the TabList, so a tab bar lines up with the heading above it and the content below it. With the default tab padding, the selected line lands there too. The edge tabs keep their padding, so their hover, press and focus paint reaches into the container padding, while the TabList box and its `hasDivider` divider stay on the content line. Outside a padded container, in a `layout="fill"` strip and in a toolbar, it places the tabs as before. `edge="bleed"` is the new name of `isFullBleed`, which still works and is deprecated. Under `outset` and `bleed`, an edge tab moves by its own inset, so a theme that sets `paddingInline` on `tab` or `tab-menu` keeps its edge labels on the line. The default, `padded`, is unchanged.
@kentonquatman
