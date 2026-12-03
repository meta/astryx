---
'@astryxdesign/core': patch
---

[fix] With Reduce Motion on a phone, Lab's RefreshControl cross-fades a list of up to 1,500 elements when a pull is released or a refresh ends, instead of dipping it through blank: the list area shows the old rows, the new rows or both on every frame. Rows that scroll into view fade in, and a longer list keeps the dip. The cross-fade comes from a new export of `internal/touch`; apps import nothing new.

@vjeux
