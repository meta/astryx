// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TableHeader.test.tsx
 * @input TableHeader in a children-mode Table, with caller props and styling
 * @output Tests that the `thead` takes the `ref`, ARIA, data and event props
 *   and the styling inputs, and adds no role, inline style or class of its own
 * @position Colocated unit tests for TableHeader
 */

import * as stylex from '@stylexjs/stylex';
import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import {Table} from './Table';
import {TableBody} from './TableBody';
import {TableCell} from './TableCell';
import {TableHeader, type TableHeaderProps} from './TableHeader';
import {TableHeaderCell} from './TableHeaderCell';
import {TableRow} from './TableRow';

const callerStyles = stylex.create({
  header: {verticalAlign: 'top'},
});

function InTable(props: Omit<TableHeaderProps, 'children'>) {
  return (
    <Table aria-label="Pens">
      <TableHeader data-testid="header" {...props}>
        <TableRow isHeaderRow>
          <TableHeaderCell>Color</TableHeaderCell>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow>
          <TableCell>Blue</TableCell>
        </TableRow>
      </TableBody>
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

describe('TableHeader', () => {
  it('adds no role or inline style, and sticks to the nearest scroller', () => {
    render(<InTable />);
    const header = screen.getByTestId('header');
    expect(header.tagName).toBe('THEAD');
    expect(header).not.toHaveAttribute('role');
    expect(header).not.toHaveAttribute('style');
    expect(header.classList[0]).toBe('astryx-table-header');
    const declarations = cssDeclarationsOf(header);
    expect(declarations).toContain('position: sticky');
    expect(declarations).toContain('top: var(--astryx-sticky-offset,0px)');
    expect(screen.getAllByRole('rowgroup')).toContain(header);
  });

  it('the ref reaches the thead', () => {
    const ref = vi.fn();
    render(<InTable ref={ref} />);
    expect(ref).toHaveBeenCalledWith(screen.getByTestId('header'));
  });

  it('ARIA, data and event props reach the thead', () => {
    const onClick = vi.fn();
    render(
      <InTable
        aria-describedby="hint"
        data-group="columns"
        onClick={onClick}
      />,
    );
    const header = screen.getByTestId('header');
    expect(header).toHaveAttribute('aria-describedby', 'hint');
    expect(header).toHaveAttribute('data-group', 'columns');
    fireEvent.click(screen.getByText('Color'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('className, style and xstyle compose with the target instead of replacing it', () => {
    render(
      <InTable
        className="caller-header"
        style={{verticalAlign: 'middle'}}
        xstyle={callerStyles.header}
      />,
    );
    const header = screen.getByTestId('header');
    expect(header).toHaveClass('astryx-table-header', 'caller-header');
    const xstyleClasses =
      stylex.props(callerStyles.header).className?.split(' ') ?? [];
    expect(xstyleClasses.length).toBeGreaterThan(0);
    for (const name of xstyleClasses) {
      expect(header).toHaveClass(name);
    }
    expect(header.style.verticalAlign).toBe('middle');
  });
});
