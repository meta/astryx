// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The safe-area module's JavaScript side: the window metrics from the module's constants, the provider's context
 * (first numbers, then the native `onInsetsChange`), the hooks, and `SafeAreaView` — the props its native host gets
 * (mode, normalized edges, the `initialInsets` seed) and the JavaScript fallback's padding / margin per edge, which
 * follows the shadow node's rule (common/cpp/AstryxSafeArea). The shadow node itself and the native measurements are
 * Simulator / emulator evidence (README, "Safe area").
 */
import React from 'react';
import {I18nManager, Text, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {
  AstryxSafeArea,
  initialWindowMetrics,
  isSafeAreaProviderAvailable,
  isSafeAreaViewAvailable,
  SafeAreaFrameContext,
  SafeAreaInsetsContext,
  SafeAreaProvider,
  SafeAreaView,
  useSafeAreaFrame,
  useSafeAreaInsets,
} from '../index';
import type {EdgeInsets, Metrics, Rect} from '../index';
import {edgeModes, layoutDirection, safeAreaEdgeStyle} from './SafeAreaView';
import {launchMeasures} from '../performance/launch';
import {
  MOCK_WINDOW_METRICS,
  mockPlatform,
  resetPlatformForTesting,
  SAFE_AREA_PROVIDER_NAME,
  SAFE_AREA_VIEW_NAME,
  scriptWindowMetrics,
} from '../testing';

afterEach(() => {
  resetPlatformForTesting();
  jest.restoreAllMocks();
});

function mount(node: React.ReactElement): renderer.ReactTestRenderer {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(node);
  });
  return tree;
}

/** Renders the hooks' values into a probe's props. */
function Probe({id}: {id: string}): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const frame = useSafeAreaFrame();
  return <View testID={id} {...({insets, frame} as object)} />;
}

const probe = (tree: renderer.ReactTestRenderer, id: string) =>
  tree.root.findAll(node => node.props.testID === id && node.type === View)[0];
const host = (tree: renderer.ReactTestRenderer, name: string) =>
  tree.root.findAll(node => String(node.type) === name);
const fire = (
  tree: renderer.ReactTestRenderer,
  insets: EdgeInsets,
  frame: Rect,
  index = 0,
) =>
  act(() => {
    host(tree, SAFE_AREA_PROVIDER_NAME)[index]!.props.onInsetsChange({
      nativeEvent: {insets, frame},
    });
  });

describe('the module', () => {
  it('has no window metrics without the native module (Jest, web): initialWindowMetrics is null', () => {
    expect(initialWindowMetrics).toBeNull();
    expect(AstryxSafeArea.isAvailable()).toBe(false);
    expect(AstryxSafeArea.version()).toBeNull();
    expect(AstryxSafeArea.windowMetrics()).toBeNull();
  });

  it("reads the constants' initialWindowMetrics; none without a window; malformed numbers are none", () => {
    mockPlatform({safeArea: 'current'});
    expect(AstryxSafeArea.isAvailable()).toBe(true);
    expect(AstryxSafeArea.version()).toBe(1);
    expect(AstryxSafeArea.windowMetrics()).toEqual(MOCK_WINDOW_METRICS);
    scriptWindowMetrics(null);
    expect(AstryxSafeArea.windowMetrics()).toBeNull();
    mockPlatform({
      safeArea: {
        getConstants: () => ({
          version: 1,
          initialWindowMetrics: {insets: {top: 'x'}, frame: {}},
        }),
      } as never,
    });
    expect(AstryxSafeArea.windowMetrics()).toBeNull();
    // A first-release binary: version 1, the constant (constants only; no methods to lose).
    mockPlatform({safeArea: 'old'});
    expect(AstryxSafeArea.version()).toBe(1);
  });

  it("measures the runtime's first read of the constants once, as the launch measure astryx.launch.safe-area-constants", () => {
    mockPlatform({safeArea: 'current'});
    expect(launchMeasures()).toEqual([]);
    expect(AstryxSafeArea.version()).toBe(1);
    expect(AstryxSafeArea.windowMetrics()).toEqual(MOCK_WINDOW_METRICS);
    expect(AstryxSafeArea.windowMetrics()).toEqual(MOCK_WINDOW_METRICS);
    const measures = launchMeasures();
    expect(measures).toHaveLength(1);
    expect(measures[0]).toMatchObject({
      name: 'astryx.launch.safe-area-constants',
      entryType: 'measure',
      detail: {module: 'AstryxSafeArea'},
    });
  });
});

