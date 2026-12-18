---
'@astryxdesign/core': patch
---

[feat] Selected SideNav and TopNav drawer links use semibold text (600) instead of medium (500). Unselected TopNav bar links, TopNav bar menu triggers, and unselected Segmented Control labels use regular text (400) instead of medium. Selected TopNav bar links and segments keep their semibold weight. Custom navigation items that compose `navItemStyles.selected` also change from medium to semibold. To keep the previous weights, set `fontWeight: 'var(--font-weight-medium)'` on the affected states in your theme.
@rubyycheung
