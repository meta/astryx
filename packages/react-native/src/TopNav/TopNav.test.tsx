// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TopNav. These tests check what the view tree sets (roles, labels, styles, slots), not what VoiceOver or TalkBack read
 * or what a device lays out.
 */
import React from 'react';
import {Animated, I18nManager, Platform, ScrollView} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {boundOpacity, captureNativeScroll} from '../../test/nativeScroll';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {focusableNodes} from '../../test/a11y';
import {
  findByTestID,
  findByText,
  queryByTestID,
  textContent,
} from '../../test/tree';
import {SafeAreaOwnerContext} from '../Layout/internal/safeArea';
import {InsetsProvider} from '../platform/insets';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {Text} from '../Text/Text';
import {TopNavBarContext, type TopNavBarValue} from './internal/context';
import * as nativeAnimatedRoute from '../internal/motion/nativeAnimatedRoute';
import {
  edgeFadeImage,
  edgeFadeRanges,
  mapsLeftEdgeOffset,
  stripOverflow,
} from './internal/edgeFade';
import {TopNav, type TopNavProps} from './TopNav';
import {TOP_NAV_CONTRACT} from './TopNav.contract';
import {TopNavItem} from './TopNavItem';
import {examples} from './TopNav.examples';

const light = neutralTheme.light;
const INSETS = {top: 47, right: 3, bottom: 34, left: 5};
const mounted: ReactTestRenderer[] = [];
const mount = (
  node: React.ReactElement,
  options?: Parameters<typeof renderWithTheme>[1],
) => {
  const tree = renderWithTheme(node, options);
  mounted.push(tree);
  return tree;
};
const element = (props: Partial<TopNavProps> = {}) => (
  <TopNav id="nav" heading={<Text>Acme</Text>} {...props} />
);

let seenBar: TopNavBarValue | null = null;
function BarProbe(): null {
  seenBar = React.useContext(TopNavBarContext);
  return null;
}

