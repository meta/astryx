// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'CommentThread',
  subComponentOf: 'Comments',
  displayName: 'Comment Thread',
  description:
    'A first comment, its replies and an optional typing row, joined by a line, then an optional reply box. A group named "Comment thread" that takes focus by script, for example after a delete.',
  props: [
    {
      name: 'children',
      type: 'ReactNode',
      description:
        "Comments, then an optional Lab ChatTypingIndicator, as direct children: the line reads each comment's next sibling.",
      required: true,
    },
    {
      name: 'composer',
      type: 'ReactNode',
      description:
        'A reply box after the replies, usually a CommentComposer. It gets no line.',
    },
    {
      name: 'label',
      type: 'string',
      description: 'The group\'s accessible name. Default: "Comment thread".',
    },
  ],
};
