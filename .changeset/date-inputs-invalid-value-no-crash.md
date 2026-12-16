---
'@astryxdesign/core': patch
---

[fix] DateInput and DateTimeInput: a `value` that is not a real date or date-time, such as `2026-02-30T14:30` or `2026-13-01`, no longer throws during render and blanks the page. The field shows it as no value, the same as `undefined`, in every presentation.

@cixzhang