describe('TopNav', () => {
  afterEach(() => act(() => mounted.splice(0).forEach(tree => tree.unmount())));

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: label "Top navigation" by default; every slot optional content; xstyle web-only', () => {
    const core = TOP_NAV_CONTRACT.core;
    expect(core.label?.default).toBe('Top navigation');
    expect(
      [
        'heading',
        'startContent',
        'children',
        'centerContent',
        'endContent',
      ].map(name => core[name]?.kind),
    ).toEqual(['content', 'content', 'content', 'content', 'content']);
    expect(TOP_NAV_CONTRACT.webOnly).toEqual(['xstyle']);
  });

  it('the bar: not an element, named first by a screen-reader-only label; transparent, no rule, core’s padding (web parity)', () => {
    const tree = mount(element());
    const bar = findByTestID(tree.root, 'nav');
    expect(bar.props.accessible).toBe(false);
    expect(findByText(tree.root, 'Top navigation')).toBeTruthy();
    expect(
      findByText(mount(element({label: 'Main'})).root, 'Main'),
    ).toBeTruthy();
    const style = flattenedStyle(bar);
    expect(style).toMatchObject({padding: light.space.s2, gap: light.space.s4});
    // Core TopNav paints nothing itself: the shell's nav area is behind it, and only AppShell `section` draws a rule.
    expect([
      style.backgroundColor,
      style.borderBottomWidth,
      style.minHeight,
    ]).toEqual([undefined, undefined, undefined]);
  });

  it('slot order: heading, start items in a horizontal scroll view, end; children join startContent', () => {
    const tree = mount(
      element({
        startContent: <Text>One</Text>,
        children: <Text>Two</Text>,
        endContent: <Text>End</Text>,
      }),
    );
    const start = findByTestID(tree.root, 'nav-start');
    expect(tree.root.findAllByType(ScrollView)).toHaveLength(1);
    expect(start.props.horizontal).toBe(true);
    expect([findByText(start, 'One'), findByText(start, 'Two')]).toHaveLength(
      2,
    );
    expect(findByText(findByTestID(tree.root, 'nav-end'), 'End')).toBeTruthy();
    expect(
      findByText(findByTestID(tree.root, 'nav-heading'), 'Acme'),
    ).toBeTruthy();
  });

  it('overflowing start items: a fade at each edge with items out of view, following the offset natively; none when they fit; all items stay elements', () => {
    const capture = captureNativeScroll();
    try {
      const items = ['Overview', 'Projects', 'Products', 'Pricing'].map(
        word => (
          <TopNavItem
            key={word}
            label={word}
            href={`https://example.com/${word.toLowerCase()}`}
          />
        ),
      );
      const tree = mount(
        element({startContent: items, endContent: <Text>End</Text>}),
      );
      const scroll = tree.root.findByType(ScrollView);
      // Fits: no fade.
      act(() =>
        scroll.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 44}},
        }),
      );
      act(() => scroll.props.onContentSizeChange(300, 44));
      act(() => jest.runAllTicks());
      expect(queryByTestID(tree.root, 'nav-fade-start')).toBeNull();
      expect(queryByTestID(tree.root, 'nav-fade-end')).toBeNull();
      // Runs past the viewport by 220: both fades are drawn; their opacity follows the native offset (no JavaScript
      // scroll handler of TopNav's own: the strip's onScroll is its gesture owner's).
      act(() => scroll.props.onContentSizeChange(520, 44));
      act(() => jest.runAllTicks());
      expect(
        capture.mappings.filter(m => m.isAttached && m.x !== undefined),
      ).toHaveLength(1);
      const startFade = () => findByTestID(tree.root, 'nav-fade-start');
      const endFade = () => findByTestID(tree.root, 'nav-fade-end');
      expect(endFade().props).toMatchObject({
        pointerEvents: 'none',
        accessibilityElementsHidden: true,
        importantForAccessibility: 'no-hide-descendants',
      });
      expect(flattenedStyle(endFade())).toMatchObject({
        position: 'absolute',
        end: 0,
        width: light.space.s8,
      });
      expect(String(flattenedStyle(endFade()).backgroundImage)).toMatch(
        /^linear-gradient\(to right, #[0-9a-f]{6}00 0%, #[0-9a-f]{8} 100%\)$/,
      );
      const fades = () => [boundOpacity(startFade()), boundOpacity(endFade())];
      // At the start only the end has items out of view; part-way both; at the end only the start. Each fade comes in
      // over its own width (space.s8) of scrolling.
      expect(fades()).toEqual([0, 1]);
      act(() => capture.scrollTo({x: light.space.s8 / 2}));
      expect(fades()[0]).toBeCloseTo(0.5);
      act(() => capture.scrollTo({x: 100}));
      expect(fades()).toEqual([1, 1]);
      act(() => capture.scrollTo({x: 220}));
      expect(fades()).toEqual([1, 0]);
      // Every destination, scrolled off or not, is still an element a screen reader moves through in order.
      const links = focusableNodes(findByTestID(tree.root, 'nav-start')).map(
        node => node.props.accessibilityLabel ?? textContent(node),
      );
      expect(links).toEqual(['Overview', 'Projects', 'Products', 'Pricing']);
    } finally {
      capture.restore();
    }
  });

  it.each([
    ['ios', false],
    ['ios', true],
    ['android', false],
  ] as const)(
    'overflowing start items right to left (%s, C++ Animated backend %s): the fades follow the start-edge offset (iOS on the default route maps the mirrored offset from the leading edge; Android, and iOS with the C++ backend, map it from the left edge and rest at the overflow)',
    (platform, readsFabricEvents) => {
      const rtl = jest.replaceProperty(I18nManager, 'isRTL', true);
      const os = jest.replaceProperty(Platform, 'OS', platform);
      const route = jest
        .spyOn(nativeAnimatedRoute, 'nativeAnimationsReadFabricEvents')
        .mockReturnValue(readsFabricEvents);
      const fromLeftEdge = platform === 'android' || readsFabricEvents;
      const timing = jest.spyOn(Animated, 'timing');
      const capture = captureNativeScroll();
      try {
        const items = ['Overview', 'Projects', 'Products', 'Pricing'].map(
          word => (
            <TopNavItem
              key={word}
              label={word}
              href={`https://example.com/${word.toLowerCase()}`}
            />
          ),
        );
        const tree = mount(
          element({startContent: items, endContent: <Text>End</Text>}),
        );
        const scroll = tree.root.findByType(ScrollView);
        act(() =>
          scroll.props.onLayout({
            nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 44}},
          }),
        );
        act(() => scroll.props.onContentSizeChange(520, 44));
        act(() => jest.runAllTicks());
        const fades = () => [
          boundOpacity(findByTestID(tree.root, 'nav-fade-start')),
          boundOpacity(findByTestID(tree.root, 'nav-fade-end')),
        ];
        // The native offset at the start: from the leading edge 0; from the left edge 220 (the strip rests at its right
        // end, and its value takes that resting place in one native step once the overflow is known).
        const atStart = fromLeftEdge ? 220 : 0;
        const atEnd = fromLeftEdge ? 0 : 220;
        const rests = timing.mock.calls.filter(
          ([, config]) =>
            (config as {toValue?: unknown}).toValue === 220 &&
            (config as {duration?: unknown}).duration === 0,
        );
        expect(rests).toHaveLength(fromLeftEdge ? 1 : 0);
        act(() => capture.scrollTo({x: atStart}));
        expect(fades()).toEqual([0, 1]);
        act(() => capture.scrollTo({x: 100}));
        expect(fades()).toEqual([1, 1]);
        act(() => capture.scrollTo({x: atEnd}));
        expect(fades()).toEqual([1, 0]);
        // A content change does not take the resting step again. Android's scroll view keeps its logical position by
        // scrolling (an event the mapping sees); an iOS scroll view keeps its logical offset with no event, so on the
        // C++ backend the value moves by the overflow's change (0 → 40) from its current reading.
        act(() => scroll.props.onContentSizeChange(560, 44));
        act(() => jest.runAllTicks());
        const jumps = timing.mock.calls
          .filter(
            ([, config]) => (config as {duration?: unknown}).duration === 0,
          )
          .map(([, config]) => (config as {toValue?: unknown}).toValue)
          .filter(toValue => Number(toValue) > 0);
        expect(jumps).toEqual(
          platform === 'android' ? [220] : readsFabricEvents ? [220, 40] : [],
        );
      } finally {
        capture.restore();
        route.mockRestore();
        timing.mockRestore();
        os.restore();
        rtl.restore();
      }
    },
  );

  it('right to left on the C++ Animated backend (iOS): a strip that grows at rest keeps its fades at the right edges without a scroll event', () => {
    const rtl = jest.replaceProperty(I18nManager, 'isRTL', true);
    const os = jest.replaceProperty(Platform, 'OS', 'ios');
    const route = jest
      .spyOn(nativeAnimatedRoute, 'nativeAnimationsReadFabricEvents')
      .mockReturnValue(true);
    const timing = jest.spyOn(Animated, 'timing');
    const capture = captureNativeScroll();
    const jumps = () =>
      timing.mock.calls
        .filter(([, config]) => (config as {duration?: unknown}).duration === 0)
        .map(([, config]) => (config as {toValue?: unknown}).toValue)
        // A native read sends its queue with a zero-length step of its own (nativeAnimatedFlush).
        .filter(toValue => Number(toValue) > 0);
    try {
      const items = ['Overview', 'Projects', 'Products', 'Pricing'].map(
        word => (
          <TopNavItem
            key={word}
            label={word}
            href={`https://example.com/${word.toLowerCase()}`}
          />
        ),
      );
      const tree = mount(
        element({startContent: items, endContent: <Text>End</Text>}),
      );
      const scroll = tree.root.findByType(ScrollView);
      act(() =>
        scroll.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 44}},
        }),
      );
      act(() => scroll.props.onContentSizeChange(520, 44));
      act(() => jest.runAllTicks());
      const fades = () => [
        boundOpacity(findByTestID(tree.root, 'nav-fade-start')),
        boundOpacity(findByTestID(tree.root, 'nav-fade-end')),
      ];
      // At rest the left-edge offset is the overflow: the value takes it in one native step (applied here as the native
      // side would), and the fades show nothing hidden at the leading edge, items hidden at the end.
      expect(jumps()).toEqual([220]);
      act(() => capture.scrollTo({x: 220}));
      expect(fades()).toEqual([0, 1]);
      // The strip grows by 120 dp at rest. The scroll view sends no event; the left-edge offset is now 340. The value
      // reads its current offset once and takes the overflow's change in one native step.
      act(() => scroll.props.onContentSizeChange(640, 44));
      act(() => jest.runAllTicks());
      expect(capture.reads).toEqual([220]);
      expect(jumps()).toEqual([220, 340]);
      act(() => capture.scrollTo({x: 340}));
      expect(fades()).toEqual([0, 1]);
      // The mapping then follows the next scroll from there: part-way, both fades; at the far end, the start fade only.
      act(() => capture.scrollTo({x: 170}));
      expect(fades()).toEqual([1, 1]);
      act(() => capture.scrollTo({x: 0}));
      expect(fades()).toEqual([1, 0]);
    } finally {
      capture.restore();
      route.mockRestore();
      timing.mockRestore();
      os.restore();
      rtl.restore();
    }
  });

  it('right to left on Android: a strip that first overflows in a pass that changes both widths rests at the final overflow, with no start fade', () => {
    const rtl = jest.replaceProperty(I18nManager, 'isRTL', true);
    const os = jest.replaceProperty(Platform, 'OS', 'android');
    const timing = jest.spyOn(Animated, 'timing');
    const capture = captureNativeScroll();
    try {
      const items = ['Overview', 'Projects', 'Products', 'Pricing'].map(
        word => (
          <TopNavItem
            key={word}
            label={word}
            href={`https://example.com/${word.toLowerCase()}`}
          />
        ),
      );
      const tree = mount(
        element({startContent: items, endContent: <Text>End</Text>}),
      );
      const scroll = tree.root.findByType(ScrollView);
      const layout = (width: number) => ({
        nativeEvent: {layout: {x: 0, y: 0, width, height: 44}},
      });
      // It fits first: 280 dp of items in a 300 dp strip.
      act(() => {
        scroll.props.onLayout(layout(300));
        scroll.props.onContentSizeChange(280, 44);
      });
      act(() => jest.runAllTicks());
      // One pass narrows the strip to 250 and widens its items to 520 (the strip's event alone gives 30).
      act(() => {
        scroll.props.onLayout(layout(250));
        scroll.props.onContentSizeChange(520, 44);
      });
      act(() => jest.runAllTicks());
      const rests = timing.mock.calls
        .filter(([, config]) => (config as {duration?: unknown}).duration === 0)
        .map(([, config]) => Number((config as {toValue?: unknown}).toValue))
        .filter(toValue => toValue > 0);
      expect(rests).toEqual([270]);
      // The step is native (the test renderer has no native side): apply it as the native driver would, with no scroll.
      // No start fade at the first item; the end fade shows.
      act(() => capture.scrollTo({x: rests.at(-1) ?? 0}));
      expect([
        boundOpacity(findByTestID(tree.root, 'nav-fade-start')),
        boundOpacity(findByTestID(tree.root, 'nav-fade-end')),
      ]).toEqual([0, 1]);
    } finally {
      capture.restore();
      timing.mockRestore();
      os.restore();
      rtl.restore();
    }
  });

  it('edge fades: both stops are the surface colour (opaque at the edge, clear toward the items); mirrored right to left; each fade’s opacity over the native offset', () => {
    expect(stripOverflow({viewport: 0, content: 500})).toBe(0);
    expect(stripOverflow({viewport: 300, content: 300.5})).toBe(0);
    expect(stripOverflow({viewport: 300, content: 500})).toBe(200);
    const logical = edgeFadeRanges(200, 32, false);
    expect(logical).toEqual({
      start: {inputRange: [0, 32], outputRange: [0, 1]},
      end: {inputRange: [168, 200], outputRange: [1, 0]},
    });
    expect(edgeFadeRanges(200, 32, true)).toEqual({
      start: logical.end,
      end: logical.start,
    });
    // Which offset the mapping sees: left to right always the logical one; right to left from the left edge on Android
    // and with the C++ Animated backend, the leading-edge one on iOS's default route.
    expect(mapsLeftEdgeOffset(false, 'android', true)).toBe(false);
    expect(mapsLeftEdgeOffset(true, 'android', false)).toBe(true);
    expect(mapsLeftEdgeOffset(true, 'ios', false)).toBe(false);
    expect(mapsLeftEdgeOffset(true, 'ios', true)).toBe(true);
    // An overflow narrower than the fade: each fade spans the whole overflow.
    expect(edgeFadeRanges(10, 32, false)).toEqual({
      start: {inputRange: [0, 10], outputRange: [0, 1]},
      end: {inputRange: [0, 10], outputRange: [1, 0]},
    });
    const surface = light.color.backgroundSurface;
    const end = edgeFadeImage(surface, 'end', false) as string;
    const [, clear, solid] =
      /\((?:to \w+), (#\w+) 0%, (#\w+) 100%\)/.exec(end) ?? [];
    expect(clear?.slice(0, 7)).toBe(solid?.slice(0, 7));
    expect(clear?.endsWith('00')).toBe(true);
    expect(edgeFadeImage(surface, 'end', true)).toMatch(
      /^linear-gradient\(to left,/,
    );
    expect(edgeFadeImage(surface, 'start', false)).toMatch(
      /^linear-gradient\(to left,/,
    );
    expect(edgeFadeImage(surface, 'start', true)).toMatch(
      /^linear-gradient\(to right,/,
    );
  });

  it('centerContent: equal start and end sides around the centre', () => {
    const tree = mount(
      element({
        startContent: <Text>One</Text>,
        centerContent: <Text>Mid</Text>,
        endContent: <Text>End</Text>,
      }),
    );
    const start = flattenedStyle(findByTestID(tree.root, 'nav-start'));
    const end = flattenedStyle(findByTestID(tree.root, 'nav-end'));
    expect([
      start.flexGrow,
      start.flexBasis,
      start.width,
      end.flexGrow,
      end.flexBasis,
      end.width,
    ]).toEqual([1, 0, 0, 1, 0, 0]);
    expect(
      findByText(findByTestID(tree.root, 'nav-center'), 'Mid'),
    ).toBeTruthy();
    expect(queryByTestID(tree.root, 'nav-heading')).toBeNull();
  });

  it('centerContent at large text: the start side keeps its own width (heading unsqueezed); the end side takes the rest', () => {
    const tree = mount(
      element({
        startContent: <Text>One</Text>,
        centerContent: <Text>Mid</Text>,
        endContent: <Text>End</Text>,
      }),
      {textScale: 1.65},
    );
    const start = flattenedStyle(findByTestID(tree.root, 'nav-start'));
    const end = flattenedStyle(findByTestID(tree.root, 'nav-end'));
    expect([
      start.flexGrow,
      start.flexShrink,
      start.flexBasis,
      end.flexGrow,
      end.flexShrink,
      end.flexBasis,
    ]).toEqual([0, 0, 'auto', 1, 0, 'auto']);
    expect(flattenedStyle(findByTestID(tree.root, 'nav')).flexWrap).toBe(
      'wrap',
    );
    expect(
      flattenedStyle(
        findByTestID(
          mount(element({centerContent: <Text>Mid</Text>})).root,
          'nav',
        ),
      ).flexWrap,
    ).toBeUndefined();
  });

  it('insets: added to the top and logical sides unless a frame owns them', () => {
    const tree = mount(
      <InsetsProvider insets={INSETS}>{element()}</InsetsProvider>,
    );
    expect(flattenedStyle(findByTestID(tree.root, 'nav'))).toMatchObject({
      paddingTop: light.space.s2 + 47,
      paddingStart: light.space.s2 + 5,
      paddingEnd: light.space.s2 + 3,
    });
    const owned = mount(
      <InsetsProvider insets={INSETS}>
        <SafeAreaOwnerContext.Provider value>
          {element()}
        </SafeAreaOwnerContext.Provider>
      </InsetsProvider>,
    );
    expect(flattenedStyle(findByTestID(owned.root, 'nav'))).toMatchObject({
      padding: light.space.s2,
    });
    expect(
      flattenedStyle(findByTestID(owned.root, 'nav')).paddingTop,
    ).toBeUndefined();
  });

  it('provides its bar to the mega menu', () => {
    mount(element({children: <BarProbe />}));
    expect(seenBar?.barRef).toBeTruthy();
  });

  it('base props on the bar; isHidden hides it; no announcement', () => {
    const tree = mount(element({isHidden: true}));
    const bar = findByTestID(tree.root, 'nav');
    expect(bar.props.nativeID).toBe('nav');
    expect(flattenedStyle(bar)).toMatchObject({display: 'none'});
    expect(bar.props.accessibilityElementsHidden).toBe(true);
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    expectTwoThemes(element(), root => [findByTestID(root, 'nav')]);
    let bare!: ReactTestRenderer;
    act(() => {
      bare = renderer.create(element());
    });
    expect(bare.toJSON()).not.toBeNull();
    act(() => bare.unmount());
  });
});
