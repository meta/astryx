// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export const docs = {
  name: 'useCommandPaletteContext',
  displayName: 'useCommandPaletteContext',
  keywords: ['command palette', 'search', 'context', 'highlight'],
  params: [],
  returns: [
    {
      name: 'search',
      type: 'string',
      description: 'The current search query.',
    },
    {
      name: 'setSearch',
      type: '(search: string) => void',
      description: 'Updates the search query.',
    },
    {
      name: 'value',
      type: 'string',
      description: 'The selected value.',
    },
    {
      name: 'setValue',
      type: '(value: string) => void',
      description: 'Updates the selected value.',
    },
    {
      name: 'listId',
      type: 'string',
      description: 'Id of the result listbox.',
    },
    {
      name: 'highlightedIndex',
      type: 'number',
      description: 'Index of the highlighted item; -1 for none.',
    },
    {
      name: 'setHighlightedIndex',
      type: '(index: number) => void',
      description: 'Updates the highlighted item.',
    },
    {
      name: 'getItemId',
      type: '(index: number) => string',
      description: 'The element id of the item at an index.',
    },
    {
      name: 'selectableItems',
      type: '{value: string; label?: string; disabled?: boolean}[]',
      description: 'The selectable items in DOM order.',
    },
    {
      name: 'searchResults',
      type: 'SearchableItem[]',
      description: 'The search result items.',
    },
    {
      name: 'selectItem',
      type: '(value: string) => void',
      description: 'Selects an item by value and closes the palette.',
    },
    {
      name: 'onKeyDown',
      type: '(e: React.KeyboardEvent) => void',
      description: 'Keyboard handler for the search input.',
    },
    {
      name: 'onClose',
      type: '() => void',
      description: 'Closes the palette.',
    },
    {
      name: 'isOpen',
      type: 'boolean',
      description: 'Whether the palette is open.',
    },
    {
      name: 'isBusy',
      type: 'boolean',
      description: 'Whether an async search is in flight.',
    },
  ],
  usage: {
    description:
      'Reads the enclosing CommandPalette search and selection state, for a custom input, item or footer. Returns null outside a CommandPalette.',
  },
  relatedComponents: ['CommandPalette'],
  importPath: '@astryxdesign/core/CommandPalette',
  category: 'interaction',
};
