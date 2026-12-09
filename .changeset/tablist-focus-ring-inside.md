---
'@astryxdesign/core': patch
---

[fix] TabList: every tab's and TabMenu trigger's keyboard focus ring now draws inside the tab. A Card or other container that clips at its padding edge no longer cuts the first or last tab's ring, and every tab's ring looks the same wherever the tab sits. The ring keeps 1 px clear of the selected indicator. A theme's `--focus-outline-offset` no longer moves a tab's or TabMenu trigger's ring; its `--focus-outline-width`, color and style still apply.

@cixzhang
