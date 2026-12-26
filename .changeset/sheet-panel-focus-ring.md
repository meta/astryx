---
'@astryxdesign/core': patch
---

[fix] BottomSheet: a sheet opened from the keyboard now shows the focus ring on its panel when the panel holds focus, so keyboard users can see where focus is. A tap-opened sheet still shows no ring, and a panel whose list has an active option leaves the ring to that option. This covers every sheet whose panel takes focus, such as a searchable Selector or MultiSelector, Tokenizer, PowerSearch, DateInput and Dialog's bottom sheet.
