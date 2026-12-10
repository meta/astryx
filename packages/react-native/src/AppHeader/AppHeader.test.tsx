// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * AppHeader. Render-model facts: the rows and the collapse travel, the bar's groups and title, what
 * takes touches and the tree before and after the collapse (the large title and the search row leave; the bar's title
 * and search circle arrive), the scroll edge (the engine's view with the scroll view's nativeID, else the drawn band),
 * the floating variant's mapping onto FloatingHeader, the chrome scroll source from a provider. Not device feel.
 */
import React from 'react';
import {Dimensions, I18nManager, Platform, StyleSheet} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {
  createRecordingPlatform,
  glassViews,
  itWithGlassView,
  itWithScrollEdgeView,
  scrollEdgeViews,
  type RecordingChromeViews,
  type RecordingPlatform,
} from '../../test/capabilities';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {renderWithTheme, themedElement} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {findByTestID, press, queryByTestID} from '../../test/tree';
import type {BarButtonItem} from '../BarButton/BarButton.contract';
import {AstryxCapabilitiesProvider} from '../platform/capabilities';
import {
  ChromeScrollProvider,
  createChromeScroll,
} from '../platform/chromeScroll';
import {
  InsetsProvider,
  resetMeasuredWindowInsetsForTesting,
} from '../platform/insets';
import {mockPlatform} from '../../platform/src/testing/index';
import {defineChrome} from '../platform/chromeConfig';
import {useChromeScroll, type ChromeScroll} from '../platform/chromeScroll';
import {
  floatingActions,
  AppHeader,
  headerLayout,
  headerLeadingItems,
  type AppHeaderProps,
} from './AppHeader';
import {barTitlePlacement} from './internal/barSides';
import {BarButtonGroup} from '../BarButtonGroup/BarButtonGroup';
import {BarGroupLayoutContext} from '../internal/barGroupLayout';
import {APP_HEADER_CONTRACT} from './AppHeader.contract';
import {examples} from './AppHeader.examples';
import {
  BAR_ROW,
  HEADER_ROW_ROOM,
  LARGE_ROW,
  M3_BAR_ROW,
  M3_LARGE_ROW,
  SEARCH_ROW,
} from './AppHeader.styles';
import {
  M3_SEARCH_BAR_HEIGHT,
  SEARCH_BAR_HEIGHT,
  searchBarHeight,
} from '../SearchBar/SearchBar.styles';
import {ASTRYX_THEMES} from '../theme/generated/themes';
import {textStyle} from '../theme/typography';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {BarTitleCapsule} from '../BarTitleCapsule/BarTitleCapsule';

const noop = () => undefined;
/** The nearest host ancestor (the node itself excluded) that matches. */
/** A host's transforms as one record (`[{translateY: 4}]` → `{translateY: 4}`). */
function flattenedTransform(node: ReactTestInstance): Record<string, unknown> {
  const transform = (StyleSheet.flatten(node.props.style)?.transform ??
    []) as ReadonlyArray<Record<string, unknown>>;
  return Object.assign({}, ...transform);
}

function hostAncestor(
  node: ReactTestInstance,
  matches: (host: ReactTestInstance) => boolean,
): ReactTestInstance | undefined {
  for (let at = node.parent; at !== null; at = at.parent)
    if (typeof at.type === 'string' && matches(at)) return at;
  return undefined;
}
function Probe({onValue}: {onValue: (a: Astryx) => void}): null {
  onValue(useAstryx());
  return null;
}
const TRAILING: BarButtonItem[] = [
  {id: 'select', label: 'Select', icon: 'checkDouble', onClick: noop},
  {
    id: 'more',
    type: 'menu',
    label: 'More',
    icon: 'moreHorizontal',
    menu: [{label: 'Sort'}],
  },
];

const recordings: RecordingPlatform[] = [];
afterEach(() => {
  while (recordings.length > 0) recordings.pop()!.restore();
});

function renderHeader(
  props: Partial<AppHeaderProps> = {},
  views: RecordingChromeViews = {},
  textScale = 1,
) {
  recordings.push(createRecordingPlatform(views));
  const source = createChromeScroll();
  const onHeightChange = jest.fn();
  const onSearch = jest.fn();
  const tree = renderWithTheme(
    <AstryxCapabilitiesProvider isHapticsEnabled={false}>
      <InsetsProvider insets={{top: 59, right: 0, bottom: 34, left: 0}}>
        <ChromeScrollProvider source={source}>
          <AppHeader
            id="h"
            title="Library"
            trailing={TRAILING}
            search={{placeholder: 'Search files', onPress: onSearch}}
            onHeightChange={onHeightChange}
            {...props}
          />
        </ChromeScrollProvider>
      </InsetsProvider>
    </AstryxCapabilitiesProvider>,
    {textScale},
  );
  return {tree, source, onHeightChange, onSearch};
}

