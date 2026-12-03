---
'@astryxdesign/cli': patch
---

[docs] The `useLongPress` example's Actions button now opens a Core `DropdownMenu`, which opens below the button when there is room and above it when only the room above fits. Opening it closes the at-point panel. The example drops the placement code its Actions button used, so the hook wiring is easy to find. Long press and right-click on the card still open the panel at the press point, except on a phone or tablet while the Actions menu is still opening; a long press on the Actions button opens its menu.

@rheatkhs
