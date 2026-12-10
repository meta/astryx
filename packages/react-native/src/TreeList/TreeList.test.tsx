// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TreeList. These tests check what the view tree sets (rows, expansion, guides, accessibility properties, the scroller
 * choice), not what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import {ScrollView, Text as RNText} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {expectAccessible, focusableNodes} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {
  findAllByRole,
  findByTestID,
  findByText,
  isHost,
  press,
} from '../../test/tree';
import {targetAuditRegistry} from '../internal/a11y';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {
  hasAnyExpandable,
  initiallyExpanded,
  visibleRows,
} from './internal/flatten';
import {TreeList} from './TreeList';
import type {TreeListItemData} from './TreeList.contract';
import {TREE_LIST_CONTRACT} from './TreeList.contract';
import {examples} from './TreeList.examples';

const ScrollContext = (
  ScrollView as unknown as {
    Context: React.Context<{horizontal: boolean} | null>;
  }
).Context;

const ITEMS: TreeListItemData[] = [
  {
    id: '1',
    label: 'Documents',
    description: 'Shared',
    children: [
      {id: '1a', label: 'Report.pdf'},
      {id: '1b', label: 'Notes.md', children: [{id: '1b1', label: 'Draft'}]},
    ],
  },
  {
    id: '2',
    label: 'Images',
    isExpanded: true,
    children: [{id: '2a', label: 'Photo.jpg'}],
  },
  {id: '3', label: 'README.md'},
];

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function render(node: React.ReactElement) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
  );
  return {tree, a: a as Astryx};
}

function labels(root: ReactTestInstance): string[] {
  return root
    .findAll(
      node =>
        isHost(node) &&
        node.props.accessible === true &&
        typeof node.props.accessibilityLabel === 'string',
      {deep: true},
    )
    .map(node => node.props.accessibilityLabel as string);
}

function rowNamed(root: ReactTestInstance, label: string): ReactTestInstance {
  return root.findAll(
    node => isHost(node) && node.props.accessibilityLabel === label,
    {deep: true},
  )[0]!;
}

function guides(row: ReactTestInstance, a: Astryx): ReactTestInstance[] {
  // Core TreeListBranches `verticalLine`: borderEmphasized.
  return row.findAll(
    node =>
      isHost(node) &&
      flattenedStyle(node).position === 'absolute' &&
      flattenedStyle(node).backgroundColor === a.tokens.color.borderEmphasized,
    {deep: true},
  );
}

