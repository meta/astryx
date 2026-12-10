---
'@astryxdesign/core': minor
---

[breaking] `DateInput` and `DateTimeInput`'s date segment show a caller `error` `status` that has a message in place of the field's own rejection message, with or without `onEntryErrorChange`, as `NumberInput` and `TimeInput` already do. What breaks: an app that passes such a status without `onEntryErrorChange` now shows its own message, not the field's (such as "Enter a real date"), while a typed or native rejection stands. `aria-invalid` stays set, and the field's alert announces the rejection's own message once. A `warning` or `success` status, or an `error` status without a message, still never replaces the field's message. To migrate, for typed text: pass `onEntryErrorChange` and word the `error` status for the reported `kind`, or clear the `error` status while a rejection is reported so the field's message shows. The native date control reports no rejection, so there an `error` status with a message stays shown over a refused date. On that control with `onEntryErrorChange`, a caller `error` message that changes or first appears as a refused date shows is announced once, by the field status.

@nynexman4464
