// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxAccessibilitySettings` and `useAccessibilitySettings()`: the snapshot from the module's constants, the resync
 * through `getSettings` (an event wins over a late answer), one update per real change, the absent module's
 * React Native AccessibilityInfo fallback (degraded: `isAvailable()` false, `getSettings()` `no-module`), and the
 * `/testing` double. What iOS reports is Simulator evidence (README, "Accessibility settings").
 */
import React from 'react';
import {AccessibilityInfo, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {
  AstryxAccessibilitySettings,
  DEFAULT_ACCESSIBILITY_SETTINGS,
  useAccessibilitySettings,
} from '../index';
import type {AccessibilitySettings} from '../index';
import {
  fallbackQueries,
  toAccessibilitySettings,
} from './accessibilitySettings';
import {launchMeasures} from '../performance/launch';
import {
  mockPlatform,
  resetPlatformForTesting,
  scriptAccessibilitySettings,
  setAccessibilitySettingsModuleForTesting,
} from '../testing';
import type {
  AccessibilitySettingsSnapshot,
  Spec,
} from '../specs/NativeAstryxAccessibilitySettings';

afterEach(() => {
  resetPlatformForTesting();
  jest.restoreAllMocks();
});

const flush = () =>
  act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });

function Probe({
  onValue,
}: {
  onValue: (value: AccessibilitySettings) => void;
}): React.JSX.Element {
  onValue(useAccessibilitySettings());
  return <View />;
}

function mount(
  onValue: (value: AccessibilitySettings) => void,
): renderer.ReactTestRenderer {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(<Probe onValue={onValue} />);
  });
  return tree;
}

const ALL_ON: AccessibilitySettingsSnapshot = {
  isReduceTransparency: true,
  isIncreaseContrast: true,
  isReduceMotion: true,
  prefersCrossFadeTransitions: true,
  isBoldText: true,
  isReduceBrightEffects: true,
  isShowBorders: true,
};

