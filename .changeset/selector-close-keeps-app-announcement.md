---
'@astryxdesign/core': patch
---

[fix] Selector: a message that an app announces with `useAnnounce` from `onChange` is no longer lost when the list closes. Closing the list clears the shared live region only when the list put a status of its own there, such as a result count.
@xkjr
