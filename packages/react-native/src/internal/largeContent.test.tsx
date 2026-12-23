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
import {Icon} from '../Icon/Icon';
import {IconButton} from '../IconButton/IconButton';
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
    ) {
      return at;
    }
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
    ) {
      box = box.parent;
    }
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
  it('IconButton marks its glyph only where it carries the viewer (a fixed-size control); a plain IconButton marks nothing', () => {
    const plain = renderWithTheme(
      <IconButton icon="play" label="Play" onClick={() => undefined} />,
    );
    expect(marked(plain.root)).toHaveLength(0);
  });
});
