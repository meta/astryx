---
'@astryxdesign/core': minor
---

[breaking] `DateInput` and `DateTimeInput`'s date segment show a caller `error` `status` that has a message in place of the field's own rejection message, with or without `onEntryErrorChange`, as `NumberInput` and `TimeInput` already do. What breaks: an app that passes such a status without `onEntryErrorChange` now shows its own message, not the field's (such as "Enter a real date"), while rejected text or a refused native date stays. `aria-invalid` stays set, and the field's alert announces the rejection's own message once. A `warning` or `success` status, or an `error` status without a message, still never replaces the field's message. To migrate: pass `onEntryErrorChange` and word the `error` status for the reported `kind`, or clear the `error` status while a rejection stands so the field's message shows.

@nynexman4464
