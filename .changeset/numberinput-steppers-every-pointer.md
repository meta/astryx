---
'@astryxdesign/core': patch
---

[fix] NumberInput's steppers (`hasNumberSteppers`) now show under every pointer, a finger included, instead of hiding on touch screens. A tap steps and commits as a click does, and under a finger each stepper's touch target grows toward 44 px where no neighboring control's target is nearer; the steppers' look is unchanged.

@cixzhang
