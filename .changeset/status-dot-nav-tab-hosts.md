---
'@astryxdesign/core': patch
---

[fix] StatusDot: a dot with a tooltip inside a SideNavItem row, a SideNavHeading link, a TabList tab, or a TabMenu trigger or item adds no focus stop of its own, and its tooltip text joins that control's accessible name, as it already does inside a Button, a Link, or an Item row.

@cixzhang
