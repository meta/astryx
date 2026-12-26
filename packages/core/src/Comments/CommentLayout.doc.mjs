// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'CommentLayout',
  subComponentOf: 'Comments',
  displayName: 'Comment Layout',
  description:
    'A comment panel: a scrolling CommentList with a CommentComposer docked below it. It opens at the newest comment.',
  props: [
    {
      name: 'children',
      type: 'ReactNode',
      description: 'A CommentList.',
    },
    {
      name: 'composer',
      type: 'ReactNode',
      description: 'A CommentComposer, docked below the list.',
      required: true,
    },
    {
      name: 'scrollRef',
      type: 'RefObject<HTMLElement | null>',
      description:
        'The scrolling element, when the page scrolls instead of the panel.',
    },
    {
      name: 'density',
      type: "'compact' | 'balanced'",
      description: "Spacing step. Default: 'compact'.",
    },
  ],
};