describe('with the module', () => {
  it('starts from the constants (the first frame is right) and reports isAvailable and version 1', () => {
    mockPlatform({accessibilitySettings: 'current'});
    scriptAccessibilitySettings({
      isReduceTransparency: true,
      isShowBorders: true,
    });
    expect(AstryxAccessibilitySettings.isAvailable()).toBe(true);
    expect(AstryxAccessibilitySettings.version()).toBe(1);
    const seen: AccessibilitySettings[] = [];
    mount(value => seen.push(value));
    expect(seen[0]).toEqual({
      ...DEFAULT_ACCESSIBILITY_SETTINGS,
      isReduceTransparency: true,
      isShowBorders: true,
    });
  });

  it("measures the runtime's first read of the constants once, as the launch measure astryx.launch.accessibility-settings-constants", () => {
    mockPlatform({accessibilitySettings: 'current'});
    expect(launchMeasures()).toEqual([]);
    expect(AstryxAccessibilitySettings.current()).toEqual(
      DEFAULT_ACCESSIBILITY_SETTINGS,
    );
    expect(AstryxAccessibilitySettings.version()).toBe(1);
    const measures = launchMeasures();
    expect(measures).toHaveLength(1);
    expect(measures[0]).toMatchObject({
      name: 'astryx.launch.accessibility-settings-constants',
      entryType: 'measure',
      detail: {module: 'AstryxAccessibilitySettings'},
    });
  });

  it('follows onSettingsChange, rendering once per real change', async () => {
    mockPlatform({accessibilitySettings: 'current'});
    const seen: AccessibilitySettings[] = [];
    const tree = mount(value => seen.push(value));
    await flush();
    const renders = seen.length;
    act(() => scriptAccessibilitySettings({isReduceBrightEffects: true}));
    expect(seen.at(-1)!.isReduceBrightEffects).toBe(true);
    expect(seen.length).toBe(renders + 1);
    act(() => scriptAccessibilitySettings({isReduceBrightEffects: true}));
    expect(seen.length).toBe(renders + 1);
    act(() => tree.unmount());
  });

  it('getSettings answers the snapshot now; an event that arrives before its answer wins (it is newer)', async () => {
    let answer: (value: object) => void = () => undefined;
    const listeners: Array<(value: AccessibilitySettingsSnapshot) => void> = [];
    const spec = {
      getConstants: () => ({
        version: 1,
        initialSettings: {...DEFAULT_ACCESSIBILITY_SETTINGS},
      }),
      getSettings: () => new Promise(resolve => (answer = resolve)),
      onSettingsChange: (
        listener: (value: AccessibilitySettingsSnapshot) => void,
      ) => {
        listeners.push(listener);
        return {remove: () => undefined};
      },
    } as unknown as Spec;
    setAccessibilitySettingsModuleForTesting(spec);
    const seen: AccessibilitySettings[] = [];
    mount(value => seen.push(value));
    act(() =>
      listeners.forEach(listener =>
        listener({...DEFAULT_ACCESSIBILITY_SETTINGS, isBoldText: true}),
      ),
    );
    answer({
      status: 'ok',
      reason: '',
      message: '',
      ...DEFAULT_ACCESSIBILITY_SETTINGS,
    });
    await flush();
    expect(seen.at(-1)!.isBoldText).toBe(true);
  });

  it('getSettings resolves ok with every key; the double delivers what was scripted', async () => {
    mockPlatform({accessibilitySettings: 'current'});
    scriptAccessibilitySettings(ALL_ON);
    expect(await AstryxAccessibilitySettings.getSettings()).toEqual({
      ok: true,
      ...ALL_ON,
    });
  });

  it('a module torn down during a reload answers unavailable; an unknown reason maps to error', async () => {
    mockPlatform({
      accessibilitySettings: {
        getSettings: async () => ({
          status: 'error',
          reason: 'unavailable',
          message: 'The module was invalidated',
          ...DEFAULT_ACCESSIBILITY_SETTINGS,
        }),
      } as never,
    });
    expect(await AstryxAccessibilitySettings.getSettings()).toEqual({
      ok: false,
      reason: 'unavailable',
      message: 'The module was invalidated',
    });
    mockPlatform({
      accessibilitySettings: {
        getSettings: async () => ({
          status: 'error',
          reason: 'mystery',
          message: '',
          ...DEFAULT_ACCESSIBILITY_SETTINGS,
        }),
      } as never,
    });
    expect(await AstryxAccessibilitySettings.getSettings()).toMatchObject({
      ok: false,
      reason: 'error',
    });
  });

  it('an older binary without getSettings answers unsupported', async () => {
    mockPlatform({accessibilitySettings: {getSettings: undefined} as never});
    expect(await AstryxAccessibilitySettings.getSettings()).toMatchObject({
      ok: false,
      reason: 'unsupported',
    });
  });

  it('reads a snapshot defensively: anything but true is false', () => {
    expect(
      toAccessibilitySettings({isBoldText: 1, isShowBorders: true} as never),
    ).toEqual({...DEFAULT_ACCESSIBILITY_SETTINGS, isShowBorders: true});
    expect(toAccessibilitySettings(null)).toEqual(
      DEFAULT_ACCESSIBILITY_SETTINGS,
    );
  });
});

