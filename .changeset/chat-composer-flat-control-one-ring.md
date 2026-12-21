---
'@astryxdesign/core': patch
---

[fix] ChatComposer with `elevation="none"`: keyboard focus on Send, or on a button or other non-text control in a header, footer or send slot whose focus is not inside a shadow root, now shows only that control's focus ring. The composer's inner ring no longer shows beside it. A click on a control looks as before, and a custom editor keeps its ring.

@cixzhang
