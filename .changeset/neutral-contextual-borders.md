---
'@astryxdesign/core': patch
'@astryxdesign/theme-neutral': patch
'@astryxdesign/cli': patch
---

[fix] Neutral's labeled fields regain their previous subtle resting borders through field.borderColor. The shared text, number, date/time, selector, typeahead and tokenizer shells, file inputs, disabled restores, and pointer-return paths keep this contextual edge consistent. Empty fields with hidden or blank labels, grouped controls, popup searches, and checkbox/radio shapes retain the contrasting control edge. Nested fields and themes resolve their own paint. Hover, focus, status, and selection colors are unchanged; no public prop or attribute is added.
@rubyycheung
