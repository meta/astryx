---
'@astryxdesign/core': patch
---

[fix] RadioList with nothing picked: in Chromium, Tab into the group lands on the first radio and Shift+Tab on the last, also after an earlier visit left focus on the other end. Script focus and a mouse press on a radio are not moved.

@cixzhang
