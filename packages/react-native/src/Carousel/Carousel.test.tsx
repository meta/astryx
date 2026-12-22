// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Carousel. These tests check what the view tree sets and how the paging rule answers measured layouts (layout and
 * scroll events are sent by the test), not what a device scrolls or what VoiceOver or TalkBack read.
 */
import React from 'react';
import {
  I18nManager,
  ScrollView,
  StyleSheet,
  Text as RNText,
} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {findAllByRole, findByText, press} from '../../test/tree';
import {
  expectBaseProps,
  expectNoAnnouncement,
  expectRendersWithoutProvider,
  render,
} from '../Layout/__tests__/layoutTestUtils';
import {Card} from '../Card/Card';
import {Carousel} from './Carousel';
import {CAROUSEL_CONTRACT} from './Carousel.contract';
import {examples} from './Carousel.examples';
import {
  canScrollNext,
  canScrollPrev,
  currentPage,
  itemWidthFor,
  logicalBox,
  nextOffset,
  overflows,
  pagedOffsets,
  pageOffsets,
  physicalOffset,
  prevOffset,
  SHELF_MIN_ITEM,
} from './internal/paging';

const items = ['A', 'B', 'C', 'D', 'E'].map(name => (
  <RNText key={name}>{name}</RNText>
));
const boxes = [0, 110, 220, 330, 440].map(start => ({start, width: 100}));

/** Sends the layout a device would report: a 250-wide viewport, five 100-wide items 10 apart. */
function measure(root: ReactTestInstance): ReactTestInstance {
  const scroll = root.findByType(ScrollView);
  act(() => {
    scroll.props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 250, height: 80}},
    });
    scroll.props.onContentSizeChange(540, 80);
  });
  const wrappers = scroll.findAll(
    node =>
      typeof node.type === 'string' &&
      typeof node.props.onLayout === 'function' &&
      node !== scroll &&
      node.props.onScroll === undefined,
  );
  act(() => {
    wrappers.forEach((node, index) =>
      node.props.onLayout({
        nativeEvent: {
          layout: {x: boxes[index]!.start, y: 0, width: 100, height: 80},
        },
      }),
    );
  });
  return scroll;
}

function scrollTo(scroll: ReactTestInstance, x: number) {
  act(() => scroll.props.onScroll({nativeEvent: {contentOffset: {x, y: 0}}}));
}

const buttons = (root: ReactTestInstance) =>
  findAllByRole(root, 'button').map(
    node => node.props.accessibilityLabel as string,
  );

