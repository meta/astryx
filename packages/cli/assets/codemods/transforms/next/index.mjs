// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file next transform manifest
 *
 * Staged codemods for the next release. The Version Packages PR promotes
 * this file into the resolved version folder.
 */

// The release that removes `nativePicker` from DateInput, DateTimeInput and
// TimeInput runs the rewrite again. An upgrade from 0.6.4 or later skips that
// folder's codemods, and its sites stop compiling when the prop goes away.
import migrateNativePickerToPresentation, {
  meta as migrateNativePickerToPresentationMeta,
} from '../v0.6.4/migrate-native-picker-to-presentation.mjs';

export default [
  {
    name: 'migrate-native-picker-to-presentation',
    transform: migrateNativePickerToPresentation,
    meta: {
      ...migrateNativePickerToPresentationMeta,
      description:
        'Renames `nativePicker` to `presentation` on DateInput, DateTimeInput, ' +
        'and TimeInput, mapping touch→adaptive-native, always→native, and ' +
        'never→adaptive-bottom-sheet (text-input for TimeInput). This release ' +
        'removes `nativePicker`, so TypeScript reports each dynamic value the ' +
        'rewrite leaves as written.',
    },
  },
];
