---
'@astryxdesign/core': patch
---

[fix] `ChatComposerInput`: text that reaches the composer without an input event, such as an assistive technology setting the field's value, now hides the placeholder and calls `onChange`, as typed text does, so the message can be sent.

@cixzhang

Reported by @ElonPark
