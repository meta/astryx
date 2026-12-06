---
'@astryxdesign/core': patch
---

[chore] A toast row reads whether its exit started a collapse in its own ref callback instead of an Effect. A toast dismissed before its entrance began still leaves the stack at once; nothing changes for people.

@cixzhang