describe('AppHeader', () => {
  it('over a screen with no InsetsProvider above, the header starts at the measured window top: bar row + large-title row below the status bar (never under it; rc.4 read 0)', () => {
    resetMeasuredWindowInsetsForTesting();
    const platform = mockPlatform({safeArea: 'current'});
    try {
      const onHeightChange = jest.fn();
      renderWithTheme(
        <ChromeScrollProvider source={createChromeScroll()}>
          <AppHeader
            id="s"
            title="My App"
            variant="large"
            onHeightChange={onHeightChange}
          />
        </ChromeScrollProvider>,
      );
      // The scripted window: a 62 pt status bar (iPhone 17 Pro); the drawn header is its padding + the bar row + the
      // large-title row, so the large title starts at 62 + the bar row.
      const top = 62;
      const rows = headerLayout(Platform.OS === 'ios', 'large', false);
      expect(onHeightChange).toHaveBeenLastCalledWith(top + rows.rest);
      expect(rows.rest).toBe(rows.bar + rows.large);
    } finally {
      platform.restore();
      resetMeasuredWindowInsetsForTesting();
    }
  });

  it('renders every example and story under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('over a screen the bar clears the window’s side insets too (a vertical status bar or bar column), by padding; inline it does not', () => {
    const onHeightChange = jest.fn();
    const tree = renderWithTheme(
      <InsetsProvider insets={{top: 0, right: 84, bottom: 34, left: 0}}>
        <ChromeScrollProvider source={createChromeScroll()}>
          <AppHeader id="h" title="Library" onHeightChange={onHeightChange} />
        </ChromeScrollProvider>
      </InsetsProvider>,
    );
    const root = StyleSheet.flatten(findByTestID(tree.root, 'h').props.style);
    expect(root.paddingRight).toBe(84);
    expect(root.paddingLeft).toBe(0);
    // The side insets take no height: the bar is as tall as without them.
    expect(onHeightChange).toHaveBeenLastCalledWith(root.height);
    const inline = renderWithTheme(
      <InsetsProvider insets={{top: 0, right: 84, bottom: 34, left: 0}}>
        <ChromeScrollProvider source={createChromeScroll()}>
          <AppHeader id="i" title="Library" placement="inline" />
        </ChromeScrollProvider>
      </InsetsProvider>,
    );
    expect(
      StyleSheet.flatten(findByTestID(inline.root, 'i').props.style)
        .paddingRight ?? 0,
    ).toBe(0);
  });

  it('contract: title required; large, soft edge, over the screen by default', () => {
    expect(APP_HEADER_CONTRACT.core.title?.required).toBe(true);
    expect(APP_HEADER_CONTRACT.core.variant?.default).toBe('standard');
    expect(APP_HEADER_CONTRACT.core.titleDisplayMode?.default).toBe('inline');
    expect(APP_HEADER_CONTRACT.core.scrollEdge?.default).toBe('soft');
    expect(APP_HEADER_CONTRACT.core.placement?.default).toBe('screen');
  });

  it('layout: the bar, the large title and the search rows; the collapse travels the rows under the bar', () => {
    expect(headerLayout(true, 'large', true)).toEqual({
      bar: BAR_ROW,
      large: LARGE_ROW,
      search: SEARCH_ROW,
      rest: BAR_ROW + LARGE_ROW + SEARCH_ROW,
      travel: LARGE_ROW + SEARCH_ROW,
    });
    expect(headerLayout(true, 'inline', false)).toEqual({
      bar: BAR_ROW,
      large: 0,
      search: 0,
      rest: BAR_ROW,
      travel: 0,
    });
    expect(headerLayout(false, 'large', false)).toMatchObject({
      bar: M3_BAR_ROW,
      large: M3_LARGE_ROW,
    });
  });

  it('layout at large text sizes: the large title and search rows grow to their measured content (at least their base); the bar row keeps its height', () => {
    expect(
      headerLayout(true, 'large', true, {large: 120, search: 70.4}),
    ).toEqual({
      bar: BAR_ROW,
      large: 120,
      search: 71,
      rest: BAR_ROW + 120 + 71,
      travel: 120 + 71,
    });
    // Content under the base keeps the base (the default text size is unchanged).
    expect(headerLayout(true, 'large', true, {large: 30, search: 40})).toEqual(
      headerLayout(true, 'large', true),
    );
    expect(headerLayout(false, 'large', false, {large: 140})).toMatchObject({
      bar: M3_BAR_ROW,
      large: 140,
    });
    expect(headerLayout(true, 'inline', true, {large: 200})).toMatchObject({
      large: 0,
    });
    // Within a dp of the base is the base: the tallest themes' 44 dp heading 1 laid out a third of a dp over (44.33) + 8, or
    // its token 44.0014 (31 × 1.4194) + 8, stays 52; more than a dp over grows.
    expect(
      headerLayout(true, 'large', true, {
        large: 44.33 + HEADER_ROW_ROOM * 2,
        search: 44.0014 + HEADER_ROW_ROOM * 2,
      }),
    ).toMatchObject({large: 52, search: 52});
    expect(headerLayout(true, 'large', false, {large: 53}).large).toBe(52);
    expect(headerLayout(true, 'large', false, {large: 53.34}).large).toBe(54);
  });

  it('at AX5: the measured large title (and subtitle) grow the row (plus the row room), the large title may wrap to two lines, the bar title stays one; the reported height follows', () => {
    const {tree, onHeightChange} = renderHeader(
      {subtitle: '12 files'},
      {},
      53 / 17,
    );
    const title = findByTestID(tree.root, 'h-large-title');
    act(() =>
      title.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 360, height: 130}},
      }),
    );
    // The subtitle not measured yet: the row waits at its base.
    if (Platform.OS === 'ios')
      expect(
        onHeightChange.mock.calls[onHeightChange.mock.calls.length - 1]![0] -
          59 -
          BAR_ROW,
      ).toBeGreaterThanOrEqual(LARGE_ROW);
    act(() =>
      findByTestID(tree.root, 'h-large-subtitle').props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 360, height: 62}},
      }),
    );
    if (Platform.OS === 'ios') {
      const large = 130 + 62 + HEADER_ROW_ROOM * 2;
      // The search row holds the search bar grown with the text (SearchBar's own height) plus its room.
      let grownA: Astryx | undefined;
      renderWithTheme(<Probe onValue={value => (grownA = value)} />, {
        textScale: 53 / 17,
      });
      expect(onHeightChange).toHaveBeenLastCalledWith(
        59 +
          BAR_ROW +
          large +
          searchBarHeight(grownA!, true) +
          HEADER_ROW_ROOM * 2,
      );
      expect(
        StyleSheet.flatten(
          hostAncestor(
            title,
            host => StyleSheet.flatten(host.props.style)?.height !== undefined,
          )!.props.style,
        ),
      ).toMatchObject({height: large});
    }
    expect(title.props.numberOfLines).toBe(2);
    const barTitle = findByTestID(tree.root, 'h-title');
    expect(barTitle.props.numberOfLines).toBe(1);
  });

  it('every theme at the default size, with its real heading-1 line height: the large row stays 52 (iOS) / 88 (Android), the search row 52 (iOS); a subtitle may grow it', () => {
    for (const {name} of ASTRYX_THEMES) {
      for (const os of ['ios', 'android'] as const) {
        const restore =
          os === 'android'
            ? jest.replaceProperty(Platform, 'OS', 'android')
            : null;
        try {
          let a: Astryx | undefined;
          function Read(): null {
            a = useAstryx();
            return null;
          }
          const source = createChromeScroll();
          const onHeightChange = jest.fn();
          const tree = renderWithTheme(
            <AstryxCapabilitiesProvider isHapticsEnabled={false}>
              <InsetsProvider insets={{top: 59, right: 0, bottom: 34, left: 0}}>
                <ChromeScrollProvider source={source}>
                  <Read />
                  <AppHeader
                    id="h"
                    title="Library"
                    search={{placeholder: 'Search files', onPress: noop}}
                    onHeightChange={onHeightChange}
                  />
                </ChromeScrollProvider>
              </InsetsProvider>
            </AstryxCapabilitiesProvider>,
            {theme: name},
          );
          const titleLine = textStyle(a!, {heading: 1}).lineHeight as number;
          const searchHeight =
            os === 'ios' ? SEARCH_BAR_HEIGHT : M3_SEARCH_BAR_HEIGHT;
          // The laid-out line on a 3× screen: a third of a dp over its token at most.
          act(() =>
            findByTestID(tree.root, 'h-large-title').props.onLayout({
              nativeEvent: {
                layout: {
                  x: 0,
                  y: 0,
                  width: 360,
                  height: Math.ceil(titleLine * 3) / 3,
                },
              },
            }),
          );
          expect(searchHeight + HEADER_ROW_ROOM * 2).toBeLessThanOrEqual(
            os === 'ios'
              ? SEARCH_ROW
              : M3_SEARCH_BAR_HEIGHT + HEADER_ROW_ROOM * 2,
          );
          const bar = os === 'ios' ? BAR_ROW : M3_BAR_ROW;
          const large = os === 'ios' ? LARGE_ROW : M3_LARGE_ROW;
          // Android's 56 dp search bar overflowed the 52 dp row: its row grows to hold it (documented).
          const searchRow =
            os === 'ios'
              ? SEARCH_ROW
              : M3_SEARCH_BAR_HEIGHT + HEADER_ROW_ROOM * 2;
          expect([
            name,
            os,
            onHeightChange.mock.calls[onHeightChange.mock.calls.length - 1]![0],
          ]).toEqual([name, os, 59 + bar + large + searchRow]);
          // With a subtitle the iOS row grows to hold title + subtitle + its room (it overflowed 52 before).
          if (os === 'ios') {
            const subtitleLine = textStyle(a!, 'supporting')
              .lineHeight as number;
            expect(
              headerLayout(true, 'large', false, {
                large: titleLine + subtitleLine + HEADER_ROW_ROOM * 2,
              }).large,
            ).toBe(
              Math.max(
                LARGE_ROW,
                Math.ceil(titleLine + subtitleLine + HEADER_ROW_ROOM * 2),
              ),
            );
            expect(
              titleLine + subtitleLine + HEADER_ROW_ROOM * 2,
            ).toBeGreaterThan(LARGE_ROW);
          }
          act(() => tree.unmount());
        } finally {
          restore?.restore();
        }
      }
    }
  });

  it('iOS: the bar’s title (and a title menu’s trigger, and the bar subtitle) keeps its default size at every text size and shows the large content viewer; the large title still grows', () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});
    try {
      // React Native's Jest window reports a font scale of 2: the drawn size is the style's size times it.
      const {fontScale} = Dimensions.get('window');
      const at = (textScale: number, props: Partial<AppHeaderProps> = {}) => {
        const {tree} = renderHeader(
          {subtitle: '12 files', ...props},
          {},
          textScale,
        );
        return tree;
      };
      const base = at(1);
      const grown = at(53 / 17);
      const drawn = (tree: ReturnType<typeof at>, testID: string) =>
        (StyleSheet.flatten(findByTestID(tree.root, testID).props.style)
          .fontSize as number) * fontScale;
      const barTitle = findByTestID(grown.root, 'h-title');
      expect(drawn(grown, 'h-title')).toBeCloseTo(drawn(base, 'h-title'), 5);
      expect(barTitle.props).toMatchObject({
        accessibilityShowsLargeContentViewer: true,
        accessibilityLargeContentTitle: 'Library',
      });
      expect(barTitle.props.dynamicTypeRamp).toBeUndefined();
      // The large title still grows with the text.
      expect(drawn(grown, 'h-large-title')).toBeGreaterThan(
        drawn(base, 'h-large-title') * 2,
      );
      // A title menu: the bar's trigger words keep their size; the trigger shows the large content viewer.
      const menu = [{label: 'All files', onClick: noop}];
      const words = (tree: ReturnType<typeof at>) => {
        const trigger = findByTestID(tree.root, 'h-title');
        const text = trigger.findAll(
          node =>
            (node.type as unknown) === 'Text' &&
            node.props.children === 'Library',
        )[0]!;
        return {
          trigger,
          size:
            (StyleSheet.flatten(text.props.style).fontSize as number) *
            fontScale,
          ramp: text.props.dynamicTypeRamp,
        };
      };
      const menuBase = words(at(1, {titleMenu: menu}));
      const menuGrown = words(at(53 / 17, {titleMenu: menu}));
      expect(menuGrown.size).toBeCloseTo(menuBase.size, 5);
      expect(menuGrown.ramp).toBeUndefined();
      expect(
        menuGrown.trigger.findAll(
          node => node.props.accessibilityShowsLargeContentViewer === true,
        ).length,
      ).toBeGreaterThan(0);
    } finally {
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });

  it('iOS bar title placement (UINavigationBar\u2019s): untouched while it fits centred with the gap on both sides; else shifted off centre only as far as needed; narrowed only with no room; the items never move', () => {
    const at = (
      bar: number,
      title: number,
      leading: number,
      trailing: number,
    ) =>
      barTitlePlacement({bar, padding: 16, gap: 8, title, leading, trailing});
    // Fits centred (393 pt, a 40 pt title, search + two trailing = 148): the base layout.
    expect(at(393, 40, 0, 148)).toBeNull();
    // Library (60 pt): centred it would sit 2.5 pt from the circle; it moves 5.5 pt left, whole, keeping its gap.
    expect(at(393, 60, 0, 148)).toEqual({offset: -5.5});
    expect(at(393, 60, 44, 148)).toEqual({offset: -5.5});
    // iPhone SE width (375 pt) with a long title: narrowed to what is left, starting after the padding and the gap;
    // its end keeps the gap before the trailing items (16 + 0 + 8 + 179 + 8 + 148 + 16 = 375).
    expect(at(375, 300, 0, 148)).toEqual({offset: -74, maxWidth: 179});
    // Items alone wider than the bar: the title gets nothing (they overflowed before too).
    expect(at(200, 60, 44, 148)).toEqual({offset: -32, maxWidth: 0});
  });

  it("titleContent: custom content takes the bar title's place (not the words), is measured through a plain stand-in, and shifts and truncates like the words", () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});
    try {
      const {tree} = renderHeader({
        variant: 'inline',
        subtitle: 'online',
        titleContent: (
          <BarTitleCapsule id="cap" label="Ada Park" onClick={noop} />
        ),
      });
      const barTitle = findByTestID(tree.root, 'h-bar-title');
      // The capsule (one glass, its press) is in the bar's title position; the words and the subtitle are not drawn.
      const glassHosts = (root: ReactTestInstance) =>
        root.findAll(
          node =>
            typeof node.type === 'string' && node.props.testID === 'cap-glass',
        );
      expect(glassHosts(barTitle).length).toBeGreaterThan(0);
      expect(glassHosts(tree.root).length).toBe(glassHosts(barTitle).length);
      expect(queryByTestID(tree.root, 'h-title')).toBeNull();
      expect(
        barTitle.findAll(
          node =>
            typeof node.type === 'string' && node.props.children === 'online',
        ),
      ).toHaveLength(0);
      // The measuring copy holds the stand-in (no glass, no button), out of every screen reader's tree.
      const measure = findByTestID(tree.root, 'h-title-measure');
      expect(
        measure.findAll(node => node.props.accessibilityRole === 'button'),
      ).toHaveLength(0);
      expect(
        hostAncestor(
          measure,
          host => host.props.accessibilityElementsHidden === true,
        ),
      ).toBeDefined();
      // Placement from the measured content width, as the words': a wide capsule in a narrow bar is capped.
      const bar = tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          typeof node.props.onLayout === 'function' &&
          StyleSheet.flatten(node.props.style)?.height === BAR_ROW,
      )[0]!;
      const layout = (node: ReactTestInstance, width: number) =>
        act(() =>
          node.props.onLayout({
            nativeEvent: {layout: {x: 0, y: 0, width, height: 44}},
          }),
        );
      layout(findByTestID(tree.root, 'h-trailing'), 148);
      layout(bar, 375);
      layout(measure, 300);
      const style = StyleSheet.flatten(
        findByTestID(tree.root, 'h-bar-title').props.style,
      );
      expect(typeof style.maxWidth).toBe('number');
      expect(style.maxWidth as number).toBeLessThan(300);
    } finally {
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });

  it('iOS narrow bar: the title shifts (never the sides) once the bar, its own width and every group report (half-dp hysteresis); untouched while it fits centred; a BarButtonGroup inside a group never reports into the header', () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});
    try {
      const {tree} = renderHeader({
        leading: [
          {id: 'edit', label: 'Edit', icon: 'checkDouble', onClick: noop},
        ],
      });
      const sides = () =>
        tree.root.findAll(
          node =>
            typeof node.type === 'string' &&
            StyleSheet.flatten(node.props.style)?.flexBasis === 0,
        );
      const mins = () =>
        sides().map(side => StyleSheet.flatten(side.props.style).minWidth);
      const placed = () => {
        const style = StyleSheet.flatten(
          findByTestID(tree.root, 'h-bar-title').props.style,
        );
        return {left: style.start, maxWidth: style.maxWidth};
      };
      const bar = tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          typeof node.props.onLayout === 'function' &&
          StyleSheet.flatten(node.props.style)?.height === BAR_ROW,
      )[0]!;
      const layout = (node: ReactTestInstance, width: number) =>
        act(() =>
          node.props.onLayout({
            nativeEvent: {layout: {x: 0, y: 0, width, height: 44}},
          }),
        );
      expect(sides()).toHaveLength(2);
      layout(findByTestID(tree.root, 'h-trailing'), 96);
      layout(findByTestID(tree.root, 'h-leading'), 44);
      layout(bar, 393);
      // The title's own width not measured yet: nothing.
      expect(placed()).toEqual({left: undefined, maxWidth: undefined});
      // The measuring copy is out of every screen reader's tree.
      const measure = findByTestID(tree.root, 'h-title-measure');
      expect(
        hostAncestor(
          measure,
          host => host.props.accessibilityElementsHidden === true,
        )!.props,
      ).toMatchObject({
        accessibilityElementsHidden: true,
        importantForAccessibility: 'no-hide-descendants',
      });
      let a: Astryx | undefined;
      renderWithTheme(<Probe onValue={value => (a = value)} />);
      const gap = a!.tokens.space.s2;
      const pad = a!.tokens.space.s4;
      const trailing = 44 + gap + 96;
      // A short title fits centred: the base layout.
      layout(measure, 30);
      expect(placed()).toEqual({left: undefined, maxWidth: undefined});
      // Library: shifted off centre only as far as needed; the sides (and so every item) are untouched.
      layout(measure, 60);
      const expected = barTitlePlacement({
        bar: 393,
        padding: pad,
        gap,
        title: 60,
        leading: 44,
        trailing,
      })!;
      expect(placed()).toEqual({left: expected.offset, maxWidth: undefined});
      expect(mins()).toEqual([undefined, undefined]);
      // The shift is logical (`start`, never a physical `left`), so a right-to-left row moves it toward its leading side too.
      expect(
        StyleSheet.flatten(findByTestID(tree.root, 'h-bar-title').props.style)
          .left,
      ).toBeUndefined();
      // A subpixel change re-lays nothing.
      layout(findByTestID(tree.root, 'h-trailing'), 96.33);
      expect(placed()).toEqual({left: expected.offset, maxWidth: undefined});
      // Only the group's root reports (its content seeing null is BarButtonGroup.layoutContext.test.tsx).
      const handler = jest.fn();
      const group = renderWithTheme(
        <BarGroupLayoutContext.Provider value={handler}>
          <BarButtonGroup
            id="g"
            items={[{id: 'x', label: 'X', icon: 'checkDouble', onClick: noop}]}
          />
        </BarGroupLayoutContext.Provider>,
      );
      expect(findByTestID(group.root, 'g').props.onLayout).toBe(handler);
      // Only the group's root carries the handler: nothing inside it (its buttons, a nested group) reports.
      expect(
        group.root.findAll(
          node =>
            typeof node.type === 'string' && node.props.onLayout === handler,
        ),
      ).toHaveLength(1);
    } finally {
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });

  it('iOS right-to-left: the title\u2019s shift is the same logical offset (start), so it moves toward the leading side, away from the trailing items', () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});
    const rtl = jest
      .spyOn(I18nManager, 'getConstants')
      .mockReturnValue({...I18nManager.getConstants(), isRTL: true});
    try {
      const {tree} = renderHeader();
      let a: Astryx | undefined;
      renderWithTheme(<Probe onValue={value => (a = value)} />);
      const bar = tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          typeof node.props.onLayout === 'function' &&
          StyleSheet.flatten(node.props.style)?.height === BAR_ROW,
      )[0]!;
      const layout = (node: ReactTestInstance, width: number) =>
        act(() =>
          node.props.onLayout({
            nativeEvent: {layout: {x: 0, y: 0, width, height: 44}},
          }),
        );
      layout(findByTestID(tree.root, 'h-trailing'), 96);
      layout(bar, 393);
      layout(findByTestID(tree.root, 'h-title-measure'), 60);
      const style = StyleSheet.flatten(
        findByTestID(tree.root, 'h-bar-title').props.style,
      );
      const expected = barTitlePlacement({
        bar: 393,
        padding: a!.tokens.space.s4,
        gap: a!.tokens.space.s2,
        title: 60,
        leading: 0,
        trailing: 44 + a!.tokens.space.s2 + 96,
      })!;
      expect(style.start).toBe(expected.offset);
      expect(style.left).toBeUndefined();
      expect(style.right).toBeUndefined();
    } finally {
      rtl.mockRestore();
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });

  it('at the default text size the measured content fits the base rows: nothing changes; the large title is one line', () => {
    const {tree, onHeightChange} = renderHeader();
    act(() =>
      findByTestID(tree.root, 'h-large-title').props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 360, height: 34}},
      }),
    );
    expect(onHeightChange).toHaveBeenLastCalledWith(
      59 + BAR_ROW + LARGE_ROW + SEARCH_ROW,
    );
    expect(findByTestID(tree.root, 'h-large-title').props.numberOfLines).toBe(
      1,
    );
  });

  it('reports its resting height from the parent’s top (the safe area included)', () => {
    const {onHeightChange} = renderHeader();
    expect(onHeightChange).toHaveBeenLastCalledWith(
      59 + BAR_ROW + LARGE_ROW + SEARCH_ROW,
    );
  });

  it('at rest: the large title is the heading, the bar’s title and search circle are out of the tree; collapsed, the reverse', () => {
    const {tree, source, onSearch} = renderHeader();
    expect(
      findByTestID(tree.root, 'h-large-title').props.accessibilityRole,
    ).toBe('header');
    const circle = () => findByTestID(tree.root, 'h-bar-search');
    // The nearest ancestor that sets pointerEvents: the bar's circle slot.
    const slot = () => {
      let node = circle().parent;
      while (
        node &&
        !(
          typeof node.type === 'string' &&
          node.props.pointerEvents !== undefined
        )
      )
        node = node.parent;
      return node!;
    };
    expect(slot().props).toMatchObject({
      pointerEvents: 'none',
      accessibilityElementsHidden: true,
    });
    expect(findByTestID(tree.root, 'h-search-field').props.pointerEvents).toBe(
      'auto',
    );
    act(() => source.scrollY.setValue(LARGE_ROW + SEARCH_ROW));
    expect(findByTestID(tree.root, 'h-title').props.accessibilityRole).toBe(
      'header',
    );
    expect(findByTestID(tree.root, 'h-search-field').props.pointerEvents).toBe(
      'none',
    );
    expect(slot().props.pointerEvents).toBe('box-none');
    expect(circle().props).toMatchObject({
      accessibilityRole: Platform.OS === 'ios' ? 'search' : 'button',
      accessibilityLabel: 'Search files',
    });
    press(circle());
    expect(onSearch).toHaveBeenCalledTimes(1);
  });

  it("the bar circle's press is out of the accessibility tree (and not accessible) at rest, on the press itself; collapsed, it is the search control", () => {
    const {tree, source} = renderHeader();
    const press = () => findByTestID(tree.root, 'h-bar-search');
    expect(press().props).toMatchObject({
      accessible: false,
      accessibilityElementsHidden: true,
      importantForAccessibility: 'no-hide-descendants',
    });
    act(() => source.scrollY.setValue(LARGE_ROW + SEARCH_ROW));
    expect(press().props.accessible).not.toBe(false);
    expect(press().props.accessibilityElementsHidden).toBeUndefined();
  });

  it('collapsed, the search row stays below the bar and fades out (its circle never lies over the bar’s buttons), with or without trailing items', () => {
    for (const trailing of [TRAILING, []]) {
      const {tree, source} = renderHeader({trailing});
      const row = () => {
        let node = findByTestID(tree.root, 'h-search').parent;
        while (
          node &&
          !(
            typeof node.type === 'string' &&
            (
              StyleSheet.flatten(node.props.style) as
                {transform?: unknown} | undefined
            )?.transform !== undefined
          )
        )
          node = node.parent;
        return node!;
      };
      act(() => source.scrollY.setValue(LARGE_ROW + SEARCH_ROW));
      const style = StyleSheet.flatten(row().props.style) as {
        opacity: number;
        transform: Array<{translateY: number}>;
      };
      // Risen only by the large title's row: it stops under the bar (the bar row is above it, not under it).
      expect(style.transform[0]!.translateY).toBe(-LARGE_ROW);
      expect(style.opacity).toBe(0);
      expect(row().props.pointerEvents).toBe('none');
      expect(row().props.accessibilityElementsHidden).toBe(true);
    }
  });

  it('hidesWhenScrolling false: the row rises with the large title, then stays below the bar as a field (no fade, no circle); the travel is the large title alone', () => {
    expect(headerLayout(true, 'large', true, {}, false)).toEqual({
      bar: BAR_ROW,
      large: LARGE_ROW,
      search: SEARCH_ROW,
      rest: BAR_ROW + LARGE_ROW + SEARCH_ROW,
      travel: LARGE_ROW,
    });
    const {tree, source, onHeightChange} = renderHeader({
      search: {
        placeholder: 'Search messages',
        value: '',
        onChange: noop,
        hidesWhenScrolling: false,
      },
    });
    // No bar circle: nothing materializes, and the narrow-title placement does not count one.
    expect(queryByTestID(tree.root, 'h-bar-search')).toBeNull();
    expect(onHeightChange).toHaveBeenLastCalledWith(
      59 + BAR_ROW + LARGE_ROW + SEARCH_ROW,
    );
    const row = () => {
      let node = findByTestID(tree.root, 'h-search').parent;
      while (
        node &&
        !(
          typeof node.type === 'string' &&
          (
            StyleSheet.flatten(node.props.style) as
              {transform?: unknown} | undefined
          )?.transform !== undefined
        )
      )
        node = node.parent;
      return node!;
    };
    act(() => source.scrollY.setValue(LARGE_ROW + SEARCH_ROW + 200));
    const style = StyleSheet.flatten(row().props.style) as {
      opacity: number;
      transform: Array<{translateY: number}>;
    };
    expect(style.transform[0]!.translateY).toBe(-LARGE_ROW);
    expect(style.opacity).toBe(1);
    expect(row().props.pointerEvents).toBe('box-none');
    expect(row().props.accessibilityElementsHidden).toBeUndefined();
    expect(findByTestID(tree.root, 'h-search-field').props.editable).toBe(true);
  });

  it("hidesWhenScrolling false under Reduce Motion: the row's rise swaps at its midpoint instead of moving (as the collapse does)", async () => {
    fakeAccessibilityInfo.set('reduceMotion', true);
    const {tree, source} = renderHeader({
      search: {
        placeholder: 'Search messages',
        value: '',
        onChange: noop,
        hidesWhenScrolling: false,
      },
    });
    // The setting is read asynchronously by the provider.
    await act(async () => {
      await Promise.resolve();
    });
    const row = () => {
      let node = findByTestID(tree.root, 'h-search').parent;
      while (
        node &&
        !(
          typeof node.type === 'string' &&
          (
            StyleSheet.flatten(node.props.style) as
              {transform?: unknown} | undefined
          )?.transform !== undefined
        )
      )
        node = node.parent;
      return node!;
    };
    const shift = () =>
      (
        StyleSheet.flatten(row().props.style) as {
          transform: Array<{translateY: number}>;
        }
      ).transform[0]!.translateY;
    act(() => source.scrollY.setValue(LARGE_ROW * 0.25));
    expect(shift()).toBe(0);
    act(() => source.scrollY.setValue(LARGE_ROW * 0.75));
    expect(shift()).toBe(-LARGE_ROW);
  });

  it('a field search passes autoCapitalize, cancelLabel and hasAutoFocus to its SearchBar; its Cancel clears the query, then cancels', async () => {
    const onChange = jest.fn();
    const onCancel = jest.fn();
    const {tree} = renderHeader({
      search: {
        placeholder: 'Search',
        value: 'q',
        onChange,
        onCancel,
        autoCapitalize: 'words',
        cancelLabel: 'Done',
        hasAutoFocus: true,
      },
    });
    // The auto focus lands here (React Native's TextInput mock shares one focus mock): it focuses once, and leaves none
    // pending for later tests.
    const focus = jest
      .spyOn(
        tree.root.findAll(
          node =>
            node.props.testID === 'h-search-field' &&
            typeof node.props.onChangeText === 'function',
        )[0]!.instance as {focus: () => void},
        'focus',
      )
      .mockImplementation(() => undefined);
    focus.mockClear();
    await act(async () => {});
    expect(focus).toHaveBeenCalledTimes(1);
    focus.mockClear();
    const field = findByTestID(tree.root, 'h-search-field');
    expect(field.props.autoCapitalize).toBe('words');
    act(() => field.props.onFocus({nativeEvent: {}}));
    const cancel = findByTestID(tree.root, 'h-search-cancel');
    expect(cancel.props.accessibilityLabel).toBe('Done');
    press(cancel);
    expect(onChange).toHaveBeenCalledWith('');
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("obscuresBackground: while the field is edited a dim lies under the row; a tap or the screen reader's escape ends the search as Cancel; off by default", () => {
    const onCancel = jest.fn();
    const onChange = jest.fn();
    const {tree} = renderHeader({
      search: {
        placeholder: 'Search',
        value: '',
        onChange,
        onCancel,
        obscuresBackground: true,
      },
    });
    const field = () => findByTestID(tree.root, 'h-search-field');
    expect(queryByTestID(tree.root, 'h-search-scrim')).toBeNull();
    act(() => field().props.onFocus({nativeEvent: {}}));
    const scrim = findByTestID(tree.root, 'h-search-scrim');
    expect((StyleSheet.flatten(scrim.props.style) as {top: number}).top).toBe(
      59 + BAR_ROW + LARGE_ROW + SEARCH_ROW,
    );
    expect(scrim.props.importantForAccessibility).toBe('no');
    press(scrim);
    // Empty already: no query to clear; the cancel.
    expect(onChange).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(queryByTestID(tree.root, 'h-search-scrim')).toBeNull();
    act(() => field().props.onFocus({nativeEvent: {}}));
    const escapes = () =>
      tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          typeof node.props.onAccessibilityEscape === 'function',
      );
    expect(escapes()).toHaveLength(1);
    act(() => escapes()[0]!.props.onAccessibilityEscape());
    expect(onCancel).toHaveBeenCalledTimes(2);
    expect(queryByTestID(tree.root, 'h-search-scrim')).toBeNull();
    expect(escapes()).toHaveLength(0);
    const plain = renderHeader({
      search: {placeholder: 'Search', value: 'q', onChange: noop},
    });
    act(() =>
      findByTestID(plain.tree.root, 'h-search-field').props.onFocus({
        nativeEvent: {},
      }),
    );
    expect(queryByTestID(plain.tree.root, 'h-search-scrim')).toBeNull();
  });

  it('obscuresBackground dims only while the field is empty: once there is text the results under it take taps (iOS)', () => {
    const source = createChromeScroll();
    const onCancel = jest.fn();
    function Controlled(): React.JSX.Element {
      const [value, setValue] = React.useState('');
      return (
        <AstryxCapabilitiesProvider isHapticsEnabled={false}>
          <InsetsProvider insets={{top: 59, right: 0, bottom: 34, left: 0}}>
            <ChromeScrollProvider source={source}>
              <AppHeader
                id="h"
                title="Menu"
                search={{
                  placeholder: 'Search the menu',
                  value,
                  onChange: setValue,
                  onCancel,
                  obscuresBackground: true,
                }}
              />
            </ChromeScrollProvider>
          </InsetsProvider>
        </AstryxCapabilitiesProvider>
      );
    }
    recordings.push(createRecordingPlatform({}));
    const tree = renderWithTheme(<Controlled />);
    const input = () =>
      tree.root.findAll(
        node =>
          node.props.testID === 'h-search-field' &&
          typeof node.props.onChangeText === 'function',
      )[0]!;
    act(() =>
      findByTestID(tree.root, 'h-search-field').props.onFocus({
        nativeEvent: {},
      }),
    );
    expect(queryByTestID(tree.root, 'h-search-scrim')).not.toBeNull();
    act(() => input().props.onChangeText('cold'));
    // Results are showing: nothing lies over them, so the first tap on a row reaches it.
    expect(queryByTestID(tree.root, 'h-search-scrim')).toBeNull();
    expect(onCancel).not.toHaveBeenCalled();
    act(() => input().props.onChangeText(''));
    expect(queryByTestID(tree.root, 'h-search-scrim')).not.toBeNull();
  });

  it('a field search: the collapsed circle scrolls back to the top and focuses the field', () => {
    const {tree, source} = renderHeader({
      search: {placeholder: 'Search messages', value: '', onChange: noop},
    });
    const list = {scrollToOffset: jest.fn()};
    source.scrollProps.ref(list);
    // The field's TextInput is the one the header focuses.
    const input = tree.root.findAll(
      node =>
        node.props.testID === 'h-search-field' &&
        typeof node.props.onChangeText === 'function',
    )[0]!;
    expect(input).toBeDefined();
    act(() => source.scrollY.setValue(LARGE_ROW + SEARCH_ROW));
    const scrollToTop = jest.spyOn(source, 'scrollToTop');
    const field = input.instance as {focus: () => void} | null;
    expect(field).not.toBeNull();
    const focus = jest
      .spyOn(field!, 'focus')
      .mockImplementation(() => undefined);
    press(findByTestID(tree.root, 'h-bar-search'));
    expect(scrollToTop).toHaveBeenCalled();
    expect(list.scrollToOffset).toHaveBeenCalledWith(
      expect.objectContaining({offset: 0}),
    );
    // The focus follows the scroll back (a timer; the field's ref is the SearchBar's TextInput).
    expect(focus).not.toHaveBeenCalled();
    act(() => jest.runOnlyPendingTimers());
    expect(focus).toHaveBeenCalledTimes(1);
  });

  it('a field search with no scroll view known to the source warns once in development', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    const {tree, source} = renderHeader({
      search: {placeholder: 'Search messages', value: '', onChange: noop},
    });
    act(() => source.scrollY.setValue(LARGE_ROW + SEARCH_ROW));
    press(findByTestID(tree.root, 'h-bar-search'));
    expect(
      warn.mock.calls.some(call =>
        String(call[0]).includes('could not scroll back'),
      ),
    ).toBe(true);
    warn.mockRestore();
  });

  it('a search with neither a starter nor a field warns once in development', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    renderHeader({search: {placeholder: 'Search files'}});
    expect(
      warn.mock.calls.some(call =>
        String(call[0]).includes('AppHeader `search` has neither'),
      ),
    ).toBe(true);
    warn.mockRestore();
  });

  it('floating items keep staysWhenCollapsed and the capsule count look', () => {
    const [settings] = floatingActions(
      [
        {
          id: 'settings',
          label: 'Settings',
          icon: 'settings',
          onClick: noop,
          staysWhenCollapsed: false,
          badge: 2,
          badgeLook: 'capsule',
          badgePlacement: 'outside',
        },
      ],
      'bar',
    );
    expect(settings).toMatchObject({
      key: 'settings',
      staysWhenCollapsed: false,
      badgeLook: 'capsule',
      badgePlacement: 'outside',
    });
  });

  it('the bar holds the leading and trailing BarButtonGroups', () => {
    const {tree} = renderHeader({
      leading: [
        {id: 'back', label: 'Back', icon: 'chevronLeft', onClick: noop},
      ],
    });
    expect(
      findByTestID(tree.root, 'h-leading').findAll(
        node => node.props.testID === 'back' && typeof node.type === 'string',
      ),
    ).toHaveLength(1);
    expect(
      findByTestID(tree.root, 'h-trailing').findAll(
        node => node.props.testID === 'select' && typeof node.type === 'string',
      ),
    ).toHaveLength(1);
  });

  itWithScrollEdgeView(
    'iOS 26 scroll edge: the platform’s scroll-edge view at the top with the screen scroll view’s nativeID (soft, hard), also where glass does not draw; none: no edge',
    () => {
      const version = jest
        .spyOn(Platform, 'Version', 'get')
        .mockReturnValue('26.0' as never);
      try {
        const {tree, source} = renderHeader({}, {scrollEdgeView: true});
        expect(scrollEdgeViews(tree.root)[0]!.props).toMatchObject({
          edge: 'top',
          effect: 'soft',
          scrollViewNativeID: source.nativeID,
        });
        expect(
          scrollEdgeViews(
            renderHeader({scrollEdge: 'hard'}, {scrollEdgeView: true}).tree
              .root,
          )[0]!.props.effect,
        ).toBe('hard');
        expect(
          scrollEdgeViews(
            renderHeader({scrollEdge: 'none'}, {scrollEdgeView: true}).tree
              .root,
          ),
        ).toHaveLength(0);
      } finally {
        version.mockRestore();
      }
    },
  );

  it('iOS scroll edge without the platform’s scroll-edge view: the header in a plain View over the drawn band', () => {
    const {tree} = renderHeader();
    expect(scrollEdgeViews(tree.root)).toHaveLength(0);
    expect(findByTestID(tree.root, 'h-search')).toBeDefined();
  });

  itWithGlassView(
    'with the platform’s glass view the search capsule is one glass reshaping into a circle by the scroll (morph progress)',
    () => {
      const {tree} = renderHeader({}, {glassView: true});
      const host = findByTestID(tree.root, 'h-search');
      act(() =>
        host.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 360, height: 44}},
        }),
      );
      const glass = glassViews(tree.root).find(
        node => node.props.testID === 'h-search-glass',
      )!;
      expect(glass.props.morphFrom).toBeDefined();
      expect(glass.props.morphTo).toBeDefined();
      // The scroll's progress, through the GlassView's Animated wrapper (0 at rest).
      expect(glass.props.progress).toBe(0);
      // The bar's circle materializes only once collapsed (UIKit's materialize).
      expect(
        glassViews(tree.root).find(
          node => node.props.testID === 'h-bar-search-glass',
        )!.props.materialized,
      ).toBe(false);
    },
  );

  itWithGlassView(
    "with the platform's glass view the bar circle's glyph is not drawn at rest; it shows once the row has collapsed into the circle",
    () => {
      const {tree, source} = renderHeader({}, {glassView: true});
      const glyph = () =>
        StyleSheet.flatten(
          findByTestID(tree.root, 'h-bar-search-glyph').props.style,
        ) as {opacity?: number} | undefined;
      expect(glyph()?.opacity).toBe(0);
      act(() => source.scrollY.setValue(LARGE_ROW + SEARCH_ROW));
      expect(
        glassViews(tree.root).find(
          node => node.props.testID === 'h-bar-search-glass',
        )!.props.materialized,
      ).toBe(true);
      expect(glyph()?.opacity).toBeUndefined();
    },
  );

  it('floating: FloatingHeader with the bar items as its top row and the controls as its controls row', () => {
    expect(
      floatingActions(
        [
          ...TRAILING,
          {id: 'gap', type: 'spacer'},
          {id: 'words', label: 'Edit', onClick: noop},
          {
            id: 'gone',
            label: 'Gone',
            icon: 'trash',
            onClick: noop,
            hidden: true,
          },
        ],
        'bar',
      ).map(action => [
        action.key,
        action.rest,
        'menuItems' in action && action.menuItems !== undefined,
      ]),
    ).toEqual([
      ['select', 'bar', false],
      ['more', 'bar', true],
    ]);
    const {tree} = renderHeader({
      variant: 'floating',
      controls: [
        {id: 'filter', label: 'Filter', icon: 'funnel', onClick: noop},
      ],
    });
    // Each item's own id is its test id (an app's own: `library-filter`).
    expect(findByTestID(tree.root, 'select')).toBeDefined();
    expect(findByTestID(tree.root, 'filter')).toBeDefined();
    expect(queryByTestID(tree.root, 'h-action-select')).toBeNull();
    expect(queryByTestID(tree.root, 'h-large-title')).toBeNull();
  });

  it('a screen re-rendering with new arrays, objects and elements of the same content leaves the header alone; changed content re-renders it (both variants)', () => {
    for (const variant of ['floating', 'large'] as const) {
      recordings.push(createRecordingPlatform({}));
      let renders = 0;
      function Mark(): React.JSX.Element | null {
        renders += 1;
        return null;
      }
      let setRev: ((rev: number) => void) | undefined;
      let setTitle: ((title: string) => void) | undefined;
      function Screen(): React.JSX.Element {
        const [, rev] = React.useState(0);
        const [title, titled] = React.useState('Library');
        setRev = rev;
        setTitle = titled;
        // What a store update hands the header: every array, object and element built afresh, the same content.
        const controls: BarButtonItem[] = [
          {id: 'filter', label: 'Filter', icon: 'funnel', onClick: noop},
        ];
        const trailing: BarButtonItem[] = [
          {id: 'settings', label: 'Settings', icon: 'settings', onClick: noop},
        ];
        return (
          <AppHeader
            id="h"
            variant={variant}
            title={title}
            trailing={trailing}
            search={{placeholder: 'Search files', onPress: noop}}
            {...(variant === 'floating'
              ? {controls, mark: <Mark />}
              : {titleContent: <Mark />})}
          />
        );
      }
      const tree = renderWithTheme(
        <AstryxCapabilitiesProvider isHapticsEnabled={false}>
          <InsetsProvider insets={{top: 59, right: 0, bottom: 34, left: 0}}>
            <ChromeScrollProvider source={createChromeScroll()}>
              <Screen />
            </ChromeScrollProvider>
          </InsetsProvider>
        </AstryxCapabilitiesProvider>,
      );
      const first = renders;
      expect(first).toBeGreaterThan(0);
      act(() => setRev!(1));
      act(() => setRev!(2));
      expect(renders).toBe(first);
      act(() => setTitle!('Places'));
      expect(renders).toBeGreaterThan(first);
      expect(
        tree.root.findAll(
          node =>
            typeof node.type === 'string' && node.props.children === 'Places',
        ).length,
      ).toBeGreaterThan(0);
      act(() => tree.unmount());
    }
  });

  it('floating items forward their id, glyph id and badge id; the search takes a spoken name apart from its placeholder', () => {
    const [filter] = floatingActions(
      [
        {
          id: 'library-filter',
          label: 'Filter',
          icon: 'funnel',
          onClick: noop,
          badge: 2,
          badgeLook: 'capsule',
          glyphId: 'glyph-funnel',
          badgeId: 'filter-count',
        },
      ],
      'controls',
    );
    expect(filter).toMatchObject({
      key: 'library-filter',
      id: 'library-filter',
      glyphId: 'glyph-funnel',
      badgeId: 'filter-count',
    });
    const {tree, source} = renderHeader({
      variant: 'floating',
      search: {
        placeholder: 'Search',
        accessibilityLabel: 'Search artifacts',
        onPress: noop,
      },
      controls: [
        {
          id: 'library-filter',
          label: 'Filter',
          icon: 'funnel',
          onClick: noop,
          badge: 2,
          badgeLook: 'capsule',
          glyphId: 'glyph-funnel',
          badgeId: 'filter-count',
        },
      ],
    });
    expect(
      findByTestID(tree.root, 'library-filter').props.accessibilityLabel,
    ).toBe('Filter');
    expect(findByTestID(tree.root, 'glyph-funnel')).toBeDefined();
    expect(findByTestID(tree.root, 'filter-count')).toBeDefined();
    expect(findByTestID(tree.root, 'h-search').props.accessibilityLabel).toBe(
      'Search artifacts',
    );
    act(() => source.scrollY.setValue(1000));
    expect(
      findByTestID(tree.root, 'h-search-button').props.accessibilityLabel,
    ).toBe('Search artifacts');
  });

  it('the bar variants\u2019 search takes a spoken name apart from its placeholder (the row\u2019s field and the bar\u2019s circle)', () => {
    const {tree, source} = renderHeader({
      search: {
        placeholder: 'Search',
        accessibilityLabel: 'Search artifacts',
        onPress: noop,
      },
    });
    expect(
      findByTestID(tree.root, 'h-search-field').props.accessibilityLabel,
    ).toBe('Search artifacts');
    const reachableWith = (words: string) =>
      tree.root.findAll(node => {
        if (
          typeof node.type !== 'string' ||
          (node.props.accessibilityLabel !== words &&
            node.props.children !== words)
        )
          return false;
        for (let at: ReactTestInstance | null = node; at; at = at.parent)
          if (
            at.props.accessibilityElementsHidden === true ||
            at.props.importantForAccessibility === 'no-hide-descendants'
          )
            return false;
        return true;
      });
    expect(reachableWith('Search')).toHaveLength(0);
    expect(
      reachableWith('Search artifacts').map(node => node.props.testID),
    ).toEqual(['h-search-field']);
    act(() => source.scrollY.setValue(LARGE_ROW + SEARCH_ROW));
    expect(
      findByTestID(tree.root, 'h-bar-search').props.accessibilityLabel,
    ).toBe('Search artifacts');
    // The bar's circle keeps its size at every text size: the Large Content Viewer shows its words (iOS).
    expect(findByTestID(tree.root, 'h-bar-search').props).toMatchObject({
      accessibilityShowsLargeContentViewer: true,
      accessibilityLargeContentTitle: 'Search artifacts',
    });
  });

  it('Android: the collapsed container ends under the bar and the pinned search row (no band of the expanded height), and every collapse frame shows a title', () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    try {
      recordings.push(createRecordingPlatform({}));
      const source = createChromeScroll();
      const element = () => (
        <AstryxCapabilitiesProvider isHapticsEnabled={false}>
          <InsetsProvider insets={{top: 59, right: 0, bottom: 34, left: 0}}>
            <ChromeScrollProvider source={source}>
              <AppHeader
                id="h"
                title="Library"
                trailing={TRAILING}
                search={{
                  placeholder: 'Search files',
                  value: '',
                  onChange: noop,
                  hidesWhenScrolling: false,
                }}
              />
            </ChromeScrollProvider>
          </InsetsProvider>
        </AstryxCapabilitiesProvider>
      );
      const tree = renderWithTheme(element());
      // A render reads the animated values as they are now.
      const at = (offset: number) => {
        act(() => source.scrollY.setValue(offset));
        act(() => tree.update(themedElement(element())));
      };
      const shift = () =>
        (flattenedTransform(findByTestID(tree.root, 'h-m3-container'))
          .translateY as number | undefined) ?? 0;
      at(0);
      expect(shift()).toBe(0);
      // The expanded row clips at the bar's lower edge (its title scrolls under the bar).
      expect(
        StyleSheet.flatten(findByTestID(tree.root, 'h-large-clip').props.style),
      ).toMatchObject({overflow: 'hidden', height: M3_LARGE_ROW});
      at(M3_LARGE_ROW * 3);
      // The search stays (hidesWhenScrolling false): the container's lower edge rises by the large row only.
      expect(shift()).toBe(-M3_LARGE_ROW);
      for (const fraction of [0.3, 0.5, 0.6, 0.65, 0.7, 0.8, 0.9]) {
        at(M3_LARGE_ROW * fraction);
        const large = StyleSheet.flatten(
          hostAncestor(
            findByTestID(tree.root, 'h-large-title'),
            host => StyleSheet.flatten(host.props.style)?.opacity !== undefined,
          )!.props.style,
        ).opacity as number;
        const bar = StyleSheet.flatten(
          findByTestID(tree.root, 'h-bar-title').props.style,
        ).opacity as number;
        expect([fraction, Math.max(large, bar) >= 0.5]).toEqual([
          fraction,
          true,
        ]);
        if (fraction >= 0.6) expect([fraction, bar]).toEqual([fraction, 1]);
      }
    } finally {
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });

  it('Android: Material 3’s bar (no scroll edge view), the large row collapsing', () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    try {
      const {tree, onHeightChange} = renderHeader(
        {search: undefined as never},
        {scrollEdgeView: true},
      );
      expect(scrollEdgeViews(tree.root)).toHaveLength(0);
      expect(onHeightChange).toHaveBeenLastCalledWith(
        59 + M3_BAR_ROW + M3_LARGE_ROW,
      );
    } finally {
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });
});

