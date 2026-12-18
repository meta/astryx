// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Drawn tabs: the docked bar (`useDockedBar`) fills the accessory slot's width, so content laid out with `flex: 1` (a
 * title and progress column beside the bar's other items) gets the room the slot gives it.
 *
 * The slot (`DrawnTabAccessory`: the glass capsule on iOS, Material 3's surface card on Android) is a row, and a row
 * sizes each child from its content unless the child grows. A bar that does not grow is as wide as its content, and a
 * `flex: 1` child (basis 0) adds no width to that content, so it laid out at zero width: the bar drew as an empty
 * surface and its text left the accessibility tree.
 *
 * Jest has no layout engine, so `widthOf` below resolves widths from the rendered host tree with the flexbox rules the
 * slot exercises (widths only): a row child takes its content width, or the row's free room when it grows; a column
 * child stretches to the column's inner width unless aligned otherwise; a child with `flex > 0` has a zero basis, so it
 * adds nothing to its row's content width; an absolutely positioned child (the glass backdrop) takes no room. The
 * system tab accessory (`render="system"`) and the floating `DockedBarBand` keep their layout.
 */
import React, {useCallback} from 'react';
import {Platform, StyleSheet, Text, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {mockNavigationHosts} from '../../platform/src/testing';
import type {NavigationHostsMock} from '../../platform/src/testing';
import {themedElement} from '../../test/render';
import {ProgressBar} from '../ProgressBar/ProgressBar';
import {resetDrawnDefaultWarningsForTesting} from './chrome/drawnDefaults';
import {DockedBarBand, NavigationRoot, createTabs, useDockedBar} from './index';
import type {DockedBarPlacement, TabBarProps, TabsOptions} from './index';
import {DRAWN_TAB_ACCESSORY_ID} from './tabs/DrawnTabAccessory';

let hosts: NavigationHostsMock;
beforeEach(() => {
  hosts = mockNavigationHosts();
  resetDrawnDefaultWarningsForTesting();
});
afterEach(() => hosts.restore());

/** The slot's laid-out width in these tests (a 412 dp screen less the card's side margins). */
const SLOT_WIDTH = 388;
const BAR_ID = 'posting-bar';

type Style = Record<string, unknown>;
const styleOf = (node: ReactTestInstance): Style =>
  (StyleSheet.flatten(node.props.style) ?? {}) as Style;
const isHostNode = (node: ReactTestInstance) => typeof node.type === 'string';

/** The nearest host descendants: what the host view lays out as its children. */
function hostChildren(node: ReactTestInstance): ReactTestInstance[] {
  return hostDescendants(node).filter(
    child => styleOf(child).position !== 'absolute',
  );
}
/** Every nearest host descendant, absolutely positioned ones (which take no room in the flow) included. */
function hostDescendants(node: ReactTestInstance): ReactTestInstance[] {
  const found: ReactTestInstance[] = [];
  for (const child of node.children) {
    if (typeof child === 'string') {
      continue;
    }
    if (isHostNode(child)) {
      found.push(child);
    } else {
      found.push(...hostDescendants(child));
    }
  }
  return found;
}

const num = (value: unknown): number => (typeof value === 'number' ? value : 0);
const startEnd = (s: Style, edge: 'padding' | 'margin'): number => {
  const all = num(s[edge]);
  const horizontal = s[`${edge}Horizontal`] ?? all;
  return (
    num(s[`${edge}Left`] ?? s[`${edge}Start`] ?? horizontal) +
    num(s[`${edge}Right`] ?? s[`${edge}End`] ?? horizontal)
  );
};
const borders = (s: Style): number =>
  num(s.borderLeftWidth ?? s.borderStartWidth ?? s.borderWidth) +
  num(s.borderRightWidth ?? s.borderEndWidth ?? s.borderWidth);
const insideWidth = (s: Style, outer: number): number =>
  outer - startEnd(s, 'padding') - borders(s);
const grows = (s: Style): boolean => num(s.flex) > 0 || num(s.flexGrow) > 0;
const gapOf = (s: Style): number => num(s.columnGap ?? s.gap);

/** A host view's width from its content alone (no room handed down). */
function contentWidth(node: ReactTestInstance): number {
  const s = styleOf(node);
  if (typeof s.width === 'number') {
    return s.width;
  }
  const children = hostChildren(node);
  let inner: number;
  if (children.length === 0) {
    inner = textOf(node).length * 8;
  } else if (s.flexDirection === 'row') {
    // `flex: n` is a zero basis: such a child adds nothing to the row's content width.
    inner =
      children
        .map(child => {
          const cs = styleOf(child);
          return num(cs.flex) > 0 && typeof cs.width !== 'number'
            ? 0
            : contentWidth(child) + startEnd(cs, 'margin');
        })
        .reduce((sum, width) => sum + width, 0) +
      gapOf(s) * (children.length - 1);
  } else {
    inner = Math.max(
      ...children.map(
        child => contentWidth(child) + startEnd(styleOf(child), 'margin'),
      ),
    );
  }
  return inner + startEnd(s, 'padding') + borders(s);
}
function textOf(node: ReactTestInstance): string {
  return node.children
    .map(child => (typeof child === 'string' ? child : textOf(child)))
    .join('');
}

/** `node`'s width as laid out inside `parent`, which is `parentWidth` wide. */
function childWidth(
  parent: ReactTestInstance,
  parentWidth: number,
  node: ReactTestInstance,
): number {
  const ps = styleOf(parent);
  const s = styleOf(node);
  const room = insideWidth(ps, parentWidth) - startEnd(s, 'margin');
  if (typeof s.width === 'number') {
    return s.width;
  }
  if (typeof s.width === 'string' && s.width.endsWith('%')) {
    return (insideWidth(ps, parentWidth) * parseFloat(s.width)) / 100;
  }
  if (ps.flexDirection === 'row') {
    if (!grows(s)) {
      return contentWidth(node);
    }
    // The row's free room goes to its growing child (one grower in these trees).
    const siblings = hostChildren(parent).filter(child => child !== node);
    const taken = siblings
      .map(child => contentWidth(child) + startEnd(styleOf(child), 'margin'))
      .reduce((sum, width) => sum + width, 0);
    return Math.max(0, room - taken - gapOf(ps) * siblings.length);
  }
  const align = s.alignSelf ?? ps.alignItems ?? 'stretch';
  return align === 'stretch' ? room : contentWidth(node);
}

/** `target`'s width when `slot` lays out `slotWidth` wide. */
function widthOf(
  slot: ReactTestInstance,
  slotWidth: number,
  target: ReactTestInstance,
): number {
  const path: ReactTestInstance[] = [];
  for (let node: ReactTestInstance | null = target; node !== slot;) {
    if (node === null) {
      throw new Error('target is not inside the slot');
    }
    if (isHostNode(node)) {
      path.unshift(node);
    }
    node = node.parent;
  }
  let parent = slot;
  let width = slotWidth;
  for (const node of path) {
    width = childWidth(parent, width, node);
    parent = node;
  }
  return width;
}

const host = (tree: ReactTestRenderer, id: string): ReactTestInstance => {
  const found = tree.root.findAll(
    node => node.props.testID === id && isHostNode(node),
  );
  expect(found).toHaveLength(1);
  return found[0]!;
};

/** A posting bar: a title over an indeterminate progress line, taking the row's room beside nothing else. */
function PostingRow(): React.JSX.Element {
  return (
    <View
      testID="posting-row"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
      }}>
      <View testID="posting-words" style={{flex: 1}}>
        <Text>Posting your photo</Text>
        <ProgressBar label="Upload progress" isLabelHidden isIndeterminate />
      </View>
    </View>
  );
}

