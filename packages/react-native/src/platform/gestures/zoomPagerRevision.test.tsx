// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The zoom pager's revision-gated options (panRequiresTwoFingers, doubleTapCenters): the library reads the binary's
 * AstryxZoomPager revision through useComponentRevision (AstryxPlatformInfo.componentRevision, P7), never "the view
 * exists": revision 2 or later turns them on; revision 1, no info module, or no registered view leaves them off; false
 * until the info answers — at once when the module's constants carry the revisions (PlatformInfo 3), after one get()
 * on an older binary.
 */
import React from 'react';
import {Text, UIManager} from 'react-native';
import {act, create} from 'react-test-renderer';
import type {PlatformNative} from '../../../platform/src/nativeTypes';
import {
  resetPlatformForTesting,
  resetPlatformRegistryForTesting,
  setPlatformInfoModuleForTesting,
} from '../../../platform/src/testing/index';
import {setNativeForTesting} from '../../../platform/src/nativeHandles';
import {
  useZoomPagerDoubleTapCenters,
  useZoomPagerTwoFingerPan,
  ZOOM_PAGER_TWO_FINGER_REVISION,
} from './zoomPager';

const native = {
  ZoomPager: 'AstryxZoomPager',
  ZoomPagerCommands: {
    setIndex: jest.fn(),
    resetZoom: jest.fn(),
    toggleZoom: jest.fn(),
    zoomTo: jest.fn(),
  },
} as unknown as PlatformNative;
const hasViewManagerConfig = UIManager.hasViewManagerConfig as jest.Mock<
  boolean,
  [string]
>;
const registerViews = (names: readonly string[]) => {
  hasViewManagerConfig.mockImplementation(name => names.includes(name));
  resetPlatformRegistryForTesting();
};
const infoModule = (
  revision: number | null,
  {inConstants = false}: {inConstants?: boolean} = {},
) =>
  ({
    getConstants: () =>
      inConstants
        ? {
            version: 3,
            components:
              revision === null ? [] : [{name: 'AstryxZoomPager', revision}],
          }
        : {version: 1},
    getInfo: jest.fn(async () => ({
      status: 'ok',
      platform: 'ios',
      namespace: 'app',
      components:
        revision === null ? [] : [{name: 'AstryxZoomPager', revision}],
      features: [],
      compat: [],
    })),
  }) as never;

function Probe(): React.JSX.Element {
  return (
    <Text>{`${useZoomPagerTwoFingerPan()}/${useZoomPagerDoubleTapCenters()}`}</Text>
  );
}
async function read(): Promise<string> {
  let tree: ReturnType<typeof create> | undefined;
  await act(async () => {
    tree = create(<Probe />);
  });
  await act(async () => undefined);
  return String(tree!.root.findByType(Text).props.children);
}

beforeEach(() => {
  setNativeForTesting(native);
  registerViews(['AstryxZoomPager']);
});
afterEach(() => {
  setPlatformInfoModuleForTesting(undefined);
  resetPlatformForTesting();
  registerViews(['AndroidDrawerLayout']);
});

describe('zoom pager revision-gated options', () => {
  it('revision 2 turns both on', async () => {
    expect(ZOOM_PAGER_TWO_FINGER_REVISION).toBe(2);
    setPlatformInfoModuleForTesting(infoModule(2));
    expect(await read()).toBe('true/true');
  });
  it('revision 1 (a binary from before the options) leaves both off, though the view is registered', async () => {
    setPlatformInfoModuleForTesting(infoModule(1));
    expect(await read()).toBe('false/false');
  });
  it('no revision reported, or no info module: off', async () => {
    setPlatformInfoModuleForTesting(infoModule(null));
    expect(await read()).toBe('false/false');
    setPlatformInfoModuleForTesting(null);
    expect(await read()).toBe('false/false');
  });
  it('a binary whose constants carry the revisions answers on the first render, without getInfo', () => {
    const module = infoModule(2, {inConstants: true}) as unknown as {
      getInfo: jest.Mock;
    };
    setPlatformInfoModuleForTesting(module as never);
    let tree: ReturnType<typeof create> | undefined;
    act(() => {
      tree = create(<Probe />);
    });
    expect(String(tree!.root.findByType(Text).props.children)).toBe(
      'true/true',
    );
    expect(module.getInfo).not.toHaveBeenCalled();
  });
  it('no registered zoom pager view: off, and the info module is not asked', async () => {
    const module = infoModule(2) as unknown as {getInfo: jest.Mock};
    setPlatformInfoModuleForTesting(module as never);
    registerViews([]);
    expect(await read()).toBe('false/false');
    expect(module.getInfo).not.toHaveBeenCalled();
  });
});
