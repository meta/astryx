// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export const docs = {
  name: 'useChatNewMessages',
  displayName: 'useChatNewMessages',
  keywords: ['chat', 'new messages', 'scroll', 'unread'],
  params: [
    {
      name: 'options',
      type: 'UseChatNewMessagesOptions',
      description: 'Configuration object.',
      required: true,
    },
    {
      name: 'options.isLocked',
      type: 'boolean',
      description:
        'Whether the scroll follows the content. While locked, new messages are not flagged.',
      required: true,
    },
    {
      name: 'options.onResize',
      type: '() => void',
      description: 'Called on every content height change.',
    },
  ],
  returns: [
    {
      name: 'hasNewMessages',
      type: 'boolean',
      description:
        'Whether new messages arrived since the scroll was unlocked. Clears when the scroll locks again.',
    },
    {
      name: 'dismiss',
      type: '() => void',
      description: 'Clears the flag.',
    },
    {
      name: 'contentRef',
      type: '(el: HTMLElement | null) => void',
      description: 'Callback ref for the content element.',
    },
  ],
  usage: {
    description:
      'Tracks whether new messages arrived while the reader scrolled away from the bottom, for a custom "new messages" control.',
  },
  relatedComponents: ['ChatLayout', 'ChatLayoutScrollButton'],
  importPath: '@astryxdesign/core/Chat',
  category: 'chat',
};
