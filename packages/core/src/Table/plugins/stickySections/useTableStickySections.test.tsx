// Copyright (c) Meta Platforms, Inc. and affiliates.

import {render, renderHook, screen} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {Table} from '../../Table';
import {TableBody} from '../../TableBody';
import {TableCell} from '../../TableCell';
import {TableFooter} from '../../TableFooter';
import {TableHeader} from '../../TableHeader';
import {TableHeaderCell} from '../../TableHeaderCell';
import {TableRow} from '../../TableRow';
import {useTableStickySections} from './useTableStickySections';
import type {UseTableStickySectionsConfig} from './useTableStickySections';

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

function DataTable(config: UseTableStickySectionsConfig) {
  const sticky = useTableStickySections(config);
  return (
    <Table
      aria-label="Rows"
      data={data}
      columns={columns}
      idKey="id"
      plugins={{sticky}}
    />
  );
}

function PartsTable(config: UseTableStickySectionsConfig) {
  const sticky = useTableStickySections(config);
  return (
    <Table aria-label="Parts" plugins={{sticky}}>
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

describe('useTableStickySections', () => {
  it('without the plugin, the header and footer do not stick', () => {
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

  it('returns the same plugin object while its settings stay the same', () => {
    const {result, rerender} = renderHook(() =>
      useTableStickySections({headerOffset: 4}),
    );
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
  });
});
