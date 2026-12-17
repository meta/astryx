---
'@astryxdesign/core': patch
---

[feat] SideNav, TopNav, and Segmented Control use regular text when unselected and semibold text when selected. Selected SideNav and TopNav drawer labels change from medium to semibold; unselected TopNav bar and Segmented Control labels change from medium to regular. Selected SideNav and TopNav also use the same muted accent fill as selected list rows, replacing the neutral tint. The exported `navItemStyles.selected` style changes with them: font weight from medium to semibold, and the fill to the muted accent, so custom nav items that compose it change too. To keep the old appearance, set the previous weights and `backgroundColor: 'var(--color-neutral)'` on the relevant item states in your theme.
@rubyycheung
