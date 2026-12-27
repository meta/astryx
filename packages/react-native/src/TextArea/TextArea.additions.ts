// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for TextArea (rn-library.md section 4; authored by A §1.2: upstream has no components/TextArea.ts).
// Mirrors upstream TextInput.ts: base props on the control, autocomplete web-only, the touch-keyboard props as
// ios/android platform props (DECISIONS A2; core documents them as portable props, the RN core keeps them out so the
// field family agrees), the startIcon slot (DECISIONS A1) and the InputHandle (DECISIONS A6).
import type {PropMap, RNAdditions} from '../contract/additions';

const touchKeyboard: PropMap = {
  enterKeyHint: {
    type: {
      kind: 'enum',
      values: ['enter', 'done', 'go', 'next', 'previous', 'search', 'send'],
    },
    optional: true,
    doc: 'What the Return key of the touch keyboard says.',
  },
  inputMode: {
    type: {
      kind: 'enum',
      values: [
        'none',
        'text',
        'tel',
        'url',
        'email',
        'numeric',
        'decimal',
        'search',
      ],
    },
    optional: true,
    doc: 'Which touch keyboard the field asks for, without changing what it accepts.',
  },
  autoCapitalize: {
    type: {kind: 'enum', values: ['none', 'sentences', 'words', 'characters']},
    optional: true,
    doc: "When the touch keyboard capitalizes. The web's 'off' and 'on' stay web-only.",
  },
  hasAutoCorrect: {
    type: {kind: 'boolean'},
    optional: true,
    doc: 'Whether the touch keyboard autocorrects.',
  },
  hasSpellCheck: {
    type: {kind: 'boolean'},
    optional: true,
    doc: 'Whether misspellings are marked.',
  },
};

export const additions: RNAdditions = {
  name: 'TextArea',
  baseTarget: 'control',
  webOnly: {
    autoComplete: 'HTML autocomplete attribute',
    enterKeyHint:
      'touch-keyboard prop: offered as an ios/android platform prop (DECISIONS A2)',
    inputMode:
      'touch-keyboard prop: offered as an ios/android platform prop (DECISIONS A2)',
    autoCapitalize:
      "touch-keyboard prop: offered as an ios/android platform prop without the web's 'off'/'on' (DECISIONS A2)",
    hasAutoCorrect:
      'touch-keyboard prop: offered as an ios/android platform prop (DECISIONS A2)',
    hasSpellCheck:
      'touch-keyboard prop: offered as an ios/android platform prop (DECISIONS A2)',
  },
  platforms: {ios: touchKeyboard, android: touchKeyboard},
  slots: {startIcon: 'icon'},
  divergesFromUpstream: {
    startIcon: 'icon slot declared ahead of upstream, DECISIONS A1',
  },
  handle: 'InputHandle',
  /**
   * core's onFocus/onBlur carry a DOM FocusEvent; the portable part is the moment (as TextInput's library
   * additions: no argument). They follow the field's own focus, however it came.
   */
  typeOverrides: {onFocus: '() => void', onBlur: '() => void'},
  sameMeaning: {
    onFocus: "focus, as React Native's TextInput onFocus (no event argument)",
    onBlur: "blur, as React Native's TextInput onBlur (no event argument)",
  },
};
