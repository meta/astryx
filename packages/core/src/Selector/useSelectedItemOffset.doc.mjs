// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export const docs = {
  name: 'useSelectedItemOffset',
  displayName: 'useSelectedItemOffset',
  keywords: ['selector', 'listbox', 'offset', 'position', 'selected item'],
  params: [
    {
      name: 'options',
      type: '{isOpen: boolean; selectedItemIndex: number; listboxId: string; listboxRef: RefObject<HTMLDivElement | null>; anchorRef: RefObject<HTMLElement | null>}',
      description: 'Whether the popup is open, the selected option index, the listbox id and element, and the trigger element.',
      required: true,
    },
  ],
  returns: [
    {
      name: 'offset',
      type: 'number',
      description: 'Vertical offset for the listbox, in pixels; 0 while closed.',
    },
    {
      name: 'isPositioned',
      type: 'boolean',
      description: 'Whether the offset has been measured for the open listbox.',
    },
  ],
  usage: {
    description:
      'Computes how far to move an open listbox so its selected option sits over the trigger, as Selector does, clamped so the list stays on screen. Use it only for a custom select-like popup.',
  },
  relatedComponents: ['Selector'],
  importPath: '@astryxdesign/core/Selector',
  category: 'interaction',
};
