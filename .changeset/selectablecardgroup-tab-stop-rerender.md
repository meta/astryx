---
'@astryxdesign/core': patch
---

[fix] A single-choice `SelectableCardGroup` with nothing chosen stays one Tab stop when it re-renders while a card has focus. In Chromium, each re-render rewrote the radios' `name`, so Tab stopped on the next card instead of leaving the group. The group now takes its other radios out of the Tab order for each Tab press, as `RadioList` already did; `RadioList` shares the same handler.

@cixzhang
