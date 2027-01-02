---
'@astryxdesign/core': patch
---

[fix] The "New messages" button of `ChatLayout` now goes away when the reader scrolls back to the newest message. Before, it stayed over the last message until it was clicked. `useChatNewMessages` clears `hasNewMessages` when `isLocked` becomes true again. Reported by @fdehau.
@kunal-shetty
