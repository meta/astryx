// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').TemplateDoc} */
export const doc = {
  type: 'block',
  exampleFor: 'useLongPress',
  name: 'useLongPress — Touch & Right-Click Context Actions',
  displayName: 'useLongPress — Touch & Right-Click Context Actions',
  description:
    'Pairs useLongPress with a pointer contextmenu handler and an explicit Actions button on a document card, opening a contextual action panel positioned at the touch or cursor point.',
  isReady: true,
  aspectRatio: 4 / 3,
  keywords: [
    'context menu',
    'press and hold',
    'touch',
    'right click',
    'actions',
  ],
  componentsUsed: [
    'Badge',
    'Button',
    'Card',
    'DropdownMenu',
    'Heading',
    'Layout',
    'Text',
  ],
};
