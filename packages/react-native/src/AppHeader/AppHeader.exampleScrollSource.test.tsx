// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The library's own examples that own a scroll view own their chrome scroll source too: rendered inside a host's
 * ChromeScrollProvider (the doc app's route, Storybook, the web docs), an example never adopts that outer source. Its list
 * does not feed the outer source, its header does not read or subscribe to it, and a scroll of either side leaves the
 * other alone. A bare AppHeader in the same provider (which does follow the provided source) is the control.
 */
import React from 'react';
import {Animated} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {examples as barTitleCapsuleExamples} from '../BarTitleCapsule/BarTitleCapsule.examples';
import {examples as floatingHeaderExamples} from '../FloatingHeader/FloatingHeader.examples';
import {
  ChromeScrollProvider,
  createChromeScroll,
  type ChromeScroll,
} from '../platform/chromeScroll';
import {AppHeader} from './AppHeader';
import {examples as headerExamples} from './AppHeader.examples';

interface Watched {
  readonly source: ChromeScroll;
  readonly calls: {
    subscribe: number;
    subscribeViewport: number;
    subscribeFed: number;
  };
}

/** An outer (host) source whose listeners are counted. */
function watchedSource(): Watched {
  const source = createChromeScroll();
  const calls = {subscribe: 0, subscribeViewport: 0, subscribeFed: 0};
  const watched: ChromeScroll = {
    ...source,
    subscribe: listener => {
      calls.subscribe += 1;
      return source.subscribe(listener);
    },
    subscribeViewport: listener => {
      calls.subscribeViewport += 1;
      return source.subscribeViewport(listener);
    },
    subscribeFed: listener => {
      calls.subscribeFed += 1;
      return source.subscribeFed(listener);
    },
  };
  return {source: watched, calls};
}

/** How many Animated nodes read the value (interpolations, styles): 0 = nothing follows it. */
function readers(value: Animated.Value): number {
  return ((value as unknown as {_children?: unknown[]})._children ?? []).length;
}

/** The value as JavaScript sees it. */
function valueOf(value: Animated.Value): number {
  return (value as unknown as {__getValue(): number}).__getValue();
}

/** Every scroll view the tree draws (host and composite), by its scroll props. */
function scrollViews(tree: ReactTestRenderer): ReactTestInstance[] {
  return tree.root.findAll(
    node =>
      typeof node.props.onScroll === 'function' ||
      node.props.scrollEventThrottle !== undefined,
  );
}

type AnyExamples = {
  examples: readonly {
    id: string;
    props?: unknown;
    render?: (props: never, context: never) => React.ReactNode;
  }[];
};

function renderExample(
  set: AnyExamples,
  id: string,
  outer: ChromeScroll,
): ReactTestRenderer {
  const example = set.examples.find(item => item.id === id)!;
  expect(example?.render).toBeDefined();
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderWithTheme(
      <ChromeScrollProvider source={outer}>
        {example.render!((example.props ?? {}) as never, {} as never)}
      </ChromeScrollProvider>,
    );
  });
  return tree;
}

const CASES: [string, AnyExamples, string][] = [
  [
    'AppHeader › default (Screen)',
    headerExamples as unknown as AnyExamples,
    'default',
  ],
  [
    'AppHeader › no-router (Screen with a tab bar)',
    headerExamples as unknown as AnyExamples,
    'no-router',
  ],
  [
    'BarTitleCapsule › in-header',
    barTitleCapsuleExamples as unknown as AnyExamples,
    'in-header',
  ],
  [
    'FloatingHeader › default (HeaderDemo)',
    floatingHeaderExamples as unknown as AnyExamples,
    'default',
  ],
];

describe('examples that own their list never adopt an outer ChromeScrollProvider', () => {
  it.each(CASES)('%s', (_label, set, id) => {
    const {source: outer, calls} = watchedSource();
    const tree = renderExample(set, id, outer);

    // Not fed by the example's list, not read or subscribed by its header or tab bar.
    expect(outer.isFed()).toBe(false);
    expect(readers(outer.scrollY)).toBe(0);
    expect(calls).toEqual({
      subscribe: 0,
      subscribeViewport: 0,
      subscribeFed: 0,
    });
    for (const view of scrollViews(tree)) {
      expect(view.props.nativeID).not.toBe(outer.nativeID);
      expect(view.props.onScroll).not.toBe(outer.onScroll);
    }

    // The outer page scrolling does not reach the example (nothing reads the outer value) …
    act(() => outer.scrollY.setValue(480));
    expect(readers(outer.scrollY)).toBe(0);
    act(() => outer.scrollY.setValue(0));

    // … and the example's list scrolling does not move the outer source.
    for (const view of scrollViews(tree)) {
      const onScroll = view.props.onScroll as
        ((event: unknown) => void) | undefined;
      if (typeof onScroll !== 'function') continue;
      act(() => {
        try {
          onScroll({
            nativeEvent: {
              contentOffset: {x: 0, y: 320},
              contentSize: {width: 390, height: 2000},
              layoutMeasurement: {width: 390, height: 560},
            },
          });
        } catch {
          // A native-driver event has no JavaScript handler in tests; the checks above cover that path.
        }
      });
    }
    expect(valueOf(outer.scrollY)).toBe(0);
    expect(outer.getState()).toEqual({direction: 'up', isAtTop: true});

    act(() => tree.unmount());
  });

  it('control: a bare AppHeader in the same provider does follow the outer source', () => {
    const {source: outer} = watchedSource();
    let tree!: ReactTestRenderer;
    act(() => {
      tree = renderWithTheme(
        <ChromeScrollProvider source={outer}>
          <AppHeader
            id="control"
            title="Library"
            search={{placeholder: 'Search files', onPress: () => undefined}}
          />
        </ChromeScrollProvider>,
      );
    });
    expect(readers(outer.scrollY)).toBeGreaterThan(0);
    act(() => tree.unmount());
  });
});
