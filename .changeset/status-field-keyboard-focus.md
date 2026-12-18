---
'@astryxdesign/core': patch
'@astryxdesign/theme-neutral': patch
'@astryxdesign/cli': patch
---

[feat] In standalone TextInput, TextArea, and desktop typed DateInput with a status, clear, status, and calendar buttons no longer also focus the field edge. Core keeps its status border and inset focus shadow for the editor. Neutral and its CLI template match the ordinary focused field when an icon or message still shows the status; otherwise they keep the status border and show a focus outline outside it. Themes can choose this treatment in `defineTheme({components})` on the `field` target with `'--status-field-focus-color': 'var(--color-accent)'`; leave it unset or set `initial` to keep the original treatment.
@rubyycheung
