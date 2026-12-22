// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Elevated surfaces (theme/elevated.ts): in iOS dark mode the drawn overlays that paint opaque take the theme's elevated
 * level, derived from its page colour with UIKit's lightness steps; light mode, Android and the glass paints are
 * unchanged. Render-model checks plus the neutral theme's fidelity to UIKit's elevated greys.
 */
import React from 'react';
import {Platform, StyleSheet, Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {themedElement} from '../../test/render';
import {findByTestID, press} from '../../test/tree';
import {AlertDialog} from '../AlertDialog/AlertDialog';
import {BottomSheet} from '../BottomSheet/BottomSheet';
import {Button} from '../Button/Button';
import {Dialog} from '../Dialog/Dialog';
import {DropdownMenu} from '../DropdownMenu/DropdownMenu';
import {Popover} from '../Popover/Popover';
import {contrastOf} from './contrast';
import {
  deriveElevated,
  elevatedSurface,
  toLab,
  UIKIT_ELEVATED_DARK,
} from './elevated';
import {ALL_ASTRYX_THEMES} from './generated/themes';
import {tokensFor} from './internal/state';
import {neutralTheme} from './generated/neutralTheme';

jest.mock('../internal/nativeDriver', () => ({
  ...jest.requireActual('../internal/nativeDriver'),
  USE_NATIVE_DRIVER: false,
}));

const neutralDark = tokensFor(neutralTheme, 'dark', null, 390);
const lightnessGap = (x: string, y: string) =>
  Math.abs(toLab(x)![0] - toLab(y)![0]);

describe('the derived levels', () => {
  it("neutral dark lands within 2 L* of UIKit's elevated greys (page ≈ #1C1C1E, level 1 ≈ #2C2C2E, level 2 ≈ #3A3A3C)", () => {
    const page = neutralDark.color.backgroundBody as string;
    expect(lightnessGap(page, UIKIT_ELEVATED_DARK[0])).toBeLessThanOrEqual(2);
    expect(
      lightnessGap(deriveElevated(page, 1) as string, UIKIT_ELEVATED_DARK[1]),
    ).toBeLessThanOrEqual(2);
    expect(
      lightnessGap(deriveElevated(page, 2) as string, UIKIT_ELEVATED_DARK[2]),
    ).toBeLessThanOrEqual(2);
  });

  it('every theme in dark: level 1 sits above its page, level 2 above level 1, and both text roles keep 4.5:1 on level 1', () => {
    for (const entry of ALL_ASTRYX_THEMES) {
      const t = tokensFor(entry.theme, 'dark', null, 390);
      const page = t.color.backgroundBody as string;
      const one = deriveElevated(page, 1) as string;
      const two = deriveElevated(page, 2) as string;
      expect([
        entry.name,
        toLab(one)![0] > toLab(page)![0],
        toLab(two)![0] > toLab(one)![0],
      ]).toEqual([entry.name, true, true]);
      for (const role of ['textPrimary', 'textSecondary'] as const) {
        expect([
          entry.name,
          role,
          (contrastOf(t.color[role], one) ?? 0) >= 4.5,
        ]).toEqual([entry.name, role, true]);
      }
    }
  });

  it('a theme keeps its hue: the lift changes lightness only', () => {
    const tinted = '#2a1f1aff';
    const [, a0, b0] = toLab(tinted)!;
    const [, a1, b1] = toLab(deriveElevated(tinted, 1) as string)!;
    expect(Math.abs(a1 - a0)).toBeLessThan(1.5);
    expect(Math.abs(b1 - b0)).toBeLessThan(1.5);
  });
});

describe('elevatedSurface: only iOS dark mode changes', () => {
  const own = '#262626ff';
  it('light mode and Android return the surface token itself', () => {
    expect(
      elevatedSurface(
        {tokens: tokensFor(neutralTheme, 'light', null, 390), mode: 'light'},
        1,
        own,
      ),
    ).toBe(own);
    const os = jest.replaceProperty(Platform, 'OS', 'android');
    expect(elevatedSurface({tokens: neutralDark, mode: 'dark'}, 1, own)).toBe(
      own,
    );
    os.restore();
  });
  it('iOS dark derives from the page, never darker than the surface token, and a pinned theme value wins', () => {
    const derived = deriveElevated(neutralDark.color.backgroundBody, 1);
    expect(elevatedSurface({tokens: neutralDark, mode: 'dark'}, 1, own)).toBe(
      derived,
    );
    expect(
      elevatedSurface({tokens: neutralDark, mode: 'dark'}, 1, '#505050ff'),
    ).toBe('#505050ff');
    expect(
      elevatedSurface(
        {
          tokens: neutralDark,
          mode: 'dark',
          elevatedDark: ['#202024ff', '#303034ff'],
        },
        2,
        own,
      ),
    ).toBe('#303034ff');
  });
  it('a colour the lift cannot read keeps the surface token (never the page): a platform handle, rgb(), #rgb', () => {
    const handle = {semantic: ['systemBackground']} as unknown as string;
    expect(
      elevatedSurface({tokens: neutralDark, mode: 'dark'}, 1, handle),
    ).toBe(handle);
    expect(
      elevatedSurface(
        {tokens: neutralDark, mode: 'dark'},
        1,
        'rgb(38, 38, 38)',
      ),
    ).toBe('rgb(38, 38, 38)');
    const overridden = {
      ...neutralDark,
      color: {...neutralDark.color, backgroundBody: 'rgb(27, 27, 27)'},
    } as unknown as typeof neutralDark;
    expect(elevatedSurface({tokens: overridden, mode: 'dark'}, 1, own)).toBe(
      own,
    );
    const shortHex = {
      ...neutralDark,
      color: {...neutralDark.color, backgroundBody: '#111'},
    } as unknown as typeof neutralDark;
    expect(elevatedSurface({tokens: shortHex, mode: 'dark'}, 1, own)).toBe(own);
  });
});

describe('the drawn overlays that paint opaque (iOS below 26: no glass)', () => {
  const mounted: ReactTestRenderer[] = [];
  let restore: () => void = () => undefined;
  beforeEach(() => {
    const os = jest.replaceProperty(Platform, 'OS', 'ios');
    const original = Object.getOwnPropertyDescriptor(Platform, 'Version');
    Object.defineProperty(Platform, 'Version', {
      configurable: true,
      get: () => '18.6',
    });
    restore = () => {
      os.restore();
      if (original) {
        Object.defineProperty(Platform, 'Version', original);
      }
    };
  });
  afterEach(() => {
    act(() => mounted.splice(0).forEach(tree => tree.unmount()));
    restore();
  });
  const noop = () => undefined;
  const mount = (node: React.ReactElement, mode: 'light' | 'dark') => {
    let tree!: ReactTestRenderer;
    act(() => {
      tree = renderer.create(themedElement(node, {mode}));
    });
    mounted.push(tree);
    return tree;
  };
  const fill = (node: ReactTestInstance) =>
    StyleSheet.flatten(node.props.style)?.backgroundColor;
  const SURFACES: ReadonlyArray<{
    name: string;
    open: (mode: 'light' | 'dark') => ReactTestRenderer;
    surface: string;
  }> = [
    {
      name: 'Popover',
      open: mode =>
        mount(
          <Popover id="p" label="Files" isOpen content={<Text>Inside</Text>}>
            <Button label="Open" />
          </Popover>,
          mode,
        ),
      surface: 'p-surface',
    },
    {
      name: 'DropdownMenu (drawn)',
      open: mode => {
        const tree = mount(
          <DropdownMenu
            id="m"
            button={{label: 'Actions'}}
            items={[{label: 'Edit'}, {label: 'Delete'}]}
          />,
          mode,
        );
        press(findByTestID(tree.root, 'm'));
        return tree;
      },
      surface: 'm-menu-surface',
    },
    {
      name: 'BottomSheet (drawn)',
      open: mode =>
        mount(
          <BottomSheet id="s" label="Filters" isOpen onOpenChange={noop}>
            <Text>Body</Text>
          </BottomSheet>,
          mode,
        ),
      surface: 's',
    },
    {
      name: 'Dialog',
      open: mode =>
        mount(
          <Dialog id="d" isOpen onOpenChange={noop}>
            <Text>Body</Text>
          </Dialog>,
          mode,
        ),
      surface: 'd',
    },
    {
      name: 'AlertDialog',
      open: mode =>
        mount(
          <AlertDialog
            id="a"
            isOpen
            onOpenChange={noop}
            onAction={noop}
            title="Delete item?"
            description="Gone for good."
            actionLabel="Delete"
          />,
          mode,
        ),
      surface: 'a',
    },
  ];
  const level1 = deriveElevated(neutralDark.color.backgroundBody, 1);
  it.each(SURFACES.map(s => [s.name, s] as const))(
    '%s: the elevated level in dark, its own token in light',
    (_name, s) => {
      expect(fill(findByTestID(s.open('dark').root, s.surface))).toBe(level1);
      const light = fill(findByTestID(s.open('light').root, s.surface));
      expect(light).not.toBe(level1);
      expect(light).toBe(
        tokensFor(neutralTheme, 'light', null, 390).color[
          s.name.startsWith('Popover') || s.name.startsWith('DropdownMenu')
            ? 'backgroundPopover'
            : 'backgroundSurface'
        ],
      );
    },
  );

  it('a fullscreen Dialog (a page) keeps the surface token in dark', () => {
    expect(
      fill(
        findByTestID(
          mount(
            <Dialog id="f" isOpen onOpenChange={noop} variant="fullscreen">
              <Text>Body</Text>
            </Dialog>,
            'dark',
          ).root,
          'f',
        ),
      ),
    ).toBe(neutralDark.color.backgroundSurface);
  });
});
