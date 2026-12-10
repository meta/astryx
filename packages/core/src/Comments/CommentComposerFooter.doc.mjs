// Copyright (c) Meta Platforms, Inc. and affiliates.

// @ts-check

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docs = {
  name: 'CommentComposerFooter',
  displayName: 'Comment Composer Footer',
  registry: {aliases: ['lab/comment-composer-footer']},
  group: 'Comments',
  category: 'Chat',
  keywords: ['composer footer', 'controls', 'attach'],
  description:
    'A comment composer’s footer, before Post: the attach button when the composer uploads images, then your own controls.',
  usage: {
    description:
      'Place it as a CommentComposer’s child, with a CommentComposerEmojiButton or a short control of your own inside. The footer does not wrap, so keep it short.',
  },
  props: [
    {
      name: 'children',
      type: 'ReactNode',
      description:
        'Your own controls after the attach button, such as an emoji button.',
    },
  ],
  examples: [
    {
      label: 'A footer control',
      code: `import {CommentComposer, CommentComposerFooter} from '@astryxdesign/core';

<CommentComposer>
  <CommentComposerFooter>
    <Switch label="Notify the team" value={notify} onChange={setNotify} />
  </CommentComposerFooter>
</CommentComposer>`,
    },
  ],
};
