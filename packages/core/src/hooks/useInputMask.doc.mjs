// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export const docs = {
  name: 'useInputMask',
  displayName: 'useInputMask',
  keywords: ['input', 'mask', 'format', 'digits', 'phone', 'caret', 'pattern'],
  params: [
    {
      name: 'options',
      type: 'UseInputMaskOptions',
      description: 'Configuration object for the mask.',
      required: true,
    },
    {
      name: 'options.mask',
      type: 'string',
      description:
        "Pattern where '#' marks a digit slot and other characters are literals.",
      required: true,
    },
    {
      name: 'options.value',
      type: 'string',
      description:
        'Raw value in the caller’s own shape, typically digits only.',
      required: true,
    },
    {
      name: 'options.onChange',
      type: '(value: string, event: ChangeEvent<HTMLInputElement>) => void',
      description: 'Called with the raw value after a change.',
      required: true,
    },
  ],
  returns: [
    {
      name: 'inputProps',
      type: 'InputMaskInputProps',
      description:
        'Formatted value, change handler, numeric inputMode and input ref for TextInput.',
    },
    {
      name: 'rawValue',
      type: 'string',
      description: 'The raw value passed in.',
    },
  ],
  usage: {
    description:
      'Formats numeric digit patterns while a person types. Keep the value controlled: the hook turns the caller’s raw digits into display text and reports raw digits back. A literal digit in the pattern is never read as a typed digit, and a complete value pasted with its country code is read once. Formatting and caret placement happen in the change event, so no layout effect is needed.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Spread inputProps onto TextInput and keep the value in controlled state.',
      },
      {
        guidance: true,
        description:
          'Describe the expected shape to assistive technology with a hint.',
      },
      {
        guidance: false,
        description:
          'Do not seed a defaultValue; an uncontrolled field renders unformatted text on the server.',
      },
    ],
  },
  relatedComponents: ['TextInput'],
  relatedHooks: ['useInputContainer'],
  importPath: '@astryxdesign/core/hooks',
  category: 'interaction',
};

/** @type {import('@astryxdesign/cli/authoring').HookTranslationDoc} */
export const docsDense = {
  description:
    'Formats numeric digit patterns while typing; caller stores raw digits. Literal digits in pattern stay literals; pasted values read once; caret set in change event.',
  paramDescriptions: {
    options: 'config for the mask.',
    'options.mask': "pattern: '#' = digit slot, others literals.",
    'options.value': 'raw value in caller shape, typically digits.',
    'options.onChange': 'called with raw value after change.',
  },
  returnDescriptions: {
    inputProps:
      'formatted value, change handler, numeric inputMode, input ref.',
    rawValue: 'raw value passed in.',
  },
  usage: {
    description:
      'Spread inputProps onto a controlled TextInput. Keep value controlled; seeding defaultValue renders unformatted server text.',
    bestPractices: [
      {guidance: true, description: 'Keep raw digits in controlled state.'},
      {guidance: false, description: 'Do not use defaultValue with a mask.'},
    ],
  },
};
