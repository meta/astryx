---
'@astryxdesign/core': patch
---

[fix] `useLinkify` no longer links the punctuation that ends a sentence after a URL, and it keeps a closing parenthesis that has its opening one inside the URL, as Markdown does. A URL that really ends in one of `?!.:*_~` now links without that character, and `https://` followed only by such characters stays plain text. Custom patterns are unchanged.

@abhiramshaji-cyber
