---
'@astryxdesign/core': patch
---

[fix] ChatComposerInput no longer sends the draft on the auto-repeat of a held Enter. Holding Enter a moment too long while picking a mention or command from the trigger menu picked the row and then sent the unfinished message. A new press of Enter still sends.

@dante01yoon
