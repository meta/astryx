// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file cutTextOnKeyboardFocus.test.tsx
 * @input A truncating Table, whose header cells use the hook, while the test
 *   holds the browser's animation frames
 * @output Proof that mounting the table, and the frames after it, load none
 *   of the hook's module
 * @position Unit evidence for cutTextOnKeyboardFocus.tsx; the focus that
 *   loads it is in Table/TableHeaderCell.truncationTooltip.test.tsx
 */

import {act, render} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {Table} from '../Table/Table';
import type {TableColumn} from '../Table/types';

const imports = vi.hoisted(() => ({count: 0}));

vi.mock('./cutText', async importOriginal => {
  imports.count += 1;
  return importOriginal();
});

interface Row extends Record<string, unknown> {
  payout: string;
}

const rows: Row[] = [{payout: '$1,200'}];
const columns: TableColumn<Row>[] = [
  {key: 'payout', header: 'Pending payout this quarter'},
];

afterEach(() => {
  vi.restoreAllMocks();
});

describe('useCutTextOnKeyboardFocus', () => {
  it('loads its module on the first keyboard focus, not when a table mounts', async () => {
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => {
      frames.push(callback);
      return frames.length;
    });
    render(<Table textOverflow="truncate" data={rows} columns={columns} />);
    act(() => {
      for (const frame of frames.splice(0)) {
        frame(performance.now());
      }
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 50));
    });
    expect(imports.count).toBe(0);
  });
});
