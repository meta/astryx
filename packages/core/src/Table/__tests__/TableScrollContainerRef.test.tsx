// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TableScrollContainerRef.test.tsx
 * @input Table rendered with and without a `scrollContainer` ref
 * @output Proof that only a Table given a ref mounts the ref reader, the
 *   component whose Effect reads the element after each commit: a Table
 *   without one has no such Effect and runs no read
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

interface Fiber {
  type: unknown;
  child: Fiber | null;
  sibling: Fiber | null;
}

/** How many ref readers React mounted under `container`. */
function readerCount(container: HTMLElement): number {
  const key = Object.keys(container).find(name =>
    name.startsWith('__reactContainer'),
  );
  const root = key
    ? (container as unknown as Record<string, Fiber>)[key]
    : null;
  let count = 0;
  const visit = (fiber: Fiber | null) => {
    for (let node = fiber; node != null; node = node.sibling) {
      if (
        typeof node.type === 'function' &&
        node.type.name === 'ScrollContainerReader'
      ) {
        count += 1;
      }
      visit(node.child);
    }
  };
  visit(root);
  return count;
}

/** Calls of `Node.contains` that ask whether a node holds a Scroll region. */
function regionReads(spy: ReturnType<typeof vi.spyOn>): number {
  return spy.mock.calls.filter(([node]: unknown[]) =>
    (node as Element | null)?.classList?.contains(
      'astryx-table-scroll-wrapper',
    ),
  ).length;
}

describe('Table scrollContainer ref reader', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('mounts no reader and runs no read in a Table without a ref', () => {
    const spy = vi.spyOn(Node.prototype, 'contains');
    const {container, rerender} = render(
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
    expect(readerCount(container)).toBe(0);
    expect(regionReads(spy)).toBe(0);
  });

  it('reads the element after each commit of a Table given a ref', () => {
    const spy = vi.spyOn(Node.prototype, 'contains');
    const {container, rerender} = render(<WithRef />);
    expect(readerCount(container)).toBe(1);
    const afterMount = regionReads(spy);
    expect(afterMount).toBeGreaterThan(0);
    rerender(<WithRef />);
    expect(regionReads(spy)).toBeGreaterThan(afterMount);
  });
});
