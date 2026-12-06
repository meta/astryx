---
'@astryxdesign/core': patch
---

[chore] useKeyboardHint's note on the Effect that closes the hint when its widget becomes disabled now gives the two reasons it must be an Effect that the note left out: the widget becomes disabled through a prop, with no event the hook receives, and CSS cannot close a native popover. Nothing changes for people.

@korkt-kim
@cixzhang
