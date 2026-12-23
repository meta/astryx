// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export const docs = {
  name: 'useChatLayoutContext',
  displayName: 'useChatLayoutContext',
  keywords: ['chat', 'layout', 'scroll', 'context'],
  params: [],
  returns: [
    {
      name: 'scrollContainerRef',
      type: 'React.RefObject<HTMLElement | null>',
      description: 'The scroll container around the message area.',
    },
    {
      name: 'contentRef',
      type: '(el: HTMLElement | null) => void',
      description: 'Callback ref for the message list content; the layout follows its size.',
    },
  ],
  usage: {
    description:
      'Reads the enclosing ChatLayout scroll container, for a custom message list. Returns null outside a ChatLayout.',
  },
  relatedComponents: ['ChatLayout', 'ChatMessageList'],
  importPath: '@astryxdesign/core/Chat',
  category: 'chat',
};
