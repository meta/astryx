---
'@astryxdesign/core': patch
---

[fix] DateInput and DateTimeInput: a `value` whose date does not exist, such as `2026-02-30T14:30` or `2026-13-01`, no longer throws and blanks the page in the popover and native presentations, and in DateInput's bottom sheet. The field shows it as no value, the same as `undefined`, in every presentation, so DateTimeInput's bottom sheet, which showed only the time of such a value, now shows no time either. A date-time whose date exists and whose time does not parse still shows its date and no time.

@cixzhang
