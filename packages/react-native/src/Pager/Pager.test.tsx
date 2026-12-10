// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Pager. These tests check what the view tree sets (page boxes, paging scroller, settle → page wiring, the page
 * control's accessibility properties, gesture-owner registration and touch-frame `owns`) — responder- and
 * render-model facts, not what a device scrolls, what VoiceOver or TalkBack say, or how a native back swipe behaves.
 */
import React from 'react';
import {I18nManager, ScrollView, Text, View} from 'react-native';
import type {ReactTestInstance} from 'react-test-renderer';
import {act} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {finger} from '../../test/responder';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {findByTestID} from '../../test/tree';
import {
  GestureOwnerProvider,
  useGestureOwnerRegistry,
  type GestureOwnerRegistry,
} from '../platform/gestureOwner';
import {
  GestureOwnerViewProvider,
  type GestureOwns,
  type OwnerViewProps,
} from '../platform/gestureOwnerView';
import {Pager} from './Pager';
import {PAGER_CONTRACT} from './Pager.contract';
import {examples} from './Pager.examples';

const scrollerOf = (root: ReactTestInstance) =>
  root.findAll(
    node => typeof node.type === 'string' && node.props.horizontal === true,
  )[0] as ReactTestInstance;
const controlOf = (root: ReactTestInstance) =>
  root.findAll(
    node =>
      typeof node.type === 'string' &&
      node.props.accessibilityRole === 'adjustable',
  )[0] as ReactTestInstance;
const pageBoxes = (root: ReactTestInstance) =>
  [1, 2, 3].map(index => findByTestID(root, `pager-page-${index}`));

function threePages(props: Partial<React.ComponentProps<typeof Pager>> = {}) {
  return (
    <Pager id="pager" {...props}>
      <Text>One</Text>
      <Text>Two</Text>
      <Text>Three</Text>
    </Pager>
  );
}

function layout(root: ReactTestInstance, width = 300) {
  act(() => {
    scrollerOf(root).props.onLayout({
      nativeEvent: {layout: {width, height: 200, x: 0, y: 0}},
    });
    scrollerOf(root).props.onContentSizeChange(width * 3, 200);
  });
}

function settle(root: ReactTestInstance, x: number) {
  act(() => {
    scrollerOf(root).props.onScroll({nativeEvent: {contentOffset: {x, y: 0}}});
    scrollerOf(root).props.onMomentumScrollEnd({
      nativeEvent: {contentOffset: {x, y: 0}},
    });
  });
}

const valueText = (root: ReactTestInstance) =>
  controlOf(root).props.accessibilityValue.text as string;

