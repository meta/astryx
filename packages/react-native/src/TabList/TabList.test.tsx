// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TabList. These tests check what the view tree sets (roles, states, styles, callbacks, the indicator geometry it is
 * given), not what VoiceOver or TalkBack read or what a device lays out.
 */
import React from 'react';
import {I18nManager, ScrollView, StyleSheet} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {TAB_INDICATOR_HEIGHT} from './TabList.styles';
import {capsuleGeometry, middleSpansCaps} from '../../test/capsule';
import {InternationalizationProvider} from '../i18n/InternationalizationProvider';
import {selectingPlatform} from '../../test/platform';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {
  findAllByRole,
  findByTestID,
  press,
  queryByTestID,
} from '../../test/tree';
import {Icon} from '../Icon/Icon';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {VStack} from '../VStack/VStack';
import {Tab} from './Tab';
import {TabList, type TabListProps, collapseTabs} from './TabList';
import {TAB_LIST_CONTRACT} from './TabList.contract';
import {examples} from './TabList.examples';

// The test renderer has no native animation driver: the slide runs on JavaScript here (nativeAnimations.test.tsx checks
// the library asks for the native driver).
jest.mock('../internal/nativeDriver', () => ({USE_NATIVE_DRIVER: false}));

const light = neutralTheme.light;
const mounted: ReactTestRenderer[] = [];
const track = (tree: ReactTestRenderer) => {
  mounted.push(tree);
  return tree;
};
const mount = (node: React.ReactElement) => track(renderWithTheme(node));
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
});

function list(props: Partial<TabListProps> = {}, tabs: React.ReactNode = null) {
  return (
    <TabList id="list" value="one" onChange={jest.fn()} {...props}>
      {tabs ?? (
        <>
          <Tab id="one" value="one" label="One" />
          <Tab id="two" value="two" label="Two" />
        </>
      )}
    </TabList>
  );
}
function layout(node: ReactTestInstance, x: number, width: number): void {
  act(() => {
    (node.props.onLayout as (event: unknown) => void)({
      nativeEvent: {layout: {x, y: 0, width, height: 44}},
    });
  });
}

