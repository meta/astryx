---
'@astryxdesign/core': patch
---

[fix] `CodeDiff` marks a changed word that has letters outside ASCII, such as `größe` or `заказ`, as one whole word, as it marks an ASCII word. It marked only parts of the word before. Punctuation inside a word still splits it. A short line whose changed word is longer than the rest of the line now gets only its row tint, as such an ASCII line already does. Chinese, Japanese, Thai, Lao, Khmer and Burmese text has no spaces between words, so CodeDiff still marks only the changed characters there. In other scripts written without spaces, such as Javanese, Balinese and Yi, CodeDiff now marks a whole run between spaces as one word.
@rohanmoholkar
