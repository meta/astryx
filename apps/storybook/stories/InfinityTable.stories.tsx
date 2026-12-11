// Copyright (c) Meta Platforms, Inc. and affiliates.

import {useState} from 'react';
import type {Meta, StoryObj} from '@storybook/react';
import {Button} from '@astryxdesign/core/Button';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Table, type TableColumn} from '@astryxdesign/core/Table';
import {
  useTableInfinityMeasuredRows,
  useTableInfinityVirtualization,
} from '@astryxdesign/lab';
import InfinityTableShowcase from '../../../packages/lab/blocks/InfinityTableShowcase';

const meta = {
  title: 'Lab/InfinityTable',
  component: InfinityTableShowcase,
  parameters: {layout: 'centered'},
} satisfies Meta<typeof InfinityTableShowcase>;

export default meta;
export const Archive: StoryObj<typeof meta> = {};
export const Rtl: StoryObj<typeof meta> = {
  decorators: [
    Story => (
      <div dir="rtl">
        <Story />
      </div>
    ),
  ],
};

const ROWS = 1_000_000_000;
const COLUMNS = 1_000_000;
const NOTES = [
  'Short note.',
  'A longer note that wraps onto a second line in this column.',
  'A long note that wraps over three lines in this column. The row grows to fit it, and the rows below it move down.',
  'Two words.',
];
type Sizing = 'fixed' | 'index' | 'measured';
type Row = {id: number};
const getRow = (index: number): Row => ({id: index});
const getColumn = (index: number): TableColumn<Row> =>
  index === 0
    ? {
        key: 'note',
        header: 'Note',
        // Every fifth note is empty, so its measured row is one line tall.
        renderCell: row =>
          row.id % 5 === 4
            ? ''
            : `${row.id + 1}. ${NOTES[row.id % NOTES.length]}`,
      }
    : {
        key: String(index),
        header: `Column ${index + 1}`,
        renderCell: row => `R${row.id + 1} C${index + 1}`,
      };
const rowHeightAt = (index: number) => [32, 48, 72][index % 3];
const columnWidthAt = (index: number) =>
  index === 0 ? 240 : index % 4 === 0 ? 200 : 128;

function SizesDemo() {
  const [sizing, setSizing] = useState<Sizing>('index');
  const measuredRows = useTableInfinityMeasuredRows({columnIndex: 0});
  const {tableProps, scrollToCell} = useTableInfinityVirtualization({
    rowCount: ROWS,
    columnCount: COLUMNS,
    rowHeight: sizing === 'index' ? rowHeightAt : 32,
    columnWidth: sizing === 'fixed' ? 184 : columnWidthAt,
    measuredRows: sizing === 'measured' ? measuredRows : undefined,
    sizeGeneration: sizing,
    viewportHeight: 320,
    viewportWidth: 552,
    headerHeight: 36,
    viewportLabel: 'Table viewport',
    rowScrollbarLabel: 'Scroll rows',
    columnScrollbarLabel: 'Scroll columns',
    getRow,
    getColumn,
  });
  return (
    <VStack gap={3}>
      <SegmentedControl
        label="Row and column sizes"
        value={sizing}
        onChange={value => setSizing(value as Sizing)}>
        <SegmentedControlItem value="fixed" label="Fixed" />
        <SegmentedControlItem value="index" label="By index" />
        <SegmentedControlItem value="measured" label="Measured" />
      </SegmentedControl>
      <HStack gap={2}>
        <Button
          label="First"
          variant="secondary"
          onClick={() => scrollToCell(0, 0)}
        />
        <Button
          label="Middle"
          variant="secondary"
          onClick={() => scrollToCell(ROWS / 2, 0)}
        />
        <Button
          label="Last"
          variant="secondary"
          onClick={() => scrollToCell(ROWS - 1, COLUMNS - 1)}
        />
      </HStack>
      <Table {...tableProps} idKey="id" aria-label="Sizes table" />
    </VStack>
  );
}

/** Rows and columns of one size, of a size by index, or rows measured from their note. */
export const Sizes: StoryObj<typeof meta> = {
  render: () => <SizesDemo />,
};
