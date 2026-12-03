---
'@astryxdesign/core': patch
---

[fix] Text, Heading: a multi-line clamp (`maxLines` above 1, and the `useTruncation` hook with `maxLines` above 1) whose lines all fit is no longer measured as truncated when a line holds an inline child with block padding (the same above and below, or differing by less than one line), such as a link given a larger target. So `Text` and `Heading` no longer open their truncation tooltip over fully visible text. Text that runs past the clamp is still measured as truncated. Inside an ancestor with a `rotate`, a 3D transform, or a transform that turns, skews or flips the text, the check is unchanged. `Text` and `Heading` with `hasCapsize` and `maxLines` above 1, which show their text unclamped, no longer open a truncation tooltip over it unless a line holds an inline child padded more at the bottom than at the top. `Text` and `Heading` with `maxLines={1}` are unchanged.

@cixzhang
