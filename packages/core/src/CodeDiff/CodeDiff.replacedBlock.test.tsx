// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file CodeDiff.replacedBlock.test.tsx
 * @input CodeDiff, with diffTexts replaced by a stub that returns the model
 *   of a change too large to compare line by line
 * @output Tests the replaced block's fold, its control, and the annotations
 *   that open it (FR10, FR12)
 * @position Testing; a real replaced block needs a change past the line
 *   diff's work bound, which diffTexts.test.ts covers
 */

import {describe, it, expect, vi} from 'vitest';
import {render, screen, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {CodeDiff} from './CodeDiff';
import type * as DiffTextsModule from './diffTexts';
import type {DiffFile} from './diffTypes';

const {LINE_COUNT, REPLACED} = vi.hoisted(() => {
  // The model a change too large to compare line by line reads into:
  // shared context, every old line removed, every new line added.
  const LINE_COUNT = 3;
  const numbers = Array.from({length: LINE_COUNT}, (_, i) => i);
  const REPLACED: DiffFile = {
    oldPath: 'big.txt',
    newPath: 'big.txt',
    status: 'modified',
    isBinary: false,
    hunks: [
      {
        header: `@@ -1,${LINE_COUNT + 2} +1,${LINE_COUNT + 2} @@`,
        oldStart: 1,
        oldLines: LINE_COUNT + 2,
        newStart: 1,
        newLines: LINE_COUNT + 2,
        isReplacedBlock: true,
        lines: [
          {
            kind: 'context',
            content: 'head',
            oldLineNumber: 1,
            newLineNumber: 1,
          },
          ...numbers.map(i => ({
            kind: 'removed' as const,
            content: `old ${i}`,
            oldLineNumber: i + 2,
            newLineNumber: null,
          })),
          ...numbers.map(i => ({
            kind: 'added' as const,
            content: `new ${i}`,
            oldLineNumber: null,
            newLineNumber: i + 2,
          })),
          {
            kind: 'context',
            content: 'tail',
            oldLineNumber: LINE_COUNT + 2,
            newLineNumber: LINE_COUNT + 2,
          },
        ],
      },
    ],
  };
  return {LINE_COUNT, REPLACED};
});

vi.mock('./diffTexts', async importOriginal => ({
  ...(await importOriginal<typeof DiffTextsModule>()),
  diffTexts: (): DiffFile => structuredClone(REPLACED),
}));

/** Any two texts: the stub reads every input into the replaced block. */
const INPUT = {before: 'old text', after: 'new text', path: 'big.txt'};

const CHANGE_LABELS = {added: 'Added', removed: 'Removed'} as const;

/**
 * The code cells of changed lines, in document order. A code cell follows
 * its marker cell, which holds the line's hidden "Added" or "Removed" label.
 */
function changedCodeCells(
  root: ParentNode,
  kind?: 'added' | 'removed',
): Element[] {
  const labels: ReadonlyArray<string> =
    kind == null ? Object.values(CHANGE_LABELS) : [CHANGE_LABELS[kind]];
  return Array.from(root.querySelectorAll('td, [role="cell"]')).filter(cell => {
    const marker = cell.previousElementSibling;
    return (
      marker != null &&
      Array.from(marker.querySelectorAll('span')).some(
        span =>
          span.childElementCount === 0 &&
          labels.includes(span.textContent ?? ''),
      )
    );
  });
}

function codeRows(container: HTMLElement) {
  return Array.from(container.querySelectorAll('tbody tr'));
}

const PANE_NAMES = {old: 'Original code', new: 'Changed code'} as const;

/** A split-view pane: the scroller named for its side. */
function pane(container: HTMLElement, side: 'old' | 'new') {
  return within(container).getByRole('group', {name: PANE_NAMES[side]});
}

/** A split-view pane's rows, after its column-header row. */
function paneRows(container: HTMLElement, side: 'old' | 'new') {
  return Array.from(
    pane(container, side).querySelectorAll('[role="row"]'),
  ).slice(1);
}

/**
 * The inline highlights inside changed code cells: a cell's direct span
 * children that are not syntax tokens.
 */
function changedText(container: HTMLElement, kind: 'added' | 'removed') {
  return changedCodeCells(container, kind)
    .flatMap(cell =>
      Array.from(cell.children).filter(
        child =>
          child.tagName === 'SPAN' &&
          !child.className.includes('astryx-token-'),
      ),
    )
    .map(span => span.textContent);
}

describe('CodeDiff', () => {
  describe('replaced blocks', () => {
    it('folds the changed lines behind a labeled control', () => {
      const {container} = render(<CodeDiff source={INPUT} />);
      expect(screen.getByText('Large change: 6 lines')).toBeTruthy();
      const button = screen.getByRole('button', {name: 'Show full diff'});
      expect(button.getAttribute('aria-expanded')).toBe('false');
      // The hunk header, the leading context, the fold, the trailing context.
      expect(codeRows(container)).toHaveLength(4);
      expect(changedCodeCells(container, 'removed')[0] ?? null).toBeNull();
      expect(screen.getByText('head')).toBeTruthy();
      expect(screen.getByText('tail')).toBeTruthy();
      // The header still counts the whole change.
      expect(screen.getByText('3 lines added, 3 lines removed')).toBeTruthy();
    });

    it('shows and hides the full diff from the keyboard', async () => {
      const user = userEvent.setup();
      const {container} = render(<CodeDiff source={INPUT} />);
      const button = screen.getByRole('button', {name: 'Show full diff'});
      button.focus();
      await user.keyboard('{Enter}');
      const hide = screen.getByRole('button', {name: 'Hide full diff'});
      expect(hide.getAttribute('aria-expanded')).toBe('true');
      expect(hide).toBe(document.activeElement);
      expect(changedCodeCells(container, 'removed')).toHaveLength(LINE_COUNT);
      expect(changedCodeCells(container, 'added')).toHaveLength(LINE_COUNT);
      await user.keyboard(' ');
      expect(
        screen
          .getByRole('button', {name: 'Show full diff'})
          .getAttribute('aria-expanded'),
      ).toBe('false');
      expect(changedCodeCells(container, 'added')[0] ?? null).toBeNull();
    });

    it('gives the expanded block no inline highlight', async () => {
      const user = userEvent.setup();
      const {container} = render(<CodeDiff source={INPUT} />);
      await user.click(screen.getByRole('button', {name: 'Show full diff'}));
      expect(changedText(container, 'removed')).toEqual([]);
      expect(changedText(container, 'added')).toEqual([]);
    });

    it('puts one control in split view and labels the fold on both sides', async () => {
      const user = userEvent.setup();
      const {container} = render(<CodeDiff source={INPUT} viewMode="split" />);
      expect(
        screen.getAllByRole('button', {name: 'Show full diff'}),
      ).toHaveLength(1);
      for (const side of ['old', 'new'] as const) {
        const rows = paneRows(container, side);
        // The hunk header, the leading context, the fold, the trailing context.
        expect(rows).toHaveLength(4);
        expect(rows[2].textContent).toContain('Large change: 6 lines');
      }
      await user.click(screen.getByRole('button', {name: 'Show full diff'}));
      expect(paneRows(container, 'old')).toHaveLength(4 + LINE_COUNT);
      expect(paneRows(container, 'new')).toHaveLength(4 + LINE_COUNT);
    });

    it('folds the block again for a new file', async () => {
      const user = userEvent.setup();
      const {rerender} = render(<CodeDiff source={INPUT} />);
      await user.click(screen.getByRole('button', {name: 'Show full diff'}));
      rerender(<CodeDiff source={{...INPUT, after: 'another text'}} />);
      expect(screen.getByRole('button', {name: 'Show full diff'})).toBeTruthy();
    });

    it('opens a block that holds an annotated line, and can still fold it', async () => {
      const user = userEvent.setup();
      const {container} = render(
        <CodeDiff
          source={INPUT}
          renderLineAnnotation={ref =>
            ref.side === 'old' && ref.lineNumber === 3 ? (
              <span>Why was this removed?</span>
            ) : null
          }
        />,
      );
      expect(screen.getByText('Why was this removed?')).toBeTruthy();
      const hide = screen.getByRole('button', {name: 'Hide full diff'});
      expect(hide.getAttribute('aria-expanded')).toBe('true');
      await user.click(hide);
      expect(screen.queryByText('Why was this removed?')).toBeNull();
      expect(changedCodeCells(container, 'removed')[0] ?? null).toBeNull();
    });

    it('keeps a block folded when its annotations render nothing', () => {
      render(
        <CodeDiff
          source={INPUT}
          renderLineAnnotation={ref => (ref.side === 'old' ? '' : false)}
        />,
      );
      expect(
        screen
          .getByRole('button', {name: 'Show full diff'})
          .getAttribute('aria-expanded'),
      ).toBe('false');
    });
  });

  it('calls renderLineAnnotation once for each line in a render, also in an open block', () => {
    const seen: string[] = [];
    render(
      <CodeDiff
        source={INPUT}
        renderLineAnnotation={ref => {
          seen.push(`${ref.side}${ref.lineNumber}`);
          return ref.side === 'old' && ref.lineNumber === 3 ? (
            <span>Note</span>
          ) : null;
        }}
      />,
    );
    expect(screen.getByRole('button', {name: 'Hide full diff'})).toBeTruthy();
    // Head, three removed, three added, and tail, each as often as the
    // others: once for each render.
    const counts = new Map<string, number>();
    for (const key of seen) {
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    expect(counts.size).toBe(2 + LINE_COUNT * 2);
    expect(new Set(counts.values()).size).toBe(1);
  });
});