describe('Pager', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: pages from 1; defaultPage 1', () => {
    expect(PAGER_CONTRACT.core.defaultPage?.default).toBe(1);
    const tree = renderWithTheme(threePages());
    expect(valueText(tree.root)).toBe('Page 1 of 3');
    expect(scrollerOf(tree.root).props.pagingEnabled).toBe(true);
  });

  it('gap gap-art-pager-fill: the frame grows into the height its parent gives; the pages stretch across the scroller, with no percentage height (pager-dots-clipped)', () => {
    const tree = renderWithTheme(
      <Pager id="p">
        <Text>One</Text>
        <Text>Two</Text>
      </Pager>,
    );
    expect(flattenedStyle(findByTestID(tree.root, 'p')).flexGrow).toBe(1);
    const scroller = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        node.props.horizontal === true &&
        node.props.pagingEnabled === true,
    )[0]!;
    expect(flattenedStyle(scroller).flexGrow).toBe(1);
    // The row and its pages stretch across the scroller's height (flexbox's default), so they take it where it is
    // definite. A percentage height on the row grew the pager past its box in a column that sizes to its content: it
    // resolved against the previous layout's height, so PageDots below it were pushed out (pager-dots-clipped).
    const row = [scroller.props.contentContainerStyle]
      .flat(Infinity)
      .reduce(
        (all: object, part: unknown) => ({...all, ...(part as object)}),
        {},
      ) as Record<string, unknown>;
    expect([row.minHeight, row.height, row.alignItems]).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });

  it('each page is as wide as the measured frame', () => {
    const tree = renderWithTheme(threePages());
    layout(tree.root, 320);
    for (const box of pageBoxes(tree.root))
      expect(flattenedStyle(box).width).toBe(320);
  });

  it('uncontrolled: a settled swipe moves the page and reports it once, from 1', () => {
    const onPageChange = jest.fn();
    const tree = renderWithTheme(threePages({onPageChange}));
    layout(tree.root);
    settle(tree.root, 600);
    expect(onPageChange).toHaveBeenCalledTimes(1);
    expect(onPageChange).toHaveBeenLastCalledWith(3);
    expect(valueText(tree.root)).toBe('Page 3 of 3');
    settle(tree.root, 600);
    expect(onPageChange).toHaveBeenCalledTimes(1);
  });

  it('a drag released at rest on a page boundary settles too', () => {
    const onPageChange = jest.fn();
    const tree = renderWithTheme(threePages({onPageChange}));
    layout(tree.root);
    act(() =>
      scrollerOf(tree.root).props.onScrollEndDrag({
        nativeEvent: {contentOffset: {x: 300, y: 0}},
      }),
    );
    expect(onPageChange).toHaveBeenLastCalledWith(2);
    act(() =>
      scrollerOf(tree.root).props.onScrollEndDrag({
        nativeEvent: {contentOffset: {x: 450, y: 0}},
      }),
    );
    expect(onPageChange).toHaveBeenCalledTimes(1);
  });

  it('controlled: shows the owner’s page (clamped); defaultPage starts an uncontrolled pager', () => {
    const tree = renderWithTheme(threePages({page: 2}));
    expect(valueText(tree.root)).toBe('Page 2 of 3');
    act(() => tree.update(themedElement(threePages({page: 9}))));
    expect(valueText(tree.root)).toBe('Page 3 of 3');
    const uncontrolled = renderWithTheme(threePages({defaultPage: 2}));
    expect(valueText(uncontrolled.root)).toBe('Page 2 of 3');
  });

  it('controlled: a swipe asks the owner; an owner that keeps its page keeps it', () => {
    const onPageChange = jest.fn();
    const tree = renderWithTheme(threePages({page: 1, onPageChange}));
    layout(tree.root);
    settle(tree.root, 300);
    expect(onPageChange).toHaveBeenLastCalledWith(2);
    expect(valueText(tree.root)).toBe('Page 1 of 3');
  });

  it('page control: adjustable, named, "Page n of N", increment/decrement within the pages', () => {
    const onPageChange = jest.fn();
    const tree = renderWithTheme(threePages({onPageChange, label: 'Photos'}));
    const control = controlOf(tree.root);
    expectAccessible(control, {role: 'adjustable', label: 'Photos'});
    expect(control.props.accessibilityValue).toMatchObject({
      min: 1,
      max: 3,
      now: 1,
      text: 'Page 1 of 3',
    });
    act(() =>
      controlOf(tree.root).props.onAccessibilityAction({
        nativeEvent: {actionName: 'decrement'},
      }),
    );
    expect(onPageChange).not.toHaveBeenCalled();
    act(() =>
      controlOf(tree.root).props.onAccessibilityAction({
        nativeEvent: {actionName: 'increment'},
      }),
    );
    expect(onPageChange).toHaveBeenLastCalledWith(2);
    expect(valueText(tree.root)).toBe('Page 2 of 3');
    expect(
      renderWithTheme(threePages()).root.findAll(
        node => node.props.accessibilityLabel === 'Pages',
      ).length,
    ).toBeGreaterThan(0);
  });

  it('only the current page is in the accessibility tree', () => {
    const tree = renderWithTheme(threePages({defaultPage: 2}));
    const boxes = pageBoxes(tree.root);
    expect(
      boxes.map(box => box.props.importantForAccessibility ?? 'auto'),
    ).toEqual(['no-hide-descendants', 'auto', 'no-hide-descendants']);
    expect(
      boxes.map(box => box.props.accessibilityElementsHidden === true),
    ).toEqual([true, false, true]);
  });

  it('gesture owner: the scroller registers and wants only a direction it can still scroll', () => {
    let registry: GestureOwnerRegistry | null = null;
    function Probe() {
      registry = useGestureOwnerRegistry();
      return null;
    }
    const tree = renderWithTheme(
      <GestureOwnerProvider>
        <Probe />
        {threePages()}
      </GestureOwnerProvider>,
    );
    layout(tree.root);
    finger(scrollerOf(tree.root), 10, 10, 3);
    expect(registry!.wants(3, 'left')).toBe(true); // forward (LTR)
    expect(registry!.wants(3, 'right')).toBe(false); // at the first page: released to a back swipe
    act(() =>
      scrollerOf(tree.root).props.onScroll({
        nativeEvent: {contentOffset: {x: 300, y: 0}},
      }),
    );
    finger(scrollerOf(tree.root), 10, 10, 4);
    expect(registry!.wants(4, 'right')).toBe(true);
    expect(registry!.wants(4, 'left')).toBe(true);
    act(() =>
      scrollerOf(tree.root).props.onScroll({
        nativeEvent: {contentOffset: {x: 600, y: 0}},
      }),
    );
    finger(scrollerOf(tree.root), 10, 10, 5);
    expect(registry!.wants(5, 'left')).toBe(false); // last page
  });

  it('touch frame: owns the directions it can still scroll and marks releasesScroll', () => {
    const seen: Array<{owns: GestureOwns; releasesScroll?: boolean}> = [];
    function Frame({owns, releasesScroll, ...props}: OwnerViewProps) {
      seen.push({
        owns,
        ...(releasesScroll !== undefined ? {releasesScroll} : null),
      });
      return <View {...props} />;
    }
    const tree = renderWithTheme(
      <GestureOwnerViewProvider component={Frame}>
        {threePages()}
      </GestureOwnerViewProvider>,
    );
    layout(tree.root);
    expect(seen.at(-1)).toEqual({owns: {left: true}, releasesScroll: true});
    act(() =>
      scrollerOf(tree.root).props.onScroll({
        nativeEvent: {contentOffset: {x: 300, y: 0}},
      }),
    );
    expect(seen.at(-1)?.owns).toEqual({left: true, right: true});
  });

  describe("right to left (React Native reports the offset from the content's left edge: page 1 is at the range)", () => {
    let rtl: {restore(): void} | undefined;
    beforeEach(() => {
      rtl = jest.replaceProperty(I18nManager, 'isRTL', true);
    });
    afterEach(() => rtl?.restore());

    const fivePages = (
      props: Partial<React.ComponentProps<typeof Pager>> = {},
    ) => (
      <Pager id="pager" {...props}>
        {['One', 'Two', 'Three', 'Four', 'Five'].map(word => (
          <Text key={word}>{word}</Text>
        ))}
      </Pager>
    );
    // Five pages of 300: the range is 1200; page n rests at the reported offset 1200 − (n − 1) × 300.
    const metrics = (x: number) => ({
      contentOffset: {x, y: 0},
      contentSize: {width: 1500, height: 200},
      layoutMeasurement: {width: 300, height: 200},
    });
    const mountFive = (
      props: Partial<React.ComponentProps<typeof Pager>> = {},
    ) => {
      const tree = renderWithTheme(fivePages(props));
      const scrollTo = jest.fn();
      (
        tree.root.findByType(ScrollView).instance as {scrollTo: unknown}
      ).scrollTo = scrollTo;
      act(() => {
        scrollerOf(tree.root).props.onLayout({
          nativeEvent: {layout: {width: 300, height: 200, x: 0, y: 0}},
        });
        scrollerOf(tree.root).props.onContentSizeChange(1500, 200);
      });
      return {tree, scrollTo};
    };
    const scrollAndSettle = (root: ReactTestInstance, x: number) =>
      act(() => {
        scrollerOf(root).props.onScroll({nativeEvent: metrics(x)});
        scrollerOf(root).props.onMomentumScrollEnd({nativeEvent: metrics(x)});
      });

    it('F1 repro: after jumping to page 3, dragging back one page reports page 2 (was 4)', () => {
      const onPageChange = jest.fn();
      const {tree, scrollTo} = mountFive({onPageChange});
      // Page 1 is where the native view starts: no scroll on mount.
      expect(scrollTo).not.toHaveBeenCalled();
      act(() =>
        controlOf(tree.root).props.onAccessibilityAction({
          nativeEvent: {actionName: 'increment'},
        }),
      );
      act(() =>
        controlOf(tree.root).props.onAccessibilityAction({
          nativeEvent: {actionName: 'increment'},
        }),
      );
      expect(onPageChange).toHaveBeenLastCalledWith(3);
      expect(scrollTo).toHaveBeenLastCalledWith({x: 600, animated: true});
      scrollAndSettle(tree.root, 600);
      expect(onPageChange).toHaveBeenCalledTimes(2);
      // One page back toward page 1 is toward the right end: the reported offset grows to 900.
      scrollAndSettle(tree.root, 900);
      expect(onPageChange).toHaveBeenLastCalledWith(2);
      expect(valueText(tree.root)).toBe('Page 2 of 5');
      scrollAndSettle(tree.root, 1200);
      expect(onPageChange).toHaveBeenLastCalledWith(1);
      scrollAndSettle(tree.root, 0);
      expect(onPageChange).toHaveBeenLastCalledWith(5);
    });

    it('positions a page by its reported offset: page 2 → 900, defaultPage 4 → 300', () => {
      const {tree, scrollTo} = mountFive();
      act(() =>
        controlOf(tree.root).props.onAccessibilityAction({
          nativeEvent: {actionName: 'increment'},
        }),
      );
      expect(scrollTo).toHaveBeenLastCalledWith({x: 900, animated: true});
      const started = mountFive({defaultPage: 4});
      expect(started.scrollTo).toHaveBeenLastCalledWith({
        x: 300,
        animated: false,
      });
    });

    it('a drag released at rest on a page boundary settles in start-edge terms', () => {
      const onPageChange = jest.fn();
      const {tree} = mountFive({onPageChange});
      act(() =>
        scrollerOf(tree.root).props.onScrollEndDrag({
          nativeEvent: metrics(1200 - 300),
        }),
      );
      expect(onPageChange).toHaveBeenLastCalledWith(2);
      // Mid-page (the reported 1050 is page 1.5): no settle.
      act(() =>
        scrollerOf(tree.root).props.onScrollEndDrag({
          nativeEvent: metrics(1050),
        }),
      );
      expect(onPageChange).toHaveBeenCalledTimes(1);
    });

    it('a controlled owner that keeps its page is scrolled back to it (reported offset)', () => {
      const onPageChange = jest.fn();
      const {tree, scrollTo} = mountFive({page: 2, onPageChange});
      expect(scrollTo).toHaveBeenLastCalledWith({x: 900, animated: false});
      scrollAndSettle(tree.root, 600);
      expect(onPageChange).toHaveBeenLastCalledWith(3);
      expect(scrollTo).toHaveBeenLastCalledWith({x: 900, animated: true});
    });

    it('touch frame: at page 1 it owns the forward (right) drag and releases the back (left) one; at the last page the reverse', () => {
      const seen: GestureOwns[] = [];
      function Frame({owns, releasesScroll, ...props}: OwnerViewProps) {
        seen.push(owns);
        expect(releasesScroll).toBe(true);
        return <View {...props} />;
      }
      const tree = renderWithTheme(
        <GestureOwnerViewProvider component={Frame}>
          {fivePages()}
        </GestureOwnerViewProvider>,
      );
      act(() => {
        scrollerOf(tree.root).props.onLayout({
          nativeEvent: {layout: {width: 300, height: 200, x: 0, y: 0}},
        });
        scrollerOf(tree.root).props.onContentSizeChange(1500, 200);
      });
      expect(seen.at(-1)).toEqual({right: true});
      act(() =>
        scrollerOf(tree.root).props.onScroll({nativeEvent: metrics(1200)}),
      );
      expect(seen.at(-1)).toEqual({right: true});
      act(() =>
        scrollerOf(tree.root).props.onScroll({nativeEvent: metrics(600)}),
      );
      expect(seen.at(-1)).toEqual({left: true, right: true});
      act(() =>
        scrollerOf(tree.root).props.onScroll({nativeEvent: metrics(0)}),
      );
      expect(seen.at(-1)).toEqual({left: true});
    });

    it('gesture owner: at page 1 the scroller wants only the forward (right) drag', () => {
      let registry: GestureOwnerRegistry | null = null;
      function Probe() {
        registry = useGestureOwnerRegistry();
        return null;
      }
      const tree = renderWithTheme(
        <GestureOwnerProvider>
          <Probe />
          {fivePages()}
        </GestureOwnerProvider>,
      );
      act(() => {
        scrollerOf(tree.root).props.onLayout({
          nativeEvent: {layout: {width: 300, height: 200, x: 0, y: 0}},
        });
        scrollerOf(tree.root).props.onContentSizeChange(1500, 200);
      });
      finger(scrollerOf(tree.root), 10, 10, 3);
      expect(registry!.wants(3, 'right')).toBe(true);
      expect(registry!.wants(3, 'left')).toBe(false);
      act(() =>
        scrollerOf(tree.root).props.onScroll({nativeEvent: metrics(0)}),
      );
      finger(scrollerOf(tree.root), 10, 10, 4);
      expect(registry!.wants(4, 'left')).toBe(true);
      expect(registry!.wants(4, 'right')).toBe(false);
    });
  });

  it('base props: id → testID/nativeID on the frame; isHidden hides it', () => {
    const tree = renderWithTheme(threePages());
    expect(findByTestID(tree.root, 'pager').props.nativeID).toBe('pager');
    const hidden = renderWithTheme(threePages({isHidden: true}));
    expect(flattenedStyle(findByTestID(hidden.root, 'pager')).display).toBe(
      'none',
    );
  });
});