describe('SafeAreaProvider and the hooks', () => {
  it('starts from the window metrics, so the first render already has real numbers (no native view: a plain View)', () => {
    mockPlatform({safeArea: 'current'});
    expect(isSafeAreaProviderAvailable()).toBe(false);
    const tree = mount(
      <SafeAreaProvider testID="provider">
        <Probe id="probe" />
      </SafeAreaProvider>,
    );
    expect(host(tree, SAFE_AREA_PROVIDER_NAME)).toHaveLength(0);
    expect(probe(tree, 'probe')!.props).toMatchObject({
      insets: MOCK_WINDOW_METRICS.insets,
      frame: MOCK_WINDOW_METRICS.frame,
    });
    const provider = tree.root.findAll(
      node => node.props.testID === 'provider' && node.type === View,
    )[0]!;
    expect(provider.props.style).toEqual([{flex: 1}, undefined]);
    act(() => tree.unmount());
  });

  it('without the native view and without numbers, renders the children with zeros (no measurement will come)', () => {
    const tree = mount(
      <SafeAreaProvider>
        <Probe id="probe" />
      </SafeAreaProvider>,
    );
    expect(probe(tree, 'probe')!.props.insets).toEqual({
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    });
    act(() => tree.unmount());
  });

  it('propagates the native onInsetsChange to every consumer; an unchanged event keeps the same values', () => {
    mockPlatform({safeArea: 'current', views: {SafeAreaProvider: true}});
    expect(isSafeAreaProviderAvailable()).toBe(true);
    const tree = mount(
      <SafeAreaProvider>
        <Probe id="a" />
        <View>
          <Probe id="b" />
        </View>
      </SafeAreaProvider>,
    );
    expect(host(tree, SAFE_AREA_PROVIDER_NAME)).toHaveLength(1);
    expect(probe(tree, 'a')!.props.insets).toEqual(MOCK_WINDOW_METRICS.insets);
    const landscape: Metrics = {
      insets: {top: 0, right: 62, bottom: 21, left: 62},
      frame: {x: 0, y: 0, width: 874, height: 402},
    };
    fire(tree, landscape.insets, landscape.frame);
    expect(probe(tree, 'a')!.props).toMatchObject(landscape);
    expect(probe(tree, 'b')!.props).toMatchObject(landscape);
    const before = probe(tree, 'b')!.props.insets;
    fire(tree, {...landscape.insets}, {...landscape.frame});
    expect(probe(tree, 'b')!.props.insets).toBe(before);
    act(() => tree.unmount());
  });

  it('onMetricsChange hears each native measurement', () => {
    mockPlatform({safeArea: 'current', views: {SafeAreaProvider: true}});
    const heard: Metrics[] = [];
    const tree = mount(
      <SafeAreaProvider onMetricsChange={metrics => heard.push(metrics)}>
        <Probe id="probe" />
      </SafeAreaProvider>,
    );
    expect(heard).toEqual([]);
    fire(tree, MOCK_WINDOW_METRICS.insets, MOCK_WINDOW_METRICS.frame);
    expect(heard).toEqual([MOCK_WINDOW_METRICS]);
    act(() => tree.unmount());
  });

  it("a nested provider starts from its parent's numbers, then follows its own measurement", () => {
    mockPlatform({safeArea: 'current', views: {SafeAreaProvider: true}});
    const tree = mount(
      <SafeAreaProvider>
        <Probe id="outer" />
        <SafeAreaProvider>
          <Probe id="inner" />
        </SafeAreaProvider>
      </SafeAreaProvider>,
    );
    expect(probe(tree, 'inner')!.props.insets).toEqual(
      MOCK_WINDOW_METRICS.insets,
    );
    // A sheet below the status bar: only the home indicator is left.
    fire(
      tree,
      {top: 0, right: 0, bottom: 34, left: 0},
      {x: 0, y: 120, width: 402, height: 754},
      1,
    );
    expect(probe(tree, 'inner')!.props).toMatchObject({
      insets: {top: 0, right: 0, bottom: 34, left: 0},
      frame: {x: 0, y: 120, width: 402, height: 754},
    });
    expect(probe(tree, 'outer')!.props.insets).toEqual(
      MOCK_WINDOW_METRICS.insets,
    );
    act(() => tree.unmount());
  });

  it('a provider mounted after the window changed starts from the numbers of now, not the launch-time ones', () => {
    mockPlatform({safeArea: 'current', views: {SafeAreaProvider: true}});
    const first = mount(
      <SafeAreaProvider>
        <Probe id="probe" />
      </SafeAreaProvider>,
    );
    expect(probe(first, 'probe')!.props.insets).toEqual(
      MOCK_WINDOW_METRICS.insets,
    );
    act(() => first.unmount());
    const landscape: Metrics = {
      insets: {top: 0, right: 62, bottom: 21, left: 62},
      frame: {x: 0, y: 0, width: 874, height: 402},
    };
    scriptWindowMetrics(landscape);
    const later = mount(
      <SafeAreaProvider>
        <Probe id="probe" />
      </SafeAreaProvider>,
    );
    expect(probe(later, 'probe')!.props).toMatchObject(landscape);
    act(() => later.unmount());
  });

  it('initialMetrics wins; null waits for the native measurement (react-native-safe-area-context), as does no window', () => {
    mockPlatform({safeArea: 'current', views: {SafeAreaProvider: true}});
    const given: Metrics = {
      insets: {top: 1, right: 2, bottom: 3, left: 4},
      frame: {x: 0, y: 0, width: 10, height: 20},
    };
    const explicit = mount(
      <SafeAreaProvider initialMetrics={given}>
        <Probe id="probe" />
      </SafeAreaProvider>,
    );
    expect(probe(explicit, 'probe')!.props).toMatchObject(given);
    act(() => explicit.unmount());

    const waiting = mount(
      <SafeAreaProvider initialMetrics={null}>
        <Probe id="probe" />
      </SafeAreaProvider>,
    );
    expect(probe(waiting, 'probe')).toBeUndefined();
    fire(
      waiting,
      {top: 59, right: 0, bottom: 34, left: 0},
      {x: 0, y: 0, width: 393, height: 852},
    );
    expect(probe(waiting, 'probe')!.props.insets).toEqual({
      top: 59,
      right: 0,
      bottom: 34,
      left: 0,
    });
    act(() => waiting.unmount());

    scriptWindowMetrics(null);
    const noWindow = mount(
      <SafeAreaProvider>
        <Probe id="probe" />
      </SafeAreaProvider>,
    );
    expect(probe(noWindow, 'probe')).toBeUndefined();
    act(() => noWindow.unmount());
  });

  it('the hooks throw outside every provider; the contexts read null there', () => {
    const spy = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    expect(() => mount(<Probe id="probe" />)).toThrow(/SafeAreaProvider/);
    spy.mockRestore();
    let seen: unknown = 'unset';
    const Reader = () => {
      seen = [
        React.useContext(SafeAreaInsetsContext),
        React.useContext(SafeAreaFrameContext),
      ];
      return null;
    };
    const tree = mount(<Reader />);
    act(() => tree.unmount());
    expect(seen).toEqual([null, null]);
  });
});

