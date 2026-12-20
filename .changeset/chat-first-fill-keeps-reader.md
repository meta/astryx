---
'@astryxdesign/core': patch
---

[fix] ChatLayout and useChatStreamScroll keep a reader who scrolls away just after the transcript opens where they are. The opening frame no longer moves them back to the newest message.

@cixzhang
