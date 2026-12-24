// Copyright (c) Meta Platforms, Inc. and affiliates.
import {describe, expect, it} from 'vitest';
import {
  copyFixedHeightColumnRegistration,
  getLogicalPositionRenderer,
  isFixedHeightColumn,
  isRowWindowColumn,
  registerFixedHeightColumn,
  withLogicalPositionWidths,
} from './tableColumnAdmission';
import type {TableColumn} from './types';

type Row = {id: string};

function numbered(): TableColumn<Row> {
  const column: TableColumn<Row> = {
    key: 'number',
    header: '#',
    width: {type: 'pixel', value: 48},
    renderCell: () => null,
  };
  registerFixedHeightColumn(column, true, index => index + 1);
  return column;
}

describe('logical-position column widths', () => {
  it('keeps the columns array when no width is measured or every width fits', () => {
    const columns = [numbered(), {key: 'name', header: 'Name'}];
    expect(withLogicalPositionWidths(columns, new Map())).toBe(columns);
    expect(withLogicalPositionWidths(columns, new Map([[0, 40]]))).toBe(
      columns,
    );
  });

  it('widens a logical-position column to its measured width', () => {
    const columns = [numbered(), {key: 'name', header: 'Name'}];
    const sized = withLogicalPositionWidths(columns, new Map([[0, 61]]));
    expect(sized).not.toBe(columns);
    expect(sized[1]).toBe(columns[1]);
    expect(sized[0]).toMatchObject({
      key: 'number',
      width: {type: 'pixel', value: 61},
    });
    expect(isFixedHeightColumn(sized[0])).toBe(true);
    expect(getLogicalPositionRenderer(sized[0])?.(3)).toBe(4);
  });

  it('leaves columns that render no logical position unchanged', () => {
    const plain: TableColumn<Row> = {key: 'id', header: 'ID'};
    registerFixedHeightColumn(plain);
    const columns = [plain];
    expect(withLogicalPositionWidths(columns, new Map([[0, 200]]))).toBe(
      columns,
    );
  });

  it('preserves admission when a transform copies a column', () => {
    const source = numbered();
    const copy = {...source, width: {type: 'pixel' as const, value: 72}};
    copyFixedHeightColumnRegistration(source, copy);

    expect(isFixedHeightColumn(copy)).toBe(true);
    expect(getLogicalPositionRenderer(copy)?.(3)).toBe(4);
  });
});

describe('row window admission', () => {
  it("keeps a caller's renderCell column in row windowing, not in column windowing", () => {
    const custom: TableColumn<Row> = {
      key: 'name',
      header: 'Name',
      renderCell: row => row.id,
    };
    expect(isRowWindowColumn(custom)).toBe(true);
    expect(isFixedHeightColumn(custom)).toBe(false);
  });

  it('refuses a column registered as incompatible, and its copies', () => {
    const offset: TableColumn<Row> = {
      key: 'number',
      header: '#',
      renderCell: () => null,
    };
    registerFixedHeightColumn(offset, false);
    const copy = {...offset, width: {type: 'pixel' as const, value: 72}};
    copyFixedHeightColumnRegistration(offset, copy);

    expect(isRowWindowColumn(offset)).toBe(false);
    expect(isRowWindowColumn(copy)).toBe(false);
  });
});
