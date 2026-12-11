// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').TemplateDoc} */
export const doc = {
  type: 'block',
  exampleFor: 'DropdownMenu',
  name: 'DropdownMenu — Submenu',
  displayName: 'DropdownMenu — Submenu',
  description:
    'Action menu with a nested submenu. Hover, Right arrow, Enter or Space opens the flyout; Left arrow / Escape closes it. When a compact touch display (a narrow or short viewport with a coarse pointer) opened the menu, the submenu drills in with a Back row instead of a flyout. Use to group related destinations or secondary actions without crowding the top level.',
  isReady: true,
  aspectRatio: 16 / 9,
  componentsUsed: ['DropdownMenu', 'Layout', 'Text'],
};
