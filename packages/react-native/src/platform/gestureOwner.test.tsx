// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The gesture-ownership protocol (platform/gestureOwner). Responder-model and registry facts — which owner heard a
 * touch start, what a navigator is told — not device gesture evidence.
 */
import React from 'react';
import {ScrollView, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {finger} from '../../test/responder';
import {findByTestID} from '../../test/tree';
import {Carousel} from '../Carousel/Carousel';
import {LayerProvider} from '../Layer/LayerProvider';
import {Slider} from '../Slider/Slider';
import {Text as LibraryText} from '../Text/Text';
import {renderWithTheme} from '../../test/render';
import {
  createGestureOwnerRegistry,
  dragDirection,
  GestureOwnerProvider,
  useGestureOwner,
  useGestureOwnerRegistry,
} from './gestureOwner';
import {useScrollGestureOwner} from './dragOwner';
import type {GestureDirection, GestureOwnerRegistry} from './gestureOwner';

const mounted: renderer.ReactTestRenderer[] = [];
afterEach(() => act(() => mounted.splice(0).forEach(tree => tree.unmount())));
function mount(node: React.ReactElement) {
  const tree = renderWithTheme(node);
  mounted.push(tree);
  return tree;
}

function Owner({testID, wants}: {testID: string; wants: GestureDirection[]}) {
  const binding = useGestureOwner({
    canHandle: direction => wants.includes(direction),
  });
  return <View testID={testID} {...binding.touchProps} />;
}
function Probe({
  onRegistry,
}: {
  onRegistry: (registry: GestureOwnerRegistry | null) => void;
}) {
  onRegistry(useGestureOwnerRegistry());
  return null;
}

describe('gesture-owner registry', () => {
  it('keeps the owners of the current touch; a navigator asks by touch and direction', () => {
    const registry = createGestureOwnerRegistry();
    const row = {
      canHandle: (direction: GestureDirection) => direction === 'left',
    };
    registry.noteTouch(row, 10);
    expect(registry.wants(10, 'left')).toBe(true);
    expect(registry.wants(10, 'right')).toBe(false);
    expect(registry.wants(11, 'left')).toBe(false); // a different touch
    registry.noteTouch({canHandle: () => false}, 12); // a new touch forgets the old owners
    expect(registry.wants(12, 'left')).toBe(false);
  });

  it('records who took a touch; a touch that ended, or a navigator’s begin, starts afresh at the same key', () => {
    const registry = createGestureOwnerRegistry();
    const row = {canHandle: () => true};
    registry.noteTouch(row, 5);
    registry.claim(5, 'navigator');
    expect(registry.claimant(5)).toBe('navigator');
    registry.endTouch(5);
    expect(registry.claimant(5)).toBeNull();
    expect(registry.wants(5, 'left')).toBe(false);
    registry.noteTouch(row, 5);
    expect(registry.claimant(5)).toBeNull();
    registry.claim(5, row);
    registry.beginTouch(5);
    expect(registry.claimant(5)).toBeNull();
    expect(registry.wants(5, 'left')).toBe(false);
  });

  it('names a drag’s direction by its larger axis (physical, window coordinates)', () => {
    expect(dragDirection(12, 3)).toBe('right');
    expect(dragDirection(-12, 3)).toBe('left');
    expect(dragDirection(2, 9)).toBe('down');
    expect(dragDirection(2, -9)).toBe('up');
  });
});

describe('useGestureOwner and the providers', () => {
  it('every owner under the finger notes the touch start (onTouchStart reaches them all, whoever claims)', () => {
    let registry: GestureOwnerRegistry | null = null;
    const tree = mount(
      <LayerProvider>
        <Probe onRegistry={value => (registry = value)} />
        <Owner testID="outer" wants={['down']} />
        <View testID="wrap">
          <Owner testID="row" wants={['left']} />
        </View>
      </LayerProvider>,
    );
    finger(findByTestID(tree.root, 'row'), 100, 100, 42);
    expect(registry!.wants(42, 'left')).toBe(true);
    expect(registry!.wants(42, 'down')).toBe(false); // the other owner was not under the finger
  });

  it('a nested provider (a LayerProvider inside a stage) passes the outer registry through', () => {
    const seen: Array<GestureOwnerRegistry | null> = [];
    mount(
      <GestureOwnerProvider>
        <Probe onRegistry={value => seen.push(value)} />
        <LayerProvider>
          <Probe onRegistry={value => seen.push(value)} />
        </LayerProvider>
      </GestureOwnerProvider>,
    );
    expect(seen[0]).not.toBeNull();
    expect(seen[1]).toBe(seen[0]);
  });

  it('outside every provider an owner notes nothing and does not throw', () => {
    const tree = mount(<Owner testID="row" wants={['left']} />);
    expect(() =>
      finger(findByTestID(tree.root, 'row'), 1, 1).release(),
    ).not.toThrow();
  });

  it("a horizontal scroller wants only a direction it can still scroll (RTL: React Native's offset counts from the left, as Carousel reads it)", () => {
    let registry: GestureOwnerRegistry | null = null;
    function Scroller({isRTL}: {isRTL: boolean}) {
      const owner = useScrollGestureOwner({isRTL});
      return (
        <ScrollView horizontal testID="scroller" {...owner.scrollProps}>
          <View testID="content" />
        </ScrollView>
      );
    }
    for (const isRTL of [false, true]) {
      const tree = mount(
        <GestureOwnerProvider>
          <Probe onRegistry={value => (registry = value)} />
          <Scroller isRTL={isRTL} />
        </GestureOwnerProvider>,
      );
      const scroller = findByTestID(tree.root, 'scroller');
      act(() => {
        scroller.props.onLayout({nativeEvent: {layout: {width: 300}}});
        scroller.props.onContentSizeChange(900, 100);
      });
      const towardLeading: GestureDirection = isRTL ? 'left' : 'right';
      const towardTrailing: GestureDirection = isRTL ? 'right' : 'left';
      finger(findByTestID(tree.root, 'content'), 10, 10, 1).release();
      finger(findByTestID(tree.root, 'content'), 10, 10, 2);
      // Before any scroll event: at the leading edge.
      expect(registry!.wants(2, towardLeading)).toBe(false);
      expect(registry!.wants(2, towardTrailing)).toBe(true);
      expect(registry!.wants(2, 'down')).toBe(false);
      // React Native's raw offsets (from the content's left): LTR's leading edge is 0, RTL's is the range (600).
      const [leading, middle, trailing] = isRTL ? [600, 300, 0] : [0, 300, 600];
      act(() =>
        scroller.props.onScroll({nativeEvent: {contentOffset: {x: leading}}}),
      );
      expect([
        isRTL,
        'leading',
        registry!.wants(2, towardLeading),
        registry!.wants(2, towardTrailing),
      ]).toEqual([isRTL, 'leading', false, true]);
      act(() =>
        scroller.props.onScroll({nativeEvent: {contentOffset: {x: middle}}}),
      );
      expect([
        isRTL,
        'middle',
        registry!.wants(2, towardLeading),
        registry!.wants(2, towardTrailing),
      ]).toEqual([isRTL, 'middle', true, true]);
      act(() =>
        scroller.props.onScroll({nativeEvent: {contentOffset: {x: trailing}}}),
      );
      expect([
        isRTL,
        'trailing',
        registry!.wants(2, towardLeading),
        registry!.wants(2, towardTrailing),
      ]).toEqual([isRTL, 'trailing', true, false]);
    }
  });
});

describe('library owners register', () => {
  it('Slider: a drag along its track (not across it); a disabled Slider nothing', () => {
    let registry: GestureOwnerRegistry | null = null;
    const tree = mount(
      <GestureOwnerProvider>
        <Probe onRegistry={value => (registry = value)} />
        <Slider label="Volume" value={4} onChange={() => undefined} id="s" />
        <Slider
          label="Locked"
          value={4}
          onChange={() => undefined}
          id="d"
          isDisabled
        />
      </GestureOwnerProvider>,
    );
    const area = (id: string) =>
      tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.accessibilityRole === 'adjustable' &&
          node.props.testID === id,
      )[0]!;
    finger(area('s'), 10, 10, 3).release();
    finger(area('s'), 10, 10, 4);
    expect(registry!.wants(4, 'right')).toBe(true);
    expect(registry!.wants(4, 'left')).toBe(true);
    expect(registry!.wants(4, 'down')).toBe(false);
    finger(area('d'), 10, 10, 5);
    expect(registry!.wants(5, 'right')).toBe(false);
  });

  it('Carousel: its horizontal scroller, in a direction it can still scroll', () => {
    let registry: GestureOwnerRegistry | null = null;
    const tree = mount(
      <GestureOwnerProvider>
        <Probe onRegistry={value => (registry = value)} />
        <Carousel>
          <LibraryText>One</LibraryText>
          <LibraryText>Two</LibraryText>
        </Carousel>
      </GestureOwnerProvider>,
    );
    const scroller = tree.root.findAll(
      node => typeof node.type === 'string' && node.props.horizontal === true,
    )[0]!;
    act(() => {
      scroller.props.onLayout({
        nativeEvent: {layout: {width: 300, height: 100, x: 0, y: 0}},
      });
      scroller.props.onContentSizeChange(900, 100);
      scroller.props.onScroll({nativeEvent: {contentOffset: {x: 200, y: 0}}});
    });
    finger(scroller, 10, 10, 9);
    expect(registry!.wants(9, 'right')).toBe(true);
    expect(registry!.wants(9, 'left')).toBe(true);
  });
});
