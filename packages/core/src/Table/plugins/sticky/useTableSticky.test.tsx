// Copyright (c) Meta Platforms, Inc. and affiliates.

import {render, renderHook, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {describe, expect, it} from 'vitest';
import {Table} from '../../Table';
import {TableBody} from '../../TableBody';
import {TableCell} from '../../TableCell';
import {TableFooter} from '../../TableFooter';
import {TableHeader} from '../../TableHeader';
import {TableHeaderCell} from '../../TableHeaderCell';
import {TableRow} from '../../TableRow';
import {useTableSticky} from './useTableSticky';
import type {UseTableStickyConfig} from './useTableSticky';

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

const data = Array.from({length: 5}, (_, i) => ({
  id: `r${i}`,
  name: `Row ${i}`,
}));
const columns = [{key: 'name', header: 'Name'}];

function DataTable(config: UseTableStickyConfig) {
  const sticky = useTableSticky(config);
  return (
    <Table
      aria-label="Rows"
      data={data}
      columns={columns}
      idKey="id"
      sticky={sticky}
    />
  );
}

function PartsTable(config: UseTableStickyConfig) {
  const sticky = useTableSticky(config);
  return (
    <Table aria-label="Parts" sticky={sticky}>
      <TableHeader>
        <TableRow>
          <TableHeaderCell>Name</TableHeaderCell>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow>
          <TableCell>Row 1</TableCell>
        </TableRow>
      </TableBody>
      <TableFooter>
        <TableRow>
          <TableCell>Total</TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  );
}

const thead = () => screen.getByRole('table').querySelector('thead')!;
const tfoot = () => screen.getByRole('table').querySelector('tfoot')!;

describe('useTableSticky', () => {
  it('without sticky, the header and footer do not stick', () => {
    render(
      <Table aria-label="Plain" data={data} columns={columns} idKey="id" />,
    );
    expect(cssDeclarationsOf(thead())).not.toContain('position: sticky');
  });

  it('sticks the header at the top by default', () => {
    render(<DataTable />);
    expect(cssDeclarationsOf(thead())).toContain('position: sticky');
    expect(thead().getAttribute('style') ?? '').toMatch(
      /calc\(0px - var\(--container-padding-block-start, 0px\)\)/,
    );
  });

  it('applies the header offset in pixels', () => {
    render(<DataTable headerOffset={48} />);
    expect(thead().getAttribute('style') ?? '').toMatch(
      /calc\(48px - var\(--container-padding-block-start, 0px\)\)/,
    );
  });

  it('isHeaderSticky={false} leaves the header in flow', () => {
    render(<DataTable isHeaderSticky={false} />);
    expect(cssDeclarationsOf(thead())).not.toContain('position: sticky');
  });

  it('works in a Table built from parts, footer only with isFooterSticky', () => {
    const {unmount} = render(<PartsTable />);
    expect(cssDeclarationsOf(thead())).toContain('position: sticky');
    expect(cssDeclarationsOf(tfoot())).not.toContain('position: sticky');
    unmount();
    render(<PartsTable isFooterSticky footerOffset={8} />);
    expect(cssDeclarationsOf(tfoot())).toContain('position: sticky');
    expect(tfoot().getAttribute('style') ?? '').toMatch(
      /calc\(8px - var\(--container-padding-block-end, 0px\)\)/,
    );
  });

  it('isolates the scroll area while a section sticks', () => {
    render(<DataTable />);
    const region = screen
      .getByRole('table')
      .closest('[data-container-corner]')!;
    expect(cssDeclarationsOf(region)).toContain('isolation: isolate');
  });

  it('returns the same frozen capability while its settings stay the same', () => {
    const {result, rerender} = renderHook(
      ({offset}: {offset: number}) => useTableSticky({headerOffset: offset}),
      {initialProps: {offset: 4}},
    );
    const first = result.current;
    expect(Object.isFrozen(first)).toBe(true);
    rerender({offset: 4});
    expect(result.current).toBe(first);
    rerender({offset: 8});
    expect(result.current).not.toBe(first);
  });

  it('gives body rows scroll margins clear of the stuck header and footer', () => {
    render(<PartsTable isFooterSticky headerOffset={12} footerOffset={8} />);
    const bodyRow = screen.getByRole('table').querySelector('tbody tr')!;
    const style = bodyRow.getAttribute('style') ?? '';
    expect(style).toMatch(/--_table-sticky-header-size, calc\(/);
    expect(style).toMatch(/\+ 12px\)/);
    expect(style).toMatch(/var\(--_table-sticky-footer-size, 0px\) \+ 8px\)/);
    const headerRow = thead().querySelector('tr')!;
    expect(headerRow.getAttribute('style') ?? '').not.toMatch(
      /sticky-header-size/,
    );
  });

  it('writes the stuck header height to the table and removes it on unmount', () => {
    const {unmount} = render(<PartsTable />);
    const table = screen.getByRole('table');
    expect(table.style.getPropertyValue('--_table-sticky-header-size')).toMatch(
      /px$/,
    );
    expect(table.style.getPropertyValue('--_table-sticky-footer-size')).toBe(
      '',
    );
    unmount();
    expect(table.style.getPropertyValue('--_table-sticky-header-size')).toBe(
      '',
    );
  });

  it('a Table nested in a body cell does not inherit the outer sticky header', () => {
    function Outer() {
      const sticky = useTableSticky();
      return (
        <Table aria-label="Outer" sticky={sticky}>
          <TableBody>
            <TableRow>
              <TableCell>
                <Table aria-label="Inner">
                  <TableHeader>
                    <TableRow>
                      <TableHeaderCell>Inner</TableHeaderCell>
                    </TableRow>
                  </TableHeader>
                </Table>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      );
    }
    render(<Outer />);
    const inner = screen
      .getByRole('table', {name: 'Inner'})
      .querySelector('thead')!;
    expect(cssDeclarationsOf(inner)).not.toContain('position: sticky');
  });

  it('keeps rows mounted, with their state and focus, when sticky comes and goes', async () => {
    const user = userEvent.setup();
    const inputColumns = [
      {
        key: 'name',
        header: 'Name',
        renderCell: () => <input aria-label="Note" />,
      },
    ];
    function Toggled({isOn}: {isOn: boolean}) {
      const sticky = useTableSticky({headerOffset: 12});
      return (
        <Table
          aria-label="Rows"
          data={data.slice(0, 1)}
          columns={inputColumns}
          idKey="id"
          sticky={isOn ? sticky : undefined}
        />
      );
    }
    const {rerender} = render(<Toggled isOn={false} />);
    const input = screen.getByRole<HTMLInputElement>('textbox', {name: 'Note'});
    await user.type(input, 'kept');
    for (const isOn of [true, false]) {
      rerender(<Toggled isOn={isOn} />);
      expect(cssDeclarationsOf(thead()).includes('position: sticky')).toBe(
        isOn,
      );
      expect(screen.getByRole('textbox', {name: 'Note'})).toBe(input);
      expect(input).toHaveValue('kept');
      expect(input).toHaveFocus();
    }
  });
});
