---
'@astryxdesign/core': patch
---

[feat] Selected SideNav and TopNav drawer links use semibold text (600) instead of medium (500). Unselected TopNav bar links, TopNav bar menu triggers, and unselected Segmented Control labels use regular text (400) instead of medium. Selected TopNav bar links and segments keep their semibold weight. Custom navigation items that compose `navItemStyles.selected` also change from medium to semibold. To keep the previous weights, set `xstyle` with the earlier `fontWeight` on each TopNav and Segmented Control item. For SideNav, set the earlier `fontWeight` on the `side-nav-item` target's selected state in your theme.
@rubyycheung
