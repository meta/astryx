---
'@astryxdesign/core': patch
---

[fix] Text, Heading, Lightbox: a multi-line clamp (`maxLines` above 1, and the `useTruncation` hook with `maxLines` above 1) whose lines all fit is no longer measured as truncated when a line holds an inline child with block padding (the same above and below, or differing by less than one line), such as a link given a larger target. So `Text` and `Heading` no longer open their truncation tooltip over fully visible text, and a Lightbox caption that fits its two-line band shows no toggle to open it. Text that runs past the clamp is still measured as truncated. Single-line truncation (`maxLines={1}`) is unchanged.
