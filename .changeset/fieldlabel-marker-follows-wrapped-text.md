---
'@astryxdesign/core': patch
---

[fix] FieldLabel: when a label's text wraps onto a second line, its "Optional" or "Required" marker now follows the last word. Before, the marker stood in a column of its own beside the wrapped text, and "∙ Required" could break over two lines, as on a Switch, CheckboxInput or text field in a narrow container. Labels that fit on one line look the same, with the marker about 1px closer to the label.
@athz
