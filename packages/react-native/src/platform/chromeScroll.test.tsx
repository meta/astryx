// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The chrome scroll source (platform/chromeScroll): one per screen, router-free. The direction and
 * top state from the offset (with the slop), route-keyed sharing between a screen's scroll view and the chrome a router
 * draws outside it, the provider, hide-on-scroll, and that the library's chrome imports no router. Offsets are set on the
 * value as the native driver would; device scrolling is the Simulator's.
 */
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import {Animated, ScrollView} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {NativeScrollEvent, NativeSyntheticEvent} from 'react-native';
import {
  CHROME_SCROLL_SLOP,
  ChromeScrollProvider,
  chromeScrollRegistrySize,
  createChromeScroll,
  hideOnScroll,
  peekKeyedChromeScroll,
  resetChromeScrollWarnings,
  scrollTargetId,
  useChromeScroll,
  useChromeScrollState,
  useProvidedChromeScroll,
  useWarnUnfedChromeScroll,
  type ChromeScroll,
  type ChromeScrollState,
} from './chromeScroll';
import {
  CHROME_SCROLL_REST_MS,
  subscribeChromeScrollRest,
} from './internal/chromeScrollRest';

// The source's handlers take React Native's event and ignore it.
const SCROLL = {} as NativeSyntheticEvent<NativeScrollEvent>;

const read = (value: Animated.AnimatedInterpolation<number>) =>
  (value as unknown as {__getValue(): number}).__getValue();

describe('createChromeScroll', () => {
  it('turns the direction past the slop only, and reports the top', () => {
    const source = createChromeScroll();
    const seen: ChromeScrollState[] = [];
    const off = source.subscribe(state => seen.push(state));
    expect(source.getState()).toEqual({direction: 'up', isAtTop: true});
    act(() => source.scrollY.setValue(CHROME_SCROLL_SLOP - 1)); // leaves the top, not yet past the slop
    expect(source.getState()).toEqual({direction: 'up', isAtTop: false});
    act(() => source.scrollY.setValue(CHROME_SCROLL_SLOP + 5));
    expect(source.getState().direction).toBe('down');
    act(() => source.scrollY.setValue(300));
    act(() => source.scrollY.setValue(300 - CHROME_SCROLL_SLOP + 1)); // a jitter back inside the slop
    expect(source.getState().direction).toBe('down');
    act(() => source.scrollY.setValue(250));
    expect(source.getState().direction).toBe('up');
    act(() => source.scrollY.setValue(-40)); // pulled past the top
    expect(source.getState()).toEqual({direction: 'up', isAtTop: true});
    // Only changes are reported.
    expect(seen.map(state => `${state.direction}:${state.isAtTop}`)).toEqual([
      'up:false',
      'down:false',
      'up:false',
      'up:true',
    ]);
    off();
  });

  it('tracks nothing while nobody subscribes', () => {
    const source = createChromeScroll();
    act(() => source.scrollY.setValue(400));
    expect(source.getState()).toEqual({direction: 'up', isAtTop: true});
  });

  it('scrollToTop scrolls the feeding scroll view (a list by offset, a scroll view by y); false with none', () => {
    const source = createChromeScroll();
    expect(source.scrollToTop()).toBe(false);
    const list = {scrollToOffset: jest.fn()};
    source.scrollProps.ref(list);
    expect(source.scrollToTop(false)).toBe(true);
    expect(list.scrollToOffset).toHaveBeenCalledWith({
      offset: 0,
      animated: false,
    });
    const scroller = {scrollTo: jest.fn()};
    source.scrollViewRef(scroller);
    expect(source.scrollToTop()).toBe(true);
    expect(scroller.scrollTo).toHaveBeenCalledWith({
      x: 0,
      y: 0,
      animated: true,
    });
  });

  it('scroll props for an Animated scroll view: the native-driver event, a 16 ms throttle, a unique nativeID', () => {
    const a = createChromeScroll();
    const b = createChromeScroll();
    expect(a.scrollProps).toMatchObject({
      scrollEventThrottle: 16,
      nativeID: a.nativeID,
    });
    expect(a.scrollProps.onScroll).toBe(a.onScroll);
    expect(a.nativeID).not.toBe(b.nativeID);
    // A ref for any scroll view (null detaches) never throws, even where the native animation module is absent.
    expect(() => {
      a.scrollViewRef({});
      a.scrollViewRef(null);
    }).not.toThrow();
  });
});

