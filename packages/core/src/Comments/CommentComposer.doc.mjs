// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'CommentComposer',
  subComponentOf: 'Comments',
  displayName: 'Comment Composer',
  description:
    'A box to write a comment or a reply, named "Comment", with a primary "Post" button that is disabled while there is nothing to post.',
  props: [
    {
      name: 'onSubmit',
      type: '(value: string) => void',
      description: 'Called with the text when the person posts it.',
      required: true,
    },
    {
      name: 'value',
      type: 'string',
      description: 'The text, when you control it.',
    },
    {
      name: 'onChange',
      type: '(value: string) => void',
      description: 'Called with the text on every change.',
    },
    {
      name: 'placeholder',
      type: 'string',
      description: 'Default: "Add a comment".',
    },
    {
      name: 'label',
      type: 'string',
      description: 'The box\'s accessible name. Default: "Comment".',
    },
    {
      name: 'submitLabel',
      type: 'string',
      description:
        'The button\'s words, for example "Save" when editing. Default: "Post".',
    },
    {
      name: 'isDisabled',
      type: 'boolean',
      description: 'Disables the box and the button.',
    },
    {
      name: 'footerActions',
      type: 'ReactNode',
      description: 'Your buttons, at the start of the footer.',
    },
    {
      name: 'density',
      type: "'compact' | 'balanced'",
      description: "Padding step. Default: 'compact'.",
    },
  ],
};
