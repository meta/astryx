// Copyright (c) Meta Platforms, Inc. and affiliates.

// @ts-check

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export const docs = {
  name: 'useCommentComposer',
  displayName: 'useCommentComposer',
  registry: {aliases: ['lab/use-comment-composer']},
  keywords: ['comment composer', 'draft', 'insert text', 'emoji'],
  params: [],
  returns: [
    {
      name: 'value',
      type: 'string',
      description: 'The draft.',
    },
    {
      name: 'setValue',
      type: '(value: string) => void',
      description: 'Replaces the draft.',
    },
    {
      name: 'insertText',
      type: '(text: string) => void',
      description:
        'Inserts text at the viewer’s caret, or after the draft when the caret is gone. Inside an emoji button’s popover it also closes the popover.',
    },
    {
      name: 'submit',
      type: '() => void',
      description: 'Posts the draft; an empty or busy draft never posts.',
    },
    {
      name: 'isSubmitting',
      type: 'boolean',
      description: 'Whether a post is in flight.',
    },
    {
      name: 'context',
      type: 'CommentComposerContext',
      description:
        'Which composer this is: a new comment, a reply, or an edit.',
    },
  ],
  usage: {
    description:
      'Reads the CommentComposer around the caller, for a piece you place in it, such as the emoji picker inside its emoji button. Outside a composer but inside a CommentsProvider or CommentList, it gives the new-comment draft, for an input you draw yourself.',
  },
  relatedComponents: ['CommentComposer', 'CommentComposerEmojiButton'],
};