describe('bounds, attaching', () => {
  it('a bounce past the bottom of the content is not a turn (its size from boundsProps)', () => {
    const source = createChromeScroll();
    const off = source.subscribe(() => undefined);
    act(() => {
      source.boundsProps.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 500}},
      } as never);
      source.boundsProps.onContentSizeChange(390, 1500);
    });
    act(() => source.scrollY.setValue(900));
    expect(source.getState().direction).toBe('down');
    act(() => source.scrollY.setValue(1080)); // pulled past the bottom (1000)…
    act(() => source.scrollY.setValue(1000)); // …and springing back: no turn
    expect(source.getState().direction).toBe('down');
    act(() => source.scrollY.setValue(950));
    expect(source.getState().direction).toBe('up');
    off();
  });

  it('one scroll view feeds a source: a second one replaces the first with a development warning, and a new one starts at 0', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    const source = createChromeScroll();
    source.scrollViewRef({first: true});
    act(() => source.scrollY.setValue(300));
    const second = {second: true};
    source.scrollViewRef(second);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toMatch(/second scroll view/);
    expect(
      (source.scrollY as unknown as {__getValue(): number}).__getValue(),
    ).toBe(0);
    source.scrollViewRef(second); // the same one again: nothing
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('a list that takes over the source starts the value at the offset it reported; one with no report (not laid out) starts at 0', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    const valueNow = (source: ReturnType<typeof createChromeScroll>) =>
      (source.scrollY as unknown as {__getValue(): number}).__getValue();
    const list = (offset: number, visibleLength = 700) => ({
      _scrollMetrics: {offset, visibleLength},
    });
    const source = createChromeScroll();
    // A VirtualizedList, a FlatList (its _listRef) and a SectionList (its wrapper's getListRef()).
    source.scrollViewRef(list(3100));
    expect(valueNow(source)).toBe(3100);
    source.scrollViewRef({_listRef: list(-116)});
    expect(valueNow(source)).toBe(-116);
    source.scrollViewRef({_wrapperListRef: {getListRef: () => list(820)}});
    expect(valueNow(source)).toBe(820);
    source.scrollViewRef(list(500, 0));
    expect(valueNow(source)).toBe(0);
    // An Animated list fed through scrollProps' ref starts there too.
    const animated = createChromeScroll();
    animated.scrollProps.ref(list(2400));
    expect(valueNow(animated)).toBe(2400);
    warn.mockRestore();
  });

  it('a scroll view that is no list comes back at the offset it left at while a reader kept the value exact; else at 0', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    const valueNow = (source: ReturnType<typeof createChromeScroll>) =>
      (source.scrollY as unknown as {__getValue(): number}).__getValue();
    const source = createChromeScroll();
    const off = source.subscribe(() => undefined);
    const a = {a: true};
    const b = {b: true};
    source.scrollViewRef(a);
    act(() => source.scrollY.setValue(900));
    source.scrollViewRef(b);
    expect(valueNow(source)).toBe(0);
    source.scrollViewRef(a);
    expect(valueNow(source)).toBe(900);
    expect(source.getState().isAtTop).toBe(false);
    off();
    // A leaves again while nothing reads the value: its old offset is dropped, so it comes back at 0.
    act(() => source.scrollY.setValue(2000));
    source.scrollViewRef(b);
    source.scrollViewRef(a);
    expect(valueNow(source)).toBe(0);
    warn.mockRestore();
  });
});

function ReadProvided({
  onValue,
}: {
  onValue: (nativeID: string | undefined) => void;
}) {
  onValue(useProvidedChromeScroll()?.nativeID);
  return null;
}

