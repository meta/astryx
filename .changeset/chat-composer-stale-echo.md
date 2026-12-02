---
'@astryxdesign/core': patch
---

[fix] `ChatComposerInput` keeps what the user typed when a controlled parent commits each `onChange` value in order, but late: the draft and caret stay, typed text that matches a trigger's `deserialize` is not turned into a token, and a message typed right after a send is not cleared. A parent that ignores `onChange` and later sets a value the input already emitted no longer replaces the draft; to move the field, set a value the input has not sent.

@cixzhang
@AKnassa
