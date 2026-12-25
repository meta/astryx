// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * internal/platformRoles. These tests check which role, state and value names the helpers ask React Native for on
 * each platform (Platform.select mocked per test), not what VoiceOver or TalkBack read.
 */
import {EN_US_STRINGS} from '../i18n/strings';
import {selectingPlatform} from '../../test/platform';
import {
  positionWords,
  tabListRole,
  tabPositionValue,
  tabRole,
  toggleButtonAccessibility,
} from './platformRoles';

describe('internal/platformRoles', () => {
  it('tabs (A2): every tab a button in a strip with no trait on iOS; tab in a tablist on Android', () => {
    expect(selectingPlatform('ios', () => [tabRole(), tabListRole()])).toEqual([
      'button',
      'none',
    ]);
    expect(
      selectingPlatform('android', () => [tabRole(), tabListRole()]),
    ).toEqual(['tab', 'tablist']);
  });

  it('position words: one-based, localized digits, none outside a group or for a group of one', () => {
    expect(positionWords(EN_US_STRINGS, {index: 0, count: 3})).toBe('1 of 3');
    expect(
      positionWords(
        {locale: 'ar-EG', positionOf: '{index} / {count}'},
        {index: 1, count: 3},
      ),
    ).toBe('٢ / ٣');
    expect(positionWords(EN_US_STRINGS, null)).toBeUndefined();
    expect(positionWords(EN_US_STRINGS, {index: 0, count: 1})).toBeUndefined();
  });

  it('tab position value: words in the value on both platforms', () => {
    expect(
      selectingPlatform('android', () =>
        tabPositionValue(EN_US_STRINGS, {index: 2, count: 3}),
      ),
    ).toEqual({text: '3 of 3'});
    expect(
      selectingPlatform('ios', () =>
        tabPositionValue(EN_US_STRINGS, {index: 2, count: 3}),
      ),
    ).toEqual({text: '3 of 3'});
  });
});

describe('internal/platformRoles toggle buttons', () => {
  const strings = {notSelected: 'not selected'};
  it('iOS: togglebutton with checked; Android: button with selected, "not selected" words while unpressed and empty words while pressed', () => {
    expect(
      selectingPlatform('ios', () =>
        toggleButtonAccessibility({strings: strings, isPressed: true}),
      ),
    ).toEqual({
      accessibilityRole: 'togglebutton',
      accessibilityState: {checked: true},
    });
    expect(
      selectingPlatform('ios', () =>
        toggleButtonAccessibility({strings: strings, isPressed: false}),
      ),
    ).toEqual({
      accessibilityRole: 'togglebutton',
      accessibilityState: {checked: false},
    });
    expect(
      selectingPlatform('android', () =>
        toggleButtonAccessibility({strings: strings, isPressed: true}),
      ),
    ).toEqual({
      accessibilityRole: 'button',
      accessibilityState: {selected: true},
      accessibilityValue: {text: ''},
    });
    expect(
      selectingPlatform('android', () =>
        toggleButtonAccessibility({strings: strings, isPressed: false}),
      ),
    ).toEqual({
      accessibilityRole: 'button',
      accessibilityState: {selected: false},
      accessibilityValue: {text: 'not selected'},
    });
  });
});
