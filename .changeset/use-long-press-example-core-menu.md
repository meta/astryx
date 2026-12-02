---
'@astryxdesign/cli': patch
---

[docs] The `useLongPress` example's Actions button now opens a Core `DropdownMenu`, which places itself below the button on a narrow card. The example drops its own placement code, so the hook wiring is easy to find. Long press and right-click still open the panel at the press point.

Thanks to @rheatkhs for the narrow-card behavior this keeps.
