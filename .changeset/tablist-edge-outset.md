---
'@astryxdesign/core': patch
---

[feat] TabList: add `edge` with `padded`, `outset` and `bleed`. `edge="outset"` puts the first and last tab label on the content line of the container around the TabList, so a tab bar lines up with the heading above it and the content below it. With the default tab padding, the selected line lands there too. The edge tabs keep their padding, so their hover, press and focus paint reaches into the container padding, while the TabList box and its `hasDivider` divider stay on the content line. Use it for a tab bar that spans its container: beside other content in a row, the edge tabs' paint reaches past the TabList box by up to a tab's padding, so leave that much space. Outside a padded container, in a `layout="fill"` strip and in a toolbar, it places the tabs as before. `edge="bleed"` is the new name of `isFullBleed`, which still works and is deprecated; run `astryx upgrade` to rename it. Under `outset` and `bleed`, an edge tab moves by its own inset, so a theme that sets `paddingInline` on `tab` or `tab-menu` keeps its edge labels on the line. The default, `padded`, is unchanged.
@kentonquatman
