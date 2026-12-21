---
'@astryxdesign/core': patch
---

[fix] FieldLabel: when a label's text wraps onto a second line, its "Optional" or "Required" marker now follows the last word. Before, the marker stood in a column of its own beside the wrapped text, and "∙ Required" could break over two lines, as on a Switch or CheckboxInput in a narrow container. Labels that fit on one line look the same.
@athz
