// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file tableAccessibilityGrid.listeners.test.tsx
 * @input the grid module in Table, in a file of its own, so no earlier render has
 *   started the document's interaction-modality listeners
 * @output Tests that an inert grid adds no document listener (PR3)
 * @position Unit tests for the grid plugin's listener cost
 */
import {afterEach, describe, expect, it, vi} from 'vitest';
import {cleanup, render} from '@testing-library/react';
import {Table} from '../../Table';
import type {TableColumn} from '../../types';
import {tableAccessibilityGrid} from './tableAccessibilityGrid';

interface Person extends Record<string, unknown> {
  id: string;
  name: string;
}

const people: Person[] = [
  {id: 'a', name: 'Alice'},
  {id: 'b', name: 'Bob'},
];

const columns: TableColumn<Person>[] = [{key: 'name', header: 'Name'}];

function GridTable({role}: {role?: string}) {
  return (
    <Table
      data={people}
      columns={columns}
      idKey="id"
      aria-label="People"
      role={role}
      accessibility={tableAccessibilityGrid}
    />
  );
}

function pointerListeners(calls: ReadonlyArray<ReadonlyArray<unknown>>) {
  return calls.filter(([type]) => type === 'pointerdown');
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('tableAccessibilityGrid: listener cost (PR3)', () => {
  it('adds no document listener while inert, and its input tracking once a row attaches', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const add = vi.spyOn(document, 'addEventListener');
    render(<GridTable role="table" />);
    expect(pointerListeners(add.mock.calls)).toHaveLength(0);
    cleanup();

    render(<GridTable />);
    expect(pointerListeners(add.mock.calls)).toHaveLength(1);
  });
});
