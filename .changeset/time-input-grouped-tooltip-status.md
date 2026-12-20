---
'@astryxdesign/core': patch
---

[fix] TimeInput: inside an InputGroup with `statusVariant="tooltip"`, the field's own status message now describes the typed or native field, so a screen reader reads it with the field, not only once when it appears. A focused, empty field that becomes disabled now drops the format hint at once and shows its placeholder, and one that becomes enabled shows the hint at once.
@cixzhang
