// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The drawn glass's iOS 27 look (glass27.ts): only the self-painted `translucent` paints change, only on iOS 27 or later;
 * iOS 26 and Android keep their own paints. Render-model facts; how close it reads to native glass is Simulator evidence.
 */
import React from 'react';
import {Platform, Text} from 'react-native';
import type {ReactTestInstance} from 'react-test-renderer';
import {flattenedStyle, renderWithTheme} from '../../../test/render';
import {AstryxCapabilitiesProvider} from './context';
import {IOS27_DRAWN_GLASS, isIOS27DrawnGlass} from './glass27';
import {GlassSurface} from './GlassSurface';
import {MaterialBackdrop, useSurfaceMaterial} from './MaterialSurface';
import {
  mockPlatform,
  scriptAccessibilitySettings,
} from '../../../platform/src/testing/index';

function withPlatform<T>(os: string, version: string, run: () => T): T {
  const original = {os: Platform.OS, version: Platform.Version};
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
  Object.defineProperty(Platform, 'Version', {
    value: version,
    configurable: true,
  });
  try {
    return run();
  } finally {
    Object.defineProperty(Platform, 'OS', {
      value: original.os,
      configurable: true,
    });
    Object.defineProperty(Platform, 'Version', {
      value: original.version,
      configurable: true,
    });
  }
}

const hosts = (root: ReactTestInstance) =>
  root.findAll(node => typeof node.type === 'string');
const byTestID = (root: ReactTestInstance, id: string) =>
  hosts(root).find(node => node.props.testID === id)!;

describe('isIOS27DrawnGlass', () => {
  it('is iOS 27 or later only', () => {
    expect(isIOS27DrawnGlass('ios', '27.0')).toBe(true);
    expect(isIOS27DrawnGlass('ios', '27.2')).toBe(true);
    expect(isIOS27DrawnGlass('ios', '28.0')).toBe(true);
    expect(isIOS27DrawnGlass('ios', '26.4')).toBe(false);
    expect(isIOS27DrawnGlass('android', 36)).toBe(false);
    expect(isIOS27DrawnGlass('web', '')).toBe(false);
  });
});

describe('MaterialBackdrop translucent', () => {
  const backdrop = (
    mode: 'light' | 'dark',
    variant: 'glass' | 'blur' = 'glass',
  ) =>
    renderWithTheme(
      <MaterialBackdrop
        paint="translucent"
        fill="#ffffff"
        variant={variant}
        cornerRadius={22}
        testID="b"
      />,
      {mode},
    );
  const bands = (layer: ReactTestInstance) =>
    hosts(layer)
      .filter(node => node !== layer)
      .map(flattenedStyle);

  it('iOS 26: the fill at the intensity alpha, nothing else (unchanged)', () => {
    const tree = withPlatform('ios', '26.2', () => backdrop('light'));
    const layer = byTestID(tree.root, 'b');
    expect(flattenedStyle(layer)).toMatchObject({
      backgroundColor: '#ffffffd1',
      borderRadius: 22,
    });
    expect(flattenedStyle(layer)).not.toHaveProperty('borderLeftWidth');
    expect(layer.children).toHaveLength(0);
  });

  it('iOS 27: the edge on the curved ends only (left and right borders; none on the straight top and bottom)', () => {
    const tree = withPlatform('ios', '27.0', () => backdrop('dark'));
    const style = flattenedStyle(byTestID(tree.root, 'b'));
    expect(style).toMatchObject({
      backgroundColor: '#ffffffd1',
      borderRadius: 22,
      overflow: 'hidden',
      borderLeftWidth: IOS27_DRAWN_GLASS.edgeWidth,
      borderRightWidth: IOS27_DRAWN_GLASS.edgeWidth,
      borderColor: IOS27_DRAWN_GLASS.edge.dark,
    });
    expect(style).not.toHaveProperty('borderWidth');
    expect(style).not.toHaveProperty('borderTopWidth');
    expect(style).not.toHaveProperty('borderBottomWidth');
  });

  it('iOS 27: the specular rim at the OUTER top and bottom (1/3 pt at 0.25, then 2/3 pt at 0.12 in dark)', () => {
    const tree = withPlatform('ios', '27.0', () => backdrop('dark'));
    const rim = bands(byTestID(tree.root, 'b'));
    expect(rim).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          top: 0,
          height: IOS27_DRAWN_GLASS.specularOuterWidth,
          backgroundColor: IOS27_DRAWN_GLASS.specularOuter.dark,
        }),
        expect.objectContaining({
          top: IOS27_DRAWN_GLASS.specularOuterWidth,
          height: IOS27_DRAWN_GLASS.specularInnerWidth,
          backgroundColor: IOS27_DRAWN_GLASS.specularInner.dark,
        }),
        expect.objectContaining({
          bottom: 0,
          height: IOS27_DRAWN_GLASS.specularOuterWidth,
          backgroundColor: IOS27_DRAWN_GLASS.specularOuter.dark,
        }),
        expect.objectContaining({
          bottom: IOS27_DRAWN_GLASS.specularOuterWidth,
          height: IOS27_DRAWN_GLASS.specularInnerWidth,
          backgroundColor: IOS27_DRAWN_GLASS.specularInner.dark,
        }),
      ]),
    );
    expect(rim).toHaveLength(4);
  });

  it('iOS 27, light: the faint edge and the (provisional) light rim; no fill change in either mode', () => {
    const tree = withPlatform('ios', '27.0', () => backdrop('light'));
    const layer = byTestID(tree.root, 'b');
    expect(flattenedStyle(layer)).toMatchObject({
      borderColor: IOS27_DRAWN_GLASS.edge.light,
      backgroundColor: '#ffffffd1',
    });
    expect(bands(layer)).toContainEqual(
      expect.objectContaining({
        backgroundColor: IOS27_DRAWN_GLASS.specularOuter.light,
      }),
    );
  });

  it('the blur variant and Android stay unchanged on iOS 27', () => {
    expect(
      byTestID(
        withPlatform('ios', '27.0', () => backdrop('light', 'blur')).root,
        'b',
      ).children,
    ).toHaveLength(0);
    expect(
      byTestID(withPlatform('android', '36', () => backdrop('light')).root, 'b')
        .children,
    ).toHaveLength(0);
  });
});

