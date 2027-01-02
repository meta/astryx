---
'@astryxdesign/core': patch
---

[fix] `Spinner` rings stay in phase after a mounted ring moves in the DOM, as when a list re-sorts. The move restarts the ring's animation, and it now re-pins to the shared timeline origin instead of turning on its own phase.

@r1shabhsharma05
