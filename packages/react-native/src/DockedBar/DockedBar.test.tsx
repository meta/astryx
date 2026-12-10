// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DockedBar. These tests check what the view tree sets (the platform looks, the material paint, the toolbar region, the
 * height report), not what a device draws or how UIKit's tab accessory lays the content out.
 */
import React from 'react';
import {Platform, Text} from 'react-native';
import {act} from 'react-test-renderer';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID} from '../../test/tree';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {DockedBar, type DockedBarProps} from './DockedBar';
import {DOCKED_BAR_CONTRACT} from './DockedBar.contract';
import {examples} from './DockedBar.examples';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function renderBar(props: Partial<DockedBarProps> = {}) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      <DockedBar id="bar" label="Now playing" {...props}>
        <Text>Harbour Lights</Text>
      </DockedBar>
      <Probe onValue={value => (a = value)} />
    </>,
  );
  const root = findByTestID(tree.root, 'bar');
  return {tree, root, style: flattenedStyle(root), a: a as Astryx};
}

const withOS = (os: 'ios' | 'android', run: () => void) => {
  const original = Platform.OS;
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
  const select = jest
    .spyOn(Platform, 'select')
    .mockImplementation(((spec: Record<string, unknown>) =>
      os in spec ? spec[os] : spec.default) as never);
  try {
    run();
  } finally {
    select.mockRestore();
    Object.defineProperty(Platform, 'OS', {
      value: original,
      configurable: true,
    });
  }
};

describe('DockedBar', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: floating by default; label and children required', () => {
    expect(DOCKED_BAR_CONTRACT.core.placement?.default).toBe('floating');
    expect(DOCKED_BAR_CONTRACT.core.label?.required).toBe(true);
  });

  it('a toolbar region named by its label, its content inside', () => {
    const {root} = renderBar();
    expect(root.props).toMatchObject({
      accessibilityRole: 'toolbar',
      accessibilityLabel: 'Now playing',
    });
    expect(root.findAll(node => node.type === Text)).toHaveLength(1);
  });

  it('iOS floating: an inset bar, container radius, medium shadow; opaque paint keeps the surface fill and hairline', () => {
    withOS('ios', () => {
      const {style, a} = renderBar();
      expect(style).toMatchObject({
        borderRadius: a.tokens.radius.container,
        boxShadow: a.tokens.shadow.med,
        backgroundColor: a.tokens.color.backgroundSurface,
        borderColor: a.tokens.color.border,
      });
    });
  });

  it('Android floating: Material 3’s full-width band on the surface fill with a top hairline, no radius or shadow', () => {
    withOS('android', () => {
      const {style, a} = renderBar();
      expect(style).toMatchObject({
        backgroundColor: a.tokens.color.backgroundSurface,
        borderTopWidth: a.tokens.size.borderWidth,
        borderTopColor: a.tokens.color.border,
      });
      expect(style.borderRadius).toBeUndefined();
      expect(style.boxShadow).toBeUndefined();
    });
  });

  it('inside the system accessory (regular, inline) it paints nothing; inline drops the vertical padding', () => {
    for (const placement of ['regular', 'inline'] as const) {
      const {style} = renderBar({placement});
      expect([
        placement,
        style.backgroundColor,
        style.boxShadow,
        style.borderRadius,
      ]).toEqual([placement, undefined, undefined, undefined]);
    }
    expect(renderBar({placement: 'inline'}).style.paddingVertical).toBe(0);
  });

  it('reports its height on layout', () => {
    const onHeightChange = jest.fn();
    const {root} = renderBar({onHeightChange});
    act(() =>
      root.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 360, height: 64}},
      }),
    );
    expect(onHeightChange).toHaveBeenCalledWith(64);
  });

  it('base props: id → testID/nativeID; isHidden hides it', () => {
    expect(renderBar().root.props.nativeID).toBe('bar');
    expect(renderBar({isHidden: true}).style.display).toBe('none');
  });

  it('reads the theme: neutral and y2k differ', () => {
    expectTwoThemes(
      <DockedBar id="bar" label="Now playing">
        <Text>x</Text>
      </DockedBar>,
      root => [findByTestID(root, 'bar')],
    );
  });
});
