// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, expect, it} from 'vitest';

import manifest from '../index.mjs';
import migrateNativePickerToPresentation from '../../v0.6.4/migrate-native-picker-to-presentation.mjs';

describe('next manifest: migrate-native-picker-to-presentation', () => {
  it('runs the nativePicker rewrite again in the release that removes the prop', () => {
    const entry = manifest.find(
      ({name}) => name === 'migrate-native-picker-to-presentation',
    );
    expect(entry?.transform).toBe(migrateNativePickerToPresentation);
    expect(entry?.meta.mentions).toEqual(['nativePicker']);
    expect(entry?.meta.description).not.toContain('still works');
  });
});