describe('Carousel', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults from the doc; aria-label and the imperative handle are web-only', () => {
    const core = CAROUSEL_CONTRACT.core;
    expect([
      core.gap?.default,
      core.hasButtons?.default,
      core.hasEdgeFade?.default,
      core.hasLoop?.default,
      core.hasSnap?.default,
    ]).toEqual([1, true, true, false, false]);
    expect(CAROUSEL_CONTRACT.webOnly).toEqual([
      'aria-label',
      'ref',
      'handleRef',
      'xstyle',
      'className',
      'style',
      'data-testid',
    ]);
  });

  it('paging rule: overflow, each direction, next page to the first cut item, previous a viewport back, loop wraps', () => {
    const start = {offset: 0, viewport: 250, content: 540};
    expect(overflows(start)).toBe(true);
    expect(overflows({offset: 0, viewport: 600, content: 540})).toBe(false);
    expect([canScrollPrev(start), canScrollNext(start)]).toEqual([false, true]);
    expect(nextOffset(start, boxes, 0, false)).toBe(220);
    expect(nextOffset({...start, offset: 220}, boxes, 0, false)).toBe(290);
    expect(nextOffset({...start, offset: 290}, boxes, 0, false)).toBe(290);
    expect(nextOffset({...start, offset: 290}, boxes, 0, true)).toBe(0);
    expect(prevOffset({...start, offset: 290}, boxes, 0, false)).toBe(110);
    expect(prevOffset({...start, offset: 110}, boxes, 0, false)).toBe(0);
    expect(prevOffset(start, boxes, 0, true)).toBe(290);
    expect(nextOffset(start, [], 0, false)).toBe(250);
  });

  it('a horizontal scroll view with the gap and inline padding from the spacing scale', () => {
    const {tree, a} = render(
      <Carousel id="x" gap={3} padding={4}>
        {items}
      </Carousel>,
    );
    const scroll = tree.root.findByType(ScrollView);
    expect(scroll.props.horizontal).toBe(true);
    const content = Object.assign(
      {},
      ...[scroll.props.contentContainerStyle].flat(3).filter(Boolean),
    );
    expect(content).toMatchObject({
      flexDirection: 'row',
      gap: a.tokens.space.s3,
      paddingHorizontal: a.tokens.space.s4,
    });
  });

  it('buttons: none until the row overflows; next only at the start, both in the middle, previous only at the end', () => {
    const {tree} = render(<Carousel>{items}</Carousel>);
    expect(buttons(tree.root)).toEqual([]);
    const scroll = measure(tree.root);
    expect(buttons(tree.root)).toEqual(['Next']);
    scrollTo(scroll, 100);
    expect(buttons(tree.root)).toEqual(['Previous', 'Next']);
    scrollTo(scroll, 290);
    expect(buttons(tree.root)).toEqual(['Previous']);
  });

  it("controls sit in core's pill (popover fill, full radius, shadow.med) as ghost buttons", () => {
    const {tree, a} = render(<Carousel>{items}</Carousel>);
    measure(tree.root);
    let node: ReactTestInstance | null = findAllByRole(tree.root, 'button')[0]!;
    while (
      node !== null &&
      StyleSheet.flatten(node.props.style)?.backgroundColor !==
        a.tokens.color.backgroundPopover
    ) {
      node = node.parent;
    }
    expect(node).not.toBeNull();
    // Parity fix: was the IconButton's own secondary fill with no pill.
    expect(StyleSheet.flatten(node!.props.style)).toMatchObject({
      borderRadius: a.tokens.radius.full,
      boxShadow: a.tokens.shadow.med,
    });
  });

  it('pressing next/previous scrolls to the paging rule’s offset', () => {
    const {tree} = render(<Carousel>{items}</Carousel>);
    const scroll = measure(tree.root);
    const spy = jest.fn();
    (scroll.instance as {scrollTo: unknown}).scrollTo = spy;
    press(findAllByRole(tree.root, 'button')[0]!);
    expect(spy).toHaveBeenLastCalledWith({x: 220, animated: true});
    press(findAllByRole(tree.root, 'button')[0]!);
    expect(spy).toHaveBeenLastCalledWith({x: 0, animated: true});
  });

  it('hasLoop keeps both buttons and wraps; hasButtons={false} hides them unless a screen reader runs', () => {
    const loop = render(<Carousel hasLoop>{items}</Carousel>);
    measure(loop.tree.root);
    expect(buttons(loop.tree.root)).toEqual(['Previous', 'Next']);
    const hidden = render(<Carousel hasButtons={false}>{items}</Carousel>);
    measure(hidden.tree.root);
    expect(buttons(hidden.tree.root)).toEqual([]);
    act(() => fakeAccessibilityInfo.set('screenReader', true));
    expect(buttons(hidden.tree.root)).toEqual(['Next']);
    act(() => fakeAccessibilityInfo.set('screenReader', false));
  });

  it('hasSnap snaps to each item start (less the inline padding) the row can reach, fast; free scrolling keeps the normal rate', () => {
    const {tree, a} = render(
      <Carousel hasSnap padding={2}>
        {items}
      </Carousel>,
    );
    const scroll = measure(tree.root);
    // 540 content in a 250 viewport ends at 290: the last two starts fold into the end.
    expect(scroll.props.snapToOffsets).toEqual([
      0,
      110 - a.tokens.space.s2,
      220 - a.tokens.space.s2,
      290,
    ]);
    expect(scroll.props.decelerationRate).toBe('fast');
    expect(scroll.props.disableIntervalMomentum).toBeUndefined();
    const free = render(<Carousel>{items}</Carousel>).tree.root.findByType(
      ScrollView,
    );
    expect([free.props.snapToOffsets, free.props.decelerationRate]).toEqual([
      undefined,
      'normal',
    ]);
  });

  it('itemWidth sizes items from the viewport: page fills it inside the padding, peek leaves s8 of the next, shelf fits two or more', () => {
    const {tree, a} = render(
      <Carousel itemWidth="page" padding={3}>
        {items}
      </Carousel>,
    );
    const scroll = measure(tree.root);
    const wrapper = scroll.findAll(
      node =>
        typeof node.type === 'string' &&
        typeof node.props.onLayout === 'function' &&
        node !== scroll &&
        node.props.onScroll === undefined,
    )[0]!;
    expect(StyleSheet.flatten(wrapper.props.style).width).toBe(
      250 - a.tokens.space.s3 * 2,
    );
    // page snaps whatever hasSnap says, one page per swipe.
    // page is the platform's paging (a view per page): the gap is the two paddings, so each item starts a view apart.
    expect([
      scroll.props.pagingEnabled,
      scroll.props.snapToInterval,
      scroll.props.snapToOffsets,
    ]).toEqual([true, undefined, undefined]);
    expect(StyleSheet.flatten(scroll.props.contentContainerStyle).gap).toBe(
      a.tokens.space.s3 * 2,
    );
    const peek = render(
      <Carousel itemWidth="peek" hasSnap gap={2}>
        {items}
      </Carousel>,
    );
    const peekScroll = measure(peek.tree.root);
    expect([
      peekScroll.props.snapToInterval,
      peekScroll.props.disableIntervalMomentum,
      peekScroll.props.pagingEnabled,
    ]).toEqual([
      250 -
        peek.a.tokens.space.s8 -
        peek.a.tokens.space.s2 +
        peek.a.tokens.space.s2,
      true,
      undefined,
    ]);
    expect(itemWidthFor('auto', 300, 12, 8, 32)).toBeUndefined();
    expect(itemWidthFor('peek', 0, 12, 8, 32)).toBeUndefined();
    expect(itemWidthFor('peek', 300, 12, 8, 32)).toBe(300 - 12 - 32 - 8);
    // shelf: 300 - 12 - 32 = 256 of room is two items (each 120 after its gap, under the 140 floor: still two).
    expect(itemWidthFor('shelf', 300, 12, 8, 32)).toBe(256 / 2 - 8);
    const wide = itemWidthFor('shelf', 800, 12, 8, 32)!;
    expect(wide).toBeGreaterThanOrEqual(SHELF_MIN_ITEM);
    expect(Math.floor((800 - 12 - 32) / (wide + 8))).toBe(5);
    expect(
      render(
        <Carousel itemWidth="peek">{items}</Carousel>,
      ).tree.root.findByType(ScrollView).props.snapToOffsets,
    ).toBeUndefined();
  });

  it('page offsets fold unreachable starts into the end; the current page is the nearest offset', () => {
    const state = {offset: 0, viewport: 250, content: 540};
    expect(pageOffsets(state, boxes, 0)).toEqual([0, 110, 220, 290]);
    expect(pageOffsets({...state, content: 200}, boxes, 0)).toEqual([0]);
    expect([
      currentPage([0, 110, 220, 290], 0),
      currentPage([0, 110, 220, 290], 150),
      currentPage([0, 110, 220, 290], 289),
      currentPage([], 40),
    ]).toEqual([0, 1, 3, 0]);
  });

  it('hasPageDots: one adjustable "Page 1 of 4" element once the row overflows; its adjust scrolls to that page', () => {
    const {tree} = render(<Carousel hasPageDots>{items}</Carousel>);
    expect(findAllByRole(tree.root, 'adjustable')).toEqual([]);
    const scroll = measure(tree.root);
    const dots = () => findAllByRole(tree.root, 'adjustable')[0]!;
    expect([
      dots().props.accessibilityLabel,
      dots().props.accessibilityValue.text,
    ]).toEqual(['Carousel', 'Page 1 of 4']);
    const spy = jest.fn();
    (scroll.instance as {scrollTo: unknown}).scrollTo = spy;
    act(() =>
      dots().props.onAccessibilityAction({
        nativeEvent: {actionName: 'increment'},
      }),
    );
    expect(spy).toHaveBeenLastCalledWith({x: 110, animated: true});
    expect(dots().props.accessibilityValue.text).toBe('Page 2 of 4');
    scrollTo(scroll, 290);
    expect(dots().props.accessibilityValue.text).toBe('Page 4 of 4');
    expect(
      findAllByRole(
        render(<Carousel>{items}</Carousel>).tree.root,
        'adjustable',
      ),
    ).toEqual([]);
  });

  it('RTL: frames and offsets are physical, snap offsets from the start edge; next pages toward the left', () => {
    expect(logicalBox({start: 440, width: 100}, 540, true)).toEqual({
      start: 0,
      width: 100,
    });
    expect(logicalBox({start: 440, width: 100}, 540, false)).toEqual({
      start: 440,
      width: 100,
    });
    expect(
      physicalOffset({offset: 0, viewport: 250, content: 540}, 110, true),
    ).toBe(180);
    jest.replaceProperty(I18nManager, 'isRTL', true);
    const {tree} = render(
      <Carousel hasSnap hasPageDots>
        {items}
      </Carousel>,
    );
    const scroll = tree.root.findByType(ScrollView);
    act(() => {
      scroll.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 250, height: 80}},
      });
      scroll.props.onContentSizeChange(540, 80);
    });
    // Laid out right to left: item A (first) is at the physical right end.
    const wrappers = scroll.findAll(
      node =>
        typeof node.type === 'string' &&
        typeof node.props.onLayout === 'function' &&
        node !== scroll &&
        node.props.onScroll === undefined,
    );
    act(() =>
      wrappers.forEach((node, index) =>
        node.props.onLayout({
          nativeEvent: {
            layout: {
              x: 440 - boxes[index]!.start,
              y: 0,
              width: 100,
              height: 80,
            },
          },
        }),
      ),
    );
    expect(scroll.props.snapToOffsets).toEqual([0, 110, 220, 290]);
    // At the start the platform reports the physical offset 290 (the content's right end).
    act(() =>
      scroll.props.onScroll({
        nativeEvent: {
          contentOffset: {x: 290, y: 0},
          contentSize: {width: 540, height: 80},
          layoutMeasurement: {width: 250, height: 80},
        },
      }),
    );
    expect(buttons(tree.root)).toEqual(['Next']);
    expect(
      findAllByRole(tree.root, 'adjustable')[0]!.props.accessibilityValue.text,
    ).toBe('Page 1 of 4');
    const spy = jest.fn();
    (scroll.instance as {scrollTo: unknown}).scrollTo = spy;
    press(findAllByRole(tree.root, 'button')[0]!);
    // Next: the first cut item (C, logical 220) to the start edge, physical 290 - 220 = 70.
    expect(spy).toHaveBeenLastCalledWith({x: 70, animated: true});
    jest.restoreAllMocks();
  });

  it('a card in an item fills the item’s height (the row’s tallest), so a row’s cards are even; a card elsewhere does not', () => {
    const grows = (element: React.ReactElement) => {
      const {tree} = render(element);
      const card = tree.root.findAll(
        node => typeof node.type === 'string' && node.props.testID === 'c',
      )[0]!;
      return StyleSheet.flatten(card.props.style).flexGrow;
    };
    expect(
      grows(
        <Carousel>
          <Card id="c">A</Card>
        </Carousel>,
      ),
    ).toBe(1);
    expect(grows(<Card id="c">A</Card>)).toBeUndefined();
    // A card nested inside an item's card keeps its own height.
    expect(
      grows(
        <Carousel>
          <Card>
            <Card id="c">B</Card>
          </Card>
        </Carousel>,
      ),
    ).toBeUndefined();
  });

  it('a paged row counts its pages from the content and view widths, not item frames (react-native-web wraps paged items)', () => {
    expect(pagedOffsets({offset: 0, viewport: 250, content: 1000})).toEqual([
      0, 250, 500, 750,
    ]);
    expect(pagedOffsets({offset: 0, viewport: 250, content: 250})).toEqual([0]);
    expect(pagedOffsets({offset: 0, viewport: 0, content: 1000})).toEqual([]);
    const {tree} = render(
      <Carousel itemWidth="page" padding={3} hasPageDots hasButtons={false}>
        {items.slice(0, 4)}
      </Carousel>,
    );
    const scroll = tree.root.findByType(ScrollView);
    act(() => {
      scroll.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 250, height: 80}},
      });
      scroll.props.onContentSizeChange(1000, 80);
    });
    // As react-native-web reports them: each item measured inside its own snap wrapper, at x = 0.
    const wrappers = scroll.findAll(
      node =>
        typeof node.type === 'string' &&
        typeof node.props.onLayout === 'function' &&
        node !== scroll &&
        node.props.onScroll === undefined,
    );
    act(() =>
      wrappers.forEach(node =>
        node.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 226, height: 80}},
        }),
      ),
    );
    const dots = () => findAllByRole(tree.root, 'adjustable')[0]!;
    expect(dots().props.accessibilityValue.text).toBe('Page 1 of 4');
    scrollTo(scroll, 500);
    expect(dots().props.accessibilityValue.text).toBe('Page 3 of 4');
  });

  it('accessibility: a leading region name, items separate, page actions on the scroll view', () => {
    const {tree} = render(<Carousel>{items}</Carousel>);
    expect(findByText(tree.root, 'Carousel')).toBeTruthy();
    const scroll = measure(tree.root);
    expect(
      scroll.props.accessibilityActions.map(
        (action: {name: string}) => action.name,
      ),
    ).toEqual(['increment', 'decrement']);
    const spy = jest.fn();
    (scroll.instance as {scrollTo: unknown}).scrollTo = spy;
    act(() =>
      scroll.props.onAccessibilityAction({
        nativeEvent: {actionName: 'increment'},
      }),
    );
    expect(spy).toHaveBeenLastCalledWith({x: 220, animated: true});
    act(() =>
      scroll.props.onAccessibilityAction({
        nativeEvent: {actionName: 'decrement'},
      }),
    );
    expect(spy).toHaveBeenLastCalledWith({x: 0, animated: true});
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it without unmounting', () => {
    expectBaseProps((base, child) => <Carousel {...base}>{child}</Carousel>);
  });

  it('announces nothing', () => {
    expectNoAnnouncement(
      <Carousel>{items}</Carousel>,
      <Carousel gap={2}>{items}</Carousel>,
    );
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    // The row paints nothing itself; its spacing is the theme's. The scroll view's content style is not a host style the
    // Jest scroll view mock draws, so the two themes are compared on that prop directly.
    const contentOf = (theme: 'neutral' | 'y2k') => {
      const tree = renderWithTheme(
        <Carousel id="x" gap={4} padding={3}>
          {items}
        </Carousel>,
        {theme},
      );
      const style = StyleSheet.flatten(
        tree.root.findByType(ScrollView).props.contentContainerStyle,
      ) as Record<string, unknown>;
      act(() => tree.unmount());
      return [style.gap, style.paddingHorizontal];
    };
    expect(contentOf('neutral')).not.toEqual(contentOf('y2k'));
    expectRendersWithoutProvider(<Carousel id="x">{items}</Carousel>);
  });
});
