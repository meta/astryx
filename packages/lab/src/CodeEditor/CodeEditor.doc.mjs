// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'CodeEditor',
  displayName: 'Code Editor',
  group: 'CodeEditor',
  category: 'Form Controls',
  keywords: ['code', 'editor', 'syntax', 'highlight', 'input', 'textarea'],

  usage: {
    description:
      'Editable code component with real-time syntax highlighting using the CSS Custom Highlight API. Supports line numbers, read-only state, placeholder text, and custom tokenizers.',
    accessibility: [
      {
        name: 'Indentation keys',
        description:
          'Tab inserts two spaces and Shift+Tab removes up to two leading spaces from the current line; neither moves focus. Enter starts the new line with the indentation of the current line. A read-only editor handles none of these keys, so Tab moves focus as usual.',
      },
      {
        name: 'Leaving the editor',
        description:
          'Press Escape, then Tab or Shift+Tab, to move focus out of the editor. Escape arms this for the next key only: any other key except Shift, Control, Alt, Meta and Caps Lock returns Tab to indenting. The editor describes this with a visually hidden hint (escapeHint); translate the hint for your app.',
      },
      {
        name: 'Auto-close',
        description:
          'Typing ( [ { " \' or ` with no text selected also inserts the closing character after the caret.',
      },
    ],
  },

  theming: {
    targets: [
      {className: 'astryx-codeeditor', visualProps: ['size', 'language']},
    ],
  },

  props: [
    {
      name: 'value',
      type: 'string',
      description: 'Controlled string value for the editor.',
      required: true,
    },
    {
      name: 'onChange',
      type: '(value: string) => void',
      description: 'Callback fired when the code content changes.',
      required: true,
    },
    {
      name: 'label',
      type: 'string',
      description: 'Accessible label for the editable region (aria-label).',
      required: true,
    },
    {
      name: 'language',
      type: 'string',
      description: 'Programming language for syntax highlighting.',
      default: "'plaintext'",
    },
    {
      name: 'hasLineNumbers',
      type: 'boolean',
      description: 'Display line number gutter on the left.',
      default: 'false',
    },
    {
      name: 'isReadOnly',
      type: 'boolean',
      description: 'Renders the editor in a read-only state.',
      default: 'false',
    },
    {
      name: 'placeholder',
      type: 'string',
      description: 'Placeholder text displayed when value is empty.',
    },
    {
      name: 'escapeHint',
      type: 'string',
      description:
        'Visually hidden hint that tells keyboard users how to leave the editor; it describes the editable region (aria-describedby). The default is English: pass a translated string to localize it. Not rendered while isReadOnly.',
      default: "'Press Escape then Tab to move focus out of the editor.'",
    },
    {
      name: 'maxHeight',
      type: 'number | string',
      description: 'Maximum container height before internal scrolling.',
    },
    {
      name: 'size',
      type: "'sm' | 'md'",
      description: 'Font size variant for the code text.',
      default: "'md'",
    },
    {
      name: 'tokenizer',
      type: '(code: string, language: string) => TokenLine[]',
      description: 'Custom tokenizer function override for language parsing.',
    },
    {
      name: 'xstyle',
      type: 'StyleXStyles',
      description: 'StyleX styles for layout customization.',
    },
  ],
};