describe('StrictMode', () => {
  it('a scroll view fed through scrollViewRef under StrictMode logs nothing (no findNodeHandle on a component instance)', () => {
    const error = jest.spyOn(console, 'error');
    const warn = jest.spyOn(console, 'warn');
    const source = createChromeScroll('strict-route');
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <React.StrictMode>
          <ScrollView
            ref={source.scrollViewRef as never}
            {...source.boundsProps}
          />
        </React.StrictMode>,
      );
    });
    act(() => tree.unmount());
    expect(error).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
    error.mockRestore();
    warn.mockRestore();
  });

  it('under StrictMode a host given as an instance attaches by its tag: no findNodeHandle deprecation is logged', () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    class Host extends React.Component {
      __nativeTag = 11;
      override render() {
        return null;
      }
    }
    const source = createChromeScroll('strict-host');
    let instance: Host | null = null;
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <React.StrictMode>
          <Host
            ref={node => {
              instance = node;
            }}
          />
        </React.StrictMode>,
      );
    });
    source.scrollViewRef({getNativeScrollRef: () => instance});
    expect(error.mock.calls.flat().map(String).join(' ')).not.toMatch(
      /findNodeHandle/,
    );
    source.scrollViewRef(null);
    act(() => tree.unmount());
    error.mockRestore();
  });

  it('a native scroll ref without a known tag field falls back to findNodeHandle (a renderer change costs only its log)', () => {
    const attach = jest
      .spyOn(Animated, 'attachNativeEvent')
      .mockReturnValue({detach: jest.fn()} as never);
    // React Native exports findNodeHandle through a getter: stub the getter to hand out a recording function.
    const ReactNative =
      jest.requireActual<typeof import('react-native')>('react-native');
    const find = jest.fn(() => 42);
    const getter = jest
      .spyOn(ReactNative, 'findNodeHandle', 'get')
      .mockReturnValue(find as never);
    const source = createChromeScroll();
    const ref = {someFutureField: true};
    source.scrollViewRef({getNativeScrollRef: () => ref});
    expect(find).toHaveBeenCalledWith(ref);
    expect(attach.mock.calls[0]?.[0]).toBe(42);
    source.scrollViewRef(null);
    getter.mockRestore();
    attach.mockRestore();
  });

  it('a host instance is attached natively by its tag (attachNativeEvent gets the number, never an instance)', () => {
    const attach = jest
      .spyOn(Animated, 'attachNativeEvent')
      .mockReturnValue({detach: jest.fn()} as never);
    const source = createChromeScroll();
    const host = {__nativeTag: 7};
    source.scrollViewRef({getNativeScrollRef: () => host});
    expect(attach.mock.calls[0]?.[0]).toBe(7);
    source.scrollViewRef(null);
    attach.mockClear();
    source.scrollViewRef({notAHost: true});
    expect(attach).not.toHaveBeenCalled();
    attach.mockRestore();
  });

  it('a list that replaces its native scroll view under the same instance starts at 0, not at what the old view reported', () => {
    const attach = jest
      .spyOn(Animated, 'attachNativeEvent')
      .mockImplementation(() => ({detach: () => undefined}) as never);
    const valueNow = () =>
      (source.scrollY as unknown as {__getValue(): number}).__getValue();
    const source = createChromeScroll();
    let host: object = {__nativeTag: 7};
    const list = {
      getNativeScrollRef: () => host,
      _listRef: {_scrollMetrics: {offset: 3100, visibleLength: 700}},
    };
    source.scrollViewRef(list);
    expect(valueNow()).toBe(3100);
    // Given again with a new host (re-keyed inside, or remounted after a search's Cancel): the new view is at its top.
    host = {__nativeTag: 8};
    source.scrollViewRef(list);
    expect(valueNow()).toBe(0);
    // Found on its next layout: the same.
    act(() => source.scrollY.setValue(500));
    host = {__nativeTag: 9};
    source.boundsProps.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 800}},
    } as never);
    expect(valueNow()).toBe(0);
    // Another list, then this one again with no scroll since: its metrics still hold the old view's 3100, and it is at 0.
    const other = {
      getNativeScrollRef: () => ({__nativeTag: 20}),
      _listRef: {_scrollMetrics: {offset: 0, visibleLength: 700}},
    };
    source.scrollViewRef(null);
    source.scrollViewRef(other);
    expect(valueNow()).toBe(0);
    source.scrollViewRef(null);
    source.scrollViewRef(list);
    expect(valueNow()).toBe(0);
    // Its next scroll replaces the metrics: from then on it is read where it is.
    list._listRef._scrollMetrics = {offset: 640, visibleLength: 700};
    source.scrollViewRef(null);
    source.scrollViewRef(other);
    source.scrollViewRef(null);
    source.scrollViewRef(list);
    expect(valueNow()).toBe(640);
    source.scrollViewRef(null);
    attach.mockRestore();
  });

  it('through scrollProps too: a list whose native scroll view is replaced while another list feeds the source is not read at the old offset', () => {
    const valueNow = () =>
      (source.scrollY as unknown as {__getValue(): number}).__getValue();
    const source = createChromeScroll();
    let host: object = {__nativeTag: 7};
    const list = {
      getNativeScrollRef: () => host,
      _listRef: {_scrollMetrics: {offset: 3100, visibleLength: 700}},
    };
    const other = {
      getNativeScrollRef: () => ({__nativeTag: 20}),
      _listRef: {_scrollMetrics: {offset: 0, visibleLength: 700}},
    };
    source.scrollProps.ref(list);
    expect(valueNow()).toBe(3100);
    source.scrollProps.ref(null);
    source.scrollProps.ref(other);
    expect(valueNow()).toBe(0);
    // While the other list feeds the source, this one replaces its native scroll view (a refresh control comes or goes).
    host = {__nativeTag: 8};
    source.scrollProps.ref(null);
    source.scrollProps.ref(list);
    expect(valueNow()).toBe(0);
    // Its next scroll replaces the metrics: from then on it is read where it is.
    list._listRef._scrollMetrics = {offset: 640, visibleLength: 700};
    source.scrollProps.ref(null);
    source.scrollProps.ref(other);
    source.scrollProps.ref(null);
    source.scrollProps.ref(list);
    expect(valueNow()).toBe(640);
    source.scrollProps.ref(null);
  });

  it('a list whose native scroll view is replaced while another list feeds the source comes back at 0', () => {
    const attach = jest
      .spyOn(Animated, 'attachNativeEvent')
      .mockImplementation(() => ({detach: () => undefined}) as never);
    const valueNow = () =>
      (source.scrollY as unknown as {__getValue(): number}).__getValue();
    const source = createChromeScroll();
    let host: object = {__nativeTag: 7};
    const list = {
      getNativeScrollRef: () => host,
      _listRef: {_scrollMetrics: {offset: 3100, visibleLength: 700}},
    };
    const other = {
      getNativeScrollRef: () => ({__nativeTag: 20}),
      _listRef: {_scrollMetrics: {offset: 0, visibleLength: 700}},
    };
    source.scrollViewRef(list);
    expect(valueNow()).toBe(3100);
    source.scrollViewRef(null);
    source.scrollViewRef(other);
    expect(valueNow()).toBe(0);
    // While the other list feeds the source, this one replaces its native scroll view (a refresh control comes or goes).
    host = {__nativeTag: 8};
    source.scrollViewRef(null);
    source.scrollViewRef(list);
    expect(valueNow()).toBe(0);
    source.scrollViewRef(null);
    attach.mockRestore();
  });

  it('follows the host, not the instance: a list that replaces its native scroll view under the same instance is attached again (given again, or on its next layout)', () => {
    const detaches = [jest.fn(), jest.fn(), jest.fn()];
    let n = 0;
    const attach = jest
      .spyOn(Animated, 'attachNativeEvent')
      .mockImplementation(() => ({detach: detaches[n++]!}) as never);
    const source = createChromeScroll();
    let host: object = {__nativeTag: 7};
    const list = {getNativeScrollRef: () => host};
    source.scrollViewRef(list);
    expect(attach).toHaveBeenCalledTimes(1);
    // The same instance and host again: nothing.
    source.scrollViewRef(list);
    expect(attach).toHaveBeenCalledTimes(1);
    // The list re-keys its scroll view (a search's Cancel): the same instance, a new host. Given again, it re-attaches.
    act(() => source.scrollY.setValue(120));
    host = {__nativeTag: 8};
    source.scrollViewRef(list);
    expect(detaches[0]).toHaveBeenCalledTimes(1);
    expect(attach).toHaveBeenCalledTimes(2);
    expect(attach.mock.calls[1]?.[0]).toBe(8);
    // The new scroll view starts at its top.
    expect(
      (source.scrollY as unknown as {__getValue(): number}).__getValue(),
    ).toBe(0);
    // Not given again: its layout (boundsProps' onLayout on the new scroll view) finds the new host.
    host = {__nativeTag: 9};
    source.boundsProps.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 800}},
    } as never);
    expect(detaches[1]).toHaveBeenCalledTimes(1);
    expect(attach).toHaveBeenCalledTimes(3);
    expect(attach.mock.calls[2]?.[0]).toBe(9);
    // A layout with the same host changes nothing.
    source.boundsProps.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 700}},
    } as never);
    expect(attach).toHaveBeenCalledTimes(3);
    source.scrollViewRef(null);
    expect(detaches[2]).toHaveBeenCalledTimes(1);
    attach.mockRestore();
  });

  /** A consumer of the value (a header's interpolation) mounted, then unmounted with Animated's microtask detach run. */
  async function mountAndUnmountConsumer(
    source: ChromeScroll,
  ): Promise<number> {
    const value = source.scrollY as unknown as {
      __getChildren(): readonly unknown[];
    };
    function Consumer(): React.JSX.Element {
      return (
        <Animated.View
          style={{
            transform: [
              {
                translateY: source.scrollY.interpolate({
                  inputRange: [0, 100],
                  outputRange: [0, -100],
                }),
              },
            ],
          }}
        />
      );
    }
    let tree: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<Consumer />);
    });
    const mounted = value.__getChildren().length;
    act(() => tree.unmount());
    // Animated detaches an unmounted view's props in a microtask.
    jest.runAllTicks();
    await Promise.resolve();
    return mounted;
  }
  const children = (source: ChromeScroll) =>
    (
      source.scrollY as unknown as {__getChildren(): readonly unknown[]}
    ).__getChildren().length;

  it('the value outlives its consumers while a scroll view feeds it (scrollViewRef): a header that unmounts and comes back (search, then Cancel) does not drop the node the native mapping writes to', async () => {
    const attach = jest
      .spyOn(Animated, 'attachNativeEvent')
      .mockReturnValue({detach: jest.fn()} as never);
    const source = createChromeScroll();
    const dropped = jest.spyOn(
      source.scrollY as unknown as {__detach(): void},
      '__detach',
    );
    source.scrollViewRef({getNativeScrollRef: () => ({__nativeTag: 7})});
    expect(children(source)).toBe(1);
    expect(await mountAndUnmountConsumer(source)).toBe(2);
    expect(children(source)).toBe(1);
    expect(dropped).not.toHaveBeenCalled();
    // The scroll view goes: the hold goes with it (nothing kept alive past it).
    source.scrollViewRef(null);
    expect(children(source)).toBe(0);
    dropped.mockRestore();
    attach.mockRestore();
  });

  it('the same through scrollProps (an Animated scroll view: Animated.event maps the value without a child of its own)', async () => {
    const source = createChromeScroll();
    const dropped = jest.spyOn(
      source.scrollY as unknown as {__detach(): void},
      '__detach',
    );
    let tree: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <Animated.ScrollView {...(source.scrollProps as object)} />,
      );
    });
    expect(children(source)).toBe(1);
    await mountAndUnmountConsumer(source);
    expect(children(source)).toBe(1);
    expect(dropped).not.toHaveBeenCalled();
    act(() => tree.unmount());
    jest.runAllTicks();
    await Promise.resolve();
    expect(children(source)).toBe(0);
    dropped.mockRestore();
  });

  it('a failed native mapping holds nothing past its scroll view', () => {
    const attach = jest
      .spyOn(Animated, 'attachNativeEvent')
      .mockImplementation(() => {
        throw new Error('no view');
      });
    const source = createChromeScroll();
    source.scrollViewRef({getNativeScrollRef: () => ({__nativeTag: 7})});
    source.scrollViewRef(null);
    expect(children(source)).toBe(0);
    attach.mockRestore();
  });
});