describe('GlassSurface translucent', () => {
  const surface = () =>
    renderWithTheme(
      <AstryxCapabilitiesProvider
        isPlatformEnabled={false}
        isHapticsEnabled={false}>
        <GlassSurface testID="s" cornerRadius={20} isInteractive>
          <Text>Tabs</Text>
        </GlassSurface>
      </AstryxCapabilitiesProvider>,
    );

  it('iOS 26 keeps the hairline on the surface; iOS 27 leaves the edge to the backdrop (no double edge)', () => {
    const before = withPlatform('ios', '26.2', surface);
    expect(flattenedStyle(byTestID(before.root, 's'))).toHaveProperty(
      'borderWidth',
    );
    const after = withPlatform('ios', '27.0', surface);
    expect(flattenedStyle(byTestID(after.root, 's'))).not.toHaveProperty(
      'borderWidth',
    );
    expect(flattenedStyle(byTestID(after.root, 's-material'))).toMatchObject({
      borderColor: IOS27_DRAWN_GLASS.edge.light,
    });
  });

  it('iOS 27 under Show Borders: the outline on the surface wins, the backdrop draws neither its edge nor its rim', () => {
    const mock = mockPlatform({accessibilitySettings: 'current'});
    scriptAccessibilitySettings({isShowBorders: true});
    try {
      const tree = withPlatform('ios', '27.0', surface);
      expect(flattenedStyle(byTestID(tree.root, 's'))).toHaveProperty(
        'borderWidth',
      );
      const layer = byTestID(tree.root, 's-material');
      const backdrop = flattenedStyle(layer);
      expect(backdrop).not.toHaveProperty('borderLeftWidth');
      expect(backdrop).not.toHaveProperty('borderRightWidth');
      // The system drops the glass's rim when it outlines it (iOS 26.2 Simulator): no rim bands either.
      expect(layer.children).toHaveLength(0);
    } finally {
      mock.restore();
    }
  });
});

describe('useSurfaceMaterial under Increase Contrast (as GlassSurface)', () => {
  it('paints opaque', () => {
    const mock = mockPlatform({accessibilitySettings: 'current'});
    scriptAccessibilitySettings({isIncreaseContrast: true});
    const seen: string[] = [];
    function Probe() {
      seen.push(useSurfaceMaterial({material: 'translucent'}));
      return null;
    }
    try {
      renderWithTheme(<Probe />);
      expect(seen.at(-1)).toBe('opaque');
    } finally {
      mock.restore();
    }
  });
});
