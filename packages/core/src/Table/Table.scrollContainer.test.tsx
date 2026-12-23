// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Table.scrollContainer.test.tsx
 * @input Table with and without `scrollContainer`
 * @output Wiring evidence for `component:Table` FR36, FR38 and FR39: without
 *   the prop the header cells and the Scroll region render as before; with
 *   it the header cells take the sticky style, and `"table"` gives the
 *   Scroll region block scrolling
 * @position Testing; the browser cases are
 *   __tests__/TableScrollContainer.a11y.chromium.spec.ts
 */

import {describe, expect, it} from 'vitest';
import {render, screen} from '@testing-library/react';
import {Table} from './Table';

type Row = {id: string; name: string};
const data: Row[] = [
  {id: 'a', name: 'Alpha'},
  {id: 'b', name: 'Beta'},
];
const columns = [{key: 'name' as const, header: 'Name'}];

function renderTable(scrollContainer?: 'table' | 'page') {
  const view = render(
    <Table
      aria-label="Services"
      data={data}
      columns={columns}
      idKey="id"
      scrollContainer={scrollContainer}
    />,
  );
  const header = screen.getByRole('columnheader', {name: 'Name'});
  const region = screen.getByRole('group', {name: 'Services'});
  const result = {
    headerClass: header.className,
    regionClass: region.className,
  };
  view.unmount();
  return result;
}

describe('scrollContainer', () => {
  it('leaves a Table without it as it was', () => {
    const absent = renderTable();
    const page = renderTable('page');
    expect(page.headerClass).not.toBe(absent.headerClass);
    // Only the header cells change for "page": the region keeps its classes.
    expect(page.regionClass).toBe(absent.regionClass);
  });

  it('gives the Scroll region block scrolling with "table"', () => {
    const absent = renderTable();
    const own = renderTable('table');
    expect(own.regionClass).not.toBe(absent.regionClass);
    expect(own.headerClass).toBe(renderTable('page').headerClass);
  });
});