describe('scroll target ids', () => {
  it('a keyed source’s scroll view is `astryx-scroll-<key>` (scrollTargetId, the router hosts’ id); unkeyed sources stay unique', () => {
    expect(scrollTargetId('Library-abc123')).toBe(
      'astryx-scroll-Library-abc123',
    );
    expect(createChromeScroll('Library-abc123').nativeID).toBe(
      scrollTargetId('Library-abc123'),
    );
    expect(createChromeScroll('Library-abc123').scrollProps.nativeID).toBe(
      'astryx-scroll-Library-abc123',
    );
    const a = createChromeScroll();
    const b = createChromeScroll();
    expect(a.nativeID).toMatch(/^astryx-chrome-scroll-\d+$/);
    expect(a.nativeID).not.toBe(b.nativeID);
    let provided: string | undefined;
    act(() => {
      renderer.create(
        <ChromeScrollProvider scrollKey="detail-9">
          <ReadProvided
            onValue={id => {
              provided = id;
            }}
          />
        </ChromeScrollProvider>,
      );
    });
    expect(provided).toBe('astryx-scroll-detail-9');
  });

  it('scrollTargetId is exported from the library root (the router imports the one function)', () => {
    const root = require('../index') as {
      scrollTargetId?: (key: string) => string;
    };
    expect(root.scrollTargetId).toBe(scrollTargetId);
  });
});