describe('TreeList', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults from the doc; animatedLayout is web-only', () => {
    const core = TREE_LIST_CONTRACT.core;
    expect([
      core.density?.default,
      core.variant?.default,
      core.items?.required,
    ]).toEqual(['balanced', 'lineGuides', true]);
    expect(TREE_LIST_CONTRACT.webOnly).toEqual(
      expect.arrayContaining(['animatedLayout', 'xstyle']),
    );
  });

  it('flattening: initial expansion from isExpanded; visible rows in reading order; chevron column only when something expands', () => {
    const expanded = initiallyExpanded(ITEMS);
    expect([...expanded]).toEqual(['2']);
    expect(
      visibleRows(ITEMS, expanded).map(row => `${row.item.id}@${row.depth}`),
    ).toEqual(['1@0', '2@0', '2a@1', '3@0']);
    expect(hasAnyExpandable(ITEMS)).toBe(true);
    expect(hasAnyExpandable([{id: 'x', label: 'x'}])).toBe(false);
  });

  it('pressing a parent row expands and collapses it; leaf rows are not buttons', () => {
    const {tree} = render(<TreeList items={ITEMS} />);
    expect(labels(tree.root)).toEqual([
      'Documents, Shared',
      'Images',
      'Photo.jpg',
      'README.md',
    ]);
    press(rowNamed(tree.root, 'Documents, Shared'));
    expect(labels(tree.root)).toEqual([
      'Documents, Shared',
      'Report.pdf',
      'Notes.md',
      'Images',
      'Photo.jpg',
      'README.md',
    ]);
    press(rowNamed(tree.root, 'Images'));
    expect(labels(tree.root)).not.toContain('Photo.jpg');
    expect(findAllByRole(tree.root, 'button').length).toBe(3);
  });

  it('accessibility: a parent row is one button with its expanded state; a leaf row one element with selected/disabled', () => {
    const items: TreeListItemData[] = [
      {
        id: 'p',
        label: 'Parent',
        children: [{id: 'c', label: 'Child', isSelected: true}],
        isExpanded: true,
      },
      {
        id: 'd',
        label: 'Locked',
        isDisabled: true,
        children: [{id: 'e', label: 'Hidden'}],
      },
    ];
    const {tree} = render(<TreeList items={items} />);
    expectAccessible(rowNamed(tree.root, 'Parent'), {
      role: 'button',
      state: {expanded: true, selected: false, disabled: false},
      accessible: true,
    });
    expectAccessible(rowNamed(tree.root, 'Child'), {
      state: {selected: true, disabled: false},
      accessible: true,
    });
    expect(
      rowNamed(tree.root, 'Child').props.accessibilityRole,
    ).toBeUndefined();
    const locked = rowNamed(tree.root, 'Locked');
    expectAccessible(locked, {state: {expanded: false, disabled: true}});
    press(locked);
    expect(labels(tree.root)).not.toContain('Hidden');
    expect(focusableNodes(tree.root).length).toBe(3);
  });

  it("web parity: rows keep core's space.s2 inline padding at every density; guides follow it", () => {
    const items: TreeListItemData[] = [
      {
        id: 'a',
        label: 'A',
        isExpanded: true,
        children: [{id: 'c', label: 'C'}],
      },
    ];
    const {tree, a} = render(<TreeList items={items} density="spacious" />);
    const c = rowNamed(tree.root, 'C');
    const itemRow = c.findAll(
      node =>
        isHost(node) &&
        flattenedStyle(node).paddingVertical === a.tokens.space.s3,
      {deep: true},
    )[0]!;
    expect(flattenedStyle(itemRow).paddingHorizontal).toBe(a.tokens.space.s2);
    const chevron = a.scaled(a.tokens.space.s4);
    expect(flattenedStyle(guides(c, a)[0]!).start).toBe(
      a.tokens.space.s2 + chevron / 2,
    );
  });

  it('indent and guides: a row at depth d is indented d steps and draws d guides; noGuides draws none', () => {
    const items: TreeListItemData[] = [
      {
        id: 'a',
        label: 'A',
        isExpanded: true,
        children: [
          {
            id: 'b',
            label: 'B',
            isExpanded: true,
            children: [{id: 'c', label: 'C'}],
          },
        ],
      },
    ];
    const {tree, a} = render(<TreeList items={items} />);
    const c = rowNamed(tree.root, 'C');
    expect(guides(c, a).length).toBe(2);
    expect(guides(rowNamed(tree.root, 'A'), a).length).toBe(0);
    expect(
      c.findAll(
        node =>
          isHost(node) && flattenedStyle(node).width === 2 * a.tokens.space.s4,
        {deep: true},
      ).length,
    ).toBe(1);
    expect(flattenedStyle(guides(c, a)[0]!).top).toBe(-a.tokens.space.s0_5);
    expect(
      guides(
        rowNamed(
          render(<TreeList items={items} variant="noGuides" />).tree.root,
          'C',
        ),
        a,
      ).length,
    ).toBe(0);
  });

  it('density passes to the rows; rows after the first sit a row gap apart', () => {
    const {tree, a} = render(<TreeList items={ITEMS} density="compact" />);
    const row = rowNamed(tree.root, 'Images');
    const item = row.findAll(
      node =>
        isHost(node) &&
        flattenedStyle(node).flexDirection === 'row' &&
        node !== row,
      {deep: true},
    )[0]!;
    expect(flattenedStyle(item).paddingVertical).toBe(a.tokens.space.s1);
    expect(flattenedStyle(row).marginTop).toBe(a.tokens.space.s0_5);
    expect(
      flattenedStyle(rowNamed(tree.root, 'Documents, Shared')).marginTop,
    ).toBeUndefined();
  });

  it('header renders first; virtualizes with FlatList as its own scroller and renders in flow in a ScrollView', () => {
    const {tree} = render(
      <TreeList id="t" items={ITEMS} header={<RNText>Files</RNText>} />,
    );
    expect(findByTestID(tree.root, 't').type).toBe('RCTScrollView');
    expect(findByText(tree.root, 'Files')).toBeTruthy();
    const inFlow = render(
      <ScrollContext.Provider value={{horizontal: false}}>
        <TreeList id="t" items={ITEMS} />
      </ScrollContext.Provider>,
    ).tree;
    expectAccessible(findByTestID(inFlow.root, 't'), {role: 'tree'});
    expect(findByTestID(inFlow.root, 't').type).toBe('View');
  });

  it('hit floor and audit: one target per parent row; none for leaves', () => {
    const before = targetAuditRegistry.size();
    const {tree} = render(<TreeList items={ITEMS} />);
    expect(targetAuditRegistry.size()).toBe(before + 2);
    act(() => tree.unmount());
    expect(targetAuditRegistry.size()).toBe(before);
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it', () => {
    expect(
      findByTestID(render(<TreeList id="t" items={ITEMS} />).tree.root, 't')
        .props.nativeID,
    ).toBe('t');
    const hidden = findByTestID(
      render(<TreeList id="t" items={ITEMS} isHidden />).tree.root,
      't',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(<TreeList items={ITEMS} />);
    act(() =>
      tree.update(themedElement(<TreeList items={ITEMS} density="compact" />)),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    const items: TreeListItemData[] = [
      {
        id: 'a',
        label: 'A',
        isExpanded: true,
        children: [{id: 'b', label: 'B', isSelected: true}],
      },
    ];
    expectTwoThemes(<TreeList items={items} />, root => {
      const b = rowNamed(root, 'B');
      return [
        b,
        b.findAll(
          node => isHost(node) && flattenedStyle(node).position === 'absolute',
          {deep: true},
        )[0]!,
        findByText(root, 'B'),
      ];
    });
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<TreeList id="t" items={ITEMS} />);
    });
    expect(findByTestID(tree!.root, 't')).toBeTruthy();
  });
});