describe('TabList', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults (md, hug, no divider, not full bleed, overflow auto); role and xstyle web-only', () => {
    const core = TAB_LIST_CONTRACT.core;
    expect([
      core.size?.default,
      core.layout?.default,
      core.hasDivider?.default,
      core.isFullBleed?.default,
      core.overflow?.default,
    ]).toEqual(['md', 'hug', false, false, 'auto']);
    expect(core.overflow?.values).toEqual([
      'auto',
      'scroll',
      'visible',
      'menu',
    ]);
    expect(TAB_LIST_CONTRACT.webOnly).toEqual(['role', 'xstyle']);
  });

  it('role tablist holding tabs with their selected state; onChange reports a press', () => {
    const onChange = jest.fn();
    const tree = mount(list({onChange}));
    // Jest renders the iOS branch: the row holding the tabs carries no trait (`none`: the tab-bar trait treated its
    // tabs unevenly, A2) and stays a native view; the outer frame carries no role of its own.
    expectAccessible(findByTestID(tree.root, 'list-row'), {role: 'none'});
    expect(findByTestID(tree.root, 'list-row').props.collapsable).toBe(false);
    expect(
      findByTestID(tree.root, 'list').props.accessibilityRole,
    ).toBeUndefined();
    expect(
      findAllByRole(tree.root, 'button').map(
        tab => tab.props.accessibilityState.selected,
      ),
    ).toEqual([true, false]);
    selectingPlatform('android', () => {
      const android = mount(
        <TabList id="list" value="one" onChange={onChange}>
          <Tab id="one" value="one" label="One" />
          <Tab id="two" value="two" label="Two" />
        </TabList>,
      );
      expectAccessible(findByTestID(android.root, 'list-row'), {
        role: 'tablist',
      });
      expect(
        findAllByRole(android.root, 'tab').map(
          tab => tab.props.accessibilityValue.text,
        ),
      ).toEqual(['1 of 2', '2 of 2']);
    });
    press(findByTestID(tree.root, 'two'));
    expect(onChange).toHaveBeenCalledWith('two');
  });

  it('overflow: a hug strip scrolls (no indicator bar); a fill strip keeps to its width; scroll and visible as asked', () => {
    const hug = mount(list());
    expect(findByTestID(hug.root, 'list-scroll').props).toMatchObject({
      horizontal: true,
      showsHorizontalScrollIndicator: false,
    });
    const fill = mount(list({layout: 'fill'}));
    expect(queryByTestID(fill.root, 'list-scroll')).toBeNull();
    const fillScroll = mount(list({layout: 'fill', overflow: 'scroll'}));
    expect(queryByTestID(fillScroll.root, 'list-scroll')).not.toBeNull();
    const visible = mount(list({overflow: 'visible'}));
    expect(queryByTestID(visible.root, 'list-scroll')).toBeNull();
    expect(flattenedStyle(findByTestID(visible.root, 'list')).overflow).toBe(
      'visible',
    );
    expect(flattenedStyle(findByTestID(hug.root, 'list')).overflow).toBe(
      'hidden',
    );
  });

  it('the indicator sits under the selected tab once laid out, in the accent, and follows a new value', () => {
    const tree = mount(list({value: 'two'}));
    expect(queryByTestID(tree.root, 'list-indicator')).toBeNull();
    layout(findByTestID(tree.root, 'one'), 0, 80);
    layout(findByTestID(tree.root, 'two'), 80, 60);
    const indicator = findByTestID(tree.root, 'list-indicator');
    const at = capsuleGeometry(indicator, TAB_INDICATOR_HEIGHT);
    expect([at.offset, at.length]).toEqual([80, 60]);
    expect(middleSpansCaps(at, TAB_INDICATOR_HEIGHT)).toBe(true);
    // The box spans the row and is never painted itself; its pieces carry the accent.
    expect(flattenedStyle(indicator)).toMatchObject({
      backgroundColor: 'transparent',
      position: 'absolute',
      bottom: 0,
      height: TAB_INDICATOR_HEIGHT,
    });
    expect(
      indicator.children.map(
        piece => flattenedStyle(piece as ReactTestInstance).backgroundColor,
      ),
    ).toEqual([light.color.accent, light.color.accent, light.color.accent]);
    expect(indicator.props.accessibilityElementsHidden).toBe(true);
    // Round caps at both ends (the ends never stretch: the middle scales between them).
    const caps = indicator.findAll(
      node =>
        typeof node.type === 'string' &&
        (StyleSheet.flatten(node.props.style) as {borderRadius?: number})
          .borderRadius ===
          TAB_INDICATOR_HEIGHT / 2,
    );
    expect(caps).toHaveLength(2);
    act(() => tree.update(themedElement(list({value: 'one'}))));
    act(() => jest.advanceTimersByTime(1000));
    const moved = capsuleGeometry(
      findByTestID(tree.root, 'list-indicator'),
      TAB_INDICATOR_HEIGHT,
    );
    expect([moved.offset, moved.length]).toEqual([0, 80]);
    expect(middleSpansCaps(moved, TAB_INDICATOR_HEIGHT)).toBe(true);
  });

  it('right to left: the indicator runs from the right edge (its logical start), under the selected tab', () => {
    const tree = track(
      renderWithTheme(
        <InternationalizationProvider locale="en-US" dir="rtl">
          {list({value: 'two'})}
        </InternationalizationProvider>,
      ),
    );
    const row = findByTestID(tree.root, 'list-row');
    act(() =>
      row.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 200, height: 44}},
      }),
    );
    layout(findByTestID(tree.root, 'one'), 120, 80);
    layout(findByTestID(tree.root, 'two'), 60, 60);
    const at = capsuleGeometry(
      findByTestID(tree.root, 'list-indicator'),
      TAB_INDICATOR_HEIGHT,
      true,
    );
    // Logical start = row width - physical x - width = 200 - 60 - 60.
    expect([at.offset, at.length]).toEqual([80, 60]);
    expect(middleSpansCaps(at, TAB_INDICATOR_HEIGHT)).toBe(true);
  });

  it('under Reduce Motion the indicator jumps (no slide)', async () => {
    fakeAccessibilityInfo.set('reduceMotion', true);
    const tree = mount(list({value: 'two'}));
    await act(async () => {
      await Promise.resolve();
    });
    layout(findByTestID(tree.root, 'one'), 0, 80);
    layout(findByTestID(tree.root, 'two'), 80, 60);
    act(() => tree.update(themedElement(list({value: 'one'}))));
    const jumped = capsuleGeometry(
      findByTestID(tree.root, 'list-indicator'),
      TAB_INDICATOR_HEIGHT,
    );
    expect([jumped.offset, jumped.length]).toEqual([0, 80]);
  });

  it('a stacked (tab-bar) selected tab draws no underline', () => {
    const tree = mount(
      list(
        {layout: 'fill'},
        <>
          <Tab id="one" value="one" label="One" icon={<Icon icon="check" />} />
          <Tab id="two" value="two" label="Two" icon={<Icon icon="check" />} />
        </>,
      ),
    );
    layout(findByTestID(tree.root, 'one'), 0, 100);
    expect(queryByTestID(tree.root, 'list-indicator')).toBeNull();
  });

  it('a fill strip of icon-only (tab-bar) tabs draws no underline; a hug strip of the same tabs keeps it', () => {
    const tabs = (
      <>
        <Tab
          id="one"
          value="one"
          label="One"
          isLabelHidden
          icon={<Icon icon="check" />}
        />
        <Tab
          id="two"
          value="two"
          label="Two"
          isLabelHidden
          icon={<Icon icon="search" />}
        />
      </>
    );
    const fill = mount(list({layout: 'fill'}, tabs));
    layout(findByTestID(fill.root, 'one'), 0, 100);
    layout(findByTestID(fill.root, 'two'), 100, 100);
    expect(queryByTestID(fill.root, 'list-indicator')).toBeNull();
    const hug = mount(list({}, tabs));
    layout(findByTestID(hug.root, 'one'), 0, 48);
    expect(queryByTestID(hug.root, 'list-indicator')).not.toBeNull();
  });

  it('scrolls the selected tab into view', () => {
    const tree = mount(list({value: 'one'}));
    const scroll = tree.root.findByType(ScrollView);
    const scrollTo = jest.fn();
    (scroll.instance as {scrollTo: unknown}).scrollTo = scrollTo;
    act(() => {
      (scroll.props.onLayout as (event: unknown) => void)({
        nativeEvent: {layout: {x: 0, y: 0, width: 100, height: 44}},
      });
    });
    layout(findByTestID(tree.root, 'one'), 0, 80);
    layout(findByTestID(tree.root, 'two'), 80, 90);
    act(() => tree.update(themedElement(list({value: 'two'}))));
    expect(scrollTo).toHaveBeenLastCalledWith({x: 70, animated: true});
  });

  it('a selected tab past the edge on mount is scrolled into view once the viewport is measured, without a slide', () => {
    const tree = mount(list({value: 'two'}));
    const scroll = tree.root.findByType(ScrollView);
    const scrollTo = jest.fn();
    (scroll.instance as {scrollTo: unknown}).scrollTo = scrollTo;
    // The tabs report before the scroll view (the usual order): nothing to scroll against yet.
    layout(findByTestID(tree.root, 'one'), 0, 80);
    layout(findByTestID(tree.root, 'two'), 80, 90);
    expect(scrollTo).not.toHaveBeenCalled();
    act(() => {
      (scroll.props.onLayout as (event: unknown) => void)({
        nativeEvent: {layout: {x: 0, y: 0, width: 100, height: 44}},
      });
    });
    expect(scrollTo).toHaveBeenLastCalledWith({x: 70, animated: false});
  });

  it('a resize re-places the strip: an offset the native view dropped while wider than its tabs is not trusted', () => {
    const tree = mount(list({value: 'two'}));
    const scroll = tree.root.findByType(ScrollView);
    const scrollTo = jest.fn();
    (scroll.instance as {scrollTo: unknown}).scrollTo = scrollTo;
    const viewport = (width: number) =>
      act(() =>
        (scroll.props.onLayout as (event: unknown) => void)({
          nativeEvent: {layout: {x: 0, y: 0, width, height: 44}},
        }),
      );
    layout(findByTestID(tree.root, 'one'), 0, 80);
    layout(findByTestID(tree.root, 'two'), 80, 90);
    act(() =>
      findByTestID(tree.root, 'list-row').props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 170, height: 44}},
      }),
    );
    viewport(100);
    expect(scrollTo).toHaveBeenLastCalledWith({x: 70, animated: false});
    act(() =>
      (scroll.props.onScroll as (event: unknown) => void)({
        nativeEvent: {contentOffset: {x: 70, y: 0}},
      }),
    );
    // Laid out wider than its tabs (a stage measuring it unbounded), then narrow again, with no scroll event between.
    viewport(400);
    scrollTo.mockClear();
    viewport(100);
    expect(scrollTo).toHaveBeenLastCalledWith({x: 70, animated: false});
  });

  // TabList keeps every quantity physical (frames, the reported offset, scrollTo all count from the row's left), so it
  // needs no start-edge conversion; these lock that right to left. The strip rests at the range, and iOS sends no scroll
  // event for placing it there, so the remembered offset is the one TabList sent.
  describe('right to left (frames and the reported offset count from the left; the start is the reported range)', () => {
    let rtl: {restore(): void} | undefined;
    beforeEach(() => {
      rtl = jest.replaceProperty(I18nManager, 'isRTL', true);
    });
    afterEach(() => rtl?.restore());
    const three = (
      <>
        <Tab id="one" value="one" label="One" />
        <Tab id="two" value="two" label="Two" />
        <Tab id="three" value="three" label="Three" />
      </>
    );
    // A row of 250 laid out right to left in a viewport of 100 (range 150): One at the right end, Three at the left.
    const place = (tree: ReactTestRenderer) => {
      const scroll = tree.root.findByType(ScrollView);
      const scrollTo = jest.fn();
      (scroll.instance as {scrollTo: unknown}).scrollTo = scrollTo;
      layout(findByTestID(tree.root, 'one'), 170, 80);
      layout(findByTestID(tree.root, 'two'), 80, 90);
      layout(findByTestID(tree.root, 'three'), 0, 80);
      act(() =>
        findByTestID(tree.root, 'list-row').props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 250, height: 44}},
        }),
      );
      act(() =>
        (scroll.props.onLayout as (event: unknown) => void)({
          nativeEvent: {layout: {x: 0, y: 0, width: 100, height: 44}},
        }),
      );
      return {scroll, scrollTo};
    };

    it("a selected tab at the far end on mount is scrolled into view (reported 0, the row's left edge)", () => {
      const {scrollTo} = place(mount(list({value: 'three'}, three)));
      expect(scrollTo).toHaveBeenLastCalledWith({x: 0, animated: false});
    });

    it('a new selection slides into view by its reported offset, and back to the start', () => {
      const tree = mount(list({value: 'one'}, three));
      const {scroll, scrollTo} = place(tree);
      // Placing the strip keeps One, at the start, in view: the reported range. iOS sends no scroll event for it (the
      // mirrored view already rests there), so none is sent here.
      expect(scrollTo).toHaveBeenLastCalledWith({x: 150, animated: false});
      const scrolled = (x: number) =>
        act(() =>
          (scroll.props.onScroll as (event: unknown) => void)({
            nativeEvent: {
              contentOffset: {x, y: 0},
              contentSize: {width: 250, height: 44},
              layoutMeasurement: {width: 100, height: 44},
            },
          }),
        );
      act(() => tree.update(themedElement(list({value: 'two'}, three))));
      // Two spans 80–170 from the left: the strip moves just far enough, to reported 80 (not 70, which measuring from 0 would give).
      expect(scrollTo).toHaveBeenLastCalledWith({x: 80, animated: true});
      scrolled(80);
      act(() => tree.update(themedElement(list({value: 'one'}, three))));
      expect(scrollTo).toHaveBeenLastCalledWith({x: 150, animated: true});
    });
  });

  it('the strip keeps its tabs’ height (no flex growth), so a parent never measures it taller', () => {
    expect(
      flattenedStyle(mount(list()).root.findByType(ScrollView)),
    ).toMatchObject({flexGrow: 0});
  });

  it('hasDivider draws a hairline under the strip', () => {
    const tree = mount(list({hasDivider: true}));
    expect(flattenedStyle(findByTestID(tree.root, 'list'))).toMatchObject({
      borderBottomWidth: light.size.borderWidth,
      borderBottomColor: light.color.border,
    });
  });

  it('isFullBleed cancels the stack padding and pads back what the edge tabs do not supply', () => {
    const tree = mount(
      <VStack padding={4}>{list({isFullBleed: true})}</VStack>,
    );
    expect(flattenedStyle(findByTestID(tree.root, 'list'))).toMatchObject({
      marginStart: -light.space.s4,
      marginEnd: -light.space.s4,
    });
    expect(flattenedStyle(findByTestID(tree.root, 'list-row'))).toMatchObject({
      paddingStart: light.space.s4 - light.space.s3,
    });
  });

  it('base props on the strip; isHidden hides it; no announcement', () => {
    const tree = mount(list({isHidden: true}));
    const root = findByTestID(tree.root, 'list');
    expect(root.props.nativeID).toBe('list');
    expect(flattenedStyle(root)).toMatchObject({display: 'none'});
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    expectTwoThemes(list({hasDivider: true}), root => [
      findByTestID(root, 'list'),
    ]);
    let bare!: ReactTestRenderer;
    act(() => {
      bare = renderer.create(list());
    });
    expect(bare.toJSON()).not.toBeNull();
    act(() => bare.unmount());
  });

  it('web parity: tabs space.s0_5 apart; core’s 2 px fully rounded accent indicator', () => {
    const tree = mount(list());
    expect(flattenedStyle(findByTestID(tree.root, 'list-row'))).toMatchObject({
      gap: light.space.s0_5,
    });
    layout(findByTestID(tree.root, 'one'), 0, 80);
    layout(findByTestID(tree.root, 'two'), 80, 60);
    const indicator = findByTestID(tree.root, 'list-indicator');
    expect(flattenedStyle(indicator)).toMatchObject({
      height: TAB_INDICATOR_HEIGHT,
      backgroundColor: 'transparent',
    });
    // Fully rounded: both ends are half circles of the indicator's height (the native capsule's caps), in the accent.
    const caps = indicator.findAll(
      node =>
        typeof node.type === 'string' &&
        (StyleSheet.flatten(node.props.style) as {borderRadius?: number})
          .borderRadius ===
          TAB_INDICATOR_HEIGHT / 2,
    );
    expect(
      caps.map(
        cap =>
          (StyleSheet.flatten(cap.props.style) as {backgroundColor?: string})
            .backgroundColor,
      ),
    ).toEqual([light.color.accent, light.color.accent]);
  });
});