describe('SafeAreaView', () => {
  const insets: EdgeInsets = {top: 62, right: 8, bottom: 34, left: 6};
  const within = (node: React.ReactElement) => (
    <SafeAreaProvider
      initialMetrics={{insets, frame: {x: 0, y: 0, width: 402, height: 874}}}>
      {node}
    </SafeAreaProvider>
  );

  it('renders the native host with the mode, every edge mode and the context insets as its first state', () => {
    mockPlatform({views: {SafeAreaProvider: true, SafeAreaView: true}});
    expect(isSafeAreaViewAvailable()).toBe(true);
    const tree = mount(
      within(
        <SafeAreaView testID="safe" style={{flex: 1}}>
          <Text>Body</Text>
        </SafeAreaView>,
      ),
    );
    const native = () => host(tree, SAFE_AREA_VIEW_NAME)[0]!;
    expect(native().props).toMatchObject({
      mode: 'padding',
      edges: {
        top: 'additive',
        right: 'additive',
        bottom: 'additive',
        left: 'additive',
      },
      initialInsets: insets,
      style: {flex: 1},
      testID: 'safe',
    });
    expect(
      native().findAll(node => node.props.children === 'Body').length,
    ).toBeGreaterThan(0);
    act(() =>
      tree.update(
        within(
          <SafeAreaView
            testID="safe"
            mode="margin"
            edges={['top', 'bottom']}
          />,
        ),
      ),
    );
    expect(native().props).toMatchObject({
      mode: 'margin',
      edges: {top: 'additive', right: 'off', bottom: 'additive', left: 'off'},
    });
    act(() =>
      tree.update(
        within(
          <SafeAreaView
            testID="safe"
            edges={{bottom: 'maximum', top: 'off', left: 'nonsense' as never}}
          />,
        ),
      ),
    );
    expect(native().props.edges).toEqual({
      top: 'off',
      right: 'off',
      bottom: 'maximum',
      left: 'off',
    });
    act(() => tree.unmount());
  });

  it("outside a provider, the native host starts from zeros, in either mode (the native view then reads its own safe area for padding, its parent's for margin)", () => {
    mockPlatform({views: {SafeAreaView: true}});
    const tree = mount(<SafeAreaView />);
    expect(host(tree, SAFE_AREA_VIEW_NAME)[0]!.props.initialInsets).toEqual({
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    });
    act(() => tree.update(<SafeAreaView mode="margin" />));
    expect(host(tree, SAFE_AREA_VIEW_NAME)[0]!.props).toMatchObject({
      mode: 'margin',
      initialInsets: {top: 0, right: 0, bottom: 0, left: 0},
    });
    act(() => tree.unmount());
  });

  it('without the native view, pads each edge in JavaScript from the context', () => {
    expect(isSafeAreaViewAvailable()).toBe(false);
    const tree = mount(
      within(
        <SafeAreaView
          testID="safe"
          style={{padding: 10, paddingTop: 4}}
          edges={{top: 'additive', bottom: 'maximum', left: 'maximum'}}
        />,
      ),
    );
    const view = tree.root.findAll(
      node => node.props.testID === 'safe' && node.type === View,
    )[0]!;
    // The right edge is off: the shorthand still pads it, untouched.
    expect(view.props.style).toEqual({
      padding: 10,
      paddingTop: 66,
      paddingBottom: 34,
      paddingLeft: 10,
    });
    act(() => tree.unmount());
  });

  it('margin mode uses the margins; the default pads every edge additively', () => {
    const tree = mount(
      within(
        <SafeAreaView
          testID="safe"
          mode="margin"
          style={{marginHorizontal: 3}}
        />,
      ),
    );
    const view = tree.root.findAll(
      node => node.props.testID === 'safe' && node.type === View,
    )[0]!;
    expect(view.props.style).toEqual({
      marginHorizontal: 3,
      marginTop: 62,
      marginRight: 11,
      marginBottom: 34,
      marginLeft: 9,
    });
    act(() => tree.unmount());
  });
});

