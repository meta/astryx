// Copyright (c) Meta Platforms, Inc. and affiliates.

import * as stylex from '@stylexjs/stylex';
import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import {Table} from './Table';
import {TableBody} from './TableBody';
import {TableCell, type TableCellProps} from './TableCell';
import {TableRow} from './TableRow';

const callerStyles = stylex.create({
  cell: {minInlineSize: 0},
});

function InTable({
  density,
  ...cellProps
}: TableCellProps & {density?: 'compact' | 'balanced' | 'spacious'}) {
  return (
    <Table density={density}>
      <TableBody>
        <TableRow>
          <TableCell data-testid="cell" {...cellProps} />
        </TableRow>
      </TableBody>
    </Table>
  );
}

describe('TableCell anatomy', () => {
  it.each(['compact', 'balanced', 'spacious'] as const)(
    'inside a %s Table, the td carries the table-cell target with that density',
    density => {
      render(<InTable density={density}>Alice</InTable>);
      const cell = screen.getByTestId('cell');
      expect(cell.tagName).toBe('TD');
      expect(cell).toHaveClass('astryx-table-cell');
      expect(cell).toHaveAttribute('data-density', density);
      expect(cell).toHaveTextContent('Alice');
    },
  );

  it('outside a Table, the td carries the target and no density', () => {
    render(
      <table>
        <tbody>
          <tr>
            <TableCell data-testid="cell">Alice</TableCell>
          </tr>
        </tbody>
      </table>,
    );
    const cell = screen.getByTestId('cell');
    expect(cell).toHaveClass('astryx-table-cell');
    expect(cell).not.toHaveAttribute('data-density');
  });

  it('keeps the native cell role and the caller relationships', () => {
    render(
      <InTable scope="row" headers="name-col" colSpan={2} rowSpan={3}>
        Alice
      </InTable>,
    );
    const cell = screen.getByTestId('cell');
    expect(cell).not.toHaveAttribute('role');
    expect(cell).toHaveAttribute('scope', 'row');
    expect(cell).toHaveAttribute('headers', 'name-col');
    expect(cell).toHaveAttribute('colspan', '2');
    expect(cell).toHaveAttribute('rowspan', '3');
  });
});

describe('TableCell context actions', () => {
  it('an empty action list puts the content straight in the td and opens no menu', () => {
    render(<InTable contextMenuActions={[]}>Alice</InTable>);
    const content = screen.getByText('Alice');
    expect(content).toBe(screen.getByTestId('cell'));
    fireEvent.contextMenu(content);
    expect(
      screen.queryByRole('menuitem', {hidden: true}),
    ).not.toBeInTheDocument();
  });

  it('an action list opens on a secondary click inside the cell', () => {
    const onSelect = vi.fn();
    render(
      <InTable contextMenuActions={[{id: 'copy', label: 'Copy', onSelect}]}>
        Alice
      </InTable>,
    );
    fireEvent.contextMenu(screen.getByText('Alice'));
    const [item] = screen.getAllByRole('menuitem', {
      name: 'Copy',
      hidden: true,
    });
    fireEvent.click(item);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('a getter resolves the actions when the menu opens, not before', () => {
    const getActions = vi.fn(() => [
      {id: 'copy', label: 'Copy', onSelect: () => {}},
    ]);
    render(<InTable contextMenuActions={getActions}>Alice</InTable>);
    expect(getActions).not.toHaveBeenCalled();
    fireEvent.contextMenu(screen.getByText('Alice'));
    expect(getActions).toHaveBeenCalled();
    expect(
      screen.getAllByRole('menuitem', {name: 'Copy', hidden: true}).length,
    ).toBeGreaterThan(0);
  });
});

describe('TableCell caller props', () => {
  it('DOM, ARIA, data and event props reach the td', () => {
    const onClick = vi.fn();
    render(
      <InTable
        id="alice-cell"
        aria-describedby="hint"
        data-row="1"
        onClick={onClick}>
        Alice
      </InTable>,
    );
    const cell = screen.getByTestId('cell');
    expect(cell).toHaveAttribute('id', 'alice-cell');
    expect(cell).toHaveAttribute('aria-describedby', 'hint');
    expect(cell).toHaveAttribute('data-row', '1');
    fireEvent.click(cell);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('className, style and xstyle compose with the target instead of replacing it', () => {
    render(
      <InTable
        className="caller-cell"
        style={{minInlineSize: '120px'}}
        xstyle={callerStyles.cell}>
        Alice
      </InTable>,
    );
    const cell = screen.getByTestId('cell');
    expect(cell).toHaveClass('astryx-table-cell', 'caller-cell');
    for (const name of stylex.props(callerStyles.cell).className!.split(' ')) {
      expect(cell).toHaveClass(name);
    }
    expect(cell.style.minInlineSize).toBe('120px');
  });

  it('the ref reaches the td in a cell with actions', () => {
    const ref = vi.fn();
    render(
      <InTable
        ref={ref}
        contextMenuActions={[{id: 'copy', label: 'Copy', onSelect: () => {}}]}>
        Alice
      </InTable>,
    );
    expect(ref).toHaveBeenCalledWith(screen.getByTestId('cell'));
  });
});
