// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').TemplateDoc} */
export const doc = {
  type: 'block',
  exampleFor: 'DropdownMenu',
  alsoExampleFor: ['BottomSheet', 'useMediaQuery'],
  registry: {aliases: ['dropdown-menu/adaptive-presentation']},
  name: 'DropdownMenu — Presentation by media query',
  displayName: 'DropdownMenu — Presentation by media query',
  description:
    'Runs its own media query and passes presentation="bottom-sheet" on compact touch surfaces and presentation="popover" otherwise. presentation="adaptive" makes this choice built in; use your own query like this one only when product policy needs a different rule.',
  isReady: true,
  aspectRatio: 3 / 4,
  componentsUsed: ['DropdownMenu', 'Stack', 'Text', 'useMediaQuery'],
};
