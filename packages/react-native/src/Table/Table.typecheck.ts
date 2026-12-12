// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Table (rn-library.md section 4). No runtime.
import {pixel, proportional, type TableProps} from './Table';

export const accepted: TableProps[] = [
  {},
  {children: null},
  {
    data: [{name: 'A', count: 1}],
    columns: [
      {
        key: 'name',
        header: 'Name',
        width: proportional(2, {minWidth: 80}),
        align: 'start',
        renderCell: row => String(row.name),
      },
      {key: 'count', width: pixel(60), align: 'end'},
    ],
    idKey: 'name',
    density: 'compact',
    dividers: 'grid',
    isStriped: true,
    hasHover: true,
    verticalAlign: 'top',
    textOverflow: 'truncate',
    id: 't',
    isHidden: false,
  },
];

export const rejected: TableProps[] = [
  // prettier-ignore
  // @ts-expect-error idKey takes a property name only (DECISIONS I2)
  {data: [], idKey: (row: unknown) => String(row)},
  // prettier-ignore
  // @ts-expect-error a column needs a key
  {columns: [{header: 'Name'}]},
  // prettier-ignore
  // @ts-expect-error a column width is made by pixel() or proportional()
  {columns: [{key: 'a', width: 120}]},
  // prettier-ignore
  // @ts-expect-error dividers is a closed set
  {dividers: 'dotted'},
  // prettier-ignore
  // @ts-expect-error plugins are web-only
  {plugins: {}},
  // prettier-ignore
  // @ts-expect-error rowIndexStart is web-only
  {rowIndexStart: 1},
  // prettier-ignore
  // @ts-expect-error rowCount is web-only
  {rowCount: 10},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {xstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {style: {}},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {accessibilityLabel: 'x'},
];
