// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TopNav. These tests check what the view tree sets (roles, labels, styles, slots), not what VoiceOver or TalkBack read
 * or what a device lays out.
 */
import React from 'react';
import {I18nManager, ScrollView} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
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
import {edgeFadeImage, hiddenEdges} from './internal/edgeFade';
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

  it('overflowing start items: a fade at each edge with items out of view; none when they fit; all items stay elements', () => {
    const items = ['Overview', 'Projects', 'Products', 'Pricing'].map(word => (
      <TopNavItem
        key={word}
        label={word}
        href={`https://example.com/${word.toLowerCase()}`}
      />
    ));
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
    expect(queryByTestID(tree.root, 'nav-fade-end')).toBeNull();
    // Runs past the viewport: the end fades; scrolled part-way, both edges; at the end, only the start.
    act(() => scroll.props.onContentSizeChange(520, 44));
    const endFade = findByTestID(tree.root, 'nav-fade-end');
    expect(queryByTestID(tree.root, 'nav-fade-start')).toBeNull();
    expect(endFade.props).toMatchObject({
      pointerEvents: 'none',
      accessibilityElementsHidden: true,
      importantForAccessibility: 'no-hide-descendants',
    });
    expect(flattenedStyle(endFade)).toMatchObject({
      position: 'absolute',
      end: 0,
      width: light.space.s8,
    });
    expect(String(flattenedStyle(endFade).backgroundImage)).toMatch(
      /^linear-gradient\(to right, #[0-9a-f]{6}00 0%, #[0-9a-f]{8} 100%\)$/,
    );
    act(() =>
      scroll.props.onScroll({nativeEvent: {contentOffset: {x: 100, y: 0}}}),
    );
    expect(findByTestID(tree.root, 'nav-fade-start')).toBeTruthy();
    expect(findByTestID(tree.root, 'nav-fade-end')).toBeTruthy();
    act(() =>
      scroll.props.onScroll({nativeEvent: {contentOffset: {x: 220, y: 0}}}),
    );
    expect(queryByTestID(tree.root, 'nav-fade-end')).toBeNull();
    // Every destination, scrolled off or not, is still an element a screen reader moves through in order.
    const links = focusableNodes(findByTestID(tree.root, 'nav-start')).map(
      node => node.props.accessibilityLabel ?? textContent(node),
    );
    expect(links).toEqual(['Overview', 'Projects', 'Products', 'Pricing']);
  });

  it('overflowing start items right to left: the fades follow the start-edge offset (React Native reports the start as the range)', () => {
    const rtl = jest.replaceProperty(I18nManager, 'isRTL', true);
    const items = ['Overview', 'Projects', 'Products', 'Pricing'].map(word => (
      <TopNavItem
        key={word}
        label={word}
        href={`https://example.com/${word.toLowerCase()}`}
      />
    ));
    const tree = mount(
      element({startContent: items, endContent: <Text>End</Text>}),
    );
    const scroll = tree.root.findByType(ScrollView);
    const metrics = (x: number) => ({
      contentOffset: {x, y: 0},
      contentSize: {width: 520, height: 44},
      layoutMeasurement: {width: 300, height: 44},
    });
    act(() =>
      scroll.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 44}},
      }),
    );
    act(() => scroll.props.onContentSizeChange(520, 44));
    // At the start (reported 220): only the end has items out of view.
    act(() => scroll.props.onScroll({nativeEvent: metrics(220)}));
    expect(queryByTestID(tree.root, 'nav-fade-start')).toBeNull();
    expect(findByTestID(tree.root, 'nav-fade-end')).toBeTruthy();
    act(() => scroll.props.onScroll({nativeEvent: metrics(100)}));
    expect(findByTestID(tree.root, 'nav-fade-start')).toBeTruthy();
    expect(findByTestID(tree.root, 'nav-fade-end')).toBeTruthy();
    // At the end (reported 0, the content's left edge): only the start.
    act(() => scroll.props.onScroll({nativeEvent: metrics(0)}));
    expect(findByTestID(tree.root, 'nav-fade-start')).toBeTruthy();
    expect(queryByTestID(tree.root, 'nav-fade-end')).toBeNull();
    rtl.restore();
  });

  it('edge fades: both stops are the surface colour (opaque at the edge, clear toward the items); mirrored right to left', () => {
    expect(hiddenEdges({viewport: 0, content: 500, offset: 0})).toEqual({
      start: false,
      end: false,
    });
    expect(hiddenEdges({viewport: 300, content: 300.5, offset: 0})).toEqual({
      start: false,
      end: false,
    });
    expect(hiddenEdges({viewport: 300, content: 500, offset: 0})).toEqual({
      start: false,
      end: true,
    });
    expect(hiddenEdges({viewport: 300, content: 500, offset: 200})).toEqual({
      start: true,
      end: false,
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
