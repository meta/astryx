---
'@astryxdesign/core': patch
---

[fix] DropdownMenu: a menu that opens while a mouse press is down takes that press, as a press on its trigger does, when no other layer claimed it and it is the last input Core read. This covers a controlled menu its parent opens during the press, a menu that mounts open under the press, and a show that waits for another popover operation. Releasing over a row picks that row, and a quick release outside leaves the menu open. Before, the row did nothing, and after a show that waited, a quick release outside closed the menu. A press is not taken if it began before any Core component on the page read input, if a key went down during it, or if another layer claimed it.
@vjeux
