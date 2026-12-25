// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docs = {
  name: 'useTableRowsVirtualization',
  subComponentOf: 'Table',
  displayName: 'useTableRowsVirtualization',
  description:
    "Returns an opaque capability for flat-row Table windowing. Pass the capability to Table.virtualization and keep the complete data, columns, explicit stable idKey and plugins on Table. Sizes are positive finite CSS pixels. The Table scrolls inside the height its parent gives it and fills all of it. Give the Table's parent a height, fixed or relative, or a flex child, so windowing can bound the rows; with no height every row renders. Make the Table the parent's only child, or a flex child with min-height: 0 beside a heading or toolbar. Rows can differ in height: rowHeight is the estimate and the minimum, the Table measures each row when it mounts, and a row grows to fit its content, so nothing is clipped at rowHeight. Columns with a custom renderCell stay windowed. When a table has no such column and no useTableRowStatus column, its cells truncate on one line unless you pass textOverflow='wrap', which also stays windowed. Tree, grouped and expanded rows, invalid identity and a useTableRowIndex column that doesn't count from 1 use ordinary full rendering, with a warning in development. Because rows that have not mounted use the estimate, the scrollbar can shift a little on the way down, and one press of End can stop just short of the last row. Browsers cap how tall an element can be, near 33.5 million pixels in Chromium (about 598,000 rows of 56px); rows past that cannot be scrolled to, so page longer data. Windowing uses the Table-owned scroll wrapper; a caller-provided scrollWrapper takes diagnostic full-render fallback. Mounted rows retain native table semantics and full-table positions; unmounted rows are not promised screen-reader discovery.",
  props: [
    {
      name: 'rowHeight',
      type: 'number',
      required: true,
      description:
        'The height of a typical body row in CSS pixels, including density padding and borders. It is the minimum height of each row and the estimate for rows that have not mounted; a taller row keeps its own height. A close estimate keeps the scrollbar steady.',
    },
    {
      name: 'initialViewportHeight',
      type: 'number',
      required: true,
      description:
        'The viewport height in CSS pixels that the first window plans for, on the server and before the viewport is measured. It does not size the Table: the Table scrolls inside the height its parent gives it, and after mount the measured viewport sets the window. Table accounts for its headers and chrome.',
    },
  ],
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  description:
    'Geometry-only flat-row windowing opt-in for Table.virtualization. Keep full data and stable idKey on Table. Positive finite CSS-pixel sizes. Rows are measured and can differ in height; custom renderCell columns and wrapped text stay windowed. Non-flat rows, invalid geometry or identity, a row-number column not from 1, or a caller scrollWrapper falls back to full rendering. Native mounted-row semantics, not discovery of unmounted rows. Rows past the browser height cap (~33.5M px) are unreachable.',
  propDescriptions: {
    rowHeight:
      "Typical body-row height including density padding and borders: each row's minimum and the estimate for unmounted rows. Taller rows keep their height.",
    initialViewportHeight:
      'First-frame viewport height for the window plan; does not size the Table; measured viewport wins after mount.',
  },
};