describe('without the module (web, Jest, an older binary, Android today)', () => {
  it('is not available and getSettings answers no-module; every setting starts false', async () => {
    expect(AstryxAccessibilitySettings.isAvailable()).toBe(false);
    expect(AstryxAccessibilitySettings.version()).toBeNull();
    expect(await AstryxAccessibilitySettings.getSettings()).toMatchObject({
      ok: false,
      reason: 'no-module',
    });
    expect(AstryxAccessibilitySettings.current()).toEqual(
      DEFAULT_ACCESSIBILITY_SETTINGS,
    );
  });

  it('follows React Native’s AccessibilityInfo for the settings it reads (a degraded answer); the module-only ones stay false', async () => {
    const info = AccessibilityInfo as unknown as Record<string, unknown>;
    const handlers = new Map<string, (value: boolean) => void>();
    jest.spyOn(info as never, 'addEventListener' as never).mockImplementation(((
      event: string,
      handler: (value: boolean) => void,
    ) => {
      handlers.set(event, handler);
      return {remove: () => handlers.delete(event)};
    }) as never);
    jest
      .spyOn(info as never, 'isReduceTransparencyEnabled' as never)
      .mockImplementation((() => Promise.resolve(true)) as never);
    setAccessibilitySettingsModuleForTesting(null);
    const seen: AccessibilitySettings[] = [];
    const tree = mount(value => seen.push(value));
    await flush();
    expect(seen.at(-1)!.isReduceTransparency).toBe(true);
    act(() => handlers.get('boldTextChanged')?.(true));
    expect(seen.at(-1)).toMatchObject({
      isBoldText: true,
      isReduceBrightEffects: false,
      isShowBorders: false,
    });
    expect(AstryxAccessibilitySettings.isAvailable()).toBe(false);
    act(() => tree.unmount());
    expect(handlers.size).toBe(0);
  });

  it('an initial read answered after a change event is dropped (the event is newer)', async () => {
    const info = AccessibilityInfo as unknown as Record<string, unknown>;
    const handlers = new Map<string, (value: boolean) => void>();
    jest.spyOn(info as never, 'addEventListener' as never).mockImplementation(((
      event: string,
      handler: (value: boolean) => void,
    ) => {
      handlers.set(event, handler);
      return {remove: () => handlers.delete(event)};
    }) as never);
    let answer: (value: boolean) => void = () => undefined;
    jest
      .spyOn(info as never, 'isBoldTextEnabled' as never)
      .mockImplementation(
        (() => new Promise<boolean>(resolve => (answer = resolve))) as never,
      );
    setAccessibilitySettingsModuleForTesting(null);
    const seen: AccessibilitySettings[] = [];
    const tree = mount(value => seen.push(value));
    await flush();
    act(() => handlers.get('boldTextChanged')?.(true));
    answer(false);
    await flush();
    expect(seen.at(-1)!.isBoldText).toBe(true);
    act(() => tree.unmount());
  });

  it('after the last subscriber leaves, the next read starts again from the module’s constants', async () => {
    mockPlatform({accessibilitySettings: 'current'});
    const tree = mount(() => undefined);
    act(() => scriptAccessibilitySettings({isBoldText: true}));
    expect(AstryxAccessibilitySettings.current().isBoldText).toBe(true);
    act(() => tree.unmount());
    scriptAccessibilitySettings({isBoldText: false});
    expect(AstryxAccessibilitySettings.current().isBoldText).toBe(false);
  });

  it('reads per platform: iOS the four with events plus Prefer Cross-Fade (read once); Android Reduce Motion and high text contrast', () => {
    expect(
      fallbackQueries('ios').map(query => [
        query.key,
        query.read,
        query.event ?? null,
      ]),
    ).toEqual([
      ['isReduceMotion', 'isReduceMotionEnabled', 'reduceMotionChanged'],
      [
        'isReduceTransparency',
        'isReduceTransparencyEnabled',
        'reduceTransparencyChanged',
      ],
      [
        'isIncreaseContrast',
        'isDarkerSystemColorsEnabled',
        'darkerSystemColorsChanged',
      ],
      ['isBoldText', 'isBoldTextEnabled', 'boldTextChanged'],
      ['prefersCrossFadeTransitions', 'prefersCrossFadeTransitions', null],
    ]);
    expect(fallbackQueries('android').map(query => query.read)).toEqual([
      'isReduceMotionEnabled',
      'isHighTextContrastEnabled',
    ]);
    expect(fallbackQueries('web').map(query => query.read)).toEqual([
      'isReduceMotionEnabled',
    ]);
  });
});