describe('the keyed registry', () => {
  it('sweeps a keyed source nobody came to hold (a render that never committed) after a second; a held one stays', () => {
    jest.setSystemTime(new Date('2026-11-10T00:00:00Z'));
    const before = chromeScrollRegistrySize();
    peekKeyedChromeScroll('ghost-route');
    expect(chromeScrollRegistrySize()).toBe(before + 1);
    let tree!: renderer.ReactTestRenderer;
    function Holder() {
      useChromeScroll({key: 'held-route'});
      return null;
    }
    act(() => {
      tree = renderer.create(<Holder />);
    });
    expect(chromeScrollRegistrySize()).toBe(before + 2);
    jest.setSystemTime(new Date('2026-11-10T00:00:01.500Z'));
    peekKeyedChromeScroll('held-route'); // any keyed lookup sweeps
    expect(chromeScrollRegistrySize()).toBe(before + 1);
    act(() => tree.unmount());
    expect(chromeScrollRegistrySize()).toBe(before);
  });
});

describe('unfed chrome', () => {
  it('warns once (development) when chrome follows the scroll with no offset, source or provider; never inside a provider', () => {
    resetChromeScrollWarnings();
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    function Chrome({fed}: {fed: boolean}) {
      useWarnUnfedChromeScroll('Header', fed);
      return null;
    }
    act(() => {
      renderer.create(
        <>
          <Chrome fed />
          <ChromeScrollProvider>
            <Chrome fed={false} />
          </ChromeScrollProvider>
        </>,
      );
    });
    expect(warn).not.toHaveBeenCalled();
    act(() => {
      renderer.create(
        <>
          <Chrome fed={false} />
          <Chrome fed={false} />
        </>,
      );
    });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toMatch(
      /Header follows the screen's scroll/,
    );
    warn.mockRestore();
    resetChromeScrollWarnings();
  });
});

