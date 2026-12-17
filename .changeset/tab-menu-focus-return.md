---
'@astryxdesign/core': patch
---

[fix] `TabMenu`: while its menu is open, a press on another tab in the strip leaves focus on that tab. Before, the closing menu moved focus back to its trigger, away from the tab the person pressed. Escape, choosing an option, and a press on the page that takes no focus still return focus to the trigger, and Tab still moves on from it.

@cixzhang
