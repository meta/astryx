// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * useComponentRevision: a native component's behaviour revision from AstryxPlatformInfo — synchronous where the module's
 * constants carry the revisions (PlatformInfo 3), after one get() on an older binary, null without the module, for a
 * component the binary lacks, with the platform off, and while isEnabled is false (then nothing is asked).
 */
import React from 'react';
import {Text} from 'react-native';
import {act, create} from 'react-test-renderer';
import {
  resetPlatformForTesting,
  setPlatformInfoModuleForTesting,
} from '../../../platform/src/testing/index';
import {AstryxCapabilitiesProvider} from './context';
import {
  useComponentRevision,
  type UseComponentRevisionOptions,
} from './useComponentRevision';

const infoModule = (
  components: ReadonlyArray<{name: string; revision: number}>,
  {inConstants = false}: {inConstants?: boolean} = {},
) =>
  ({
    getConstants: () => (inConstants ? {version: 3, components} : {version: 1}),
    getInfo: jest.fn(async () => ({
      status: 'ok',
      platform: 'ios',
      namespace: 'app',
      components,
      features: [],
      compat: [],
    })),
  }) as never;

function Probe({
  name,
  options,
}: {
  name: string;
  options?: UseComponentRevisionOptions;
}): React.JSX.Element {
  return <Text>{String(useComponentRevision(name, options))}</Text>;
}
function mount(element: React.ReactElement) {
  let tree: ReturnType<typeof create> | undefined;
  act(() => {
    tree = create(element);
  });
  return {
    tree: tree!,
    read: () => String(tree!.root.findByType(Text).props.children),
  };
}

afterEach(() => {
  setPlatformInfoModuleForTesting(undefined);
  resetPlatformForTesting();
});

describe('useComponentRevision', () => {
  it('reads the constants synchronously: the first render knows, and getInfo is never called', () => {
    const module = infoModule([{name: 'AstryxZoomPager', revision: 2}], {
      inConstants: true,
    }) as unknown as {getInfo: jest.Mock};
    setPlatformInfoModuleForTesting(module as never);
    const {read} = mount(<Probe name="AstryxZoomPager" />);
    expect(read()).toBe('2');
    expect(mount(<Probe name="AstryxNothing" />).read()).toBe('null');
    expect(module.getInfo).not.toHaveBeenCalled();
  });

  it('an older binary: null first, then the revision once get() has answered', async () => {
    const module = infoModule([
      {name: 'AstryxZoomPager', revision: 1},
    ]) as unknown as {getInfo: jest.Mock};
    setPlatformInfoModuleForTesting(module as never);
    const {read} = mount(<Probe name="AstryxZoomPager" />);
    expect(read()).toBe('null');
    await act(async () => undefined);
    expect(read()).toBe('1');
    expect(module.getInfo).toHaveBeenCalledTimes(1);
  });

  it('null without the module, with the platform off, and while isEnabled is false (nothing asked)', async () => {
    setPlatformInfoModuleForTesting(null);
    const none = mount(<Probe name="AstryxZoomPager" />);
    await act(async () => undefined);
    expect(none.read()).toBe('null');
    const module = infoModule([
      {name: 'AstryxZoomPager', revision: 2},
    ]) as unknown as {getInfo: jest.Mock};
    setPlatformInfoModuleForTesting(module as never);
    const off = mount(
      <AstryxCapabilitiesProvider isPlatformEnabled={false}>
        <Probe name="AstryxZoomPager" />
      </AstryxCapabilitiesProvider>,
    );
    const disabled = mount(
      <Probe name="AstryxZoomPager" options={{isEnabled: false}} />,
    );
    await act(async () => undefined);
    expect(off.read()).toBe('null');
    expect(disabled.read()).toBe('null');
    expect(module.getInfo).not.toHaveBeenCalled();
  });

  it('a name change re-reads; a component the binary lacks on an older binary stays null after get()', async () => {
    const module = infoModule([
      {name: 'AstryxZoomPager', revision: 2},
    ]) as unknown as {getInfo: jest.Mock};
    setPlatformInfoModuleForTesting(module as never);
    const {tree, read} = mount(<Probe name="AstryxNothing" />);
    await act(async () => undefined);
    expect(read()).toBe('null');
    act(() => tree.update(<Probe name="AstryxZoomPager" />));
    await act(async () => undefined);
    expect(read()).toBe('2');
    // The platform's cache answers the second question; get() ran once.
    expect(module.getInfo).toHaveBeenCalledTimes(1);
  });
});