type Tabs = {Home: undefined; Library: undefined};
function Body() {
  return <Text>body</Text>;
}
function App(props: {
  tabBar?: (props: TabBarProps) => React.ReactNode;
  options?: TabsOptions;
  system?: boolean;
}): React.JSX.Element {
  const render = useCallback(
    (_placement: DockedBarPlacement) => <PostingRow />,
    [],
  );
  const {tabOptions} = useDockedBar({label: 'Posting', render, testID: BAR_ID});
  const T = React.useMemo(() => createTabs<Tabs>(), []);
  return (
    <NavigationRoot>
      <T.Navigator
        {...(props.tabBar !== undefined
          ? {render: 'drawn' as const, tabBar: props.tabBar}
          : null)}
        {...(props.system === true ? {render: 'system' as const} : null)}
        screenOptions={{...tabOptions, ...props.options}}>
        <T.Screen name="Home" component={Body} />
        <T.Screen name="Library" component={Body} />
      </T.Navigator>
    </NavigationRoot>
  );
}

function withOS<T>(os: 'ios' | 'android', run: () => T): T {
  const original = Platform.OS;
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
  try {
    return run();
  } finally {
    Object.defineProperty(Platform, 'OS', {
      value: original,
      configurable: true,
    });
  }
}

function mount(element: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(themedElement(element));
  });
  return tree!;
}

