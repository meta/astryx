// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TableFooter.test.tsx
 * @input TableFooter in a children-mode Table, with caller props and styling
 * @output Tests that the `tfoot` takes the `ref`, ARIA, data and event props
 *   and the styling inputs, and adds no role, inline style or class of its own
 * @position Colocated unit tests for TableFooter
 */

import * as stylex from '@stylexjs/stylex';
import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import {Table} from './Table';
import {TableBody} from './TableBody';
import {TableCell} from './TableCell';
import {TableFooter, type TableFooterProps} from './TableFooter';
import {TableRow} from './TableRow';

const callerStyles = stylex.create({
  footer: {verticalAlign: 'top'},
});

function InTable(props: Omit<TableFooterProps, 'children'>) {
  return (
    <Table aria-label="Order">
      <TableBody>
        <TableRow>
          <TableCell>Pens</TableCell>
        </TableRow>
      </TableBody>
      <TableFooter data-testid="footer" {...props}>
        <TableRow>
          <TableCell>Total</TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  );
}

describe('TableFooter', () => {
  it('adds no role, inline style or class beyond its target', () => {
    render(<InTable />);
    const footer = screen.getByTestId('footer');
    expect(footer.tagName).toBe('TFOOT');
    expect(footer).not.toHaveAttribute('role');
    expect(footer).not.toHaveAttribute('style');
    expect(Array.from(footer.classList)).toEqual(['astryx-table-footer']);
    expect(screen.getAllByRole('rowgroup')).toContain(footer);
  });

  it('the ref reaches the tfoot', () => {
    const ref = vi.fn();
    render(<InTable ref={ref} />);
    expect(ref).toHaveBeenCalledWith(screen.getByTestId('footer'));
  });

  it('ARIA, data and event props reach the tfoot', () => {
    const onClick = vi.fn();
    render(
      <InTable aria-describedby="hint" data-group="totals" onClick={onClick} />,
    );
    const footer = screen.getByTestId('footer');
    expect(footer).toHaveAttribute('aria-describedby', 'hint');
    expect(footer).toHaveAttribute('data-group', 'totals');
    fireEvent.click(screen.getByText('Total'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('className, style and xstyle compose with the target instead of replacing it', () => {
    render(
      <InTable
        className="caller-footer"
        style={{verticalAlign: 'middle'}}
        xstyle={callerStyles.footer}
      />,
    );
    const footer = screen.getByTestId('footer');
    expect(footer).toHaveClass('astryx-table-footer', 'caller-footer');
    const xstyleClasses =
      stylex.props(callerStyles.footer).className?.split(' ') ?? [];
    expect(xstyleClasses.length).toBeGreaterThan(0);
    for (const name of xstyleClasses) {
      expect(footer).toHaveClass(name);
    }
    expect(footer.style.verticalAlign).toBe('middle');
  });
});
