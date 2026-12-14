// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TableBody.test.tsx
 * @input TableBody in a children-mode Table, with caller props and styling
 * @output Tests that the `tbody` takes the `ref`, ARIA, data and event props
 *   and the styling inputs, and adds no role, inline style or class of its own
 * @position Unit tests for component:TableBody FR1, FR2 and AR1
 */

import * as stylex from '@stylexjs/stylex';
import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import {Table} from './Table';
import {TableBody, type TableBodyProps} from './TableBody';
import {TableCell} from './TableCell';
import {TableRow} from './TableRow';

const callerStyles = stylex.create({
  body: {verticalAlign: 'top'},
});

function InTable(props: Omit<TableBodyProps, 'children'>) {
  return (
    <Table aria-label="Pens">
      <TableBody data-testid="body" {...props}>
        <TableRow>
          <TableCell>Blue</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  );
}

describe('TableBody', () => {
  it('adds no role, inline style or class beyond its target', () => {
    render(<InTable />);
    const body = screen.getByTestId('body');
    expect(body.tagName).toBe('TBODY');
    expect(body).not.toHaveAttribute('role');
    expect(body).not.toHaveAttribute('style');
    expect(Array.from(body.classList)).toEqual(['astryx-table-body']);
    expect(screen.getByRole('rowgroup')).toBe(body);
  });

  it('the ref reaches the tbody', () => {
    const ref = vi.fn();
    render(<InTable ref={ref} />);
    expect(ref).toHaveBeenCalledWith(screen.getByTestId('body'));
  });

  it('ARIA, data and event props reach the tbody', () => {
    const onClick = vi.fn();
    render(
      <InTable aria-describedby="hint" data-group="pens" onClick={onClick} />,
    );
    const body = screen.getByTestId('body');
    expect(body).toHaveAttribute('aria-describedby', 'hint');
    expect(body).toHaveAttribute('data-group', 'pens');
    fireEvent.click(screen.getByText('Blue'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('className, style and xstyle compose with the target instead of replacing it', () => {
    render(
      <InTable
        className="caller-body"
        style={{verticalAlign: 'middle'}}
        xstyle={callerStyles.body}
      />,
    );
    const body = screen.getByTestId('body');
    expect(body).toHaveClass('astryx-table-body', 'caller-body');
    const xstyleClasses =
      stylex.props(callerStyles.body).className?.split(' ') ?? [];
    expect(xstyleClasses.length).toBeGreaterThan(0);
    for (const name of xstyleClasses) {
      expect(body).toHaveClass(name);
    }
    expect(body.style.verticalAlign).toBe('middle');
  });
});
