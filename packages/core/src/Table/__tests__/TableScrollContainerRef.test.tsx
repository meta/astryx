// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TableScrollContainerRef.test.tsx
 * @input Table rendered with and without a `scrollContainer` ref
 * @output Proof that only a Table given a ref reads the ref's element after
 *   its commits: a Table without one runs no read
 * @position Unit check of the Table's ref reader; the browser specs beside it
 *   cover where the header sticks
 */

import {useRef} from 'react';
import {cleanup, render} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {Table} from '../Table';
import type {TableColumn} from '../types';

interface Row extends Record<string, unknown> {
  id: string;
  name: string;
}
const rows: Row[] = [
  {id: '1', name: 'One'},
  {id: '2', name: 'Two'},
];
const columns: TableColumn<Row>[] = [{key: 'name', header: 'Name'}];

function WithRef() {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div ref={ref}>
      <Table
        aria-label="With a ref"
        data={rows}
        columns={columns}
        idKey="id"
        scrollContainer={ref}
      />
    </div>
  );
}

/** Calls of `Node.contains` that ask whether a node holds a `<table>`. */
function tableReads(spy: ReturnType<typeof vi.spyOn>): number {
  return spy.mock.calls.filter(
    ([node]: unknown[]) => node instanceof HTMLTableElement,
  ).length;
}

describe('Table scrollContainer ref reader', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('runs no read in a Table without a ref, across commits', () => {
    const spy = vi.spyOn(Node.prototype, 'contains');
    const {rerender} = render(
      <Table aria-label="Plain" data={rows} columns={columns} idKey="id" />,
    );
    rerender(
      <Table
        aria-label="Plain"
        data={[...rows]}
        columns={columns}
        idKey="id"
      />,
    );
    rerender(
      <Table
        aria-label="Plain"
        data={rows}
        columns={columns}
        idKey="id"
        scrollContainer="page"
      />,
    );
    expect(tableReads(spy)).toBe(0);
  });

  it('reads the element after each commit of a Table given a ref', () => {
    const spy = vi.spyOn(Node.prototype, 'contains');
    const {rerender} = render(<WithRef />);
    const afterMount = tableReads(spy);
    expect(afterMount).toBeGreaterThan(0);
    rerender(<WithRef />);
    expect(tableReads(spy)).toBeGreaterThan(afterMount);
  });
});
