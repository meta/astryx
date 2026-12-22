// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file CommentHistoryLoad.test.tsx
 * @input A CommentList with edited comments and `loadVersions`, with the
 *   history dialog's module counted as it loads
 * @output Tests that the list loads none of the history dialog's code until a
 *   history opens, and that the first open loads it once and shows it
 * @position Unit test of `spec:AST-145` FR7 for edit history
 */

import type {ReactNode} from 'react';
import {act, cleanup, fireEvent, render, screen} from '@testing-library/react';
import {afterEach, beforeAll, describe, expect, it, vi} from 'vitest';

const loads = vi.hoisted(() => ({count: 0}));

vi.mock('./CommentHistoryDialog', async importOriginal => {
  loads.count += 1;
  return importOriginal();
});

import {CommentList} from './CommentList';
import {CommentLayout} from './CommentLayout';
import type {CommentThreadData, CommentUser} from './types';

beforeAll(() => {
  // jsdom has no modal top layer: showModal only marks the dialog open.
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.setAttribute('open', '');
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.removeAttribute('open');
    },
  });
});

afterEach(cleanup);

const VIEWER: CommentUser = {id: 'avery', name: 'Avery Kim'};
const COMMENTS: readonly CommentThreadData[] = [
  {
    id: 'root-1',
    author: VIEWER,
    body: 'Current version',
    createdAt: '2026-09-30T19:00:00Z',
    isEdited: true,
  },
];

function Sized({children}: {children: ReactNode}) {
  return <div style={{height: 600}}>{children}</div>;
}

describe('edit history loading (AST-145 FR7)', () => {
  it('loads the history dialog only when a history opens', async () => {
    const loadVersions = vi.fn(() => [
      {id: 'v1', body: 'Previous wording', editedAt: '2026-09-30T18:00:00Z'},
    ]);
    render(
      <Sized>
        <CommentLayout>
          <CommentList comments={COMMENTS} loadVersions={loadVersions} />
        </CommentLayout>
      </Sized>,
    );
    await act(() => new Promise<void>(resolve => setTimeout(resolve, 0)));
    expect(loads.count).toBe(0);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', {name: 'View edit history'}));
    });
    await screen.findByRole('dialog');
    expect(loads.count).toBe(1);
    expect(document.body.textContent).toContain('Previous wording');
  });
});
