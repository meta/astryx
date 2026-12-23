// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Kbd/internal/keys.ts
 * @input core Kbd's `keys` string ("mod+shift+k")
 * @output One drawn key and one spoken name per key
 * @position Kbd's parser. core: keys are separated by "+"; special keys mod (Cmd on Apple), ctrl, alt, shift,
 *   enter, backspace, escape, tab, up, down, left, right, plus; aliases esc → escape, return → enter. The glyph
 *   family is the platform's own keyboard convention (Apple symbols on iOS/iPadOS, words on Android) from the
 *   `KEYBOARD_FAMILY` platform helper. Spoken names come from the strings catalog (`key*` members, src/i18n), so an
 *   app localizes them through InternationalizationProvider.
 */
import {EN_US_STRINGS, type Strings} from '../../i18n/strings';
import {KEYBOARD_FAMILY, type KeyboardFamily} from '../../platform/constants';

export type {KeyboardFamily} from '../../platform/constants';

/** The keyboard convention of the platform the bundle runs on (kept for B06's name; see KEYBOARD_FAMILY). */
export const PLATFORM_KEYBOARD: KeyboardFamily = KEYBOARD_FAMILY;

type KeyName = Extract<keyof Strings, `key${string}`>;

interface KeySpec {
  readonly apple: string;
  readonly other: string;
  readonly spoken: {readonly apple: KeyName; readonly other: KeyName};
}

const same = (drawn: string, spoken: KeyName): KeySpec => ({
  apple: drawn,
  other: drawn,
  spoken: {apple: spoken, other: spoken},
});

const SPECIAL: Readonly<Record<string, KeySpec>> = {
  mod: {
    apple: '⌘',
    other: 'Ctrl',
    spoken: {apple: 'keyCommand', other: 'keyControl'},
  },
  ctrl: {
    apple: '⌃',
    other: 'Ctrl',
    spoken: {apple: 'keyControl', other: 'keyControl'},
  },
  alt: {
    apple: '⌥',
    other: 'Alt',
    spoken: {apple: 'keyOption', other: 'keyAlt'},
  },
  shift: {
    apple: '⇧',
    other: 'Shift',
    spoken: {apple: 'keyShift', other: 'keyShift'},
  },
  enter: {
    apple: '↵',
    other: 'Enter',
    spoken: {apple: 'keyReturn', other: 'keyEnter'},
  },
  backspace: {
    apple: '⌫',
    other: 'Backspace',
    spoken: {apple: 'keyDelete', other: 'keyBackspace'},
  },
  escape: same('Esc', 'keyEscape'),
  tab: {apple: '⇥', other: 'Tab', spoken: {apple: 'keyTab', other: 'keyTab'}},
  up: same('↑', 'keyUpArrow'),
  down: same('↓', 'keyDownArrow'),
  left: same('←', 'keyLeftArrow'),
  right: same('→', 'keyRightArrow'),
  plus: same('+', 'keyPlus'),
};

const ALIASES: Readonly<Record<string, string>> = {
  esc: 'escape',
  return: 'enter',
};

export interface ParsedKey {
  readonly drawn: string;
  readonly spoken: string;
}

/** Splits on "+", resolves special keys and aliases, and upper-cases single letters; empty parts are skipped. */
export function parseKeys(
  keys: string,
  family: KeyboardFamily = KEYBOARD_FAMILY,
  strings: Strings = EN_US_STRINGS,
): ParsedKey[] {
  return keys
    .split('+')
    .map(part => part.trim())
    .filter(part => part !== '')
    .map(part => {
      const name = part.toLowerCase();
      const spec = SPECIAL[ALIASES[name] ?? name];
      if (spec) {
        return {drawn: spec[family], spoken: strings[spec.spoken[family]]};
      }
      const drawn = part.length === 1 ? part.toUpperCase() : part;
      return {drawn, spoken: drawn};
    });
}
