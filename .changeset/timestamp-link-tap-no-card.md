---
'@astryxdesign/core': patch
---

[fix] Timestamp: a tap on a linked timestamp follows the link and opens no hover card, also when the tap comes before the card has loaded. Before, the card opened over the page as soon as it loaded, because the tap had focused the link. Keyboard or mouse focus on the link still opens the card when it loads.
@cixzhang
