// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export const docs = {
  name: 'useChatStreamScroll',
  displayName: 'useChatStreamScroll',
  keywords: ['chat', 'scroll', 'stream', 'follow', 'auto-scroll', 'bottom'],
  params: [
    {
      name: 'options.scrollRef',
      type: 'React.RefObject<HTMLElement | null>',
      description: 'The scrollable container that holds the messages.',
      required: true,
    },
    {
      name: 'options.enabled',
      type: 'boolean',
      description: 'Whether the hook follows content and tracks the scroll position.',
      default: 'true',
      required: false,
    },
    {
      name: 'options.lockThreshold',
      type: 'number',
      description:
        'Distance from the bottom, in pixels, within which a scroll that ends locks the view to the bottom again.',
      default: '10',
      required: false,
    },
    {
      name: 'options.buttonThreshold',
      type: 'number',
      description:
        'Distance from the bottom, in pixels, beyond which isScrolledUp becomes true. Use it to show a scroll-to-bottom button.',
      default: '100',
      required: false,
    },
    {
      name: 'options.damping',
      type: 'number',
      description: 'Spring damping: how quickly the scroll animation settles.',
      default: '0.7',
      required: false,
    },
    {
      name: 'options.stiffness',
      type: 'number',
      description: 'Spring stiffness: how fast the scroll animation accelerates.',
      default: '0.05',
      required: false,
    },
    {
      name: 'options.mass',
      type: 'number',
      description: 'Spring mass. A higher value gives a slower animation.',
      default: '1.25',
      required: false,
    },
  ],
  returns: [
    {
      name: 'isScrolledUp',
      type: 'boolean',
      description: 'True when the reader is farther than buttonThreshold from the bottom.',
    },
    {
      name: 'isLocked',
      type: 'boolean',
      description: 'True while the view follows new content at the bottom.',
    },
    {
      name: 'scrollToBottom',
      type: "(options?: {behavior?: 'instant' | 'spring'}) => void",
      description:
        "Scrolls to the bottom and locks the view there. 'spring' (the default) animates; 'instant' jumps in one frame. Under reduced motion, both jump.",
    },
    {
      name: 'scrollToMessage',
      type: '(el: HTMLElement) => void',
      description:
        'Scrolls so that the element is at the top of the visible area. The lock does not change, unless the scroll ends within lockThreshold of the bottom, which locks the view again.',
    },
    {
      name: 'lock',
      type: '() => void',
      description: 'Locks the view and scrolls to the bottom.',
    },
    {
      name: 'unlock',
      type: '() => void',
      description: 'Stops following new content.',
    },
    {
      name: 'scrollIfLocked',
      type: '() => void',
      description: 'Scrolls to the bottom when the view is locked. Call it when the content grows.',
    },
    {
      name: 'scrollToLastMessage',
      type: '() => void',
      description: 'Scrolls to the last message in the container.',
    },
  ],
  usage: {
    description:
      'Keeps a chat transcript at its newest message while content streams in. The view starts locked to the bottom and follows growth with a spring animation. Any scroll up by the reader unlocks it; a scroll that ends near the bottom locks it again. ChatLayout uses this hook already: use it directly only for a custom chat layout.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Call scrollIfLocked when the content grows, for example from a ResizeObserver on the message list.',
      },
      {
        guidance: true,
        description:
          "Use scrollToBottom({behavior: 'instant'}) when you open or restore a conversation, and the default spring for a scroll-to-bottom button.",
      },
      {
        guidance: false,
        description: 'Use this hook inside ChatLayout. ChatLayout already follows its content.',
      },
    ],
  },
  relatedComponents: ['ChatLayout', 'ChatLayoutScrollButton'],
  importPath: '@astryxdesign/core/Chat',
  category: 'Chat',
};

/** @type {import('@astryxdesign/cli/authoring').HookTranslationDoc} */
export const docsDense = {
  description:
    'keeps a chat transcript at the newest message while content streams; reader scroll-up unlocks, scroll ending near bottom re-locks; ChatLayout already uses it',
  paramDescriptions: {
    'options.scrollRef': 'scrollable message container',
    'options.enabled': 'follow content and track position (default true)',
    'options.lockThreshold': 'px from bottom where a finished scroll re-locks (default 10)',
    'options.buttonThreshold': 'px from bottom beyond which isScrolledUp is true (default 100)',
    'options.damping': 'spring damping (default 0.7)',
    'options.stiffness': 'spring stiffness (default 0.05)',
    'options.mass': 'spring mass; higher = slower (default 1.25)',
  },
  returnDescriptions: {
    isScrolledUp: 'reader is past buttonThreshold from the bottom',
    isLocked: 'view follows new content',
    scrollToBottom: "scroll to bottom + lock; behavior 'spring' (default) or 'instant'; reduced motion jumps",
    scrollToMessage: 'element to top of visible area; lock unchanged unless the scroll ends within lockThreshold of the bottom',
    lock: 'lock + scroll to bottom',
    unlock: 'stop following',
    scrollIfLocked: 'scroll to bottom when locked; call on content growth',
    scrollToLastMessage: 'scroll to the last message',
  },
};