describe('AppHeader.ForNavigation (a stack navigator’s header render prop; no navigation import)', () => {
  const chrome = defineChrome({
    render: 'drawn',
    header: {variant: 'inline', scrollEdge: 'none'},
  });

  it('Back when the screen sits above another (its title, said as Back), then the chrome’s and the screen’s items', () => {
    const goBack = jest.fn();
    const items = headerLeadingItems({title: 'Library'}, goBack, 'Back', [
      {id: 'side', label: 'Sidebar', icon: 'menu', onClick: noop},
    ]);
    expect(items.map(item => item.id)).toEqual(['back', 'side']);
    expect(items[0]).toMatchObject({
      icon: 'chevronLeft',
      label: 'Library',
      accessibilityLabel: 'Back',
    });
    expect(headerLeadingItems(undefined, goBack, 'Back', [])).toEqual([]);
  });

  it('Android: Back is Material 3’s arrow (arrow_back), iOS keeps the chevron', () => {
    const restore = jest.replaceProperty(Platform, 'OS', 'android');
    try {
      expect(
        headerLeadingItems({title: 'Library'}, noop, 'Back', [])[0],
      ).toMatchObject({
        icon: 'arrowLeft',
        label: 'Library',
        accessibilityLabel: 'Back',
      });
    } finally {
      restore.restore();
    }
    expect(
      headerLeadingItems({title: 'Library'}, noop, 'Back', [])[0],
    ).toMatchObject({icon: 'chevronLeft'});
  });

  it('the chrome’s search starts through onSearch (a screen’s own astryxHeader.search wins)', () => {
    const onSearch = jest.fn();
    const withSearch = defineChrome({
      render: 'drawn',
      header: {variant: 'large', search: {placeholder: 'Search files'}},
    });
    const tree = renderWithTheme(
      <InsetsProvider insets={{top: 59, right: 0, bottom: 34, left: 0}}>
        <ChromeScrollProvider>
          <AppHeader.ForNavigation
            id="h"
            navigation={{goBack: noop}}
            route={{key: 'list-1', name: 'List'}}
            options={{title: 'Library'}}
            chrome={withSearch}
            onSearch={onSearch}
          />
        </ChromeScrollProvider>
      </InsetsProvider>,
    );
    press(findByTestID(tree.root, 'h-search-field'));
    expect(onSearch).toHaveBeenCalledTimes(1);
    const own = jest.fn();
    const screen = renderWithTheme(
      <InsetsProvider insets={{top: 59, right: 0, bottom: 34, left: 0}}>
        <AppHeader.ForNavigation
          id="g"
          navigation={{goBack: noop}}
          route={{key: 'list-2', name: 'List'}}
          options={{
            title: 'Library',
            astryxHeader: {search: {placeholder: 'Find', onPress: own}},
          }}
          chrome={withSearch}
          onSearch={onSearch}
        />
      </InsetsProvider>,
    );
    press(findByTestID(screen.root, 'g-search-field'));
    expect(own).toHaveBeenCalledTimes(1);
    expect(onSearch).toHaveBeenCalledTimes(1);
  });

  it('the chrome’s search keeps its spoken name when the placeholder is shortened (an app at AX3+: "Search" shown, "Search artifacts" said), in the floating and large variants, at AX3', () => {
    for (const variant of ['floating', 'large'] as const) {
      const named = defineChrome({
        render: 'drawn',
        header: {
          variant,
          search: {
            placeholder: 'Search',
            accessibilityLabel: 'Search artifacts',
          },
        },
      });
      const tree = renderWithTheme(
        <InsetsProvider insets={{top: 59, right: 0, bottom: 34, left: 0}}>
          <ChromeScrollProvider>
            <AppHeader.ForNavigation
              id="n"
              navigation={{goBack: noop}}
              route={{key: `n-${variant}`, name: 'Artifacts'}}
              options={{title: 'Artifacts'}}
              chrome={named}
              onSearch={noop}
            />
          </ChromeScrollProvider>
        </InsetsProvider>,
        // AX3 (body 40 pt over 17), where an app shortens its placeholder.
        {textScale: 40 / 17},
      );
      const names = tree.root
        .findAll(
          node =>
            typeof node.type === 'string' &&
            node.props.accessibilityRole === 'search',
        )
        .map(node => node.props.accessibilityLabel);
      expect([
        variant,
        names.length > 0,
        names.every(name => name === 'Search artifacts'),
      ]).toEqual([variant, true, true]);
    }
    // AppHeader itself forwards it on every variant (floating: to FloatingHeader's starter and circle).
    const {tree} = renderHeader(
      {
        variant: 'floating',
        search: {
          placeholder: 'Search',
          accessibilityLabel: 'Search artifacts',
          onPress: noop,
        },
      },
      {},
      40 / 17,
    );
    expect(findByTestID(tree.root, 'h-search').props.accessibilityLabel).toBe(
      'Search artifacts',
    );
  });

  it('draws the AppHeader for the route (title from the options, the screen’s own items), Back goes back, and shares the route’s scroll source', () => {
    const goBack = jest.fn();
    let screen: ChromeScroll | undefined;
    function Screen() {
      screen = useChromeScroll({key: 'detail-1'});
      return null;
    }
    const tree = renderWithTheme(
      <InsetsProvider insets={{top: 59, right: 0, bottom: 34, left: 0}}>
        <Screen />
        <AppHeader.ForNavigation
          id="h"
          navigation={{goBack}}
          route={{key: 'detail-1', name: 'Detail'}}
          options={{
            title: 'Q3 Planning',
            astryxHeader: {
              trailing: [
                {id: 'share', label: 'Share', icon: 'share', onClick: noop},
              ],
            },
          }}
          back={{title: 'Library'}}
          chrome={chrome}
        />
      </InsetsProvider>,
    );
    expect(findByTestID(tree.root, 'h-title').props.children).toBe(
      'Q3 Planning',
    );
    press(findByTestID(tree.root, 'back'));
    expect(goBack).toHaveBeenCalledTimes(1);
    expect(findByTestID(tree.root, 'share')).toBeDefined();
    expect(screen?.key).toBe('detail-1');
  });
});
