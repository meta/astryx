---
'@astryxdesign/core': minor
---

[breaking] FieldStatus no longer accepts `variant="tooltip"`; set `statusVariant="tooltip"` on the field control.
@imdreamrunner

CLN-0033 removes the variant that 0.7.6 deprecated (`component:FieldStatus` FR7, DEC-2).

Old usage:
`<FieldStatus variant="tooltip">`, and `'tooltip'` as a key of `FieldStatusVariantMap` or a value of `FieldStatusVariant`. FieldStatus never had a tooltip presentation: given `tooltip` directly, it drew a plain message box with no tooltip.

Replacement:
`statusVariant="tooltip"` on the field control (TextInput, Selector, DateInput, RichTextEditor and the other field controls), which shows the message from the control's on-field status icon. It stays supported, and `FieldStatusPlacement` keeps `'tooltip'`. TypeScript reports `variant="tooltip"` on FieldStatus as an invalid value. A JavaScript caller that still passes it gets the same plain message box as before.

Migration:
Delete the `<FieldStatus variant="tooltip">` element and set `status` and `statusVariant="tooltip"` on the field control it describes:

```tsx
// Before
<TextInput label="Email" value={email} onChange={setEmail} />
<FieldStatus type="error" message="Enter an email address" variant="tooltip" />

// After
<TextInput
  label="Email"
  value={email}
  onChange={setEmail}
  status={{type: 'error', message: 'Enter an email address'}}
  statusVariant="tooltip"
/>
```

If no field control shows the status, use `variant="detached"` for a message box with its own status icon, or `variant="attached"` under a bordered input. Where your code types a variable as `FieldStatusVariant` and stores `'tooltip'` in it, type it as `FieldStatusPlacement` from `@astryxdesign/core/Field` instead.

Codemod:
None. The replacement moves the status from a FieldStatus element to the field control it describes, and a codemod cannot find that control or prove that it shows the same status.
