// Copyright (c) Meta Platforms, Inc. and affiliates.

import * as React from 'react';
import {FlatList, ScrollView, Text, View} from 'react-native';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {OwnScroller, resetOwnScrollerForTests} from './ownScroller';

const lists = require('@react-native/virtualized-lists') as {
  default?: Record<string, unknown>;
} & Record<string, unknown>;
const pkg = lists.default ?? lists;

function render(node: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = create(node);
  });
  return tree as ReactTestRenderer;
}

describe('OwnScroller', () => {
  beforeEach(() => resetOwnScrollerForTests());

  it('resolves the resetter from the package at the first render and clears both contexts inside', () => {
    let seen: unknown = 'unset';
    function Probe(): null {
      seen = React.useContext(ScrollView.Context);
      return null;
    }
    const tree = render(
      <OwnScroller>
        <Probe />
        <FlatList data={[1]} renderItem={() => <Text>row</Text>} />
      </OwnScroller>,
    );
    expect(seen).toBeNull();
    expect(
      tree.root.findAllByType(
        pkg.VirtualizedListContextResetter as React.ComponentType,
      ),
    ).toHaveLength(1);
  });

  it('a package that hands back no resetter at the first render (missing or a partial module): the scroll-view context is still cleared and nothing throws', () => {
    const descriptor = Object.getOwnPropertyDescriptor(
      pkg,
      'VirtualizedListContextResetter',
    )!;
    Object.defineProperty(pkg, 'VirtualizedListContextResetter', {
      configurable: true,
      get: () => undefined,
    });
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    try {
      let seen: unknown = 'unset';
      function Probe(): null {
        seen = React.useContext(ScrollView.Context);
        return null;
      }
      const tree = render(
        <OwnScroller>
          <Probe />
          <View />
        </OwnScroller>,
      );
      expect(seen).toBeNull();
      expect(tree.root.findAllByType(View)).toHaveLength(1);
      expect(warn.mock.calls.map(([m]) => String(m))).toEqual([
        expect.stringContaining('virtualized-lists is missing or duplicated'),
      ]);
      // Warned once: a second render does not warn again …
      act(() =>
        tree.update(
          <OwnScroller>
            <View />
          </OwnScroller>,
        ),
      );
      expect(warn).toHaveBeenCalledTimes(1);
      expect(
        tree.root.findAllByType(
          descriptor.get!.call(pkg) as React.ComponentType,
        ),
      ).toHaveLength(0);
      // … but a miss is not kept: once the package hands the resetter back (the graph settled), the next render uses it.
      Object.defineProperty(pkg, 'VirtualizedListContextResetter', descriptor);
      act(() =>
        tree.update(
          <OwnScroller>
            <View />
          </OwnScroller>,
        ),
      );
      expect(
        tree.root.findAllByType(
          pkg.VirtualizedListContextResetter as React.ComponentType,
        ),
      ).toHaveLength(1);
      expect(warn).toHaveBeenCalledTimes(1);
    } finally {
      Object.defineProperty(pkg, 'VirtualizedListContextResetter', descriptor);
      warn.mockRestore();
    }
  });
});
