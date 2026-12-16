// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * useInsets()'s default: with no InsetsProvider above, the platform's measured window safe area (a synchronous read,
 * re-read when the window's dimensions change); zero without the platform's safe-area module; an app's InsetsProvider
 * always wins. AstryxAppRoot feeds its InsetsProvider from the root SafeAreaProvider when the app passes no insets.
 */
import React from 'react';
import {Dimensions, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {
  mockPlatform,
  scriptWindowMetrics,
  setSafeAreaModuleForTesting,
} from '../../platform/src/testing/index';
import {
  InsetsProvider,
  resetMeasuredWindowInsetsForTesting,
  useInsets,
  type Insets4,
} from './insets';

/** React Native's Dimensions.set (what the native side's dimension updates call), typed loosely for the test. */
const setDimensions = (dims: object): void =>
  (Dimensions as unknown as {set(next: object): void}).set(dims);

let seen: Insets4 | undefined;
function Probe(): React.JSX.Element {
  seen = useInsets();
  return <View />;
}

const restores: Array<() => void> = [];
beforeEach(() => {
  seen = undefined;
  resetMeasuredWindowInsetsForTesting();
});
afterEach(() => {
  for (const restore of restores.splice(0)) {
    restore();
  }
  setSafeAreaModuleForTesting(undefined);
  resetMeasuredWindowInsetsForTesting();
});

function mount(node: React.ReactElement): renderer.ReactTestRenderer {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(node);
  });
  return tree;
}

describe('useInsets default', () => {
  it('without a provider: the measured window safe area', () => {
    const platform = mockPlatform({safeArea: 'current'});
    restores.push(() => platform.restore());
    mount(<Probe />);
    expect(seen).toEqual({top: 62, right: 0, bottom: 34, left: 0});
  });

  it('an InsetsProvider wins over the measurement', () => {
    const platform = mockPlatform({safeArea: 'current'});
    restores.push(() => platform.restore());
    mount(
      <InsetsProvider insets={{top: 1, right: 2, bottom: 3, left: 4}}>
        <Probe />
      </InsetsProvider>,
    );
    expect(seen).toEqual({top: 1, right: 2, bottom: 3, left: 4});
  });

  it("without the platform's safe-area module: zero", () => {
    setSafeAreaModuleForTesting(null);
    mount(<Probe />);
    expect(seen).toEqual({top: 0, right: 0, bottom: 0, left: 0});
  });

  it("inside a Preview project (its entry's flag): zero, never the host window's safe area", () => {
    const platform = mockPlatform({safeArea: 'current'});
    restores.push(() => platform.restore());
    const flagged = globalThis as {__astryxPreviewProject?: boolean};
    flagged.__astryxPreviewProject = true;
    restores.push(() => {
      delete flagged.__astryxPreviewProject;
    });
    mount(<Probe />);
    expect(seen).toEqual({top: 0, right: 0, bottom: 0, left: 0});
    expect(seen).not.toEqual({top: 62, right: 0, bottom: 34, left: 0});
  });

  it("inside a Preview project marked only by the host's prelude (no /preview import): zero too", () => {
    const platform = mockPlatform({safeArea: 'current'});
    restores.push(() => platform.restore());
    const scope = globalThis as {__astryxPreviewPrelude?: unknown};
    scope.__astryxPreviewPrelude = {version: 1};
    restores.push(() => {
      delete scope.__astryxPreviewPrelude;
    });
    mount(<Probe />);
    expect(seen).toEqual({top: 0, right: 0, bottom: 0, left: 0});
  });

  it("a Preview build before the prelude (only the host's inspector channel): zero; a marker without a numeric version is not one", () => {
    const platform = mockPlatform({safeArea: 'current'});
    restores.push(() => platform.restore());
    const scope = globalThis as {
      __astryxInspectHost?: unknown;
      __astryxPreviewPrelude?: unknown;
    };
    scope.__astryxPreviewPrelude = true;
    restores.push(() => {
      delete scope.__astryxPreviewPrelude;
    });
    mount(<Probe />);
    expect(seen?.top).toBe(62);
    resetMeasuredWindowInsetsForTesting();
    scope.__astryxInspectHost = () => undefined;
    restores.push(() => {
      delete scope.__astryxInspectHost;
    });
    mount(<Probe />);
    expect(seen).toEqual({top: 0, right: 0, bottom: 0, left: 0});
  });

  it('re-reads on the next frame after a window change too (the size event can come before the new safe area)', () => {
    const platform = mockPlatform({safeArea: 'current'});
    restores.push(() => platform.restore());
    const original = Dimensions.get('window');
    restores.push(() =>
      act(() =>
        setDimensions({window: original, screen: Dimensions.get('screen')}),
      ),
    );
    mount(<Probe />);
    expect(seen?.top).toBe(62);
    // The size event first, with the safe area still the old one; the new safe area lands before the next frame.
    act(() =>
      setDimensions({
        window: {...original, width: 874, height: 402},
        screen: Dimensions.get('screen'),
      }),
    );
    expect(seen?.top).toBe(62);
    scriptWindowMetrics({
      insets: {top: 0, right: 62, bottom: 21, left: 62},
      frame: {x: 0, y: 0, width: 874, height: 402},
    });
    act(() => jest.runOnlyPendingTimers());
    expect(seen).toEqual({top: 0, right: 62, bottom: 21, left: 62});
  });

  it("re-reads the measurement when the window's dimensions change (a rotation)", () => {
    const platform = mockPlatform({safeArea: 'current'});
    restores.push(() => platform.restore());
    const original = Dimensions.get('window');
    restores.push(() =>
      act(() =>
        setDimensions({window: original, screen: Dimensions.get('screen')}),
      ),
    );
    mount(<Probe />);
    expect(seen?.top).toBe(62);
    scriptWindowMetrics({
      insets: {top: 0, right: 62, bottom: 21, left: 62},
      frame: {x: 0, y: 0, width: 874, height: 402},
    });
    act(() =>
      setDimensions({
        window: {...original, width: 874, height: 402},
        screen: Dimensions.get('screen'),
      }),
    );
    expect(seen).toEqual({top: 0, right: 62, bottom: 21, left: 62});
  });
});
