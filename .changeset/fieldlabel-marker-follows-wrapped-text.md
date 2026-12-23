---
'@astryxdesign/core': patch
---

[fix] FieldLabel: when a label's text wraps onto a second line, its "Optional" or "Required" marker now follows the last word, or starts the next line when it doesn't fit, and never splits. Before, the marker stood in a column of its own beside the wrapped text, and "∙ Required" could break over two lines, as on a Switch, CheckboxInput or text field in a narrow container. Labels that fit on one line look exactly as before.

@athz
