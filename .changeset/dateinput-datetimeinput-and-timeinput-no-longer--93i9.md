---
'@astryxdesign/core': minor
---

[breaking] DateInput, DateTimeInput and TimeInput no longer accept `nativePicker`; use `presentation`.
@imdreamrunner

CLN-0032 removes the prop that 0.6.4 deprecated (`spec:AST-043` FR3, FR4).

Old usage:
`nativePicker="touch" | "always" | "never"` on `DateInput`, `DateTimeInput` or `TimeInput`, and the exported types `DateInputNativePicker`, `DateTimeInputNativePicker` and `TimeInputNativePicker`.

Replacement:
`presentation`, shipped in 0.6.4, names the same surfaces. TypeScript reports `nativePicker` as an unknown prop and the three types as missing exports. A JavaScript caller that still passes `nativePicker` gets the default surface, `presentation="adaptive-native"`. The prop is no longer read, so it reaches the rendered `<input>` as a `nativepicker` attribute, and React logs its unknown-prop error in development.

Migration:

| `nativePicker` | `DateInput`, `DateTimeInput`                                               | `TimeInput`                                    |
| -------------- | -------------------------------------------------------------------------- | ---------------------------------------------- |
| `touch`        | `presentation="adaptive-native"` (the default, so you can delete the prop) | `presentation="adaptive-native"` (the default) |
| `always`       | `presentation="native"`                                                    | `presentation="native"`                        |
| `never`        | `presentation="adaptive-bottom-sheet"`                                     | `presentation="text-input"`                    |

Where an element sets both props, delete `nativePicker`: `presentation` already won. Replace a type import of `DateInputNativePicker`, `DateTimeInputNativePicker` or `TimeInputNativePicker` with `DateInputPresentation`, `DateTimeInputPresentation` or `TimeInputPresentation`.

`presentation="native"` has no Astryx fallback. Where `nativePicker="always"` kept Astryx's time field, `native` shows the native control instead: with `hasSeconds`, a `timeIncrement` or `increment` other than 1, or a `timeOptionInterval`. For those fields, keep Astryx's field on a mouse and the native control on touch with `presentation="adaptive-native"`, or keep Astryx's surfaces everywhere with `presentation="adaptive-bottom-sheet"` (`text-input` on `TimeInput`). The one exception is a calendar other than `gregory` or `iso8601`: there `native` on `DateInput` and `DateTimeInput` uses Astryx's popover or bottom sheet, as `always` did, and also warns in development.

Codemod:
`astryx upgrade --from <version>` rewrites static values with the table above (`migrate-native-picker-to-presentation`), and deletes `nativePicker` where the element already sets `presentation`. It leaves a dynamic value as written; TypeScript then reports it. It does not change type imports.
