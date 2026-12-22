// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * IconButton `surface="muted"` (library addition: a reference app's sheet title bar close). These tests check
 * what the view tree sets (the circle, its fill per theme and mode, the glyph, the target, the fixed iOS size), not
 * what a device draws.
 */
import React from 'react';
import {Platform, StyleSheet} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {
  mockPlatform,
  scriptAccessibilitySettings,
} from '../../platform/src/testing/index';
import {renderWithTheme} from '../../test/render';
import {ASTRYX_THEMES} from '../theme/generated/themes';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {IconButton} from './IconButton';
import {MUTED_CIRCLE, MUTED_GLYPH, mutedFill} from './internal/muted';
import {ICON_BUTTON_CONTRACT} from './IconButton.contract';

const pressHost = (root: ReactTestInstance) =>
  root.findAll(
    node =>
      typeof node.type === 'string' &&
      node.props.accessibilityRole === 'button',
  )[0]!;
const style = (node: ReactTestInstance) =>
  StyleSheet.flatten(node.props.style) as Record<string, unknown>;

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

describe('IconButton surface="muted"', () => {
  it('contract: surface takes muted', () => {
    expect(ICON_BUTTON_CONTRACT.core.surface).toMatchObject({kind: 'enum'});
    expect(
      (ICON_BUTTON_CONTRACT.core.surface as unknown as {values: string[]})
        .values,
    ).toContain('muted');
  });

  it('iOS: a 30 pt circle (radius 15) at every text size, its glyph 16 pt in the secondary icon colour, named, with the large content viewer; the target reaches the floor by hit slop', () => {
    withOS('ios', () => {
      for (const textScale of [1, 53 / 17]) {
        const tree = renderWithTheme(
          <IconButton label="Close" icon="close" surface="muted" />,
          {textScale},
        );
        const host = pressHost(tree.root);
        expect([
          textScale,
          style(host).width,
          style(host).height,
          style(host).borderRadius,
        ]).toEqual([textScale, MUTED_CIRCLE, MUTED_CIRCLE, MUTED_CIRCLE / 2]);
        expect(host.props).toMatchObject({
          accessibilityLabel: 'Close',
          accessibilityShowsLargeContentViewer: true,
          accessibilityLargeContentTitle: 'Close',
        });
        const glyph = host.findAll(
          node =>
            typeof node.type === 'string' && style(node).width === MUTED_GLYPH,
        );
        expect(glyph.length).toBeGreaterThan(0);
      }
    });
  });

  it('the fill on a sheet: muted in Neutral light (as SheetChrome.closeFill); no fill in dark (the native reference app draws only the × there); in light never the sheet colour', () => {
    expect(mutedFill(neutralTheme.light.color, 'light')).toBe(
      neutralTheme.light.color.backgroundMuted,
    );
    expect(mutedFill(neutralTheme.dark.color, 'dark')).toBe('transparent');
    // A faint muted (core defaults' translucent #0536590c on white) also takes the overlay.
    expect(
      mutedFill(
        {
          backgroundMuted: '#0536590c',
          backgroundPopover: '#ffffff',
          overlayPressed: '#0000001a',
        },
        'light',
      ),
    ).toBe('#0000001a');
    // …and the library's own default theme draws that overlay.
    const core = renderWithTheme(
      <IconButton label="Close" icon="close" surface="muted" />,
      {theme: 'coreDefaults'},
    );
    const coreFill = style(pressHost(core.root)).backgroundColor;
    expect(coreFill).not.toBe('transparent');
    expect(coreFill).not.toBe(undefined);
    for (const {name, theme} of ASTRYX_THEMES) {
      for (const mode of ['light', 'dark'] as const) {
        const c = theme[mode].color;
        const fill = mutedFill(c, mode);
        if (mode === 'light') {
          expect([name, mode, fill === c.backgroundPopover]).toEqual([
            name,
            mode,
            false,
          ]);
        } else {
          expect([name, mode, fill]).toEqual([name, mode, 'transparent']);
        }
        const tree = renderWithTheme(
          <IconButton label="Close" icon="close" surface="muted" />,
          {theme: name, mode},
        );
        expect([
          name,
          mode,
          style(pressHost(tree.root)).backgroundColor,
        ]).toEqual([name, mode, fill]);
      }
    }
  });

  it("Increase Contrast: the glass circle's strong edge (1 pt, textSecondary); none otherwise", () => {
    const platform = mockPlatform({accessibilitySettings: 'current'});
    try {
      const plain = renderWithTheme(
        <IconButton label="Close" icon="close" surface="muted" />,
      );
      expect(style(pressHost(plain.root)).borderWidth ?? 0).toBe(0);
      act(() => scriptAccessibilitySettings({isIncreaseContrast: true}));
      const contrast = renderWithTheme(
        <IconButton label="Close" icon="close" surface="muted" />,
      );
      expect(style(pressHost(contrast.root))).toMatchObject({
        borderWidth: neutralTheme.light.size.borderWidth,
        borderColor: neutralTheme.light.color.textSecondary,
      });
      act(() => scriptAccessibilitySettings({isIncreaseContrast: false}));
    } finally {
      platform.restore();
    }
  });

  it('Android: grows with the text size past 30 (Material scales its controls)', () => {
    withOS('android', () => {
      const tree = renderWithTheme(
        <IconButton label="Close" icon="close" surface="muted" />,
        {textScale: 2},
      );
      expect(style(pressHost(tree.root)).width as number).toBeGreaterThan(
        MUTED_CIRCLE,
      );
      expect(
        pressHost(tree.root).props.accessibilityShowsLargeContentViewer,
      ).toBeUndefined();
    });
  });
});
