// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The gesture-owner view hook point (platform/gestureOwnerView): the default frame is a plain View, a provider swaps
 * the component, and each owning component hands it `owns` from its live state. Render-model facts only; what a
 * native frame does with `owns` is the bridge package's evidence.
 */
import React from 'react';
import {StyleSheet, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {finger} from '../../test/responder';
import {findByTestID, findByText} from '../../test/tree';
import {Carousel} from '../Carousel/Carousel';
import {Item} from '../Item/Item';
import {swipeOwns} from '../Item/internal/swipe';
import type {ItemSwipeAction} from '../Item/itemSwipe';
import {LayerProvider} from '../Layer/LayerProvider';
import {Slider} from '../Slider/Slider';
import {sliderOwns} from '../Slider/internal/owns';
import {Switch} from '../Switch/Switch';
import {switchOwns} from '../Switch/internal/drag';
import {Text} from '../Text/Text';
import {toastOwns} from '../Toast/internal/swipe';
import {Toast} from '../Toast/Toast';
import {
  DefaultOwnerView,
  GestureOwnerViewContext,
  GestureOwnerViewProvider,
  ownsFrom,
  scrollOwns,
  useOwnerViewComponent,
} from './gestureOwnerView';
import type {GestureOwns, OwnerViewProps} from './gestureOwnerView';

jest.mock('../internal/nativeDriver', () => ({USE_NATIVE_DRIVER: false}));

const mounted: renderer.ReactTestRenderer[] = [];
function mount(node: React.ReactElement) {
  const tree = renderWithTheme(node);
  mounted.push(tree);
  return tree;
}
afterEach(() => act(() => mounted.splice(0).forEach(tree => tree.unmount())));

/** A provided frame that records what each owner hands it (by testID) and renders a View like the default. */
function recordingFrame() {
  const seen: Array<{
    testID: string | undefined;
    owns: GestureOwns;
    releasesScroll: boolean;
  }> = [];
  function Frame({
    owns,
    releasesScroll,
    ref,
    ...props
  }: OwnerViewProps): React.JSX.Element {
    seen.push({
      testID: props.testID,
      owns,
      releasesScroll: releasesScroll === true,
    });
    return <View ref={ref} {...props} testID={props.testID ?? 'owner-frame'} />;
  }
  return {Frame, seen, last: () => seen[seen.length - 1]!};
}

const ENTRY: ItemSwipeAction = {
  label: 'Unread',
  variant: 'accent',
  onActivate: () => undefined,
};
const ARCHIVE: ItemSwipeAction = {
  label: 'Archive',
  variant: 'destructive',
  onActivate: () => undefined,
};

describe('the hook point', () => {
  it('defaults to DefaultOwnerView, a plain View that drops `owns`', () => {
    let seen: unknown = null;
    function Probe() {
      seen = useOwnerViewComponent();
      return null;
    }
    mount(<Probe />);
    expect(seen).toBe(DefaultOwnerView);
    const tree = mount(
      <DefaultOwnerView
        testID="frame"
        owns={{left: true}}
        releasesScroll
        style={{flex: 1}}
      />,
    );
    const host = findByTestID(tree.root, 'frame');
    expect(host.type).toBe('View');
    expect(host.props.owns).toBeUndefined();
    expect(host.props.releasesScroll).toBeUndefined();
    expect(StyleSheet.flatten(host.props.style)).toEqual({flex: 1});
  });

  it('forwards the ref to the View', () => {
    const ref = React.createRef<React.ComponentRef<typeof View>>();
    mount(<DefaultOwnerView ref={ref} owns={{}} />);
    expect(ref.current).not.toBeNull();
  });

  it('without a provider, owning components render plain Views (no `owns` reaches the host)', () => {
    const tree = mount(
      <Slider
        id="s"
        label="Volume"
        value={40}
        min={0}
        max={100}
        onChange={() => undefined}
      />,
    );
    expect(
      tree.root.findAll(
        node => typeof node.type === 'string' && node.props.owns !== undefined,
      ),
    ).toHaveLength(0);
  });

  it('a provider swaps the component for its subtree', () => {
    const {Frame} = recordingFrame();
    let seen: unknown = null;
    function Probe() {
      seen = useOwnerViewComponent();
      return null;
    }
    mount(
      <GestureOwnerViewProvider component={Frame}>
        <Probe />
      </GestureOwnerViewProvider>,
    );
    expect(seen).toBe(Frame);
    expect(GestureOwnerViewContext.displayName).toBe(
      'AstryxGestureOwnerViewContext',
    );
  });
});

describe('owns derivation', () => {
  it('ownsFrom asks all four directions', () => {
    expect(
      ownsFrom(direction => direction === 'left' || direction === 'up'),
    ).toEqual({left: true, up: true});
    expect(ownsFrom(() => false)).toEqual({});
  });

  it('Item: a closed row owns the drag toward each side with entries; LTR leading is a drag to the right', () => {
    const base = {
      enabled: true,
      phase: 'idle' as const,
      inlineSign: 1 as const,
    };
    expect(swipeOwns({...base, leading: [ENTRY], trailing: []})).toEqual({
      right: true,
    });
    expect(swipeOwns({...base, leading: [], trailing: [ARCHIVE]})).toEqual({
      left: true,
    });
    expect(swipeOwns({...base, leading: [ENTRY], trailing: [ARCHIVE]})).toEqual(
      {left: true, right: true},
    );
    expect(
      swipeOwns({...base, inlineSign: -1, leading: [ENTRY], trailing: []}),
    ).toEqual({left: true}); // RTL
    expect(swipeOwns({...base, leading: [], trailing: []})).toEqual({});
    expect(
      swipeOwns({
        ...base,
        enabled: false,
        leading: [ENTRY],
        trailing: [ARCHIVE],
      }),
    ).toEqual({});
  });

  it('Item: a row that is open (or dragging, settling, held) owns both horizontal directions', () => {
    for (const phase of ['resting', 'dragging', 'settling', 'held'] as const) {
      expect(
        swipeOwns({
          enabled: true,
          phase,
          inlineSign: 1,
          leading: [],
          trailing: [ARCHIVE],
        }),
      ).toEqual({left: true, right: true});
    }
  });

  it('Slider: both directions along its axis; nothing disabled', () => {
    expect(sliderOwns({vertical: false, isDisabled: false})).toEqual({
      left: true,
      right: true,
    });
    expect(sliderOwns({vertical: true, isDisabled: false})).toEqual({
      up: true,
      down: true,
    });
    expect(sliderOwns({vertical: false, isDisabled: true})).toEqual({});
  });

  it('Switch: the drawn track takes both horizontal directions while it can change; nothing disabled or loading', () => {
    expect(switchOwns({isEnabled: true})).toEqual({left: true, right: true});
    expect(switchOwns({isEnabled: false})).toEqual({});
  });

  it('Toast: sideways and toward its edge while shown', () => {
    expect(toastOwns({shown: true, edgeSign: 1})).toEqual({
      left: true,
      right: true,
      down: true,
    });
    expect(toastOwns({shown: true, edgeSign: -1})).toEqual({
      left: true,
      right: true,
      up: true,
    });
    expect(toastOwns({shown: false, edgeSign: 1})).toEqual({});
  });

  it('a horizontal scroller owns only the directions it can still scroll (LTR: right scrolls back)', () => {
    expect(
      scrollOwns({canScrollPrev: false, canScrollNext: true, isRTL: false}),
    ).toEqual({left: true}); // at the leading edge
    expect(
      scrollOwns({canScrollPrev: true, canScrollNext: true, isRTL: false}),
    ).toEqual({left: true, right: true});
    expect(
      scrollOwns({canScrollPrev: true, canScrollNext: false, isRTL: false}),
    ).toEqual({right: true});
    expect(
      scrollOwns({canScrollPrev: false, canScrollNext: true, isRTL: true}),
    ).toEqual({right: true});
    expect(
      scrollOwns({canScrollPrev: false, canScrollNext: false, isRTL: false}),
    ).toEqual({});
  });
});

describe('components hand the provided frame their live `owns`', () => {
  it('Item: both sides own both; trailing-only owns left until opened, then both; no swipe actions renders no frame', () => {
    const {Frame, seen, last} = recordingFrame();
    const tree = mount(
      <GestureOwnerViewProvider component={Frame}>
        <LayerProvider>
          <Item
            id="i"
            label="Report"
            swipeBehavior="reveal"
            swipeActions={{leading: [ENTRY], trailing: [ARCHIVE]}}
          />
          <Item id="plain" label="Plain" />
        </LayerProvider>
      </GestureOwnerViewProvider>,
    );
    expect(last()).toMatchObject({
      testID: 'i-swipe',
      owns: {left: true, right: true},
    });
    expect(seen.every(entry => entry.testID === 'i-swipe')).toBe(true);
    act(() =>
      findByTestID(tree.root, 'i-swipe').props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 48}},
      }),
    );

    const trailingOnly = recordingFrame();
    const tree2 = mount(
      <GestureOwnerViewProvider component={trailingOnly.Frame}>
        <LayerProvider>
          <Item
            id="l"
            label="Trailing"
            swipeBehavior="reveal"
            swipeActions={{trailing: [ARCHIVE]}}
          />
        </LayerProvider>
      </GestureOwnerViewProvider>,
    );
    expect(trailingOnly.last().owns).toEqual({left: true});
    act(() =>
      findByTestID(tree2.root, 'l-swipe').props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 48}},
      }),
    );
    // The panel's entries lay out as onLayout would on a device (Item.swipe.test's `layout`).
    const panel = findByTestID(tree2.root, 'l-swipe-trailing');
    const entries = panel.findAll(
      node =>
        typeof node.type === 'string' &&
        typeof node.props.onLayout === 'function',
    )[0]!;
    act(() =>
      entries.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 144, height: 48}},
      }),
    );
    // Drag the row open (right-to-left), then it rests: now it owns both directions (closing is its drag).
    finger(findByText(tree2.root, 'Trailing'), 250, 100)
      .drag(60, 100, 400)
      .release();
    act(() => jest.advanceTimersByTime(3000));
    expect(trailingOnly.last().owns).toEqual({left: true, right: true});
  });

  it('Slider: both directions; disabled owns nothing', () => {
    const {Frame, last} = recordingFrame();
    const tree = mount(
      <GestureOwnerViewProvider component={Frame}>
        <Slider
          id="s"
          label="Volume"
          value={40}
          min={0}
          max={100}
          onChange={() => undefined}
        />
      </GestureOwnerViewProvider>,
    );
    expect(last().owns).toEqual({left: true, right: true});
    act(() =>
      tree.update(
        <GestureOwnerViewProvider component={Frame}>
          <Slider
            id="s"
            label="Volume"
            value={40}
            min={0}
            max={100}
            onChange={() => undefined}
            isDisabled
          />
        </GestureOwnerViewProvider>,
      ),
    );
    expect(last().owns).toEqual({});
  });

  it('Switch: the drawn track is the frame, owning both directions; disabled owns nothing', () => {
    const {Frame, last} = recordingFrame();
    const at = (props: {isDisabled?: boolean} = {}) => (
      <GestureOwnerViewProvider component={Frame}>
        <Switch
          id="s"
          label="Wi-Fi"
          value={false}
          onChange={() => undefined}
          {...props}
        />
      </GestureOwnerViewProvider>
    );
    const tree = mount(at());
    expect(last().owns).toEqual({left: true, right: true});
    expect(last().testID).toBe('s-track');
    act(() => tree.update(at({isDisabled: true})));
    expect(last().owns).toEqual({});
  });

  it('Carousel: releasesScroll; owns follow the scroll extent (leading edge: left only)', () => {
    const {Frame, last} = recordingFrame();
    const tree = mount(
      <GestureOwnerViewProvider component={Frame}>
        <Carousel hasButtons={false}>
          <Text>One</Text>
          <Text>Two</Text>
        </Carousel>
      </GestureOwnerViewProvider>,
    );
    expect(last()).toMatchObject({releasesScroll: true, owns: {}});
    const scroller = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        node.props.horizontal === true &&
        typeof node.props.onScroll === 'function',
    )[0]!;
    act(() =>
      scroller.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 100}},
      }),
    );
    act(() => scroller.props.onContentSizeChange(900, 100));
    expect(last().owns).toEqual({left: true});
    act(() =>
      scroller.props.onScroll({nativeEvent: {contentOffset: {x: 200, y: 0}}}),
    );
    expect(last().owns).toEqual({left: true, right: true});
    act(() =>
      scroller.props.onScroll({nativeEvent: {contentOffset: {x: 600, y: 0}}}),
    );
    expect(last().owns).toEqual({right: true});
  });

  it('G2: nested frames carry their depth — a swipe row inside a Carousel is depth 1, the Carousel 0 — so a provider can prefer the innermost', () => {
    const depths = new Map<string, number | undefined>();
    function Frame({
      owns: _owns,
      releasesScroll,
      depth,
      ref,
      ...props
    }: OwnerViewProps): React.JSX.Element {
      depths.set(
        releasesScroll === true ? 'carousel' : String(props.testID),
        depth,
      );
      return <View ref={ref} {...props} />;
    }
    mount(
      <GestureOwnerViewProvider component={Frame}>
        <Carousel hasButtons={false}>
          <Item
            id="row"
            label="Weekly digest"
            swipeActions={{leading: [ENTRY], trailing: [ARCHIVE]}}
          />
          <Text>Two</Text>
        </Carousel>
      </GestureOwnerViewProvider>,
    );
    expect(depths.get('carousel')).toBe(0);
    expect(depths.get('row-swipe')).toBe(1);
    // The default frame drops it: nothing reaches the host View.
    const plain = mount(
      <Item id="plain" label="Alone" swipeActions={{leading: [ENTRY]}} />,
    );
    expect(findByTestID(plain.root, 'plain-swipe').props.depth).toBeUndefined();
  });

  it('Toast: its card is the frame while shown', () => {
    const {Frame, seen} = recordingFrame();
    mount(
      <GestureOwnerViewProvider component={Frame}>
        <LayerProvider>
          <Toast body="Saved" isAutoHide={false} onDismiss={() => undefined} />
        </LayerProvider>
      </GestureOwnerViewProvider>,
    );
    act(() => jest.advanceTimersByTime(1000));
    expect(
      seen.some(entry => entry.owns.left === true && entry.owns.right === true),
    ).toBe(true);
  });
});
