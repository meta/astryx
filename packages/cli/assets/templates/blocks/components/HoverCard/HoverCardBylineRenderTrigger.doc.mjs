// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').TemplateDoc} */
export const doc = {
  type: 'block',
  exampleFor: 'HoverCard',
  name: 'HoverCard — Byline Link',
  displayName: 'HoverCard — Byline Link',
  description:
    'Opens a profile preview from a Link the caller renders with renderTrigger. Nothing wraps the link, so a byline spaced by a * + * rule keeps its spacing, and the link announces the card through aria-expanded.',
  isReady: true,
  aspectRatio: 16 / 9,
  componentsUsed: ['HoverCard', 'Avatar', 'Button', 'Link', 'Layout', 'Text'],
};
