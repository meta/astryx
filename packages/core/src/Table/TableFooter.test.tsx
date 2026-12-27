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

/** The CSS declarations that apply to an element's StyleX classes. */
function cssDeclarationsOf(el: Element): string[] {
  const declarations: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    for (const rule of Array.from(sheet.cssRules)) {
      const text = rule.cssText;
      const brace = text.indexOf('{');
      const selector = text.slice(0, brace).replaceAll(':not(#\\#)', '').trim();
      const match = /^\.([\w-]+)$/.exec(selector);
      if (brace !== -1 && match && el.classList.contains(match[1])) {
        declarations.push(
          ...text
            .slice(brace + 1, text.lastIndexOf('}'))
            .split(';')
            .map(d => d.trim())
            .filter(Boolean),
        );
      }
    }
  }
  return declarations;
}

describe('TableFooter', () => {
  it('adds no role or inline style, and sticks to the nearest scroll container', () => {
    render(<InTable />);
    const footer = screen.getByTestId('footer');
    expect(footer.tagName).toBe('TFOOT');
    expect(footer).not.toHaveAttribute('role');
    expect(footer).not.toHaveAttribute('style');
    expect(footer.classList[0]).toBe('astryx-table-footer');
    const declarations = cssDeclarationsOf(footer);
    expect(declarations).toContain('position: sticky');
    expect(declarations).toContain('bottom: 0px');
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
