// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'Comment',
  subComponentOf: 'Comments',
  displayName: 'Comment',
  description:
    'One comment: an avatar column, a name line with the name, the time and your actions, then the body. The article is named by the name and the time, and takes focus by script only.',
  props: [
    {
      name: 'name',
      type: 'ReactNode',
      description:
        'Who wrote it: text, a Link with type="inherit", a HoverCard trigger, or text with a badge. Names the comment with the time.',
      required: true,
    },
    {
      name: 'avatar',
      type: 'ReactNode',
      description:
        "The author's picture, usually <Avatar size={28} tooltip={false} />. Without one there is no column, except inside a CommentThread, where the empty column stays.",
    },
    {
      name: 'time',
      type: 'string | number',
      description:
        'When it was written: an ISO 8601 string or epoch milliseconds. Shown as short relative time with the full date in its card.',
      required: true,
    },
    {
      name: 'children',
      type: 'ReactNode',
      description:
        'The body: text, a Blockquote, an edit box (CommentComposer with submitLabel="Save"), or any node.',
      required: true,
    },
    {
      name: 'actions',
      type: 'ReactNode',
      description: 'Your buttons, at the end of the name line.',
    },
  ],
};
