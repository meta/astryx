// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The token-reach map (src/theme/tokenReach.data.json, tokenReach.ts): its shape, the control names the TypeScript union
 * knows, the reach predicates over the map's patterns, and the once-per-control-and-token development warning with its
 * `/testing` seam. The map's claims about the native sides are the README's table; the wrappers' forwarding is
 * src/controls/tokenReachForwarding.test.tsx.
 */
import {Platform} from 'react-native';
import reachJson from './tokenReach.data.json';
import {
  reachableTokens,
  TOKEN_REACH,
  tokenReach,
  tokenReaches,
  tokenUnreachable,
  unreachableTokens,
  warnTokenCannotReach,
  type TokenReachControlName,
} from './tokenReach';
import {
  resetPlatformForTesting,
  resetTokenReachWarnings,
  tokenReachWarnings,
} from '../testing/index';

const NAMES: readonly TokenReachControlName[] = [
  'NativeButton',
  'NativeTextField',
  'DatePickerView',
  'AstryxDatePicker',
  'GestureViews',
  'SymbolView',
  'NativeIconView',
  'MaterialView',
  'GlassContainerView',
  'NativeGlassView',
  'NativeScrollEdgeView',
  'NativeSelectableTextView',
  'NativeVectorView',
  'DragDropViews',
  'PresentationHostView',
  'SystemMenuView',
  'nativeActionSheet',
  'StackHostBars',
  'TabsHostBar',
];

const originalOS = Platform.OS;
let warn: jest.SpyInstance;
beforeEach(() => {
  warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  Platform.OS = originalOS;
  resetPlatformForTesting();
  jest.restoreAllMocks();
});

describe('the map', () => {
  it('names every control the TypeScript union knows, once, in the union order', () => {
    expect(TOKEN_REACH.map(control => control.name)).toEqual(NAMES);
    expect(reachJson.controls.map(control => control.name)).toEqual(NAMES);
  });

  it('gives every control a row for iOS and Android: a status, or its reaches and what cannot reach', () => {
    for (const control of TOKEN_REACH) {
      expect(control.entry.length).toBeGreaterThan(0);
      expect(control.libraryComponents.length).toBeGreaterThan(0);
      for (const platform of ['ios', 'android'] as const) {
        const row = control.platforms[platform];
        expect(row).toBeDefined();
        if (row?.status !== undefined) {
          expect(['not-built', 'plain-view']).toContain(row.status);
          expect(row.note).toBeDefined();
          expect(row.reaches).toBeUndefined();
        } else {
          expect(Array.isArray(row?.reaches)).toBe(true);
          expect(row?.unreachable?.length ?? 0).toBeGreaterThan(0);
          for (const entry of row?.reaches ?? []) {
            expect(entry.token.length).toBeGreaterThan(0);
            expect(entry.via.length).toBeGreaterThan(0);
            expect(entry.drives.length).toBeGreaterThan(0);
          }
          for (const entry of row?.unreachable ?? []) {
            expect(entry.why.length).toBeGreaterThan(0);
          }
        }
      }
    }
  });

  it('names the controls the library draws itself and the content views it leaves out', () => {
    expect(reachJson.noNativeHost.controls).toEqual([
      'Switch',
      'Slider',
      'SegmentedControl',
      'Stepper',
    ]);
    expect(reachJson.contentViews.views).toEqual([
      'CameraView',
      'PdfView',
      'NativeVideoView',
      'NativeWebView',
      'PreviewHostView',
    ]);
  });
});

