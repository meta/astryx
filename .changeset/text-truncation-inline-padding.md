---
'@astryxdesign/core': patch
---

[fix] Text, Heading: in an untransformed frame (no ancestor with a `transform`, `rotate`, `scale`, `translate` or motion path), a multi-line clamp (`maxLines` above 1, and the `useTruncation` hook with `maxLines` above 1) whose lines all fit is no longer measured as truncated when a line holds an inline child with block padding (the same above and below, or differing by less than one line), such as a link given a larger target. So in that frame `Text` and `Heading` no longer open their truncation tooltip over that fully visible text. Text that runs past the clamp is measured as truncated as before, except in the known limits the `Text` record lists. Under a transform the check may keep the old answer, and a turn it cannot detect (an `offset-rotate`, or a turn inside a closed shadow root) may hide the tooltip of clipped text, as the known limits in the `Text` record say. In an untransformed frame, `Text` and `Heading` with `hasCapsize` and `maxLines` above 1, which show their text unclamped, no longer open a truncation tooltip over it unless a line holds an inline child padded more at the bottom than at the top. `Text` and `Heading` with `maxLines={1}` are unchanged. Lightbox's caption toggle and Lab's `LineClamp` measure through the same hook, so they get the same change.

@cixzhang
