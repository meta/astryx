// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TableRow.test.tsx
 * @input TableRow outside a Table and in a striped, hoverable children-mode
 *   Table, with caller props and styling
 * @output Tests that a standalone row carries its target and no row state,
 *   that the ref and DOM props reach the `tr` inside a Table, and that the
 *   styling inputs compose with the target in both places
 * @position Colocated unit tests for TableRow
 */

import * as stylex from '@stylexjs/stylex';
import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import {Table} from './Table';
import {TableBody} from './TableBody';
import {TableCell} from './TableCell';
import {TableRow, type TableRowProps} from './TableRow';

const callerStyles = stylex.create({
  row: {verticalAlign: 'top'},
});

type RowProps = Omit<TableRowProps, 'children'>;

function Standalone(props: RowProps) {
  return (
    <table>
      <tbody>
        <TableRow data-testid="row" {...props}>
          <td>Pens</td>
        </TableRow>
      </tbody>
    </table>
  );
}

function InTable(props: RowProps) {
  return (
    <Table aria-label="Orders" isStriped hasHover>
      <TableBody>
        <TableRow data-testid="row" {...props}>
          <TableCell>Pens</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  );
}

function expectComposedStyling(row: HTMLElement) {
  expect(row).toHaveClass('astryx-table-row', 'caller-row');
  const xstyleClasses =
    stylex.props(callerStyles.row).className?.split(' ') ?? [];
  expect(xstyleClasses.length).toBeGreaterThan(0);
  for (const name of xstyleClasses) {
    expect(row).toHaveClass(name);
  }
  expect(row.style.opacity).toBe('0.5');
}

const callerStyling = {
  className: 'caller-row',
  style: {opacity: 0.5},
  xstyle: [callerStyles.row],
};

describe('TableRow', () => {
  it('outside a Table renders a tr with the table-row target and no row state', () => {
    render(<Standalone />);
    const row = screen.getByTestId('row');
    expect(row.tagName).toBe('TR');
    expect(row).toHaveClass('astryx-table-row');
    expect(row).not.toHaveAttribute('style');
    expect(row).not.toHaveAttribute('data-striped');
    expect(row).not.toHaveAttribute('data-parity');
  });

  it('outside a Table, className, style and xstyle compose with the target', () => {
    render(<Standalone {...callerStyling} />);
    expectComposedStyling(screen.getByTestId('row'));
  });

  it('inside a Table, the ref and ARIA, data and event props reach the tr', () => {
    const ref = vi.fn();
    const onClick = vi.fn();
    render(
      <InTable
        ref={ref}
        aria-describedby="hint"
        data-group="stationery"
        onClick={onClick}
      />,
    );
    const row = screen.getByTestId('row');
    expect(ref).toHaveBeenCalledWith(row);
    expect(row).toHaveAttribute('aria-describedby', 'hint');
    expect(row).toHaveAttribute('data-group', 'stationery');
    fireEvent.click(screen.getByText('Pens'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('inside a striped, hoverable Table, className, style and xstyle compose with the target and the row treatment', () => {
    const plain = render(<InTable />);
    const treatmentClasses = Array.from(screen.getByTestId('row').classList);
    plain.unmount();
    render(<InTable {...callerStyling} />);
    const row = screen.getByTestId('row');
    expectComposedStyling(row);
    for (const name of treatmentClasses) {
      expect(row).toHaveClass(name);
    }
  });
});
