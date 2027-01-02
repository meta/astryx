// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useTreeFocus.test.tsx
 * @input Uses vitest, @testing-library/react, useTreeFocus hook
 * @output Unit tests for useTreeFocus APG tree keyboard navigation
 * @position Testing; validates useTreeFocus.ts keyboard model
 *
 * SYNC: When useTreeFocus.ts changes, update tests to match new behavior
 */

import {describe, it, expect, vi} from 'vitest';
import {useState} from 'react';
import {act, cleanup, render, screen, fireEvent} from '@testing-library/react';
import {useTreeFocus, useTreeFocusInternal} from './useTreeFocus';

interface Node {
  id: string;
  label: string;
  level: number;
  disabled?: boolean;
  hasControl?: boolean;
  /** 'expanded' | 'collapsed' | undefined (leaf) */
  expanded?: boolean;
}

const NO_NODES: Node[] = [];

/**
 * Minimal generic tree harness driven by a flat list of visible nodes. Mirrors
 * the DOM contract TreeList exposes: role="treeitem", aria-level, aria-expanded,
 * data-tree-id, data-tree-disabled. Expansion is faked by swapping the visible
 * node list on toggle so ArrowRight/ArrowLeft can be exercised.
 */
function Tree({
  collapsed = NO_NODES,
  expanded = NO_NODES,
  onActivate,
  dir,
  additionalOptions,
}: {
  collapsed?: Node[];
  expanded?: Node[];
  onActivate?: (id: string | undefined) => boolean | undefined;
  dir?: 'ltr' | 'rtl';
  additionalOptions?: Record<string, unknown>;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const nodes = isOpen && expanded.length > 0 ? expanded : collapsed;
  const {treeRef, handleKeyDown} = useTreeFocus<HTMLUListElement>({
    ...additionalOptions,
    onToggleExpand: () => setIsOpen(o => !o),
    onActivate: onActivate ? (_item, id) => onActivate(id) : undefined,
  });
  return (
    <ul ref={treeRef} role="tree" dir={dir} onKeyDown={handleKeyDown}>
      {nodes.map(n => (
        <li
          key={n.id}
          role="treeitem"
          aria-level={n.level}
          aria-expanded={n.expanded}
          data-tree-id={n.id}
          data-tree-disabled={n.disabled || undefined}
          tabIndex={-1}
          data-testid={n.id}>
          {n.label}
        </li>
      ))}
    </ul>
  );
}

const FLAT: Node[] = [
  {id: 'a', label: 'Apple', level: 1},
  {id: 'b', label: 'Banana', level: 1},
  {id: 'c', label: 'Cherry', level: 1},
];

describe('useTreeFocus linear navigation', () => {
  it('ArrowDown / ArrowUp move between visible treeitems', () => {
    render(<Tree collapsed={FLAT} />);
    const tree = screen.getByRole('tree');
    screen.getByTestId('a').focus();

    fireEvent.keyDown(tree, {key: 'ArrowDown'});
    expect(screen.getByTestId('b')).toHaveFocus();
    fireEvent.keyDown(tree, {key: 'ArrowDown'});
    expect(screen.getByTestId('c')).toHaveFocus();
    fireEvent.keyDown(tree, {key: 'ArrowUp'});
    expect(screen.getByTestId('b')).toHaveFocus();
  });

  it('ArrowDown / ArrowUp skip disabled treeitems', () => {
    const nodes: Node[] = [
      {id: 'a', label: 'Apple', level: 1},
      {id: 'b', label: 'Banana', level: 1, disabled: true},
      {id: 'c', label: 'Cherry', level: 1},
    ];
    render(<Tree collapsed={nodes} />);
    const tree = screen.getByRole('tree');
    screen.getByTestId('a').focus();

    fireEvent.keyDown(tree, {key: 'ArrowDown'});
    expect(screen.getByTestId('c')).toHaveFocus();
    fireEvent.keyDown(tree, {key: 'ArrowUp'});
    expect(screen.getByTestId('a')).toHaveFocus();
  });

  it('Home / End move to the first and last visible treeitems', () => {
    render(<Tree collapsed={FLAT} />);
    const tree = screen.getByRole('tree');
    screen.getByTestId('b').focus();

    fireEvent.keyDown(tree, {key: 'End'});
    expect(screen.getByTestId('c')).toHaveFocus();
    fireEvent.keyDown(tree, {key: 'Home'});
    expect(screen.getByTestId('a')).toHaveFocus();
  });

  it('ArrowDown does not wrap past the last item', () => {
    render(<Tree collapsed={FLAT} />);
    const tree = screen.getByRole('tree');
    screen.getByTestId('c').focus();
    fireEvent.keyDown(tree, {key: 'ArrowDown'});
    expect(screen.getByTestId('c')).toHaveFocus();
  });
});

describe('useTreeFocus tree semantics (Arrow Left/Right)', () => {
  const COLLAPSED: Node[] = [
    {id: 'p', label: 'Parent', level: 1, expanded: false},
  ];
  const EXPANDED: Node[] = [
    {id: 'p', label: 'Parent', level: 1, expanded: true},
    {id: 'c1', label: 'Child 1', level: 2},
    {id: 'c2', label: 'Child 2', level: 2},
  ];

  it('ArrowRight expands a collapsed parent, then enters the first child', () => {
    render(<Tree collapsed={COLLAPSED} expanded={EXPANDED} />);
    const tree = screen.getByRole('tree');
    screen.getByTestId('p').focus();

    expect(screen.queryByTestId('c1')).not.toBeInTheDocument();
    fireEvent.keyDown(tree, {key: 'ArrowRight'});
    // Expanded now.
    expect(screen.getByTestId('c1')).toBeInTheDocument();
    // Focus stayed on parent.
    expect(screen.getByTestId('p')).toHaveFocus();

    fireEvent.keyDown(tree, {key: 'ArrowRight'});
    expect(screen.getByTestId('c1')).toHaveFocus();
  });

  it('ArrowRight on a leaf is a no-op', () => {
    render(<Tree collapsed={FLAT} />);
    const tree = screen.getByRole('tree');
    screen.getByTestId('a').focus();
    fireEvent.keyDown(tree, {key: 'ArrowRight'});
    expect(screen.getByTestId('a')).toHaveFocus();
  });

  it('ArrowLeft on a child moves to the parent; on an expanded parent collapses', () => {
    render(<Tree collapsed={COLLAPSED} expanded={EXPANDED} />);
    const tree = screen.getByRole('tree');
    // Start expanded.
    screen.getByTestId('p').focus();
    fireEvent.keyDown(tree, {key: 'ArrowRight'}); // expand
    fireEvent.keyDown(tree, {key: 'ArrowRight'}); // into child 1
    expect(screen.getByTestId('c1')).toHaveFocus();

    fireEvent.keyDown(tree, {key: 'ArrowLeft'}); // child leaf → parent
    expect(screen.getByTestId('p')).toHaveFocus();

    fireEvent.keyDown(tree, {key: 'ArrowLeft'}); // expanded parent → collapse
    expect(screen.queryByTestId('c1')).not.toBeInTheDocument();
  });
});

describe('useTreeFocus RTL tree semantics (WAI-ARIA Tree View)', () => {
  const COLLAPSED: Node[] = [
    {id: 'p', label: 'Parent', level: 1, expanded: false},
  ];
  const EXPANDED: Node[] = [
    {id: 'p', label: 'Parent', level: 1, expanded: true},
    {id: 'c1', label: 'Child 1', level: 2},
    {id: 'c2', label: 'Child 2', level: 2},
  ];

  it('auto-detects dir="rtl": ArrowLeft expands a collapsed parent, then enters the first child', () => {
    render(<Tree collapsed={COLLAPSED} expanded={EXPANDED} dir="rtl" />);
    const tree = screen.getByRole('tree');
    screen.getByTestId('p').focus();

    expect(screen.queryByTestId('c1')).not.toBeInTheDocument();
    fireEvent.keyDown(tree, {key: 'ArrowLeft'}); // RTL: descend → expand
    expect(screen.getByTestId('c1')).toBeInTheDocument();
    expect(screen.getByTestId('p')).toHaveFocus();

    fireEvent.keyDown(tree, {key: 'ArrowLeft'}); // RTL: descend → into first child
    expect(screen.getByTestId('c1')).toHaveFocus();
  });

  it('auto-detects dir="rtl": ArrowRight moves to parent, then collapses', () => {
    render(<Tree collapsed={COLLAPSED} expanded={EXPANDED} dir="rtl" />);
    const tree = screen.getByRole('tree');
    screen.getByTestId('p').focus();
    fireEvent.keyDown(tree, {key: 'ArrowLeft'}); // expand
    fireEvent.keyDown(tree, {key: 'ArrowLeft'}); // into child 1
    expect(screen.getByTestId('c1')).toHaveFocus();

    fireEvent.keyDown(tree, {key: 'ArrowRight'}); // RTL: ascend → child leaf → parent
    expect(screen.getByTestId('p')).toHaveFocus();

    fireEvent.keyDown(tree, {key: 'ArrowRight'}); // RTL: ascend → expanded parent → collapse
    expect(screen.queryByTestId('c1')).not.toBeInTheDocument();
  });

  it('vertical keys (ArrowDown/ArrowUp) are unaffected by RTL', () => {
    render(<Tree collapsed={FLAT} dir="rtl" />);
    const tree = screen.getByRole('tree');
    screen.getByTestId('a').focus();
    fireEvent.keyDown(tree, {key: 'ArrowDown'});
    expect(screen.getByTestId('b')).toHaveFocus();
    fireEvent.keyDown(tree, {key: 'ArrowUp'});
    expect(screen.getByTestId('a')).toHaveFocus();
  });
});

describe('useTreeFocus activation + typeahead', () => {
  it('Enter/Space call onActivate for the focused item', () => {
    const onActivate = vi.fn(() => true);
    render(<Tree collapsed={FLAT} onActivate={onActivate} />);
    const tree = screen.getByRole('tree');
    screen.getByTestId('a').focus();

    fireEvent.keyDown(tree, {key: 'Enter'});
    expect(onActivate).toHaveBeenCalledWith('a');

    fireEvent.keyDown(tree, {key: ' '});
    expect(onActivate).toHaveBeenCalledTimes(2);
  });

  it('a held Enter or Space activates once, and its repeats keep their default cancelled', () => {
    const onActivate = vi.fn(() => true);
    render(<Tree collapsed={FLAT} onActivate={onActivate} />);
    const tree = screen.getByRole('tree');
    screen.getByTestId('a').focus();

    fireEvent.keyDown(tree, {key: 'Enter'});
    const enterRepeat = fireEvent.keyDown(tree, {key: 'Enter', repeat: true});
    fireEvent.keyDown(tree, {key: 'Enter', repeat: true});
    expect(onActivate).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(tree, {key: ' '});
    const spaceRepeat = fireEvent.keyDown(tree, {key: ' ', repeat: true});
    expect(onActivate).toHaveBeenCalledTimes(2);
    // A repeat still cancels its default, so a held Space does not scroll the page.
    expect(enterRepeat).toBe(false);
    expect(spaceRepeat).toBe(false);
  });

  it('a held Enter on a parent toggles it once', () => {
    const COLLAPSED: Node[] = [
      {id: 'p', label: 'Parent', level: 1, expanded: false},
    ];
    const EXPANDED: Node[] = [
      {id: 'p', label: 'Parent', level: 1, expanded: true},
      {id: 'c1', label: 'Child 1', level: 2},
    ];
    render(<Tree collapsed={COLLAPSED} expanded={EXPANDED} />);
    const tree = screen.getByRole('tree');
    screen.getByTestId('p').focus();
    fireEvent.keyDown(tree, {key: 'Enter'});
    fireEvent.keyDown(tree, {key: 'Enter', repeat: true});
    expect(screen.getByTestId('c1')).toBeInTheDocument();
  });

  it('Enter toggles expansion when onActivate does not handle it', () => {
    const COLLAPSED: Node[] = [
      {id: 'p', label: 'Parent', level: 1, expanded: false},
    ];
    const EXPANDED: Node[] = [
      {id: 'p', label: 'Parent', level: 1, expanded: true},
      {id: 'c1', label: 'Child 1', level: 2},
    ];
    render(<Tree collapsed={COLLAPSED} expanded={EXPANDED} />);
    const tree = screen.getByRole('tree');
    screen.getByTestId('p').focus();
    expect(screen.queryByTestId('c1')).not.toBeInTheDocument();
    fireEvent.keyDown(tree, {key: 'Enter'});
    expect(screen.getByTestId('c1')).toBeInTheDocument();
  });

  it('typeahead moves focus to the next item matching typed characters', () => {
    render(<Tree collapsed={FLAT} />);
    const tree = screen.getByRole('tree');
    screen.getByTestId('a').focus();
    fireEvent.keyDown(tree, {key: 'c'});
    expect(screen.getByTestId('c')).toHaveFocus();
  });

  it('typeahead matches whole text for a direct caller, even when an item carries aria-labelledby and the options smuggle the internal flag', () => {
    function LabelledTree() {
      // An untyped options object trying to reach the internal flag through
      // the public hook: it must have no effect.
      const smuggled = {
        hasRovingTabIndex: true,
        matchLabelledBy: true,
      } as Record<string, unknown>;
      const {treeRef, handleKeyDown, handleFocus} =
        useTreeFocus<HTMLUListElement>(smuggled);
      return (
        <ul
          ref={treeRef}
          role="tree"
          onKeyDown={handleKeyDown}
          onFocus={handleFocus}>
          <li role="treeitem" tabIndex={0} data-testid="first">
            First
          </li>
          <li
            role="treeitem"
            tabIndex={-1}
            aria-labelledby="lbl"
            data-testid="labelled">
            <span>zz</span> <span id="lbl">Budget</span>
          </li>
        </ul>
      );
    }
    render(<LabelledTree />);
    const tree = screen.getByRole('tree');
    screen.getByTestId('first').focus();
    // Released behavior: the text content ("zz Budget") is what matches.
    fireEvent.keyDown(tree, {key: 'z'});
    expect(screen.getByTestId('labelled')).toHaveFocus();
  });

  it('typeahead cycles through same-letter matches on repeated presses', () => {
    const nodes: Node[] = [
      {id: 'apple', label: 'Apple', level: 1},
      {id: 'apricot', label: 'Apricot', level: 1},
      {id: 'avocado', label: 'Avocado', level: 1},
    ];
    render(<Tree collapsed={nodes} />);
    const tree = screen.getByRole('tree');
    screen.getByTestId('apple').focus();

    fireEvent.keyDown(tree, {key: 'a'});
    expect(screen.getByTestId('apricot')).toHaveFocus();

    // A repeat must cycle, not extend the query to "aa" (as useTypeahead does).
    fireEvent.keyDown(tree, {key: 'a'});
    expect(screen.getByTestId('avocado')).toHaveFocus();
  });

  it('typeahead ignores accents, stroked letters and Turkish i (INV17)', () => {
    const nodes: Node[] = [
      {id: 'dung', label: 'Dung', level: 1},
      {id: 'dao', label: 'Đào', level: 1},
      {id: 'izmir', label: 'İzmir', level: 1},
      {id: 'isparta', label: 'Isparta', level: 1},
    ];
    render(<Tree collapsed={nodes} />);
    const tree = screen.getByRole('tree');
    screen.getByTestId('dung').focus();

    fireEvent.keyDown(tree, {key: 'd'});
    expect(screen.getByTestId('dao')).toHaveFocus();

    // A fresh query (the typed buffer resets on its own after a pause).
    cleanup();
    render(<Tree collapsed={nodes} />);
    screen.getByTestId('dung').focus();
    fireEvent.keyDown(screen.getByRole('tree'), {key: 'i'});
    expect(screen.getByTestId('izmir')).toHaveFocus();
  });

  it('typeahead ignores a combining mark typed first, as useTypeahead does (INV17)', () => {
    const nodes: Node[] = [
      {id: 'anna', label: 'Anna', level: 1},
      {id: 'ava', label: 'Ava', level: 1},
      {id: 'bo', label: 'Bo', level: 1},
    ];
    render(<Tree collapsed={nodes} />);
    const tree = screen.getByRole('tree');
    screen.getByTestId('bo').focus();
    fireEvent.keyDown(tree, {key: '\u0301'});
    fireEvent.keyDown(tree, {key: 'a'});
    expect(screen.getByTestId('anna')).toHaveFocus();
    // The mark never entered the buffer, so a repeat cycles to the next "a".
    fireEvent.keyDown(tree, {key: 'a'});
    expect(screen.getByTestId('ava')).toHaveFocus();
  });

  it('typeahead prefers the exact match for a typed mark (INV17)', () => {
    const nodes: Node[] = [
      {id: 'dung', label: 'Dung', level: 1},
      {id: 'dao', label: 'Đào', level: 1},
      {id: 'izmir', label: 'İzmir', level: 1},
      {id: 'isparta', label: 'Isparta', level: 1},
    ];
    render(<Tree collapsed={nodes} />);
    const tree = screen.getByRole('tree');
    fireEvent.keyDown(tree, {key: 'đ'});
    expect(screen.getByTestId('dao')).toHaveFocus();
  });

  it('typeahead searches from the top when no treeitem has focus', () => {
    const nodes: Node[] = [
      {id: 'apple', label: 'Apple', level: 1},
      {id: 'banana', label: 'Banana', level: 1},
      {id: 'avocado', label: 'Avocado', level: 1},
    ];
    render(<Tree collapsed={nodes} />);
    const tree = screen.getByRole('tree');

    // No .focus() call: with no current item, the first match must win.
    fireEvent.keyDown(tree, {key: 'a'});
    expect(screen.getByTestId('apple')).toHaveFocus();
  });

  it('typeahead keeps focus on an item that still matches the refined buffer', () => {
    const nodes: Node[] = [
      {id: 'apple', label: 'Apple', level: 1},
      {id: 'banana', label: 'Banana', level: 1},
      {id: 'apricot', label: 'Apricot', level: 1},
    ];
    render(<Tree collapsed={nodes} />);
    const tree = screen.getByRole('tree');
    screen.getByTestId('apple').focus();

    fireEvent.keyDown(tree, {key: 'a'});
    expect(screen.getByTestId('apricot')).toHaveFocus();

    // "ap" refines the search; Apricot still matches, so focus holds.
    fireEvent.keyDown(tree, {key: 'p'});
    expect(screen.getByTestId('apricot')).toHaveFocus();
  });
});

// =============================================================================
// Custom itemSelector (non-treeitem hosts, e.g. treegrid rows)
// =============================================================================

/**
 * A treegrid whose rows are the navigable items, matched through a custom
 * `itemSelector`. Exercises the hook's DOM contract when the focus owner is
 * not `role="treeitem"`.
 */
function RowGrid({
  nodes,
  itemSelector = 'tr[data-tree-id]',
  hasRovingTabIndex = false,
  dir,
  getInlineEndTarget,
  onToggleExpand,
}: {
  nodes: Node[];
  itemSelector?: string;
  hasRovingTabIndex?: boolean;
  dir?: 'ltr' | 'rtl';
  getInlineEndTarget?: (item: HTMLElement) => HTMLElement | null;
  onToggleExpand?: (id: string) => void;
}) {
  const {treeRef, handleKeyDown, handleFocus} =
    useTreeFocusInternal<HTMLTableElement>({
      itemSelector,
      hasRovingTabIndex,
      getInlineEndTarget,
      onToggleExpand,
    });
  return (
    <table
      ref={treeRef}
      dir={dir}
      role="treegrid"
      onKeyDown={handleKeyDown}
      onFocus={handleFocus}>
      <tbody>
        {nodes.map(n => (
          <tr
            key={n.id}
            aria-level={n.level}
            aria-expanded={n.expanded}
            data-tree-id={n.id}
            tabIndex={-1}
            data-testid={n.id}>
            <td>
              {n.hasControl === false ? (
                n.label
              ) : (
                <button type="button" tabIndex={-1}>
                  {n.label}
                </button>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

describe('useTreeFocus inline-end handoff to a row control', () => {
  const child = {id: 'child', label: 'Child', level: 2};
  const findControl = (row: HTMLElement) => row.querySelector('button');

  it.each([
    ['ltr', 'ArrowRight'],
    ['rtl', 'ArrowLeft'],
  ] as const)('uses the logical inline-end key in %s', (dir, key) => {
    render(
      <RowGrid
        nodes={[
          {id: 'parent', label: 'Parent', level: 1, expanded: true},
          child,
        ]}
        dir={dir}
        itemSelector=":scope > tbody > tr"
        hasRovingTabIndex
        getInlineEndTarget={findControl}
      />,
    );
    const parent = screen.getByRole('row', {name: 'Parent'});
    const childRow = screen.getByRole('row', {name: 'Child'});
    act(() => parent.focus());

    expect(fireEvent.keyDown(parent, {key})).toBe(false);
    expect(screen.getByRole('button', {name: 'Parent'})).toHaveFocus();
    expect(parent).toHaveAttribute('tabindex', '0');
    expect(childRow).toHaveAttribute('tabindex', '-1');

    act(() => childRow.focus());
    fireEvent.keyDown(childRow, {key});
    expect(screen.getByRole('button', {name: 'Child'})).toHaveFocus();
    expect(childRow).toHaveAttribute('tabindex', '0');
  });

  it('keeps focus and the Tab stop on an expanded row with no control', () => {
    render(
      <RowGrid
        nodes={[
          {
            id: 'parent',
            label: 'Parent',
            level: 1,
            expanded: true,
            hasControl: false,
          },
          child,
        ]}
        hasRovingTabIndex
        getInlineEndTarget={findControl}
      />,
    );
    const parent = screen.getByRole('row', {name: 'Parent'});
    act(() => parent.focus());

    expect(fireEvent.keyDown(parent, {key: 'ArrowRight'})).toBe(false);
    expect(parent).toHaveFocus();
    expect(parent).toHaveAttribute('tabindex', '0');
  });

  it('keeps first-child navigation in the public hook', () => {
    const getInlineEndTarget = vi.fn(() => null);
    render(
      <Tree
        collapsed={[
          {id: 'parent', label: 'Parent', level: 1, expanded: true},
          child,
        ]}
        additionalOptions={{getInlineEndTarget}}
      />,
    );
    const parent = screen.getByRole('treeitem', {name: 'Parent'});
    parent.focus();

    fireEvent.keyDown(parent, {key: 'ArrowRight'});
    expect(screen.getByRole('treeitem', {name: 'Child'})).toHaveFocus();
    expect(getInlineEndTarget).not.toHaveBeenCalled();
  });

  it('expands a collapsed row before looking for a control', () => {
    const onToggleExpand = vi.fn();
    const getInlineEndTarget = vi.fn(findControl);
    render(
      <RowGrid
        nodes={[{id: 'parent', label: 'Parent', level: 1, expanded: false}]}
        onToggleExpand={onToggleExpand}
        getInlineEndTarget={getInlineEndTarget}
      />,
    );
    const parent = screen.getByRole('row', {name: 'Parent'});
    parent.focus();

    fireEvent.keyDown(parent, {key: 'ArrowRight'});
    expect(onToggleExpand).toHaveBeenCalledExactlyOnceWith('parent');
    expect(getInlineEndTarget).not.toHaveBeenCalled();
    expect(parent).toHaveFocus();
  });
});

describe('useTreeFocus custom itemSelector', () => {
  it('resolves the focused item through itemSelector, not role="treeitem"', () => {
    render(<RowGrid nodes={FLAT} />);
    const grid = screen.getByRole('treegrid');
    screen.getByTestId('a').focus();

    fireEvent.keyDown(grid, {key: 'ArrowDown'});
    expect(screen.getByTestId('b')).toHaveFocus();
    fireEvent.keyDown(grid, {key: 'ArrowDown'});
    expect(screen.getByTestId('c')).toHaveFocus();
    fireEvent.keyDown(grid, {key: 'ArrowUp'});
    expect(screen.getByTestId('b')).toHaveFocus();
  });

  it('moves from the active row and stops at the end with a root-scoped selector', () => {
    render(<RowGrid nodes={FLAT} itemSelector=":scope > tbody > tr" />);
    const middle = screen.getByRole('row', {name: 'Banana'});
    const last = screen.getByRole('row', {name: 'Cherry'});
    middle.focus();

    fireEvent.keyDown(middle, {key: 'ArrowDown'});
    expect(last).toHaveFocus();
    fireEvent.keyDown(last, {key: 'ArrowDown'});
    expect(last).toHaveFocus();
  });

  it('moves the tab stop to the root-scoped row that owns a focused button', () => {
    render(
      <RowGrid
        nodes={FLAT}
        itemSelector=":scope > tbody > tr"
        hasRovingTabIndex
      />,
    );
    const first = screen.getByRole('row', {name: 'Apple'});
    const middle = screen.getByRole('row', {name: 'Banana'});
    const button = screen.getByRole('button', {name: 'Banana'});
    expect(first).toHaveAttribute('tabindex', '0');

    act(() => button.focus());

    expect(middle).toHaveAttribute('tabindex', '0');
    expect(first).toHaveAttribute('tabindex', '-1');
    fireEvent.keyDown(button, {key: 'ArrowUp'});
    expect(first).toHaveFocus();
  });

  it('Home / End work from a non-treeitem focus owner', () => {
    render(<RowGrid nodes={FLAT} />);
    const grid = screen.getByRole('treegrid');
    screen.getByTestId('b').focus();

    fireEvent.keyDown(grid, {key: 'End'});
    expect(screen.getByTestId('c')).toHaveFocus();
    fireEvent.keyDown(grid, {key: 'Home'});
    expect(screen.getByTestId('a')).toHaveFocus();
  });
});

// =============================================================================
// Roving tab stop follows focus (hasRovingTabIndex)
// =============================================================================

/** A roving-tabindex tree: the hook owns the single tab stop. */
function RovingTree({nodes}: {nodes: Node[]}) {
  const {treeRef, handleKeyDown, handleFocus} = useTreeFocus<HTMLUListElement>({
    hasRovingTabIndex: true,
  });
  return (
    <ul
      ref={treeRef}
      role="tree"
      onKeyDown={handleKeyDown}
      onFocus={handleFocus}>
      {nodes.map(n => (
        <li
          key={n.id}
          role="treeitem"
          aria-level={n.level}
          data-tree-id={n.id}
          tabIndex={-1}
          data-testid={n.id}>
          <button type="button" tabIndex={-1}>
            {n.label}
          </button>
        </li>
      ))}
    </ul>
  );
}

describe('useTreeFocus roving tab stop', () => {
  it('moves the tab stop to a treeitem focused by a click or programmatically', () => {
    render(<RovingTree nodes={FLAT} />);
    expect(screen.getByTestId('a')).toHaveAttribute('tabindex', '0');

    act(() => screen.getByTestId('c').focus());

    expect(screen.getByTestId('c')).toHaveAttribute('tabindex', '0');
    expect(screen.getByTestId('a')).toHaveAttribute('tabindex', '-1');
    expect(screen.getByTestId('b')).toHaveAttribute('tabindex', '-1');
  });

  it('moves the tab stop to the treeitem that owns a focused descendant', () => {
    render(<RovingTree nodes={FLAT} />);

    act(() => screen.getByRole('button', {name: 'Banana'}).focus());

    expect(screen.getByTestId('b')).toHaveAttribute('tabindex', '0');
    expect(screen.getByTestId('a')).toHaveAttribute('tabindex', '-1');
  });
});