describe('useChromeScroll', () => {
  function Capture({
    onValue,
    scrollKey,
  }: {
    onValue: (source: ChromeScroll, provided: ChromeScroll | null) => void;
    scrollKey?: string;
  }) {
    onValue(
      useChromeScroll(scrollKey !== undefined ? {key: scrollKey} : {}),
      useProvidedChromeScroll(),
    );
    return null;
  }

  it('the same source for one route key (a header drawn by the router and the screen’s scroll view), released after the last user', () => {
    const seen: ChromeScroll[] = [];
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <>
          <Capture scrollKey="route-1" onValue={source => seen.push(source)} />
          <Capture scrollKey="route-1" onValue={source => seen.push(source)} />
          <Capture scrollKey="route-2" onValue={source => seen.push(source)} />
        </>,
      );
    });
    expect(seen[0]).toBe(seen[1]);
    expect(seen[0]!.key).toBe('route-1');
    expect(seen[2]).not.toBe(seen[0]);
    act(() => tree.unmount());
    let after: ChromeScroll | undefined;
    act(() => {
      renderer.create(
        <Capture scrollKey="route-1" onValue={source => (after = source)} />,
      );
    });
    expect(after).not.toBe(seen[0]);
  });

  it('inside a provider: the provider’s source; outside: the component’s own, stable across renders', () => {
    const given = createChromeScroll();
    let inside: ChromeScroll | undefined;
    let provided: ChromeScroll | null = null;
    act(() => {
      renderer.create(
        <ChromeScrollProvider source={given}>
          <Capture
            onValue={(source, p) => {
              inside = source;
              provided = p;
            }}
          />
        </ChromeScrollProvider>,
      );
    });
    expect(inside).toBe(given);
    expect(provided).toBe(given);
    const own: ChromeScroll[] = [];
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <Capture
          onValue={(source, p) => {
            own.push(source);
            provided = p;
          }}
        />,
      );
    });
    act(() =>
      tree.update(
        <Capture
          onValue={(source, p) => {
            own.push(source);
            provided = p;
          }}
        />,
      ),
    );
    expect(own[0]).toBe(own[1]);
    expect(own[0]!.key).toBeNull();
    expect(provided).toBeNull();
  });

  it('a provider given neither a source nor a key provides a new source, not the enclosing one', () => {
    const outer = createChromeScroll();
    let inner: ChromeScroll | null = null;
    act(() => {
      renderer.create(
        <ChromeScrollProvider source={outer}>
          <ChromeScrollProvider>
            <Capture
              onValue={(_source, p) => {
                inner = p;
              }}
            />
          </ChromeScrollProvider>
        </ChromeScrollProvider>,
      );
    });
    expect(inner).not.toBeNull();
    expect(inner).not.toBe(outer);
  });

  it('a provider with a route key provides that key’s source', () => {
    let keyed: ChromeScroll | undefined;
    let inside: ChromeScroll | undefined;
    act(() => {
      renderer.create(
        <>
          <Capture scrollKey="route-9" onValue={source => (keyed = source)} />
          <ChromeScrollProvider scrollKey="route-9">
            <Capture onValue={source => (inside = source)} />
          </ChromeScrollProvider>
        </>,
      );
    });
    expect(inside).toBe(keyed);
  });

  it('useChromeScrollState re-renders on a turn only', () => {
    const source = createChromeScroll();
    let renders = 0;
    let state: ChromeScrollState | undefined;
    function Reader() {
      renders += 1;
      state = useChromeScrollState(source);
      return null;
    }
    act(() => {
      renderer.create(<Reader />);
    });
    const before = renders;
    act(() => source.scrollY.setValue(100));
    expect(state).toEqual({direction: 'down', isAtTop: false});
    const afterTurn = renders;
    act(() => source.scrollY.setValue(150));
    act(() => source.scrollY.setValue(200));
    expect(renders).toBe(afterTurn);
    expect(afterTurn).toBeGreaterThan(before);
  });

  it('an Animated scroll view takes the scroll props', () => {
    const source = createChromeScroll();
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<Animated.ScrollView {...source.scrollProps} />);
    });
    const host = tree.root.findAll(
      node =>
        node.type === ScrollView ||
        (typeof node.type === 'string' &&
          node.props.nativeID === source.nativeID),
    );
    expect(host.length).toBeGreaterThan(0);
  });
});

