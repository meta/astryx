// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, it, expect, vi} from 'vitest';
import {act, fireEvent, render, screen, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {createRef} from 'react';
import * as stylex from '@stylexjs/stylex';
import {rtlStyles} from '../utils/rtlStyles';
import {CodeDiff} from './CodeDiff';
import type {CodeDiffLineRef} from './CodeDiff';
import type {DiffFile} from './diffTypes';
import {patchOf} from './__tests__/patchOf';
import {dockerfile} from '../CodeBlock/languages/dockerfile';
import {graphql} from '../CodeBlock/languages/graphql';
import {createCodeLanguage} from '../CodeBlock/grammar';

const FILE: DiffFile = {
  oldPath: 'src/greet.ts',
  newPath: 'src/greet.ts',
  status: 'modified',
  isBinary: false,
  hunks: [
    {
      header: '@@ -1,4 +1,5 @@',
      oldStart: 1,
      oldLines: 4,
      newStart: 1,
      newLines: 5,
      lines: [
        {
          kind: 'context',
          content: 'export function greet(name: string) {',
          oldLineNumber: 1,
          newLineNumber: 1,
        },
        {
          kind: 'removed',
          content: "  return 'Hello ' + name;",
          oldLineNumber: 2,
          newLineNumber: null,
        },
        {
          kind: 'added',
          content: "  const greeting = 'Hello';",
          oldLineNumber: null,
          newLineNumber: 2,
        },
        {
          kind: 'added',
          content: '  return `${greeting}, ${name}`;',
          oldLineNumber: null,
          newLineNumber: 3,
        },
        {kind: 'context', content: '}', oldLineNumber: 3, newLineNumber: 4},
        {kind: 'context', content: '', oldLineNumber: 4, newLineNumber: 5},
      ],
    },
  ],
};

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
function highlights(container: HTMLElement, kind?: 'added' | 'removed') {
  const cells = changedCodeCells(container, kind);
  return Array.from(cells).flatMap(cell =>
    Array.from(cell.children).filter(
      child =>
        child.tagName === 'SPAN' && !child.className.includes('astryx-token-'),
    ),
  );
}

/** The line-number buttons, found by the names they report. */
function lineButtons() {
  return screen.queryAllByRole('button', {
    name: /^(Original|Changed) line \d+$/,
  });
}

/** The empty, hidden marker spans: bars, and forced-colors-only bars. */
function emptyMarkers(container: HTMLElement) {
  return Array.from(
    container.querySelectorAll('span[aria-hidden="true"]:empty'),
  );
}

/** A file whose one line `removed` became `added`. */
function pairOf(removed: string, added: string): DiffFile {
  return {
    oldPath: 'a.ts',
    newPath: 'a.ts',
    status: 'modified',
    isBinary: false,
    hunks: [
      {
        header: '@@ -1 +1 @@',
        oldStart: 1,
        oldLines: 1,
        newStart: 1,
        newLines: 1,
        lines: [
          {
            kind: 'removed',
            content: removed,
            oldLineNumber: 1,
            newLineNumber: null,
          },
          {
            kind: 'added',
            content: added,
            oldLineNumber: null,
            newLineNumber: 1,
          },
        ],
      },
    ],
  };
}

function changedText(container: HTMLElement, kind: 'added' | 'removed') {
  return highlights(container, kind).map(span => span.textContent);
}

describe('CodeDiff', () => {
  it('renders the path, the change counts, and every line', () => {
    render(<CodeDiff source={{patch: patchOf(FILE)}} />);
    expect(screen.getByText('src/greet.ts')).toBeInTheDocument();
    expect(screen.getByText('+2')).toBeInTheDocument();
    expect(screen.getByText('−1')).toBeInTheDocument();
    expect(
      screen.getByText('2 lines added, 1 line removed'),
    ).toBeInTheDocument();
    expect(screen.getByText('@@ -1,4 +1,5 @@')).toBeInTheDocument();
    expect(screen.getByText('const')).toBeInTheDocument();
  });

  it('keeps code text intact through syntax highlighting', () => {
    const {container} = render(<CodeDiff source={{patch: patchOf(FILE)}} />);
    const removed = changedCodeCells(container, 'removed')[0] ?? null;
    expect(removed?.textContent).toBe("  return 'Hello ' + name;");
    // ts inferred from the extension: tokens are painted with span classes.
    expect(container.querySelector('.astryx-token-keyword')).not.toBeNull();
  });

  it('paints each row on its own when a hunk starts inside a docstring', () => {
    const patch = [
      '--- a/src/load.py',
      '+++ b/src/load.py',
      '@@ -3,7 +3,7 @@ def load(path):',
      '     More.',
      '     """',
      '     data = open(path).read()',
      '-    return data',
      '+    return data.strip()',
      ' ',
      ' def save(path, text):',
      '     """Save."""',
      '',
    ].join('\n');
    const {container} = render(<CodeDiff source={{patch}} />);
    const added = changedCodeCells(container, 'added')[0];
    expect(added?.querySelector('.astryx-token-keyword')?.textContent).toBe(
      'return',
    );
    expect(added?.querySelector('.astryx-token-string')).toBeNull();
  });

  describe('language values (CodeBlock FR13)', () => {
    const keywords = (root: ParentNode) =>
      Array.from(root.querySelectorAll('.astryx-token-keyword')).map(
        node => node.textContent,
      );
    const schema = {
      before: 'type User {}\n',
      after: 'type User { name: String }\n',
      path: 'api/schema.graphql',
    };

    it('takes a language value as language', () => {
      const plain = render(<CodeDiff source={schema} language="graphql" />);
      expect(keywords(plain.container)).toEqual([]);
      const {container} = render(
        <CodeDiff source={schema} language={graphql} />,
      );
      expect(keywords(container)).toContain('type');
    });

    it('infers a listed value from the file extension or name', () => {
      const unlisted = render(<CodeDiff source={schema} />);
      expect(keywords(unlisted.container)).toEqual([]);
      const listed = render(
        <CodeDiff source={schema} codeLanguages={[dockerfile, graphql]} />,
      );
      expect(keywords(listed.container)).toContain('type');
      const docker = {
        before: 'FROM node:20\n',
        after: 'FROM node:22\n',
        path: 'Dockerfile',
      };
      const byName = render(
        <CodeDiff source={docker} codeLanguages={[graphql, dockerfile]} />,
      );
      expect(keywords(byName.container)).toContain('FROM');
    });

    it('infers a custom language from its extension', () => {
      const zig = createCodeLanguage({
        name: 'zig',
        identifiers: ['zig'],
        fileExtensions: ['zig'],
        tokenize: () => [{type: 'keyword', start: 0, end: 3}],
      });
      const file = {
        before: 'pub a\n',
        after: 'pub b\n',
        path: 'src/main.zig',
      };
      const {container} = render(
        <CodeDiff source={file} codeLanguages={[zig]} />,
      );
      expect(keywords(container)).toContain('pub');
    });

    it('infers the newer built-ins from their extensions', () => {
      const rust = {
        before: 'fn a() {}\n',
        after: 'fn b() {}\n',
        path: 'src/lib.rs',
      };
      const {container} = render(<CodeDiff source={rust} />);
      expect(keywords(container)).toContain('fn');
    });
  });

  it('marks changed lines for assistive technology', () => {
    const {container} = render(<CodeDiff source={{patch: patchOf(FILE)}} />);
    const addedCells = changedCodeCells(container, 'added');
    expect(addedCells).toHaveLength(2);
    expect(screen.getAllByText('Added')).toHaveLength(2);
    expect(screen.getAllByText('Removed')).toHaveLength(1);
  });

  it('renders one row per line plus the hunk header in unified view', () => {
    const {container} = render(<CodeDiff source={{patch: patchOf(FILE)}} />);
    // 1 hunk header + 6 lines.
    expect(codeRows(container)).toHaveLength(7);
  });

  it('pairs removed and added lines side by side in split view', () => {
    const {container} = render(
      <CodeDiff source={{patch: patchOf(FILE)}} viewMode="split" />,
    );
    // Each pane: 1 hunk header + context + 2 paired change rows + 2 context.
    const oldRows = paneRows(container, 'old');
    const newRows = paneRows(container, 'new');
    expect(oldRows).toHaveLength(6);
    expect(newRows).toHaveLength(6);
    expect(changedCodeCells(oldRows[2], 'removed')[0] ?? null).not.toBeNull();
    expect(changedCodeCells(newRows[2], 'added')[0] ?? null).not.toBeNull();
    // The second added line has no removed counterpart: the old pane's row
    // is spacing, hidden from assistive technology.
    expect(changedCodeCells(oldRows[3])[0] ?? null).toBeNull();
    expect(oldRows[3]).toHaveAttribute('aria-hidden', 'true');
    expect(changedCodeCells(newRows[3], 'added')[0] ?? null).not.toBeNull();
  });

  it('gives each split-view side its own labelled, sideways-scrolling table', () => {
    const {container} = render(
      <CodeDiff source={{patch: patchOf(FILE)}} viewMode="split" />,
    );
    const oldPane = screen.getByRole('group', {name: 'Original code'});
    const newPane = screen.getByRole('group', {name: 'Changed code'});
    expect(within(oldPane).getByRole('table')).toBeInTheDocument();
    expect(within(newPane).getByRole('table')).toBeInTheDocument();
    expect(oldPane).toHaveAttribute('data-scroll-axis', 'inline');
    // The shared viewport only scrolls vertically in split view.
    expect(
      container.querySelector('[data-scroll-axis="block"]'),
    ).toContainElement(oldPane);
  });

  it('hides the line-number gutters when hasLineNumbers is false', () => {
    const {container} = render(
      <CodeDiff source={{patch: patchOf(FILE)}} hasLineNumbers={false} />,
    );
    const firstLine = codeRows(container)[1];
    expect(firstLine.querySelectorAll('td')).toHaveLength(2);
  });

  it('collapses and expands from the header', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    const {container} = render(
      <CodeDiff source={{patch: patchOf(FILE)}} collapsible={{onOpenChange}} />,
    );
    const toggle = screen.getByRole('button', {name: 'src/greet.ts'});
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const regionId = toggle.getAttribute('aria-controls');
    expect(regionId).toBeTruthy();
    expect(container.querySelector(`[id="${regionId}"]`)).not.toBeNull();

    await user.click(toggle);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(container.querySelector('table')).toBeNull();

    await user.click(toggle);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    expect(container.querySelector('table')).not.toBeNull();
  });

  it('opens and closes from Enter and Space, and focus stays on the toggle', async () => {
    const user = userEvent.setup();
    const {container} = render(<CodeDiff source={{patch: patchOf(FILE)}} />);
    const toggle = screen.getByRole('button', {name: 'src/greet.ts'});
    toggle.focus();

    await user.keyboard('{Enter}');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(container.querySelector('table')).toBeNull();
    expect(document.activeElement).toBe(toggle);

    await user.keyboard(' ');
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(container.querySelector('table')).not.toBeNull();
    expect(document.activeElement).toBe(toggle);
  });

  it('reaches the toggle, then endContent, then the line-number buttons with Tab', async () => {
    const user = userEvent.setup();
    render(
      <CodeDiff
        source={{patch: patchOf(FILE)}}
        endContent={<button type="button">Viewed</button>}
        onLineNumberClick={() => {}}
      />,
    );
    await user.tab();
    expect(document.activeElement).toBe(
      screen.getByRole('button', {name: 'src/greet.ts'}),
    );
    await user.tab();
    expect(document.activeElement).toBe(
      screen.getByRole('button', {name: 'Viewed'}),
    );
    await user.tab();
    expect(document.activeElement).toBe(lineButtons()[0]);
  });

  it('starts collapsed with defaultIsOpen false', async () => {
    const user = userEvent.setup();
    const {container} = render(
      <CodeDiff
        source={{patch: patchOf(FILE)}}
        collapsible={{defaultIsOpen: false}}
      />,
    );
    const toggle = screen.getByRole('button', {name: 'src/greet.ts'});
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(container.querySelector('table')).toBeNull();

    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(container.querySelector('table')).not.toBeNull();
  });

  it('rotates the chevron glyph itself, inside one mirroring box', async () => {
    const user = userEvent.setup();
    render(<CodeDiff source={{patch: patchOf(FILE)}} />);
    const toggle = screen.getByRole('button', {name: 'src/greet.ts'});
    const box = toggle.firstElementChild as HTMLElement;
    const glyph = box.firstElementChild as Element;
    expect(box.children).toHaveLength(1);
    const mirror = (stylex.props(rtlStyles.mirror).className ?? '')
      .split(' ')
      .filter(Boolean);
    expect(mirror.length).toBeGreaterThan(0);
    const mirrorsOnBoxOnly = () => {
      for (const className of mirror) {
        expect(box).toHaveClass(className);
        expect(glyph).not.toHaveClass(className);
      }
    };
    mirrorsOnBoxOnly();
    const expanded = {box: box.className, glyph: glyph.getAttribute('class')};

    await user.click(toggle);
    // The glyph turns. The box mirrors in RTL, in either state.
    mirrorsOnBoxOnly();
    expect(box.className).toBe(expanded.box);
    expect(glyph.getAttribute('class')).not.toBe(expanded.glyph);
  });

  it('follows a controlled open state', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    const {container} = render(
      <CodeDiff
        source={{patch: patchOf(FILE)}}
        collapsible={{isOpen: false, onOpenChange}}
      />,
    );
    await user.click(screen.getByRole('button', {name: 'src/greet.ts'}));
    expect(onOpenChange).toHaveBeenCalledWith(true);
    // Still collapsed: the caller owns the state.
    expect(container.querySelector('table')).toBeNull();
  });

  it('renders the path as plain text when not collapsible', () => {
    const {container} = render(
      <CodeDiff source={{patch: patchOf(FILE)}} collapsible={false} />,
    );
    expect(
      screen.queryByRole('button', {name: 'src/greet.ts'}),
    ).not.toBeInTheDocument();
    expect(screen.getByText('src/greet.ts')).toBeInTheDocument();
    expect(container.querySelector('table')).not.toBeNull();
  });

  it('writes no data attribute of its own beyond the target reflection', () => {
    // `data-view-mode` is the root's target reflection. The scroll hook
    // writes `data-scroll*` and the status Token writes `data-color` and
    // `data-size`. CodeDiff adds no other: rows, panes, and line kinds are
    // styled through StyleX.
    const allowed = (name: string) =>
      name === 'data-view-mode' ||
      name.startsWith('data-scroll') ||
      name === 'data-color' ||
      name === 'data-size';
    const names = (root: Element) =>
      new Set(
        [root, ...root.querySelectorAll('*')].flatMap(element =>
          Array.from(element.attributes)
            .map(attribute => attribute.name)
            .filter(name => name.startsWith('data-')),
        ),
      );
    for (const viewMode of ['unified', 'split'] as const) {
      const {container, unmount} = render(
        <CodeDiff
          source={{patch: patchOf(FILE)}}
          viewMode={viewMode}
          onLineNumberClick={() => {}}
          renderLineAnnotation={ref =>
            ref.side === 'new' && ref.lineNumber === 2 ? <p>Note</p> : null
          }
        />,
      );
      const found = [...names(container)].filter(name => !allowed(name));
      expect(found).toEqual([]);
      unmount();
    }
  });

  it('renders annotation rows under the lines they belong to', () => {
    const seen: CodeDiffLineRef[] = [];
    const {container} = render(
      <CodeDiff
        source={{patch: patchOf(FILE)}}
        renderLineAnnotation={ref => {
          seen.push(ref);
          return ref.side === 'new' && ref.lineNumber === 2 ? (
            <p>Nice rename</p>
          ) : null;
        }}
      />,
    );
    expect(screen.getByText('Nice rename')).toBeInTheDocument();
    // Called once for every line in each render, with the canonical side.
    const keys = seen.map(ref => `${ref.side}${ref.lineNumber}`);
    const lines = ['new1', 'old2', 'new2', 'new3', 'new4', 'new5'];
    expect(keys.length % lines.length).toBe(0);
    for (let i = 0; i < keys.length; i += lines.length) {
      expect(keys.slice(i, i + lines.length)).toEqual(lines);
    }
    const rows = codeRows(container);
    const noteRow = rows.findIndex(row => row.textContent === 'Nice rename');
    expect(changedCodeCells(rows[noteRow - 1], 'added')[0]?.textContent).toBe(
      "  const greeting = 'Hello';",
    );
  });

  it('draws no annotation row when the callback returns false', () => {
    for (const viewMode of ['unified', 'split'] as const) {
      const {container, unmount} = render(
        <CodeDiff
          source={{patch: patchOf(FILE)}}
          viewMode={viewMode}
          renderLineAnnotation={ref =>
            ref.side === 'new' && ref.lineNumber === 2 && <p>Only note</p>
          }
        />,
      );
      expect(screen.getByText('Only note')).toBeInTheDocument();
      // One annotation row on top of the line rows of each view.
      if (viewMode === 'unified') {
        expect(codeRows(container)).toHaveLength(8);
      } else {
        expect(paneRows(container, 'old')).toHaveLength(7);
        expect(paneRows(container, 'new')).toHaveLength(7);
      }
      unmount();
    }
  });

  it('places split-view annotations on their own side', () => {
    const {container} = render(
      <CodeDiff
        source={{patch: patchOf(FILE)}}
        viewMode="split"
        renderLineAnnotation={ref =>
          ref.side === 'old' && ref.lineNumber === 2 ? <p>Old note</p> : null
        }
      />,
    );
    const note = screen.getByText('Old note');
    const oldRows = paneRows(container, 'old');
    const newRows = paneRows(container, 'new');
    const noteRow = oldRows.findIndex(row => row.contains(note));
    // Right under the removed line, with an empty, hidden row facing it.
    expect(
      changedCodeCells(oldRows[noteRow - 1], 'removed')[0] ?? null,
    ).not.toBeNull();
    expect(newRows[noteRow]).toHaveAttribute('aria-hidden', 'true');
    expect(newRows[noteRow].textContent).toBe('');
    expect(oldRows).toHaveLength(7);
    expect(newRows).toHaveLength(7);
  });

  it('makes line numbers buttons that report their line', async () => {
    const user = userEvent.setup();
    const onLineNumberClick = vi.fn();
    render(
      <CodeDiff
        source={{patch: patchOf(FILE)}}
        onLineNumberClick={onLineNumberClick}
      />,
    );
    await user.click(screen.getByRole('button', {name: 'Changed line 3'}));
    expect(onLineNumberClick).toHaveBeenCalledTimes(1);
    const [ref] = onLineNumberClick.mock.calls[0] as [CodeDiffLineRef];
    expect(ref).toEqual({
      side: 'new',
      lineNumber: 3,
      kind: 'added',
      text: '  return `${greeting}, ${name}`;',
    });

    await user.click(screen.getByRole('button', {name: 'Original line 2'}));
    expect(onLineNumberClick.mock.calls[1][0]).toMatchObject({
      side: 'old',
      lineNumber: 2,
    });
  });

  it('makes only the anchor side of each line a button, labelled with the line it reports', async () => {
    const user = userEvent.setup();
    for (const viewMode of ['unified', 'split'] as const) {
      const onLineNumberClick = vi.fn();
      const {unmount} = render(
        <CodeDiff
          source={{patch: patchOf(FILE)}}
          viewMode={viewMode}
          onLineNumberClick={onLineNumberClick}
        />,
      );
      const buttons = lineButtons();
      // One per line: 4 context (new side), 1 removed (old), 2 added (new).
      expect(buttons).toHaveLength(6);
      for (const button of buttons) {
        await user.click(button);
        const [ref] = onLineNumberClick.mock.lastCall as [CodeDiffLineRef];
        const side = ref.side === 'old' ? 'Original' : 'Changed';
        expect(button).toHaveAccessibleName(`${side} line ${ref.lineNumber}`);
      }
      // A context line's old number is plain text, not a second button.
      expect(
        screen.queryByRole('button', {name: 'Original line 1'}),
      ).not.toBeInTheDocument();
      unmount();
    }
  });

  it('names every column for assistive technology', () => {
    const {unmount} = render(<CodeDiff source={{patch: patchOf(FILE)}} />);
    expect(
      screen.getAllByRole('columnheader').map(th => th.textContent),
    ).toEqual([
      'Original line number',
      'Changed line number',
      'Change',
      'Code',
    ]);
    unmount();

    render(
      <CodeDiff
        source={{patch: patchOf(FILE)}}
        viewMode="split"
        hasLineNumbers={false}
      />,
    );
    expect(
      screen.getAllByRole('columnheader').map(th => th.textContent),
    ).toEqual(['Change', 'Original code', 'Change', 'Changed code']);
  });

  it('keeps every line-number button in the Tab order with no arrow-key movement', async () => {
    const user = userEvent.setup();
    render(
      <CodeDiff source={{patch: patchOf(FILE)}} onLineNumberClick={() => {}} />,
    );
    const buttons = lineButtons();
    expect(buttons.length).toBeGreaterThan(2);
    expect(buttons.every(b => b.tabIndex === 0)).toBe(true);

    buttons[0].focus();
    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(buttons[0]);
    await user.tab();
    expect(document.activeElement).toBe(buttons[1]);
  });

  it('scrolls the split panes sideways in lockstep when unwrapped', () => {
    const {container} = render(
      <CodeDiff source={{patch: patchOf(FILE)}} viewMode="split" />,
    );
    const oldPane = pane(container, 'old');
    const newPane = pane(container, 'new');
    oldPane.scrollLeft = 120;
    fireEvent.scroll(oldPane);
    expect(newPane.scrollLeft).toBe(120);
    // The echo on the other pane is not mirrored back.
    fireEvent.scroll(newPane);
    expect(oldPane.scrollLeft).toBe(120);

    newPane.scrollLeft = 40;
    fireEvent.scroll(newPane);
    expect(oldPane.scrollLeft).toBe(40);
  });

  it('lays out the hunk header with the same width on both split sides', () => {
    const {container} = render(
      <CodeDiff source={{patch: patchOf(FILE)}} viewMode="split" />,
    );
    const [oldHeader, newHeader] = (['old', 'new'] as const).map(
      side => paneRows(container, side)[0],
    );
    expect(oldHeader.textContent).toBe('@@ -1,4 +1,5 @@');
    // The new side holds an invisible copy for width plus one for screen
    // readers.
    expect(newHeader.querySelector('[aria-hidden="true"]')?.textContent).toBe(
      '@@ -1,4 +1,5 @@',
    );
  });

  it('sizes both split panes to the widest line of either side', () => {
    const {container, rerender} = render(
      <CodeDiff source={{patch: patchOf(FILE)}} viewMode="split" />,
    );
    const widest = 'export function greet(name: string) {';
    // The sizer is the hidden child of a pane's table that is not a row.
    const sizers = (side: 'old' | 'new') =>
      Array.from(
        pane(container, side).querySelectorAll(
          '[role="table"] > div[aria-hidden="true"]:not([role])',
        ),
      );
    for (const side of ['old', 'new'] as const) {
      expect(sizers(side).map(sizer => sizer.textContent)).toEqual([widest]);
    }
    // Wrapped panes never scroll sideways: no sizer row.
    rerender(
      <CodeDiff source={{patch: patchOf(FILE)}} viewMode="split" isWrapped />,
    );
    for (const side of ['old', 'new'] as const) {
      expect(sizers(side)).toHaveLength(0);
    }
  });

  it("contains a split pane's sideways overscroll only while its code overflows sideways", () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn((callback: FrameRequestCallback) => frames.push(callback)),
    );
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
    // jsdom does not resolve the hook's overflow custom properties: report
    // every scroller as scroll-capable so its geometry alone decides.
    const nativeGetComputedStyle = window.getComputedStyle.bind(window);
    vi.spyOn(window, 'getComputedStyle').mockImplementation(element => {
      const computed = nativeGetComputedStyle(element);
      return new Proxy(computed, {
        get(target, property): string | number | object | null | undefined {
          if (property === 'overflowX' || property === 'overflowY') {
            return 'auto';
          }
          return Reflect.get(target, property, target) as
            string | number | object | null | undefined;
        },
      });
    });
    // jsdom lays nothing out: give a scroller its geometry, then let the
    // scrollable-area hook remeasure it.
    function measure(element: HTMLElement, scrollWidth: number) {
      for (const [key, value] of Object.entries({
        clientWidth: 100,
        clientHeight: 100,
        scrollWidth,
        scrollHeight: 100,
        scrollLeft: 0,
        scrollTop: 0,
      })) {
        Object.defineProperty(element, key, {configurable: true, value});
      }
      act(() => {
        element.dispatchEvent(new Event('scroll'));
        frames.splice(0).forEach(callback => callback(performance.now()));
      });
    }
    try {
      const {container, rerender} = render(
        <CodeDiff source={{patch: patchOf(FILE)}} />,
      );
      const viewport = container.querySelector<HTMLElement>(
        '[data-scroll-axis="both"]',
      );
      if (viewport == null) {
        throw new Error('missing viewport');
      }
      // Unified view keeps the hook's default: sideways gestures reach the
      // page whether or not the code overflows.
      measure(viewport, 100);
      expect(viewport.style.overscrollBehaviorX).toBe('auto');
      measure(viewport, 180);
      expect(viewport.style.overscrollBehaviorX).toBe('auto');

      rerender(
        <CodeDiff
          source={{patch: patchOf(FILE)}}
          viewMode="split"
          maxHeight={100}
        />,
      );
      // Split view's shared viewport only scrolls vertically.
      const blockViewport = container.querySelector<HTMLElement>(
        '[data-scroll-axis="block"]',
      );
      if (blockViewport == null) {
        throw new Error('missing split viewport');
      }
      measure(blockViewport, 180);
      expect(blockViewport.style.overscrollBehaviorX).toBe('');
      for (const side of ['old', 'new'] as const) {
        const scroller = pane(container, side);
        // Fits: sideways gestures reach the page.
        measure(scroller, 100);
        expect(scroller.style.overscrollBehaviorX).toBe('auto');
        // Overflows sideways: no swipe navigation, no scroll chaining.
        measure(scroller, 180);
        expect(scroller.style.overscrollBehaviorX).toBe('contain');
      }
    } finally {
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    }
  });

  it('highlights the changed words of a paired line', () => {
    const file = pairOf(
      'const total = price * qty;',
      'const total = price * quantity;',
    );
    const {container} = render(<CodeDiff source={{patch: patchOf(file)}} />);
    expect(changedText(container, 'removed')).toEqual(['qty']);
    expect(changedText(container, 'added')).toEqual(['quantity']);
    // Highlighting keeps the line's text and its syntax paint intact.
    expect(changedCodeCells(container, 'added')[0]?.textContent).toBe(
      'const total = price * quantity;',
    );
    expect(container.querySelector('.astryx-token-keyword')).not.toBeNull();
  });

  it('joins changed words separated only by whitespace', () => {
    const file = pairOf(
      'call(alpha beta, x, y, z)',
      'call(gamma delta, x, y, z)',
    );
    const {container} = render(<CodeDiff source={{patch: patchOf(file)}} />);
    expect(changedText(container, 'removed')).toEqual(['alpha beta']);
    expect(changedText(container, 'added')).toEqual(['gamma delta']);
  });

  it('highlights changed characters with inlineHighlight="char"', () => {
    const file = pairOf('let qty = 1;', 'let quantity = 1;');
    const {container} = render(
      <CodeDiff
        source={{patch: patchOf(file)}}
        inlineHighlight="char"
        viewMode="split"
      />,
    );
    expect(changedText(container, 'removed')).toEqual([]);
    expect(changedText(container, 'added').join('')).toHaveLength(5);
  });

  it('skips the inline highlight for unrelated lines and when turned off', () => {
    const unrelated = pairOf('foo()', 'return 42;');
    const {container, unmount} = render(
      <CodeDiff source={{patch: patchOf(unrelated)}} />,
    );
    expect(highlights(container)).toHaveLength(0);
    unmount();

    const file = pairOf('let a = 1;', 'let a = 2;');
    const view = render(
      <CodeDiff source={{patch: patchOf(file)}} inlineHighlight="none" />,
    );
    expect(highlights(view.container)).toHaveLength(0);
  });

  it('marks changed lines with bars or no indicator, still named for assistive technology', () => {
    let barClasses: string[] = [];
    for (const changeIndicator of ['bars', 'none'] as const) {
      const {container, unmount} = render(
        <CodeDiff
          source={{patch: patchOf(FILE)}}
          changeIndicator={changeIndicator}
        />,
      );
      const glyphs = Array.from(
        container.querySelectorAll('span[aria-hidden="true"]'),
      ).filter(span => span.textContent === '+' || span.textContent === '-');
      expect(glyphs).toHaveLength(0);
      const markers = emptyMarkers(container).map(span => span.className);
      if (changeIndicator === 'bars') {
        // One bar per changed line.
        expect(markers).toHaveLength(3);
        barClasses = markers;
      } else {
        // No bar on screen: only the forced-colors-only marks remain.
        expect(markers.some(name => barClasses.includes(name))).toBe(false);
      }
      expect(screen.getAllByText('Added')).toHaveLength(2);
      expect(screen.getAllByText('Removed')).toHaveLength(1);
      unmount();
    }
  });

  it('gives a tint-only change a bar that shows only in forced colors', () => {
    // With no bars on screen, every empty hidden marker is forced-colors-only.
    const forcedOnly = emptyMarkers;
    const {container, rerender} = render(
      <CodeDiff source={{patch: patchOf(FILE)}} changeIndicator="none" />,
    );
    // One per changed line, hidden until forced colors drop the tint.
    expect(forcedOnly(container)).toHaveLength(3);
    // Without the tint, forced colors still draw the bar on every change.
    rerender(
      <CodeDiff
        source={{patch: patchOf(FILE)}}
        changeIndicator="none"
        hasChangeBackground={false}
      />,
    );
    expect(forcedOnly(container)).toHaveLength(3);
    rerender(
      <CodeDiff source={{patch: patchOf(FILE)}} changeIndicator="classic" />,
    );
    expect(forcedOnly(container)).toHaveLength(0);
  });

  it('drops the row tint when hasChangeBackground is false', () => {
    const {container, rerender} = render(
      <CodeDiff source={{patch: patchOf(FILE)}} />,
    );
    const tinted = changedCodeCells(container, 'added')[0]?.className;
    rerender(
      <CodeDiff source={{patch: patchOf(FILE)}} hasChangeBackground={false} />,
    );
    const plain = changedCodeCells(container, 'added')[0]?.className;
    expect(plain).not.toBe(tinted);
    // The change is still marked in text.
    expect(screen.getAllByText('Added')).toHaveLength(2);
  });

  it('shows the file status and the rename path', () => {
    const renamed = {
      before: 'same\n',
      after: 'same\n',
      oldPath: 'a.ts',
      path: 'b.ts',
    };
    render(<CodeDiff source={renamed} />);
    expect(screen.getByText('Renamed')).toBeInTheDocument();
    expect(screen.getByText('a.ts → b.ts')).toBeInTheDocument();
    expect(screen.getByText('No content changes')).toBeInTheDocument();
  });

  it('shows no fold for an ordinary diff', () => {
    render(<CodeDiff source={{patch: patchOf(FILE)}} />);
    expect(screen.queryByRole('button', {name: 'Show full diff'})).toBeNull();
  });

  describe('large files', () => {
    /** One hunk that adds `count` lines to an empty file. */
    function addedFile(count: number): DiffFile {
      return {
        oldPath: null,
        newPath: 'generated.txt',
        status: 'added',
        isBinary: false,
        hunks: [
          {
            header: `@@ -0,0 +1,${count} @@`,
            oldStart: 0,
            oldLines: 0,
            newStart: 1,
            newLines: count,
            lines: Array.from({length: count}, (_, i) => ({
              kind: 'added' as const,
              content: `line ${i}`,
              oldLineNumber: null,
              newLineNumber: i + 1,
            })),
          },
        ],
      };
    }

    it('folds a file with more than 2,000 changed lines until the reader opens it', async () => {
      const user = userEvent.setup();
      const {container} = render(
        <CodeDiff source={{patch: patchOf(addedFile(2001))}} />,
      );
      expect(screen.getByText('Large change: 2,001 lines')).toBeTruthy();
      expect(container.querySelector('table')).toBeNull();
      // The header still counts every line.
      expect(
        screen.getByText('2,001 lines added, 0 lines removed'),
      ).toBeTruthy();
      const button = screen.getByRole('button', {name: 'Show full diff'});
      button.focus();
      await user.keyboard('{Enter}');
      const hide = screen.getByRole('button', {name: 'Hide full diff'});
      expect(hide.getAttribute('aria-expanded')).toBe('true');
      expect(hide).toBe(document.activeElement);
      expect(changedCodeCells(container, 'added')).toHaveLength(2001);
      await user.click(hide);
      expect(container.querySelector('table')).toBeNull();
    });

    it('shows a file with 2,000 changed lines without a fold', () => {
      const {container} = render(
        <CodeDiff source={{patch: patchOf(addedFile(2000))}} />,
      );
      expect(screen.queryByRole('button', {name: 'Show full diff'})).toBeNull();
      expect(changedCodeCells(container, 'added')).toHaveLength(2000);
    });

    it('opens a large file that has an annotated line', () => {
      render(
        <CodeDiff
          source={{patch: patchOf(addedFile(2001))}}
          renderLineAnnotation={ref =>
            ref.lineNumber === 1500 ? <span>Generated?</span> : null
          }
        />,
      );
      expect(screen.getByText('Generated?')).toBeTruthy();
      expect(
        screen
          .getByRole('button', {name: 'Hide full diff'})
          .getAttribute('aria-expanded'),
      ).toBe('true');
    });
  });

  it('shows a message for binary files', () => {
    const binary: DiffFile = {
      oldPath: 'x.png',
      newPath: 'x.png',
      status: 'modified',
      isBinary: true,
      hunks: [],
    };
    render(<CodeDiff source={{patch: patchOf(binary)}} />);
    expect(screen.getByText('Binary file not shown')).toBeInTheDocument();
  });

  it('renders the endContent slot', () => {
    render(
      <CodeDiff
        source={{patch: patchOf(FILE)}}
        endContent={<button type="button">Viewed</button>}
      />,
    );
    const header = screen
      .getByText('src/greet.ts')
      .closest('.astryx-code-diff-header');
    expect(header).not.toBeNull();
    expect(
      within(header as HTMLElement).getByRole('button', {name: 'Viewed'}),
    ).toBeInTheDocument();
  });

  it('renders no header for a file with no path and nothing in endContent', () => {
    const file = {before: 'a\n', after: 'b\n'};
    const {container, rerender} = render(
      <CodeDiff source={file} endContent={false} />,
    );
    expect(container.querySelector('.astryx-code-diff-header')).toBeNull();
    rerender(
      <CodeDiff
        source={file}
        endContent={<button type="button">Viewed</button>}
      />,
    );
    expect(container.querySelector('.astryx-code-diff-header')).not.toBeNull();
  });

  it.each(
    (['endContent', 'renderLineAnnotation'] as const).flatMap(slot =>
      (['', true, false, null, 0] as const).map(
        value => [slot, value] as const,
      ),
    ),
  )(
    '%s given %j renders like the omitted slot, except 0, which renders',
    (slot, value) => {
      const slotProps =
        slot === 'endContent'
          ? {endContent: value}
          : {renderLineAnnotation: () => value};
      // Generated ids differ from one render to the next.
      const withoutIds = (html: string) =>
        html.replace(/ (id|aria-controls|aria-labelledby)="[^"]*"/g, '');
      const omitted = render(<CodeDiff source={{patch: patchOf(FILE)}} />);
      const omittedHtml = withoutIds(omitted.container.innerHTML);
      omitted.unmount();

      const {container} = render(
        <CodeDiff source={{patch: patchOf(FILE)}} {...slotProps} />,
      );
      if (value === 0) {
        expect(within(container).getAllByText('0').length).toBeGreaterThan(0);
      } else {
        expect(withoutIds(container.innerHTML)).toBe(omittedHtml);
      }
    },
  );

  it('forwards ref, className, and DOM props to the root', () => {
    const ref = createRef<HTMLDivElement>();
    render(
      <CodeDiff
        source={{patch: patchOf(FILE)}}
        ref={ref}
        className="custom"
        data-testid="viewer"
        viewMode="split"
      />,
    );
    const root = screen.getByTestId('viewer');
    expect(ref.current).toBe(root);
    expect(root).toHaveClass('custom');
    expect(root).toHaveClass('astryx-code-diff');
    expect(root).toHaveAttribute('data-view-mode', 'split');
  });

  describe('input (FR18)', () => {
    /** The status token in the file header, if any. */
    const statusOf = () => {
      const header = document.querySelector('.astryx-code-diff-header');
      return header == null
        ? []
        : ['Added', 'Deleted', 'Renamed'].filter(
            label => within(header as HTMLElement).queryByText(label) != null,
          );
    };

    it('diffs two texts and names the file from path', () => {
      render(
        <CodeDiff
          source={{before: 'a\nb\nc\n', after: 'a\nB\nc\n', path: 'x.ts'}}
        />,
      );
      expect(screen.getByText('x.ts')).toBeInTheDocument();
      expect(screen.getByText('1 line added, 1 line removed')).toBeTruthy();
      expect(statusOf()).toEqual([]);
    });

    it('marks a file added, deleted, or renamed from the texts and paths', () => {
      const added = render(
        <CodeDiff source={{before: null, after: 'a\n', path: 'n.ts'}} />,
      );
      expect(statusOf()).toEqual(['Added']);
      added.unmount();
      const deleted = render(
        <CodeDiff source={{before: 'a\n', after: null, path: 'o.ts'}} />,
      );
      expect(statusOf()).toEqual(['Deleted']);
      deleted.unmount();
      render(
        <CodeDiff
          source={{before: 'a\n', after: 'b\n', path: 'b.ts', oldPath: 'a.ts'}}
        />,
      );
      expect(statusOf()).toEqual(['Renamed']);
      expect(screen.getByText('a.ts → b.ts')).toBeInTheDocument();
    });

    it('shows and infers from `path` for a deleted file with another oldPath', () => {
      const texts = render(
        <CodeDiff
          source={{
            before: 'const a = 1;\n',
            after: null,
            path: 'y.ts',
            oldPath: 'z.md',
          }}
        />,
      );
      expect(statusOf()).toEqual(['Deleted']);
      expect(screen.getByText('y.ts')).toBeInTheDocument();
      expect(screen.queryByText('z.md')).toBeNull();
      expect(
        texts.container.querySelector('.astryx-token-keyword'),
      ).not.toBeNull();
      texts.unmount();
      const patch = [
        'diff --git a/z.md b/z.md',
        'deleted file mode 100644',
        '--- a/z.md',
        '+++ /dev/null',
        '@@ -1 +0,0 @@',
        '-const a = 1;',
        '',
      ].join('\n');
      const {container} = render(
        <CodeDiff source={{patch, path: 'y.ts', oldPath: 'z.md'}} />,
      );
      expect(statusOf()).toEqual(['Deleted']);
      expect(screen.getByText('y.ts')).toBeInTheDocument();
      expect(screen.queryByText('z.md')).toBeNull();
      expect(container.querySelector('.astryx-token-keyword')).not.toBeNull();
    });

    it('reads a patch as written, without diffing it again', () => {
      const {container} = render(
        <CodeDiff
          source={{patch: '@@ -1,1 +1,1 @@\n-same\n+same\n', path: 'x.ts'}}
        />,
      );
      expect(changedCodeCells(container, 'removed')).toHaveLength(1);
      expect(changedCodeCells(container, 'added')).toHaveLength(1);
    });

    it('takes paths and status from the patch header, and path and oldPath over it', () => {
      const patch = patchOf(FILE);
      const fromHeader = render(<CodeDiff source={{patch}} />);
      expect(screen.getByText('src/greet.ts')).toBeInTheDocument();
      fromHeader.unmount();
      const renamed = render(
        <CodeDiff source={{patch, path: 'src/hello.ts'}} />,
      );
      expect(screen.getByText('src/hello.ts')).toBeInTheDocument();
      expect(statusOf()).toEqual([]);
      renamed.unmount();
      render(<CodeDiff source={{patch, oldPath: 'src/old.ts'}} />);
      expect(screen.getByText('src/old.ts → src/greet.ts')).toBeInTheDocument();
      expect(statusOf()).toEqual(['Renamed']);
    });

    it('shows the first file of a multi-file patch and warns in development', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const second = patchOf({...FILE, oldPath: 'b.ts', newPath: 'b.ts'});
      render(<CodeDiff source={{patch: patchOf(FILE) + second}} />);
      expect(screen.getByText('src/greet.ts')).toBeInTheDocument();
      expect(screen.queryByText('b.ts')).toBeNull();
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('splitUnifiedDiff'),
      );
      warn.mockRestore();
    });

    it('takes exactly one source shape', () => {
      void (
        <CodeDiff
          // @ts-expect-error: both shapes together.
          source={{before: 'a', after: 'b', patch: '@@ -1 +1 @@'}}
        />
      );
      // @ts-expect-error: no input in the source.
      void (<CodeDiff source={{path: 'a.ts'}} />);
      // @ts-expect-error: contextLines belongs to two texts.
      void (<CodeDiff source={{patch: '@@ -1 +1 @@', contextLines: 1}} />);
      void (
        <CodeDiff
          source={{before: 'a', after: 'b'}}
          // @ts-expect-error: the input goes in source, not on CodeDiff.
          before="a"
        />
      );
      expect(true).toBe(true);
    });
  });
});
