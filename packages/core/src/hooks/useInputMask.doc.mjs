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
      description: 'The raw digits, with none of the pattern’s literals.',
      required: true,
    },
    {
      name: 'options.onChange',
      type: '(value: string, event: ChangeEvent<HTMLInputElement>) => void',
      description:
        'Called with the raw value and the change event after a change, in the order TextInput’s own onChange uses.',
      required: true,
    },
    {
      name: 'options.htmlName',
      type: 'string',
      description:
        'Form name for the raw value. With it, the hook returns hiddenInputProps.',
      required: false,
    },
    {
      name: 'options.isDisabled',
      type: 'boolean',
      description:
        'The field is disabled. hiddenInputProps then carries disabled, so the form posts nothing for it, as for a disabled TextInput.',
      required: false,
    },
  ],
  returns: [
    {
      name: 'inputProps',
      type: 'InputMaskInputProps',
      description:
        'Exactly the formatted value, a change handler with TextInput’s onChange(value, event) signature, and inputMode "numeric". A caller’s inputMode after the spread wins.',
    },
    {
      name: 'hiddenInputProps',
      type: "{type: 'hidden'; name: string; value: string; disabled?: true} | undefined",
      description:
        'With the htmlName option only: type "hidden", that name as name, the raw value, and disabled when isDisabled is set. Render an input with them inside the form so the form posts the raw value; the field itself carries no name.',
    },
  ],
  usage: {
    description:
      'Formats numeric digit patterns while a person types. Keep the value controlled: the hook turns the caller’s raw value into display text and reports raw digits back. A literal digit in the pattern is never read as a typed digit; a pasted value that follows the pattern reads its literals as literals, and a value pasted at the start that begins with the pattern’s leading literals, such as a country code, is read without them. Formatting and caret placement happen in the change event, so no layout effect is needed. For an input that no React tree renders, createInputMask takes the same options and returns the same concepts; its change handler is the input event listener.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Spread inputProps onto TextInput and keep the value in controlled state.',
      },
      {
        guidance: true,
        description:
          'To post raw digits with a form, pass htmlName and render <input {...mask.hiddenInputProps} /> inside the form. Pass isDisabled with a disabled field, so the form posts nothing for it.',
      },
      {
        guidance: true,
        description:
          'Describe the expected shape in the field’s description, such as "Format: (555) 555-5555".',
      },
      {
        guidance: true,
        description:
          'To run an action as the value changes, start it from the onChange you pass the hook, which receives the raw digits: onChange: raw => { setPhone(raw); startTransition(() => savePhone(raw)); }. TextInput’s own changeAction reads the field’s unformatted text while the action is pending.',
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
    'Formats numeric digit patterns while typing; caller stores raw digits. Literal digits in pattern stay literals, typed or in a paste that follows the pattern; a paste at the start that begins with the leading literals drops them; caret set in change event.',
  paramDescriptions: {
    options: 'config for the mask.',
    'options.mask': "pattern: '#' = digit slot, others literals.",
    'options.value': 'raw digits, none of the pattern literals.',
    'options.onChange': 'called with raw value and change event.',
    'options.htmlName': 'form name for raw value; adds hiddenInputProps.',
    'options.isDisabled':
      'disabled field; hiddenInputProps gets disabled, posts nothing.',
  },
  returnDescriptions: {
    inputProps: 'formatted value, onChange(value, event), numeric inputMode.',
    hiddenInputProps: 'with htmlName only: hidden input posting raw value.',
  },
  usage: {
    description:
      'Spread inputProps onto a controlled TextInput; render hiddenInputProps in the form to post raw digits. Keep value controlled; seeding defaultValue renders unformatted server text. createInputMask is the non-React form.',
    bestPractices: [
      {guidance: true, description: 'Keep raw digits in controlled state.'},
      {
        guidance: true,
        description: 'Start an action from onChange with the raw digits.',
      },
      {guidance: false, description: 'Do not use defaultValue with a mask.'},
    ],
  },
};