/** The bar fills the slot (inside its border), and the flex:1 column gets the bar's room less the row's padding. */
function expectFills(tree: ReactTestRenderer, slotId: string): void {
  const slot = host(tree, slotId);
  const bar = host(tree, `${BAR_ID}-regular`);
  const words = host(tree, 'posting-words');
  expect(widthOf(slot, SLOT_WIDTH, bar)).toBe(
    insideWidth(styleOf(slot), SLOT_WIDTH),
  );
  const barWidth = widthOf(slot, SLOT_WIDTH, bar);
  const rowWidth = insideWidth(styleOf(bar), barWidth);
  expect(widthOf(slot, SLOT_WIDTH, words)).toBe(rowWidth - 32);
  expect(widthOf(slot, SLOT_WIDTH, words)).toBeGreaterThan(0);
}

describe('drawn tabs: the docked bar fills the accessory slot', () => {
  for (const os of ['ios', 'android'] as const) {
    it(`${os}: the default drawn bar: a flex:1 title and progress column gets the slot’s width`, () => {
      withOS(os, () => {
        const tree = mount(<App />);
        expectFills(tree, DRAWN_TAB_ACCESSORY_ID);
        act(() => tree.unmount());
      });
    });

    it(`${os}: docked above a custom tab bar: the same`, () => {
      withOS(os, () => {
        const tree = mount(
          <App
            tabBar={() => <View testID="plain-bar" style={{height: 80}} />}
          />,
        );
        expectFills(tree, DRAWN_TAB_ACCESSORY_ID);
        act(() => tree.unmount());
      });
    });

    it(`${os}: with the accessory chrome hidden: the same`, () => {
      withOS(os, () => {
        const tree = mount(
          <App options={{bottomAccessoryChromeHidden: true}} />,
        );
        expectFills(tree, `${DRAWN_TAB_ACCESSORY_ID}-bare`);
        act(() => tree.unmount());
      });
    });
  }
});

describe('every other layout is unchanged', () => {
  it('iOS system tabs (the native tab accessory): the bar keeps its own sizing (no grow)', () => {
    withOS('ios', () => {
      const tree = mount(<App system />);
      expect(
        tree.root.findAll(
          node =>
            isHostNode(node) &&
            (node.props.testID === DRAWN_TAB_ACCESSORY_ID ||
              node.props.testID === `${DRAWN_TAB_ACCESSORY_ID}-bare`),
        ),
      ).toHaveLength(0);
      const bar = styleOf(host(tree, `${BAR_ID}-regular`));
      expect(bar.flexGrow).toBeUndefined();
      expect(bar.flex).toBeUndefined();
      act(() => tree.unmount());
    });
  });

  it('the floating band (DockedBarBand) keeps its own sizing on both platforms', () => {
    for (const os of ['ios', 'android'] as const) {
      withOS(os, () => {
        const tree = mount(
          <DockedBarBand label="Posting" testID="band">
            <PostingRow />
          </DockedBarBand>,
        );
        const bar = tree.root.findAll(
          node =>
            isHostNode(node) && node.props.accessibilityRole === 'toolbar',
        );
        expect(bar).toHaveLength(1);
        expect(styleOf(bar[0]!).flexGrow).toBeUndefined();
        act(() => tree.unmount());
      });
    }
  });
});