describe('reach', () => {
  it('lists what reaches a control per platform, declared-but-unapplied entries left out', () => {
    expect(reachableTokens('NativeButton', 'ios')).toEqual([
      'mode',
      'color.accent',
      'color.onAccent',
      'radius.element',
    ]);
    expect(reachableTokens('NativeButton', 'android')).toEqual([
      'mode',
      'color.accent',
      'color.onAccent',
      'color.error',
      'radius.element',
    ]);
    expect(reachableTokens('NativeTextField', 'ios')).toEqual([
      'mode',
      'color.accent',
      'color.error',
      'color.warning',
      'color.success',
      'color.neutral',
      'radius.element',
      'space.s2',
    ]);
    expect(reachableTokens('NativeTextField', 'android')).toEqual([
      'mode',
      'color.accent',
      'color.error',
      'color.warning',
      'color.success',
    ]);
    expect(reachableTokens('DatePickerView', 'ios')).toEqual([
      'mode',
      'color.accent',
    ]);
    expect(reachableTokens('AstryxDatePicker', 'android')).toEqual([]);
    // The stack host's bars: the tint, the title colour and the title type (the screen chrome applies them), the status bar,
    // and a screen's own appearance (`appearance`).
    expect(reachableTokens('StackHostBars', 'ios')).toEqual([
      'color.accent',
      'color.textPrimary',
      'font.label',
      'font.heading*',
      'color.backgroundBody',
      'mode',
    ]);
    expect(tokenReaches('StackHostBars', 'font.heading1', 'ios')).toBe(true);
    // Android's Material app bar: the tint, the titles, the page colour at rest and the surface (+ hairline) once lifted.
    expect(reachableTokens('StackHostBars', 'android')).toEqual([
      'mode',
      'color.accent',
      'color.textPrimary',
      'font.label',
      'font.heading*',
      'color.backgroundBody',
      'color.backgroundSurface',
      'color.border',
    ]);
    // The tabs host: iOS tints the items; Android also takes the bar's surface, the indicator and the badge pair.
    expect(reachableTokens('TabsHostBar', 'ios')).toEqual([
      'color.accent',
      'color.textSecondary',
    ]);
    expect(reachableTokens('TabsHostBar', 'android')).toEqual([
      'mode',
      'color.accent',
      'color.textSecondary',
      'color.backgroundSurface',
      'color.overlayPressed',
      'color.error',
      'color.onError',
    ]);
    expect(tokenUnreachable('TabsHostBar', 'font.family.body', 'android')).toBe(
      true,
    );
    // No row is declared-but-unapplied today; the flag stays the way a gap is recorded.
    expect(
      TOKEN_REACH.flatMap(control =>
        Object.values(control.platforms).flatMap(row => row.reaches ?? []),
      ).filter(entry => entry.applied === false),
    ).toEqual([]);
  });

  it('answers a platform the control is not built on, and a name outside the map, with nothing', () => {
    expect(tokenReach('DatePickerView', 'android')).toMatchObject({
      status: 'not-built',
    });
    expect(reachableTokens('DatePickerView', 'android')).toEqual([]);
    expect(reachableTokens('SymbolView', 'android')).toEqual([]);
    expect(tokenReach('NoSuchView' as TokenReachControlName, 'ios')).toBeNull();
    expect(
      tokenReaches(
        'NoSuchView' as TokenReachControlName,
        'color.accent',
        'ios',
      ),
    ).toBe(false);
  });

  it('matches a token path exactly, a list entry by its members and a prefix pattern', () => {
    expect(tokenReaches('NativeButton', 'color.accent', 'ios')).toBe(true);
    expect(tokenReaches('NativeButton', 'color.error', 'ios')).toBe(false);
    expect(tokenReaches('NativeButton', 'color.error', 'android')).toBe(true);
    expect(tokenReaches('NativeTextField', 'color.warning', 'ios')).toBe(true);
    expect(tokenReaches('NativeTextField', 'color.neutral', 'android')).toBe(
      false,
    );
    expect(tokenReaches('NativeIconView', 'color.iconPrimary', 'ios')).toBe(
      true,
    );
    expect(tokenReaches('NativeIconView', 'color.textPrimary', 'ios')).toBe(
      false,
    );
    expect(tokenReaches('SymbolView', 'size.elementMd', 'ios')).toBe(true);
    expect(tokenReaches('NativeButton', 'font.family.body', 'ios')).toBe(false);
    expect(
      tokenReaches(
        'NativeButton',
        'components.Button.text.fontFamily',
        'android',
      ),
    ).toBe(false);
  });

  it('reads the current platform when none is given', () => {
    Platform.OS = 'android';
    expect(tokenReaches('NativeButton', 'color.error')).toBe(true);
    Platform.OS = 'ios';
    expect(tokenReaches('NativeButton', 'color.error')).toBe(false);
  });

  it("tells what a control cannot take (its row's unreachable list) from what it has nothing to do with", () => {
    expect(unreachableTokens('NativeButton', 'ios')).toEqual([
      'color.error',
      'font.*',
      'space.*',
      'size.*',
      'shadow.*',
      'motion.*',
      'focus.*',
      'components.Button',
    ]);
    // Unreachable: the drawn twin would have drawn it.
    expect(tokenUnreachable('NativeButton', 'font.family.body', 'ios')).toBe(
      true,
    );
    expect(tokenUnreachable('NativeButton', 'color.error', 'ios')).toBe(true);
    expect(
      tokenUnreachable(
        'NativeButton',
        'components.Button.text.fontFamily',
        'ios',
      ),
    ).toBe(true);
    expect(tokenUnreachable('DatePickerView', 'radius.element', 'ios')).toBe(
      true,
    );
    expect(
      tokenUnreachable('AstryxDatePicker', 'color.accent', 'android'),
    ).toBe(true);
    // Reaches: never unreachable.
    expect(tokenUnreachable('NativeButton', 'color.accent', 'ios')).toBe(false);
    expect(tokenUnreachable('NativeButton', 'color.error', 'android')).toBe(
      false,
    );
    // Nothing to do with the control: neither list (a page background, another control's ink).
    expect(
      tokenUnreachable('NativeButton', 'color.backgroundBody', 'ios'),
    ).toBe(false);
    expect(tokenUnreachable('NativeTextField', 'color.onAccent', 'ios')).toBe(
      false,
    );
    expect(
      tokenUnreachable(
        'NativeTextField',
        'components.Button.text.color',
        'ios',
      ),
    ).toBe(false);
  });
});