describe("TabList overflow 'menu' (demo-board gap)", () => {
  it('collapseTabs keeps what fits beside More, and the selected tab always', () => {
    const tabs = ['a', 'b', 'c', 'd'].map(value => ({value, width: 80}));
    expect(collapseTabs(tabs, 400, 44, 4, 'a')).toEqual([]);
    expect(collapseTabs(tabs, 250, 44, 4, 'a')).toEqual(['c', 'd']);
    expect(collapseTabs(tabs, 250, 44, 4, 'd')).toEqual(['b', 'c']);
    expect(
      collapseTabs(
        [
          {value: 'a', width: undefined},
          {value: 'b', width: 80},
        ],
        10,
        44,
        4,
        'a',
      ),
    ).toEqual([]);
    // A wide selected tail tab: the kept tabs before it give way until the row fits.
    expect(
      collapseTabs(
        [
          {value: 'a', width: 80},
          {value: 'b', width: 80},
          {value: 'c', width: 80},
          {value: 'd', width: 160},
        ],
        300,
        44,
        4,
        'd',
      ),
    ).toEqual(['b', 'c']);
    // An always-shown part (a TabMenu, 90 dp) is reserved first.
    expect(
      collapseTabs(
        [
          {value: 'a', width: 80},
          {value: 'b', width: 80},
          {value: 'c', width: 80},
        ],
        300,
        44,
        4,
        'a',
        90,
      ),
    ).toEqual(['b', 'c']);
  });
});
