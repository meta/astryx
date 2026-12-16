---
'@astryxdesign/core': patch
---

[fix] In standalone TextInput, TextArea, and the desktop typed DateInput, keyboard focus on the editor replaces the status-colored edge when a status icon or message remains visible. Without that cue, the status border stays and a separate focus outline appears outside it. Clear, status, and calendar buttons keep their own focus indicators. Other fields, date presentations, and the exported input status styles are unchanged.
@rubyycheung
