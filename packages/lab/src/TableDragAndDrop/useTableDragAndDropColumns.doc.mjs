// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export default {
  type: 'function',
  name: 'useTableDragAndDropColumns',
  displayName: 'useTableDragAndDropColumns',
  importPath: '@astryxdesign/lab',
  relatedComponents: ['Table', 'createReorderable', 'useTableColumnSettings'],
  keywords: ['table', 'columns', 'reorder', 'drag', 'drop', 'header', 'handle'],
  params: [
    {
      name: 'config',
      type: '{reorderable: Reorderable; columnKeys: ReadonlyArray<string>}',
      required: true,
      description:
        "reorderable comes from createReorderable. Its onReorder gets the moved column's key and its index after the move among columnKeys; apply the move to your column order. Its isReorderable keeps a column in place: the column shows no handle, and a column at either end bounds the moves. Its handle option places each handle at the end of its header cell (the default) or, with placement 'start', at its start; with revealBehavior 'adaptive', a handle shows while its header cell is hovered or holds the focus where the pointer is fine. columnKeys lists the columns people can reorder, in their order, such as useTableColumnSettingsState's activeColumnKeys. A column outside it, such as the selection column, gets no handle.",
    },
  ],
  returns: [
    {
      name: 'plugin',
      type: 'TablePlugin<T>',
      description:
        "Pass it in Table's plugins under any name, with the columns in the order columnKeys gives. It puts a reorder handle in each ordered column's header cell, named Reorder and the header's text; the header keeps its own name.",
    },
  ],
  usage: {
    description:
      "Reorders a Table's columns by dragging and by keyboard. A mouse, or a pen where the primary pointer is fine, drags a column sideways by its handle at once; a finger, or a pen where the primary pointer is coarse, after a hold: the column's mounted cells dim in place, a copy of its cells in view, each at its own row's place, follows the pointer, a line marks where it will land, the table scrolls when the column nears its edge, and the columns move once, at the drop. Without a drag, the handle turns on reorder mode: Left and Right move the column one place at a time, mirrored in right-to-left, and Escape or the handle again ends the mode. A hint below the handle offers the moves and Done as buttons, so a pointer or a finger can also reorder by taps. The reorderable's start(key) turns on reorder mode for a column from the app's own action, such as a Move column menu item. Screen readers hear each move with the column's place and its neighbours. With column windowing, the columns stay windowed, and each move and place counts every column in columnKeys. A pinned column keeps its pin as it moves; keep it in place with isReorderable when it must stay first.",
  },
};
