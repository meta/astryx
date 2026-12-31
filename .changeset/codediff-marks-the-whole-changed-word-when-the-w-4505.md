---
'@astryxdesign/core': patch
---

[fix] `CodeDiff` marks the whole changed word when the word has letters outside ASCII, such as `größe` or `заказ`. It marked only parts of the word before.
@rohanmoholkar