describe('hideOnScroll', () => {
  it('0 → 1 over the distance scrolling down, back to 0 over the same travel up from anywhere; pulled past the top stays shown', () => {
    const source = createChromeScroll();
    const hidden = hideOnScroll(source.scrollY, 80);
    const values: number[] = [];
    for (const y of [0, 40, 80, 600, 560, 520, -30]) {
      source.scrollY.setValue(y);
      values.push(Math.round(read(hidden) * 100) / 100);
    }
    expect(values).toEqual([0, 0.5, 1, 1, 0.5, 0, 0]);
  });
});

describe('router independence', () => {
  it('the library’s chrome sources import nothing from a router or react-native-screens', () => {
    const src = path.resolve(__dirname, '../..', 'src');
    const chromeFiles = [
      'platform/chromeScroll.tsx',
      'platform/capabilities/glassEngine.tsx',
      'platform/capabilities/GlassSurface.tsx',
      'platform/capabilities/GlassSurface.styles.ts',
      'platform/chromeConfig.ts',
      'SearchBar/internal/fieldRef.ts',
      'IconButton/internal/glass.tsx',
    ];
    const chromeFolders = [
      'TabBar',
      'AppHeader',
      'BarButton',
      'BarButtonGroup',
      'SearchBar',
      'BottomAccessory',
      'chrome',
    ];
    for (const folder of chromeFolders) {
      const dir = path.join(src, folder);
      if (!fs.existsSync(dir)) {
        continue;
      }
      for (const file of fs.readdirSync(dir, {recursive: true}) as string[]) {
        if (/\.(ts|tsx)$/.test(file)) {
          chromeFiles.push(path.join(folder, file));
        }
      }
    }
    // Router packages, and the library's own router (its ./navigation subpath): the root's chrome never imports either.
    const ROUTERS = String.raw`(@react-navigation\/|react-native-screens|react-native-safe-area-context|[a-z0-9-]+-router|(?:\.\.?\/)+navigation(?:-legacy)?(?:\/|['"]))`;
    // `from '…'` (import, export … from), `import('…')` and `require('…')`.
    const imports = new RegExp(
      String.raw`(?:from\s+|import\s*\(\s*|require\s*\(\s*)['"]` + ROUTERS,
    );
    const offenders = chromeFiles.filter(file =>
      imports.test(fs.readFileSync(path.join(src, file), 'utf8')),
    );
    expect(
      imports.test("const x = require('react-native-safe-area-context');"),
    ).toBe(true);
    expect(imports.test("const y = import('@react-navigation/native');")).toBe(
      true,
    );
    expect(
      imports.test("import type {BarItem} from '../navigation/stack/options';"),
    ).toBe(true);
    expect(imports.test("import {createStack} from '../navigation';")).toBe(
      true,
    );
    expect(imports.test("import {createStack} from '../../navigation';")).toBe(
      true,
    );
    expect(
      imports.test("import {ScreenScroll} from '../navigation-legacy';"),
    ).toBe(true);
    expect(
      imports.test("import {navigationThing} from './navigationThing';"),
    ).toBe(false);
    expect(offenders).toEqual([]);
  });
});

