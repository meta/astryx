// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export default {
  type: 'function',
  name: 'useTableDragAndDropRows',
  displayName: 'useTableDragAndDropRows',
  importPath: '@astryxdesign/lab',
  relatedComponents: ['Table', 'createReorderable'],
  keywords: ['table', 'rows', 'reorder', 'drag', 'drop', 'sort', 'handle'],
  params: [
    {
      name: 'config',
      type: '{reorderable: Reorderable; getRowLabel: (item: T) => string}',
      required: true,
      description:
        "reorderable comes from createReorderable. Its onReorder gets the moved row's key, as Table keys its rows, and the row's index after the move among the rows Table renders from data; apply the move to data. A field idKey gives its value as a string, so a row whose id is 1 moves as '1' (compare with String(row.id)); a function idKey gives its value as it is. Its isReorderable keeps a row in place: the row shows no handle, and a run of kept rows at the first or the last row bounds the moves. With row windowing, the run bounds them where its mounted rows reach the end; a kept run that goes on past the mounted rows is passed until its end mounts. Its handle option places the handle column after the columns Table gives the plugin (the default) or, with placement 'start', before them; with revealBehavior 'adaptive', each handle shows while its row is hovered or holds the focus where the pointer is fine, and the column keeps its width. getRowLabel names each row: its handle is called Reorder and that name, and the move announcements say it. A row whose name is empty is named by its place, such as Reorder item 2. Keep getRowLabel stable with useCallback.",
    },
  ],
  returns: [
    {
      name: 'plugin',
      type: 'TablePlugin<T>',
      description:
        "Pass it in Table's plugins under any name, with a stable idKey. It adds a column, after the columns Table gives it or before them, whose cells hold each row's reorder handle; DRAG_ROWS_COLUMN_KEY is that column's key, so useTableStickyColumns can pin it. List it before useTableRowExpansion, which counts the columns before it, so an expanded row's details span the handle column too. Columns from plugins Table runs after this one (row expansion's toggle, row numbers, row status, or selection under a key other than selection) come before a start handle, and selection runs first, so its checkbox follows the handle.",
    },
  ],
  usage: {
    description:
      "Reorders a Table's rows by dragging and by keyboard. A mouse drags a row by its handle at once, and a finger after a short hold: the row dims in place, a copy of it follows the pointer, and a line marks where it will land. The rows move once, at the drop, and a cancelled drag moves nothing. Without a drag, the handle turns on reorder mode: the arrow keys move the row one place at a time, and Escape or the handle again ends the mode. Screen readers hear each move with the row's place and its neighbours. Rows keep their selection and expanded details as they move. With row windowing, the rows stay windowed, and each move and place counts every row. A drag drops among the rows mounted when it starts, and reorder mode moves on as the window follows the focused handle. A row in reorder mode moves one place in the full order even after a scroll leaves it outside the window. A neighbour the window does not mount is announced by its place, such as Item 10, and so is a refused move past it. Kept rows bound the moves only where their run reaches the first or the last row; a run that reaches past the mounted rows is passed, as one in the middle is. Sort and filter in your own data, not with a sort plugin, while people reorder rows, because the move indexes follow the order Table renders.",
  },
};
