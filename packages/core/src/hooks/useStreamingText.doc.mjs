// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export const docs = {
  name: 'useStreamingText',
  displayName: 'useStreamingText',
  keywords: ['streaming', 'text', 'typewriter', 'animation', 'ai', 'chat', 'markdown', 'reveal', 'llm', 'chunked'],
  params: [
    {
      name: 'targetText',
      type: 'string',
      description: 'The full target text to reveal. As new chunks arrive, update this value with the accumulated text.',
      required: true,
    },
    {
      name: 'isStreaming',
      type: 'boolean',
      description: 'Whether text is currently being streamed. When false, the hook returns the full targetText immediately.',
      required: true,
    },
    {
      name: 'options',
      type: 'UseStreamingTextOptions',
      description: 'Optional configuration for streaming behavior.',
      required: false,
    },
    {
      name: 'options.speed',
      type: "'natural' | 'fast' | 'instant'",
      description: "Speed preset for text reveal. 'natural' reveals 10 characters per tick, one tick about every tenth of the --duration-fast-min motion token. 'fast' reveals 4 characters per tick at twice that tick rate. 'instant' returns the full text with no animation. Neither speed changes with the backlog.",
      default: "'natural'",
      required: false,
    },
  ],
  returns: [
    {
      name: 'displayedText',
      type: 'string',
      description: 'The portion of targetText to render. Grows steadily toward the full targetText during streaming, or equals targetText when not streaming.',
    },
  ],
  usage: {
    description:
      'Smooths bursty streamed text into a steady character-by-character reveal using requestAnimationFrame. Decouples arrival rate from display rate. Advances a fixed number of characters per tick and snaps to grapheme boundaries, so it never splits an emoji; it can stop mid-word or mid-markdown syntax, so use a markdown renderer that tolerates partial syntax. When the person or the theme asks for reduced motion, it returns the full text at once. Animation timing derives from Astryx motion tokens via useTheme when available, with sensible fallbacks outside a theme provider. Snaps to full text when isStreaming becomes false.',
    bestPractices: [
      { guidance: true, description: 'Pass the accumulated text (not individual chunks) as targetText; the hook handles incremental reveal internally.' },
      { guidance: true, description: 'Set isStreaming to false when the stream completes to snap to the final text.' },
      { guidance: true, description: "Use speed='instant' for non-animated contexts like search results." },
      { guidance: false, description: 'Use for static text that does not change; the hook adds unnecessary overhead for non-streaming content.' },
    ],
  },
  relatedComponents: ['Markdown'],
  relatedHooks: [],
  importPath: '@astryxdesign/core/hooks',
  category: 'streaming',
};

/** @type {import('@astryxdesign/cli/authoring').HookTranslationDoc} */
export const docsDense = {
  description:
    'Smooths bursty streamed text into steady character-by-character reveal using requestAnimationFrame. Decouples arrival rate from display rate. Advances fixed chars per tick, snapped to grapheme boundaries (never splits an emoji); can stop mid-word / mid-markdown syntax. Reduced motion (OS setting or theme) returns full text at once. Animation timing derives from Astryx motion tokens via useTheme when available, w/ sensible fallbacks outside theme provider. Snaps to full text when isStreaming becomes false.',
  paramDescriptions: {
    targetText: 'full target text to reveal. As new chunks arrive, update this value w/ accumulated text.',
    isStreaming: 'whether text currently being streamed. When false, hook returns full targetText immediately.',
    options: 'optional config for streaming behavior.',
    'options.speed': "speed preset for text reveal. 'natural' = 10 chars per tick (tick ≈ --duration-fast-min / 10), 'fast' = 4 chars per tick at twice the tick rate, 'instant' returns full text w/ no animation. No backlog scaling.",
  },
  returnDescriptions: {
    displayedText: 'portion of targetText to render. Grows steadily toward full targetText during streaming / equals targetText when not streaming.',
  },
  usage: {
    description:
      'Smooths bursty streamed text into steady character-by-character reveal using requestAnimationFrame. Decouples arrival rate from display rate. Advances fixed chars per tick, snapped to grapheme boundaries (never splits an emoji); can stop mid-word / mid-markdown syntax. Reduced motion (OS setting or theme) returns full text at once. Animation timing derives from Astryx motion tokens via useTheme when available, w/ sensible fallbacks outside theme provider. Snaps to full text when isStreaming becomes false.',
    bestPractices: [
      { guidance: true, description: 'Pass accumulated text (not individual chunks) as targetText; hook handles incremental reveal internally.' },
      { guidance: true, description: 'Set isStreaming to false when stream completes to snap to final text.' },
      { guidance: true, description: "Use speed='instant' for non-animated contexts like search results." },
      { guidance: false, description: 'Use for static text that does not change; hook adds unnecessary overhead for non-streaming content.' },
    ],
  },
};
