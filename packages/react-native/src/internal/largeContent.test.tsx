// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Large Content Viewer's image (src/internal/largeContent.tsx): which library glyph becomes the image of which press.
 * Render-model facts on the plain vector view double (it keeps the native props on its host): a glyph under
 * `LargeContentGlyph` sends `isLargeContentImage` to its vector view, inside the press that carries the viewer props; a
 * swapped glyph (play to pause) is the same marked view with the new scene; a press laid over a glyph drawn elsewhere
 * holds an undrawn marked copy; nothing else is marked, and Android marks nothing. The native side (the image on the
 * press, template, scaled) is the hosted XCTest's (ios/HostedTests/AstryxVectorLargeContentTests.mm).
 */
import React from 'react';
import {Animated, Platform, StyleSheet, View} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {findByTestID, glyphScene, isIconGlyph} from '../../test/tree';
import {BarButton} from '../BarButton/BarButton';
import {FloatingHeader} from '../FloatingHeader/FloatingHeader';
import {Icon} from '../Icon/Icon';
import {IconButton} from '../IconButton/IconButton';
import {SearchBar} from '../SearchBar/SearchBar';
import {InsetsProvider} from '../platform/insets';
import {
  LargeContentGlyph,
  LargeContentIcon,
  largeContentProps,
} from './largeContent';

const marked = (root: ReactTestInstance) =>
  root.findAll(
    node => isIconGlyph(node) && node.props.isLargeContentImage === true,
  );
const unmarked = (root: ReactTestInstance) =>
  root.findAll(
    node => isIconGlyph(node) && node.props.isLargeContentImage !== true,
  );

/** The nearest host ancestor that shows the viewer (where the native view puts the image). */
function viewerOf(node: ReactTestInstance): ReactTestInstance | null {
  for (
    let at: ReactTestInstance | null = node.parent;
    at !== null;
    at = at.parent
  ) {
    if (
      typeof at.type === 'string' &&
      at.props.accessibilityShowsLargeContentViewer === true
    )
      return at;
  }
  return null;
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

describe('largeContentProps and the glyph markers', () => {
  it('largeContentProps: the viewer and its title on iOS, nothing on Android', () => {
    expect(withOS('ios', () => largeContentProps('Play'))).toEqual({
      accessibilityShowsLargeContentViewer: true,
      accessibilityLargeContentTitle: 'Play',
    });
    expect(withOS('android', () => largeContentProps('Play'))).toEqual({});
  });

  it('an Icon under LargeContentGlyph sends isLargeContentImage to its vector view; an Icon outside does not', () => {
    const tree = renderWithTheme(
      <View>
        <LargeContentGlyph>
          <Icon icon="play" />
        </LargeContentGlyph>
        <Icon icon="pause" />
      </View>,
    );
    expect(marked(tree.root)).toHaveLength(1);
    expect(unmarked(tree.root)).toHaveLength(1);
  });

  it('LargeContentIcon: an undrawn marked glyph that takes no space and is out of the accessibility tree (iOS); nothing on Android', () => {
    const ios = withOS('ios', () =>
      renderWithTheme(
        <View testID="press">
          <LargeContentIcon icon="search" />
        </View>,
      ),
    );
    const glyphs = marked(ios.root);
    expect(glyphs).toHaveLength(1);
    const holder = glyphs[0]!.parent!;
    let box: ReactTestInstance | null = holder;
    while (
      box !== null &&
      (typeof box.type !== 'string' ||
        StyleSheet.flatten(box.props.style)?.opacity !== 0)
    )
      box = box.parent;
    expect(box).not.toBeNull();
    expect(StyleSheet.flatten(box!.props.style)).toMatchObject({
      position: 'absolute',
      width: 0,
      height: 0,
      opacity: 0,
    });
    expect(box!.props).toMatchObject({
      pointerEvents: 'none',
      accessibilityElementsHidden: true,
      importantForAccessibility: 'no-hide-descendants',
    });
    const android = withOS('android', () =>
      renderWithTheme(
        <View testID="press">
          <LargeContentIcon icon="search" />
        </View>,
      ),
    );
    expect(marked(android.root)).toHaveLength(0);
  });
});

describe('the library bar controls: the glyph is the image of the press that shows the viewer', () => {
  it('BarButton: its drawn glyph is marked, inside the target carrying the viewer and its title; play to pause swaps the scene on the same marked glyph', () => {
    let setPlaying: (playing: boolean) => void = () => undefined;
    function Player(): React.JSX.Element {
      const [playing, set] = React.useState(false);
      setPlaying = set;
      return (
        <BarButton
          id="p"
          type="button"
          icon={playing ? 'pause' : 'play'}
          label={playing ? 'Pause' : 'Play'}
          onClick={() => undefined}
        />
      );
    }
    const tree = renderWithTheme(<Player />);
    const [glyph] = marked(tree.root);
    expect(glyph).toBeDefined();
    expect(viewerOf(glyph!)?.props).toMatchObject({
      accessibilityShowsLargeContentViewer: true,
      accessibilityLargeContentTitle: 'Play',
    });
    const playScene = glyph!.props.scene as string;
    act(() => setPlaying(true));
    const [after] = marked(tree.root);
    expect(after!.props.scene).not.toBe(playScene);
    expect(glyphScene(after!).shapes.length).toBeGreaterThan(0);
    expect(viewerOf(after!)?.props.accessibilityLargeContentTitle).toBe(
      'Pause',
    );
  });

  it('BarButton with words (no icon) marks nothing', () => {
    const tree = renderWithTheme(
      <BarButton type="button" label="Done" onClick={() => undefined} />,
    );
    expect(marked(tree.root)).toHaveLength(0);
  });

  it('IconButton marks its glyph only where it carries the viewer (a fixed-size control); a plain IconButton marks nothing', () => {
    const plain = renderWithTheme(
      <IconButton icon="play" label="Play" onClick={() => undefined} />,
    );
    expect(marked(plain.root)).toHaveLength(0);
  });

  it('FloatingHeader: each action press and the collapsed search press hold one marked glyph of their own glyph', () => {
    const tree = renderWithTheme(
      <InsetsProvider insets={{top: 59, right: 0, bottom: 34, left: 0}}>
        <FloatingHeader
          id="h"
          title="Library"
          search={{placeholder: 'Search', onPress: jest.fn()}}
          actions={[
            {
              key: 'select',
              label: 'Select',
              icon: 'checkDouble',
              onClick: () => undefined,
            },
          ]}
          scrollY={new Animated.Value(0)}
        />
      </InsetsProvider>,
    );
    const select = findByTestID(tree.root, 'h-action-select');
    expect(marked(select)).toHaveLength(1);
    expect(viewerOf(marked(select)[0]!)).toBe(select);
    const searchPress = findByTestID(tree.root, 'h-search-button');
    expect(marked(searchPress)).toHaveLength(1);
  });

  it("SearchBar: the collapsed circle's press holds the marked search glyph", () => {
    const tree = renderWithTheme(
      <SearchBar id="l" placeholder="Search" onClick={() => undefined} />,
    );
    const circle = findByTestID(tree.root, 'l-circle');
    expect(marked(circle)).toHaveLength(1);
  });

  it('Android: no control marks a glyph (no Large Content Viewer)', () => {
    const tree = withOS('android', () =>
      renderWithTheme(
        <BarButton
          type="button"
          icon="play"
          label="Play"
          onClick={() => undefined}
        />,
      ),
    );
    expect(marked(tree.root)).toHaveLength(0);
    expect(unmarked(tree.root)).toHaveLength(1);
  });
});
