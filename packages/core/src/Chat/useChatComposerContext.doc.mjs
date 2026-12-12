// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export const docs = {
  name: 'useChatComposerContext',
  displayName: 'useChatComposerContext',
  keywords: ['chat', 'composer', 'context', 'input', 'submit'],
  params: [],
  returns: [
    {
      name: 'value',
      type: 'string',
      description: 'The composer text.',
    },
    {
      name: 'onChange',
      type: '(value: string) => void',
      description: 'Updates the text.',
    },
    {
      name: 'onSubmit',
      type: '(value: string) => void',
      description: 'Submits the text.',
    },
    {
      name: 'placeholder',
      type: 'string',
      description: 'The input placeholder.',
    },
    {
      name: 'isDisabled',
      type: 'boolean',
      description: 'Whether the composer is disabled.',
    },
    {
      name: 'isStopShown',
      type: 'boolean',
      description: 'Whether the stop button shows.',
    },
    {
      name: 'canSend',
      type: 'boolean',
      description: 'Whether the text can be sent.',
    },
    {
      name: 'onStop',
      type: '(() => void) | undefined',
      description: 'Stops the current response.',
    },
    {
      name: 'inputControlRef',
      type: 'RefObject<ChatComposerInputControl | null> | undefined',
      description: 'Handle the composer uses to focus the input.',
    },
  ],
  usage: {
    description:
      'Reads the enclosing ChatComposer, for a custom input or action. A custom input sets `inputControlRef.current = {focus}` on mount and clears it on unmount. Returns null outside a ChatComposer.',
  },
  relatedComponents: ['ChatComposer', 'ChatComposerInput'],
  importPath: '@astryxdesign/core/Chat',
  category: 'chat',
};