describe('the warning', () => {
  it('says once per control and token what cannot reach, naming the component, the control, the token and the reachable set', () => {
    expect(
      warnTokenCannotReach('DatePickerView', 'font.family.body', {
        platform: 'ios',
        component: 'DateInput',
      }),
    ).toBe(true);
    expect(
      warnTokenCannotReach('DatePickerView', 'font.family.body', {
        platform: 'ios',
        component: 'TimeInput',
      }),
    ).toBe(false);
    expect(
      warnTokenCannotReach('DatePickerView', 'radius.element', {
        platform: 'ios',
        component: 'DateInput',
      }),
    ).toBe(true);
    expect(warn).toHaveBeenCalledTimes(2);
    const message = String(warn.mock.calls[0]?.[0]);
    expect(message).toContain('DateInput (DatePickerView, native on iOS)');
    expect(message).toContain(
      'the theme override "font.family.body" cannot reach the system control',
    );
    expect(message).toContain('what reaches it there: mode, color.accent');
    expect(tokenReachWarnings()).toEqual([
      {
        control: 'DatePickerView',
        token: 'font.family.body',
        platform: 'ios',
        component: 'DateInput',
        reachable: ['mode', 'color.accent'],
      },
      {
        control: 'DatePickerView',
        token: 'radius.element',
        platform: 'ios',
        component: 'DateInput',
        reachable: ['mode', 'color.accent'],
      },
    ]);
  });

  it('warns nothing for a token that reaches or that the control has nothing to do with, and says so when nothing reaches', () => {
    expect(
      warnTokenCannotReach('NativeButton', 'color.accent', {platform: 'ios'}),
    ).toBe(false);
    expect(
      warnTokenCannotReach('NativeTextField', 'color.neutral', {
        platform: 'ios',
      }),
    ).toBe(false);
    expect(
      warnTokenCannotReach('NativeButton', 'color.backgroundBody', {
        platform: 'ios',
      }),
    ).toBe(false);
    expect(
      warnTokenCannotReach('NativeTextField', 'color.onAccent', {
        platform: 'ios',
      }),
    ).toBe(false);
    expect(warn).not.toHaveBeenCalled();
    expect(
      warnTokenCannotReach('AstryxDatePicker', 'color.accent', {
        platform: 'android',
        component: 'DateInput',
      }),
    ).toBe(true);
    expect(String(warn.mock.calls[0]?.[0])).toContain(
      'no theme token reaches it there',
    );
  });

  it('is a per-platform key, reset by the testing seam', () => {
    expect(
      warnTokenCannotReach('NativeButton', 'font.family.body', {
        platform: 'ios',
      }),
    ).toBe(true);
    expect(
      warnTokenCannotReach('NativeButton', 'font.family.body', {
        platform: 'android',
      }),
    ).toBe(true);
    expect(
      warnTokenCannotReach('NativeButton', 'font.family.body', {
        platform: 'android',
      }),
    ).toBe(false);
    expect(tokenReachWarnings().map(entry => entry.platform)).toEqual([
      'ios',
      'android',
    ]);
    resetTokenReachWarnings();
    expect(tokenReachWarnings()).toEqual([]);
    expect(
      warnTokenCannotReach('NativeButton', 'font.family.body', {
        platform: 'ios',
      }),
    ).toBe(true);
  });
});
