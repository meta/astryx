// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export const docs = {
  name: 'useChatComposerTokens',
  displayName: 'useChatComposerTokens',
  keywords: ['chat', 'composer', 'token', 'contenteditable', 'mention'],
  params: [
    {
      name: 'options',
      type: 'UseChatComposerTokensOptions',
      description: 'Configuration object.',
      required: true,
    },
    {
      name: 'options.editableRef',
      type: 'React.RefObject<HTMLDivElement | null>',
      description: 'Ref to the contentEditable element.',
      required: true,
    },
    {
      name: 'options.onEmitChange',
      type: '() => void',
      description: 'Called after a token is inserted or removed, to sync state.',
      required: true,
    },
  ],
  returns: [
    {
      name: 'tokenPortals',
      type: 'TokenPortal[]',
      description: 'The active token portals; render each through createPortal.',
    },
    {
      name: 'expandToken',
      type: '(id: string) => void',
      description: 'Replaces a token with its text value.',
    },
    {
      name: 'insertToken',
      type: '(token: ChatComposerToken) => string | undefined',
      description: 'Inserts a token at the cursor and returns its id.',
    },
    {
      name: 'handleKeyDown',
      type: '(e: React.KeyboardEvent) => boolean',
      description: 'Handles Backspace next to a token; returns true when handled.',
    },
    {
      name: 'handlePaste',
      type: '(e: React.ClipboardEvent) => boolean',
      description: 'Stops a paste into a token; returns true when handled.',
    },
    {
      name: 'cleanupPortals',
      type: '() => void',
      description: 'Removes portals whose token is gone; call after the content changes.',
    },
  ],
  usage: {
    description:
      'Inserts and manages inline tokens in a contentEditable composer input, as ChatComposerInput does. Use it only for a custom composer input.',
  },
  relatedComponents: ['ChatComposerInput', 'ChatComposerTokenElement'],
  importPath: '@astryxdesign/core/Chat',
  category: 'chat',
};