describe('the rest detector (subscribeChromeScrollRest)', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("subscribing reads the native offset and then sends React Native's queued native operations (one zero-length native animation)", () => {
    const source = createChromeScroll();
    const read = jest.spyOn(source.scrollY, 'stopAnimation');
    const timing = jest.spyOn(Animated, 'timing');
    const stop = subscribeChromeScrollRest(source, jest.fn());
    expect(read).toHaveBeenCalledTimes(1);
    const kicks = timing.mock.calls.filter(
      ([, config]) => config.duration === 0 && config.useNativeDriver === true,
    );
    expect(kicks).toHaveLength(1);
    expect(timing.mock.invocationCallOrder[0]!).toBeGreaterThan(
      read.mock.invocationCallOrder[0]!,
    );
    stop();
    timing.mockRestore();
    read.mockRestore();
  });

  it('fires once the offset stays still for the rest time, never while a finger drags or momentum carries the scroll', () => {
    const source = createChromeScroll();
    const rested = jest.fn();
    const stop = subscribeChromeScrollRest(source, rested);
    const props = source.boundsProps;
    source.scrollY.setValue(40);
    jest.advanceTimersByTime(CHROME_SCROLL_REST_MS - 1);
    source.scrollY.setValue(50);
    jest.advanceTimersByTime(CHROME_SCROLL_REST_MS - 1);
    expect(rested).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(rested).toHaveBeenCalledTimes(1);
    // A finger holding the list still is not rest.
    props.onScrollBeginDrag?.(SCROLL);
    source.scrollY.setValue(70);
    jest.advanceTimersByTime(CHROME_SCROLL_REST_MS * 4);
    expect(rested).toHaveBeenCalledTimes(1);
    // Let go into momentum: still not rest until the momentum ends.
    props.onScrollEndDrag?.(SCROLL);
    props.onMomentumScrollBegin?.(SCROLL);
    source.scrollY.setValue(90);
    jest.advanceTimersByTime(CHROME_SCROLL_REST_MS * 4);
    expect(rested).toHaveBeenCalledTimes(1);
    props.onMomentumScrollEnd?.(SCROLL);
    jest.advanceTimersByTime(CHROME_SCROLL_REST_MS);
    expect(rested).toHaveBeenCalledTimes(2);
    // Unsubscribed: nothing more, and no listener left on the value.
    stop();
    source.scrollY.setValue(120);
    jest.advanceTimersByTime(CHROME_SCROLL_REST_MS * 2);
    expect(rested).toHaveBeenCalledTimes(2);
    expect(
      (
        source.scrollY as unknown as {hasListeners: () => boolean}
      ).hasListeners(),
    ).toBe(false);
  });
});
