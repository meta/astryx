// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * BarTitleCapsule. These tests check what the view tree sets (the capsule and its glass, the fixed title size, the
 * press target and its semantics, the measuring stand-in), not what a device draws.
 */
import React from 'react';
import {Dimensions, Platform, StyleSheet, Text} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {findByTestID, press, queryByTestID} from '../../test/tree';
import {BarTitleMeasureContext} from '../internal/barTitleMeasure';
import {
  mockPlatform,
  scriptAccessibilitySettings,
} from '../../platform/src/testing/index';
import {
  GlassSurface,
  glassEdgeWidth,
} from '../platform/capabilities/GlassSurface';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {BarTitleCapsule} from './BarTitleCapsule';
import {BAR_TITLE_CAPSULE_CONTRACT} from './BarTitleCapsule.contract';
import {examples} from './BarTitleCapsule.examples';
import {
  BAR_TITLE_CAPSULE_HEIGHT,
  BAR_TITLE_CAPSULE_TARGET,
} from './BarTitleCapsule.styles';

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

function Probe({onValue}: {onValue: (a: Astryx) => void}): null {
  onValue(useAstryx());
  return null;
}

const words = (root: ReactTestInstance, label: string) =>
  root.findAll(
    node => node.type === Text && node.props.children === label,
  )[0] ??
  root.findAll(
    node => typeof node.type === 'string' && node.props.children === label,
  )[0]!;

