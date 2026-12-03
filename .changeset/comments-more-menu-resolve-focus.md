---
'@astryxdesign/lab': patch
---

[fix] In a narrow comment, Mark as resolved and Reopen keep focus off the page. When the focused button is replaced by an action the header has no room for, focus moves to the comment's more menu button, and the menu stays closed. When one picked from the more menu is replaced by a header button, that button takes focus; if the menu still holds other actions, focus returns to the more menu button.
