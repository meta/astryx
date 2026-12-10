// Copyright (c) Meta Platforms, Inc. and affiliates.

// Fixture for scripts/contracts/generate.test.ts: the pipeline proof on TextInput (rn-library.md section 5).
// The upstream object (packages/native/src/components/TextInput.ts, Copyright (c) Meta Platforms, Inc. and
// affiliates, MIT) copied unchanged, plus the touch-keyboard props as ios/android platform props
// (DECISIONS A2), the startIcon slot (DECISIONS A1) and the InputHandle (DECISIONS A6).
// Not a component: B07 authors src/TextInput/TextInput.additions.ts.
import type {PropMap, RNAdditions} from '../../../../../src/contract/additions';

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
  name: 'TextInput',
  // family:input-fields routes base props to the primary semantic control.
  baseTarget: 'control',
  // The Swift field applies only these types; search, tel and url stay in
  // the web contract.
  projections: {type: {text: 'text', password: 'password', email: 'email'}},
  webOnly: {
    autoComplete: 'HTML autocomplete attribute',
    // Touch-keyboard props join a native contract only where that platform's
    // field applies them.
    enterKeyHint:
      'touch-keyboard Return key label the Swift field does not apply',
    inputMode: 'touch keyboard choice the Swift field does not apply',
    autoCapitalize:
      'touch-keyboard capitalization the Swift field does not apply',
    hasAutoCorrect:
      'touch-keyboard autocorrection the Swift field does not apply',
    hasSpellCheck: 'spell-check marking the Swift field does not apply',
  },
  platforms: {ios: touchKeyboard, android: touchKeyboard},
  slots: {startIcon: 'icon'},
  divergesFromUpstream: {
    startIcon: 'icon slot declared ahead of upstream, DECISIONS A1',
  },
  handle: 'InputHandle',
};
