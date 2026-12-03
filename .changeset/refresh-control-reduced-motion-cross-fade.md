---
'@astryxdesign/core': patch
---

[fix] With Reduce Motion on a phone, Lab's RefreshControl cross-fades its list through a copy when a pull's release or a refresh's end moves it, instead of dipping it through blank. The copy covers content of up to 1,500 elements, the indicator band included, whose canvases all read back pixels; other content keeps the dip. The copy loads no media, so a row's video or iframe fades in, as do rows that scroll into view. The cross-fade comes from a new export of `internal/touch`; apps import nothing new.

@vjeux
