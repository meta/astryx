---
'@astryxdesign/core': patch
---

[fix] `PowerSearchToken`'s action and remove buttons are now named by all the text the token shows, its value included ("Status: is Open", "Remove Status: is Open"), so a screen reader tells two filters on one field apart. In a locale whose token message puts the value first, the token shows that full text in one weight, as PowerSearch's own token does. Its JSDoc and docs now say what each prop does and how it differs from PowerSearch's own token.

@cixzhang