describe("the edge rule (the shadow node's, mirrored)", () => {
  const insets: EdgeInsets = {top: 47, right: 0, bottom: 34, left: 0};

  it('edges: none = all additive; a list = listed additive; an object = its modes, unnamed or unknown off', () => {
    expect(edgeModes(undefined)).toEqual({
      top: 'additive',
      right: 'additive',
      bottom: 'additive',
      left: 'additive',
    });
    expect(edgeModes(['bottom'])).toEqual({
      top: 'off',
      right: 'off',
      bottom: 'additive',
      left: 'off',
    });
    expect(edgeModes({top: 'maximum', right: 'bogus' as never})).toEqual({
      top: 'maximum',
      right: 'off',
      bottom: 'off',
      left: 'off',
    });
  });

  it("the style's own value: edge, else axis, else shorthand; a percentage reads as 0", () => {
    expect(
      safeAreaEdgeStyle(insets, undefined, 'padding', {
        padding: 5,
        paddingVertical: 7,
        paddingBottom: 1,
      }),
    ).toEqual({
      padding: 5,
      paddingVertical: 7,
      paddingTop: 54,
      paddingRight: 5,
      paddingBottom: 35,
      paddingLeft: 5,
    });
    // An applied edge reads a percentage (or auto) as 0; an `off` edge keeps it as it is.
    expect(
      safeAreaEdgeStyle(insets, ['top'], 'padding', {paddingTop: '10%'}),
    ).toEqual({paddingTop: 47});
    expect(
      safeAreaEdgeStyle(insets, ['bottom'], 'padding', {
        paddingTop: '10%',
        marginBottom: 'auto',
      }),
    ).toEqual({paddingTop: '10%', marginBottom: 'auto', paddingBottom: 34});
  });

  it('maximum takes the larger of inset and style; off keeps the style alone', () => {
    expect(
      safeAreaEdgeStyle(
        insets,
        {top: 'maximum', bottom: 'maximum'},
        'padding',
        [{paddingTop: 60}, {paddingBottom: 20}],
      ),
    ).toEqual({paddingTop: 60, paddingBottom: 34});
    expect(
      safeAreaEdgeStyle(insets, {top: 'off'}, 'margin', {marginTop: 12}),
    ).toEqual({marginTop: 12});
  });

  describe('left and right: physical insets stay on their side ({LTR, RTL, RTL + swap} × {paddingLeft, paddingStart})', () => {
    const sides: EdgeInsets = {top: 0, right: 8, bottom: 0, left: 6};
    const LTR = {isRTL: false, swapLeftAndRightInRTL: false};
    const RTL = {isRTL: true, swapLeftAndRightInRTL: false};
    const SWAP = {isRTL: true, swapLeftAndRightInRTL: true};

    it('LTR: paddingLeft adds to the left; paddingStart (which wins in LTR) is folded into paddingLeft', () => {
      expect(
        safeAreaEdgeStyle(
          sides,
          ['left', 'right'],
          'padding',
          {paddingLeft: 10},
          LTR,
        ),
      ).toEqual({paddingLeft: 16, paddingRight: 8});
      expect(
        safeAreaEdgeStyle(
          sides,
          ['left', 'right'],
          'padding',
          {paddingStart: 10, paddingLeft: 99},
          LTR,
        ),
      ).toEqual({paddingLeft: 16, paddingRight: 8});
    });

    it('RTL without the swap: paddingStart is the physical right', () => {
      expect(
        safeAreaEdgeStyle(
          sides,
          ['left', 'right'],
          'padding',
          {paddingStart: 10},
          RTL,
        ),
      ).toEqual({paddingLeft: 6, paddingRight: 18});
    });

    it('RTL with the swap: the left inset goes to paddingEnd (the physical left); React Native reads paddingLeft as start', () => {
      expect(
        safeAreaEdgeStyle(
          sides,
          ['left', 'right'],
          'padding',
          {paddingLeft: 10},
          SWAP,
        ),
      ).toEqual({paddingStart: 18, paddingEnd: 6});
      expect(
        safeAreaEdgeStyle(
          sides,
          ['left', 'right'],
          'padding',
          {paddingStart: 10},
          SWAP,
        ),
      ).toEqual({paddingStart: 18, paddingEnd: 6});
      // Nothing left for the swap to move.
      const out = safeAreaEdgeStyle(
        sides,
        undefined,
        'padding',
        {paddingLeft: 1, paddingRight: 2},
        SWAP,
      ) as Record<string, unknown>;
      expect(out.paddingLeft).toBeUndefined();
      expect(out.paddingRight).toBeUndefined();
    });

    it("the view's own direction decides which logical edge is which; the swap follows the app", () => {
      expect(
        safeAreaEdgeStyle(
          sides,
          ['left', 'right'],
          'padding',
          {direction: 'rtl', paddingStart: 10},
          LTR,
        ),
      ).toEqual({direction: 'rtl', paddingLeft: 6, paddingRight: 18});
      // An RTL app with the swap, a view set to LTR: React Native still swaps it, and Start is its left.
      expect(
        safeAreaEdgeStyle(
          sides,
          ['left', 'right'],
          'padding',
          {direction: 'ltr', paddingLeft: 10},
          SWAP,
        ),
      ).toEqual({direction: 'ltr', paddingStart: 16, paddingEnd: 8});
    });

    it("the native host gets I18nManager's direction and swap, so its shadow node applies the same rule", () => {
      jest.spyOn(I18nManager, 'getConstants').mockReturnValue({
        isRTL: true,
        doLeftAndRightSwapInRTL: true,
        localeIdentifier: 'ar',
      } as never);
      expect(layoutDirection()).toEqual(SWAP);
      mockPlatform({views: {SafeAreaView: true}});
      const tree = mount(<SafeAreaView edges={['left', 'right']} />);
      expect(host(tree, SAFE_AREA_VIEW_NAME)[0]!.props).toMatchObject({
        isRTL: true,
        swapLeftAndRightInRTL: true,
      });
      act(() => tree.unmount());
    });
  });
});
