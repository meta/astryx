// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The library's own examples that own a vertical list sit inside a host page's vertical scroller (the doc app's page, a
 * Storybook canvas). On Android a vertical scroll view nested in another vertical scroller gets no drag unless it opts
 * into nested scrolling: the page takes the drag, the example's list never scrolls and its header never collapses or
 * floats. Each such example's scroll view sets `nestedScrollEnabled` (Android-only; iOS ignores it); a List in data
 * mode that is its own scroller sets it itself. Drawn the way the doc app's Storybook draws a story (a cell of the
 * page's vertical FlatList, in a horizontal stage), each example still draws a vertical scroll view of its own: a
 * FlatList nested in the page's FlatList would otherwise join it and draw as a plain View that cannot scroll.
 */
import React from 'react';
import {FlatList, Platform, ScrollView} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {examples as floatingHeaderExamples} from '../FloatingHeader/FloatingHeader.examples';
import {examples as floatingTabBarExamples} from '../FloatingTabBar/FloatingTabBar.examples';
import {examples as listExamples} from '../List/List.examples';
import {examples as headerExamples} from './AppHeader.examples';

type Renderable = {
  id: string;
  props?: unknown;
  render?: (props: never, context: never) => React.ReactNode;
};
type AnySet = {
  examples: readonly Renderable[];
  stories?: readonly Renderable[];
};

const CASES: [string, AnySet, string][] = [
  [
    'AppHeader › default (Screen)',
    headerExamples as unknown as AnySet,
    'default',
  ],
  [
    'AppHeader › no-router (Screen with a tab bar)',
    headerExamples as unknown as AnySet,
    'no-router',
  ],
  [
    'AppHeader › for-navigation (NavigatorDemo)',
    headerExamples as unknown as AnySet,
    'for-navigation',
  ],
  [
    'FloatingHeader › default (HeaderDemo)',
    floatingHeaderExamples as unknown as AnySet,
    'default',
  ],
  [
    'FloatingTabBar › over-list',
    floatingTabBarExamples as unknown as AnySet,
    'over-list',
  ],
  [
    'List › inset-grouped-windowed',
    listExamples as unknown as AnySet,
    'inset-grouped-windowed',
  ],
  [
    'List › long-data (data mode, its own scroller)',
    listExamples as unknown as AnySet,
    'long-data',
  ],
];

const renderOf = (set: AnySet, id: string): React.ReactNode => {
  const item = [...set.examples, ...(set.stories ?? [])].find(
    entry => entry.id === id,
  );
  expect(item?.render).toBeDefined();
  return item!.render!((item!.props ?? {}) as never, {} as never);
};

/** The host vertical scroll views the tree draws (RCTScrollView), horizontal ones excluded. */
function verticalScrollViews(tree: ReactTestRenderer): ReactTestInstance[] {
  return tree.root.findAll(
    node =>
      node.type === ('RCTScrollView' as unknown as typeof node.type) &&
      node.props.horizontal !== true,
  );
}

const original = Platform.OS;
beforeEach(() =>
  Object.defineProperty(Platform, 'OS', {value: 'android', configurable: true}),
);
afterEach(() =>
  Object.defineProperty(Platform, 'OS', {value: original, configurable: true}),
);

describe('examples that own a vertical list opt into Android nested scrolling', () => {
  it.each(CASES)('%s', (_label, set, id) => {
    expect(Platform.OS).toBe('android');
    const item = [...set.examples, ...(set.stories ?? [])].find(
      entry => entry.id === id,
    );
    expect(item?.render).toBeDefined();
    let tree!: ReactTestRenderer;
    act(() => {
      tree = renderWithTheme(
        <>{item!.render!((item!.props ?? {}) as never, {} as never)}</>,
      );
    });
    const views = verticalScrollViews(tree);
    expect(views.length).toBeGreaterThan(0);
    for (const view of views) expect(view.props.nestedScrollEnabled).toBe(true);
    act(() => tree.unmount());
  });

  it.each(CASES)(
    '%s, drawn as a Storybook story (page FlatList › horizontal stage)',
    (_label, set, id) => {
      const story = renderOf(set, id);
      let tree!: ReactTestRenderer;
      act(() => {
        tree = renderWithTheme(
          <FlatList
            testID="host-page"
            data={['story']}
            keyExtractor={key => key}
            renderItem={() => (
              <ScrollView horizontal nestedScrollEnabled>
                {story}
              </ScrollView>
            )}
          />,
        );
      });
      const own = verticalScrollViews(tree).filter(
        view => view.props.testID !== 'host-page',
      );
      expect(own.length).toBeGreaterThan(0);
      for (const view of own) expect(view.props.nestedScrollEnabled).toBe(true);
      act(() => tree.unmount());
    },
  );
});
