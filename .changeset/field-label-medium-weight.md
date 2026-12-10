---
'@astryxdesign/core': patch
---

[fix] Field labels draw in the medium weight again. A recent release drew them semibold, which with Arial, Helvetica and Liberation Sans meant bold; CheckboxInput and Switch labels, which share the label style, change back too. With a font that has no medium face, such as Arial, a label draws in that font's regular face.

@josephfarina @cixzhang
