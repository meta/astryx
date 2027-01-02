---
'@astryxdesign/core': patch
---

[fix] On a touch device, a `TextInput`, `TextArea` or `NumberInput` that gains focus now scrolls in below the `scroll-padding-top` of the scroller that reveals it (the root element's for the page), so a sticky header that padding makes room for no longer hides it where the field fits above the keyboard. A field in a scroll area whose top sits under the page's header, and a `scroll-padding-top` written as a `calc()` with a percentage, still end behind the header.
@danielgruber
