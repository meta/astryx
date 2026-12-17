// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for TextInput (rn-library.md section 4). The upstream object (packages/native/src/components/TextInput.ts,
// Copyright (c) Meta Platforms, Inc. and affiliates, MIT) copied unchanged, plus the touch-keyboard props as ios/android
// platform props (DECISIONS A2), the startIcon slot (DECISIONS A1) and the InputHandle (DECISIONS A6).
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
  name: 'TextInput',
  // The input-field family routes base props to the primary semantic control.
  baseTarget: 'control',
  // Every web type, as on the web: `search` keeps the field's look and adds the Search key and the search role (the
  // search field with its magnifier, clear and Cancel is SearchInput); `tel` and `url` bring up the phone pad and the
  // URL keyboard.
  projections: {
    type: {
      text: 'text',
      password: 'password',
      email: 'email',
      search: 'search',
      tel: 'tel',
      url: 'url',
    },
  },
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
    type: 'Every web type, where the Swift field applies only text, password and email: search keeps the look and adds the Search key and the search role, tel and url bring up the phone pad and the URL keyboard',
    startIcon: 'icon slot declared ahead of upstream, DECISIONS A1',
    onFocus:
      "Core TextInput documents no focus callbacks (core TextArea's onFocus/onBlur take a DOM event); here they take no argument",
    onBlur: 'With onFocus',
    presentation:
      "Core's TextInput has no presentation; the values are core's date-input presentation vocabulary (default, native, adaptive-native)",
  },
  libraryProps: {
    onFocus: {
      type: {kind: 'fn', args: []},
      optional: true,
      doc: "Called when the field gains focus, however it came: a touch, a screen reader's activation, a hardware keyboard, hasAutoFocus or the ref's focus().",
    },
    onBlur: {
      type: {kind: 'fn', args: []},
      optional: true,
      doc: 'Called when the field loses focus.',
    },
    presentation: {
      type: {kind: 'enum', values: ['default', 'native', 'adaptive-native']},
      optional: true,
      doc: "Which control draws the text box. 'default': the Astryx field. 'native': the operating system's text field (UITextField in the rounded style on iOS, a Material 3 outlined text field on Android), falling back to the Astryx field with a development warning where no native host is available. 'adaptive-native': the system field where the platform host is present, else the Astryx field. Omitted: the provider's nativePresentation decides, else 'default'. The label stays above and the description and status message below in Astryx's type; the system box draws the value, placeholder, keyboard, clear button and status colour its own way.",
    },
  },
  handle: 'InputHandle',
  sameMeaning: {
    onFocus: "focus, as React Native's TextInput onFocus (no event argument)",
    onBlur: "blur, as React Native's TextInput onBlur (no event argument)",
  },
};
