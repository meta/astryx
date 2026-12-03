---
'@astryxdesign/core': patch
---

[fix] ListInput's English empty state adds no plural ending or article to the noun. Its title is "No {itemName} added yet", not "No {itemName}s yet", and its text is "Each {itemName} you add appears here.", not "Add a {itemName} to get started.": with "email address", which a bare "s" mispluralizes, it read "No email addresss yet" and "Add a email address". Both messages keep their `{itemName}` placeholder. The Afrikaans, Dutch, and Turkish translations of the text keep a fixed article until they are retranslated.

@ernestt