describe('BarTitleCapsule', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: label required; the rest optional', () => {
    expect(BAR_TITLE_CAPSULE_CONTRACT.core.label?.required).toBe(true);
    expect(BAR_TITLE_CAPSULE_CONTRACT.core.onClick?.required).toBe(false);
  });

  it('iOS with a press: a 44 pt button named by the label (or accessibilityLabel) with the hint and the large content viewer, around a 36 pt interactive glass capsule; onPress wins over onClick', () => {
    withOS('ios', () => {
      const onClick = jest.fn();
      const onPress = jest.fn();
      const tree = renderWithTheme(
        <BarTitleCapsule
          id="t"
          label="Ada Park"
          accessibilityHint="Shows contact details"
          onClick={onClick}
          onPress={onPress}
          leading={<Text testID="pic">A</Text>}
        />,
      );
      const target = findByTestID(tree.root, 't');
      expect(target.props).toMatchObject({
        accessibilityRole: 'button',
        accessibilityLabel: 'Ada Park',
        accessibilityHint: 'Shows contact details',
        accessibilityShowsLargeContentViewer: true,
        accessibilityLargeContentTitle: 'Ada Park',
      });
      expect(flattenedStyle(target).minHeight).toBe(BAR_TITLE_CAPSULE_TARGET);
      const glass = tree.root.findAllByType(GlassSurface)[0]!;
      expect(StyleSheet.flatten(glass.props.style)).toMatchObject({
        height: BAR_TITLE_CAPSULE_HEIGHT,
      });
      expect(glass.props.isInteractive).toBe(true);
      press(target);
      expect(onPress).toHaveBeenCalledTimes(1);
      expect(onClick).not.toHaveBeenCalled();
      // The leading picture is decorative (named by the label).
      let node: ReactTestInstance | null = findByTestID(tree.root, 'pic');
      while (node && node.props.accessibilityElementsHidden !== true)
        node = node.parent;
      expect(node).not.toBeNull();
      const named = renderWithTheme(
        <BarTitleCapsule
          id="n"
          label="Ada"
          accessibilityLabel="Ada Park, contact"
          onClick={onClick}
        />,
      );
      expect(findByTestID(named.root, 'n').props.accessibilityLabel).toBe(
        'Ada Park, contact',
      );
    });
  });

  it("iOS without a press: the screen's heading (not a button), the glass not interactive", () => {
    withOS('ios', () => {
      const tree = renderWithTheme(<BarTitleCapsule id="t" label="Family" />);
      expect(findByTestID(tree.root, 't').props).toMatchObject({
        accessibilityRole: 'header',
        accessibilityLabel: 'Family',
        accessible: true,
      });
      expect(
        tree.root.findAllByType(GlassSurface)[0]!.props.isInteractive,
      ).toBe(false);
    });
  });

  it("iOS: the words keep the default text size at every text size (the bar title's); one line, no Dynamic Type ramp", () => {
    withOS('ios', () => {
      // React Native's Jest window reports a font scale of 2: the drawn size is the style's size times it.
      const {fontScale} = Dimensions.get('window');
      const text = (textScale: number) =>
        words(
          renderWithTheme(<BarTitleCapsule label="Ada Park" />, {textScale})
            .root,
          'Ada Park',
        );
      const drawn = (textScale: number) =>
        (StyleSheet.flatten(text(textScale).props.style).fontSize as number) *
        fontScale;
      expect(drawn(53 / 17)).toBeCloseTo(drawn(1), 5);
      expect(text(1).props.numberOfLines).toBe(1);
      expect(text(1).props.dynamicTypeRamp).toBeUndefined();
    });
  });

  it("inside the AppHeader's measuring copy: a plain stand-in of the same size (no glass, no press, out of the tree)", () => {
    withOS('ios', () => {
      const tree = renderWithTheme(
        <BarTitleMeasureContext.Provider value>
          <BarTitleCapsule id="m" label="Ada Park" onClick={jest.fn()} />
        </BarTitleMeasureContext.Provider>,
      );
      expect(queryByTestID(tree.root, 'm-glass')).toBeNull();
      expect(queryByTestID(tree.root, 'm')).toBeNull();
      expect(
        tree.root.findAll(node => node.props.accessibilityRole === 'button'),
      ).toHaveLength(0);
    });
  });

  it("the measuring stand-in carries the edge the drawn capsule's paint has (the 1 pt opaque edge under Increase Contrast), so the measured width matches", () => {
    withOS('ios', () => {
      const platform = mockPlatform({accessibilitySettings: 'current'});
      try {
        const standIn = () => {
          const tree = renderWithTheme(
            <BarTitleMeasureContext.Provider value>
              <BarTitleCapsule label="Ada Park" onClick={jest.fn()} />
            </BarTitleMeasureContext.Provider>,
          );
          const capsule = tree.root.findAll(
            node =>
              typeof node.type === 'string' &&
              StyleSheet.flatten(node.props.style)?.height ===
                BAR_TITLE_CAPSULE_HEIGHT,
          )[0]!;
          return {
            tree,
            width: StyleSheet.flatten(capsule.props.style).borderWidth ?? 0,
          };
        };
        const before = standIn();
        act(() => scriptAccessibilitySettings({isIncreaseContrast: true}));
        const after = standIn();
        expect(after.width).toBeGreaterThan(0);
        // The rule mirrors GlassSurface's render: IC's opaque edge is the theme's border width; the platform glass has none.
        let a: Astryx | undefined;
        renderWithTheme(<Probe onValue={value => (a = value)} />);
        expect(
          glassEdgeWidth(
            a!,
            {paint: 'opaque', opaqueReason: 'increaseContrast'},
            true,
          ),
        ).toBe(a!.tokens.size.borderWidth);
        expect(
          glassEdgeWidth(a!, {paint: 'glass', opaqueReason: null}, true),
        ).toBe(0);
        expect(before.width).toBe(
          glassEdgeWidth(a!, {paint: 'translucent', opaqueReason: null}, true),
        );
        act(() => scriptAccessibilitySettings({isIncreaseContrast: false}));
      } finally {
        platform.restore();
      }
    });
  });

  it("Android: no glass (Material 3's top app bar title), a 48 dp target", () => {
    withOS('android', () => {
      const tree = renderWithTheme(
        <BarTitleCapsule id="t" label="Ada Park" onClick={jest.fn()} />,
      );
      expect(queryByTestID(tree.root, 't-glass')).toBeNull();
      expect(flattenedStyle(findByTestID(tree.root, 't')).minHeight).toBe(48);
    });
  });
});
