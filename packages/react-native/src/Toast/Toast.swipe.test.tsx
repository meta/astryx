// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Toast swipe-to-dismiss, the auto-hide pause and the LayerProvider placements. Drags go through a model of React
 * Native's responder negotiation (test/responder.ts) with PanResponder reading the touch history. These tests check
 * what the views claim and set, not what VoiceOver or TalkBack do, how the gesture feels or what a device draws.
 */
import React from 'react';
import {Animated, Dimensions, Pressable, StyleSheet} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {finger} from '../../test/responder';
import {findByTestID, findByText, queryByTestID} from '../../test/tree';
import {LayerProvider} from '../Layer/LayerProvider';
import {InsetsProvider} from '../platform/insets';
import type {LayerToastConfig} from '../Layer/LayerProvider.contract';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {Toast, type ToastProps} from './Toast';
import {
  ASTRYX_SPRINGS,
  SPRING_REST_UNITLESS,
  springPhysics,
} from '../theme/springs';
import {TOAST_SWIPE} from './Toast.styles';
import {toastLeaves} from './internal/swipe';

// The test renderer has no native animation driver: a natively driven value never re-renders the view it moves.
jest.mock('../internal/nativeDriver', () => ({USE_NATIVE_DRIVER: false}));

const space = neutralTheme.light.space;
const WIDTH = 300;
const HEIGHT = 56;
const mounted: ReactTestRenderer[] = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  jest.restoreAllMocks();
});

function mount(props: Partial<ToastProps> = {}, toast?: LayerToastConfig) {
  const onDismiss = jest.fn();
  const tree = renderWithTheme(
    <LayerProvider {...(toast ? {toast} : null)}>
      <Toast
        id="t"
        body="Draft saved"
        isAutoHide={false}
        onDismiss={onDismiss}
        {...props}
      />
    </LayerProvider>,
  );
  mounted.push(tree);
  act(() => jest.advanceTimersByTime(1000)); // the entrance
  act(() =>
    findByTestID(tree.root, 't').props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: WIDTH, height: HEIGHT}},
    }),
  );
  return {tree, onDismiss};
}
const card = (tree: ReactTestRenderer) => findByTestID(tree.root, 't');
const message = (tree: ReactTestRenderer) =>
  findByText(tree.root, 'Draft saved');
const transform = (tree: ReactTestRenderer) =>
  Object.assign(
    {},
    ...((StyleSheet.flatten(card(tree).props.style)?.transform ??
      []) as object[]),
  ) as {translateX: number; translateY: number; scale: number};
const advance = (ms: number) => act(() => jest.advanceTimersByTime(ms));
type Measure = (
  callback: (x: number, y: number, width: number, height: number) => void,
) => void;
/** RN's Jest mocks never call measureInWindow back: stub it on the node's instance (its host or the View above it). */
function stubMeasure(node: ReactTestInstance, measure: Measure): void {
  const owner = node.instance ? node : node.parent;
  (owner?.instance as {measureInWindow: Measure}).measureInWindow = measure;
}

describe('Toast swipe', () => {
  it('a drag toward the bottom edge past the threshold slides the card out and dismisses with "manual"', () => {
    const {tree, onDismiss} = mount();
    const drag = finger(message(tree), 150, 500).drag(150, 540, 400);
    expect(drag.responder()?.props.testID).toBe('t');
    expect(transform(tree).translateY).toBe(40);
    expect(transform(tree).scale).toBeCloseTo(
      1 - (40 / HEIGHT) * TOAST_SWIPE.scaleMax,
    );
    expect(flattenedStyle(card(tree)).opacity).toBeCloseTo(
      1 - (40 / HEIGHT) * TOAST_SWIPE.fadeMax,
    );
    drag.drag(150, 560, 400).release();
    advance(1000);
    expect(onDismiss).toHaveBeenCalledWith('manual');
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('short of the threshold (max(0.4 × height, 48 dp)) it springs back and stays', () => {
    const {tree, onDismiss} = mount();
    finger(message(tree), 150, 500).drag(150, 530, 800).release();
    advance(1000);
    expect(onDismiss).not.toHaveBeenCalled();
    expect(transform(tree).translateY).toBe(0);
  });

  it('a drag away from the edge is not claimed; at the top placement the edge is up', () => {
    const bottom = mount();
    expect(
      finger(message(bottom.tree), 150, 500).drag(150, 420).responder()?.props
        .testID,
    ).not.toBe('t');
    const top = mount({}, {position: 'topEnd'});
    expect(
      finger(message(top.tree), 150, 100).drag(150, 180).responder()?.props
        .testID,
    ).not.toBe('t');
    finger(message(top.tree), 150, 100).drag(150, 30, 400).release();
    advance(1000);
    expect(top.onDismiss).toHaveBeenCalledWith('manual');
  });

  it('a sideways drag either way dismisses past 0.4 of the width; a flick (48 dp at 1.2 dp/ms) dismisses sooner', () => {
    const slow = mount();
    finger(message(slow.tree), 150, 500).drag(90, 500, 800).release();
    advance(1000);
    expect(slow.onDismiss).not.toHaveBeenCalled();
    finger(message(slow.tree), 150, 500)
      .drag(150 - WIDTH * 0.4 - 1, 500, 800)
      .release();
    advance(1000);
    expect(slow.onDismiss).toHaveBeenCalledWith('manual');
    const flick = mount();
    finger(message(flick.tree), 100, 500).drag(160, 500, 30, 3).release();
    advance(1000);
    expect(flick.onDismiss).toHaveBeenCalledWith('manual');
  });

  it('a drag that starts on the dismiss button takes the touch from its press once past the slop', () => {
    const {tree, onDismiss} = mount();
    const target = findByTestID(tree.root, 't-dismiss');
    const drag = finger(target, 280, 500);
    expect(drag.responder()?.props.testID).toBe('t-dismiss');
    drag.move(280, 505);
    expect(drag.responder()?.props.testID).toBe('t-dismiss'); // inside the 8 dp slop
    drag.move(280, 500 + TOAST_SWIPE.slop + 2);
    expect(drag.responder()?.props.testID).toBe('t');
    drag.release();
    advance(1000);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('auto-hide pauses while a finger is on the card and resumes with the time left', () => {
    const {tree, onDismiss} = mount({isAutoHide: true, autoHideDuration: 5000});
    advance(2000); // 1000 ms of entrance plus these: 3000 ms elapsed of 5000
    const touch = finger(message(tree), 150, 500);
    advance(10000);
    expect(onDismiss).not.toHaveBeenCalled();
    touch.release();
    advance(1999);
    expect(onDismiss).not.toHaveBeenCalled();
    advance(1);
    expect(onDismiss).toHaveBeenCalledWith('auto');
  });

  it('a short swipe springs back on the theme\u2019s quick spring from the release speed (only the axis that moved)', () => {
    const spring = jest.spyOn(Animated, 'spring');
    const {tree, onDismiss} = mount();
    // 20 dp toward the bottom edge over 100 ms (0.2 dp/ms): too short to dismiss.
    finger(message(tree), 150, 500).drag(150, 520, 100).release();
    expect(onDismiss).not.toHaveBeenCalled();
    const configs = spring.mock.calls.map(
      ([, config]) =>
        config as Animated.SpringAnimationConfig & {velocity: number},
    );
    expect(configs).toHaveLength(3); // x, y and the progress
    for (const config of configs) {
      expect(config).toMatchObject({
        toValue: 0,
        ...springPhysics(ASTRYX_SPRINGS.quick),
        overshootClamping: true,
      });
    }
    const velocities = configs.map(config => config.velocity);
    // translateX did not move: it starts from rest; translateY and the progress carry the downward speed.
    expect(velocities[0]).toBe(0);
    expect(velocities[1]).toBeGreaterThan(150);
    expect(velocities[1]).toBeLessThan(250);
    expect(velocities[2]).toBeCloseTo(velocities[1]! / HEIGHT, 3);
    // The offsets rest at half a point; the progress (0…1) at unitless thresholds.
    expect(configs[1]).toMatchObject({
      restDisplacementThreshold: 0.5,
      restSpeedThreshold: 0.5,
    });
    expect(configs[2]).toMatchObject({
      restDisplacementThreshold: SPRING_REST_UNITLESS,
      restSpeedThreshold: SPRING_REST_UNITLESS,
    });
    advance(1000);
    expect(transform(tree).translateY).toBe(0);
    spring.mockRestore();
  });

  it('a value held at its clamp springs back from rest (a drag away from the edge leaves translateY at 0: no velocity, no overshoot past it)', () => {
    const spring = jest.spyOn(Animated, 'spring');
    const {tree} = mount();
    // Down toward the edge (the vertical drag is claimed), then back up past where it started: the vertical travel is
    // clamped at 0, and the finger leaves moving up.
    finger(message(tree), 150, 500)
      .move(150, 515)
      .move(150, 530)
      .move(150, 510)
      .move(150, 490)
      .move(150, 480)
      .release();
    expect(transform(tree).translateY).toBe(0);
    const configs = spring.mock.calls.map(
      ([, config]) =>
        config as Animated.SpringAnimationConfig & {velocity: number},
    );
    expect(configs).toHaveLength(3);
    for (const config of configs) {
      expect(config.velocity).toBe(0);
    }
    spring.mockRestore();
  });

  it('Reduce Motion: a dismissing swipe fades the card out in place; a short one snaps back without a spring', () => {
    const spring = jest.spyOn(Animated, 'spring');
    const {tree, onDismiss} = mount();
    fakeAccessibilityInfo.set('reduceMotion', true);
    finger(message(tree), 150, 500).drag(150, 520, 800).release();
    expect(transform(tree).translateY).toBe(0);
    expect(spring).not.toHaveBeenCalled();
    finger(message(tree), 150, 500).drag(150, 570, 400).release();
    expect(transform(tree).translateY).toBe(0);
    advance(neutralTheme.light.motion.fast);
    expect(onDismiss).toHaveBeenCalledWith('manual');
  });
});

describe('Toast swipe release (G1)', () => {
  it('dismisses past max(0.4 × size, 48 dp) or on a real flick (48 dp at 1.2 dp/ms); nothing shorter', () => {
    expect(toastLeaves({travel: 20, speed: 3, size: 96})).toBe(false); // G1: a short drag, however fast, springs back
    expect(toastLeaves({travel: 47, speed: 0, size: 96})).toBe(false);
    expect(toastLeaves({travel: 48, speed: 0, size: 96})).toBe(true);
    expect(toastLeaves({travel: 100, speed: 1.19, size: 300})).toBe(false);
    expect(toastLeaves({travel: 100, speed: 1.2, size: 300})).toBe(true);
    expect(toastLeaves({travel: 120, speed: 0, size: 300})).toBe(true);
  });

  it('a 20 dp drag on a 96 dp card springs back', () => {
    const {tree, onDismiss} = mount();
    act(() =>
      card(tree).props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: WIDTH, height: 96}},
      }),
    );
    finger(message(tree), 150, 500).drag(150, 520, 120, 4).release();
    advance(1000);
    expect(onDismiss).not.toHaveBeenCalled();
    expect(transform(tree).translateY).toBe(0);
  });

  it('the flick is how the finger left (the last 100 ms), not the whole drag’s average', () => {
    // A slow 80 dp sideways drag that ends in a quick 30 dp flick: short of 0.4 × 300, but leaving fast.
    const flick = mount();
    finger(message(flick.tree), 100, 500)
      .drag(180, 500, 2000, 20)
      .drag(210, 500, 20, 2)
      .release();
    advance(1000);
    expect(flick.onDismiss).toHaveBeenCalledWith('manual');
    // A quick 100 dp drag that stops and is held before the release: no longer a flick.
    const held = mount();
    const touch = finger(message(held.tree), 100, 500).drag(200, 500, 40, 4);
    touch.move(200, 500, 400).release(420);
    advance(1000);
    expect(held.onDismiss).not.toHaveBeenCalled();
  });
});

describe('Toast swipe flick (G2)', () => {
  it('a slow drag past 48 dp whose last coarse step lands 2 ms after the one before springs back: one step is not a flick', () => {
    // 65 dp sideways (short of 0.4 × 300) over 800 ms, then a 5 dp step 2 ms later — what a synthetic swipe driver can
    // deliver. Read from those two samples it leaves at 2.5 dp/ms; with no second sample 16 ms back it is no flick.
    const {tree, onDismiss} = mount();
    const touch = finger(message(tree), 100, 500, 0);
    touch.drag(160, 500, 800, 8);
    touch.move(165, 500, 802);
    touch.release(803);
    advance(1000);
    expect(onDismiss).not.toHaveBeenCalled();
    expect(transform(tree).translateX).toBe(0);
  });

  it('an 11 dp downward drag in coarse steps springs back; the same drag sideways too (both platforms read one rule)', () => {
    const drags: ReadonlyArray<readonly [number, number]> = [
      [0, 11],
      [15, 0],
    ];
    for (const [dx, dy] of drags) {
      const {tree, onDismiss} = mount();
      const touch = finger(message(tree), 150, 500, 0);
      touch.drag(150 + dx, 500 + dy, 300, 3);
      touch.move(150 + dx, 500 + dy + (dy > 0 ? 1 : 0), 301);
      touch.release(302);
      advance(1000);
      expect(onDismiss).not.toHaveBeenCalled();
    }
  });
});

describe('Toast placements (LayerProvider toast config)', () => {
  const region = (tree: ReactTestRenderer) =>
    flattenedStyle(findByTestID(tree.root, 'astryx-toast-region'));

  it('defaults to core’s bottomEnd: the bottom of the safe area plus space.s4, aligned to the inline end', () => {
    const {tree} = mount();
    expect(region(tree)).toMatchObject({bottom: space.s4, end: space.s4});
    expect(region(tree).top).toBeUndefined();
    expect(region(tree).start).toBeUndefined();
  });

  it('top placements sit below the top of the safe area, newest first; start aligns to the inline start; inset adds to the gutter', () => {
    const {tree} = mount(
      {},
      {position: 'topStart', inset: {top: 56, start: 10}},
    );
    expect(region(tree)).toMatchObject({
      top: space.s4 + 56,
      flexDirection: 'column-reverse',
      start: space.s4 + 10,
    });
    expect(region(tree).bottom).toBeUndefined();
    expect(region(tree).end).toBeUndefined();
  });

  it('centred placements: bottom sits at the bottom edge, top at the top, with equal left and right margins (within 1 px); corners unchanged', () => {
    const W = 390;
    const place = (
      position: NonNullable<LayerToastConfig['position']>,
      w = W,
    ) => {
      const tree = renderWithTheme(
        <LayerProvider toast={{position}}>
          <Toast
            id="t"
            body="Photo deleted"
            isAutoHide={false}
            onDismiss={() => undefined}
          />
        </LayerProvider>,
      );
      mounted.push(tree);
      act(() => jest.advanceTimersByTime(1000));
      act(() =>
        findByTestID(tree.root, 'astryx-layer-host').props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: w, height: 300}},
        }),
      );
      return region(tree) as {
        top?: number;
        bottom?: number;
        start: number;
        end?: number;
        width: number;
        flexDirection?: string;
      };
    };
    for (const w of [W, 900]) {
      const bottom = place('bottom', w);
      expect(bottom.bottom).toBe(space.s4);
      expect(bottom.top).toBeUndefined();
      expect(bottom.end).toBeUndefined();
      expect(
        Math.abs(bottom.start - (w - bottom.start - bottom.width)),
      ).toBeLessThanOrEqual(1);
      expect(bottom.width).toBeLessThanOrEqual(space.s12 * 6);
      const top = place('top', w);
      expect(top).toMatchObject({
        top: space.s4,
        flexDirection: 'column-reverse',
      });
      expect(top.bottom).toBeUndefined();
      expect(
        Math.abs(top.start - (w - top.start - top.width)),
      ).toBeLessThanOrEqual(1);
    }
    expect(place('bottomEnd')).toMatchObject({
      bottom: space.s4,
      end: space.s4,
      width: W - 2 * space.s4,
    });
    expect(place('topStart')).toMatchObject({
      top: space.s4,
      start: space.s4,
      width: W - 2 * space.s4,
    });
  });

  it('G1: the region takes its width from the provider’s bounds (less the gutters, insets and safe area), capped at core’s maximum — never a neighbour’s width', () => {
    // A stage-sized provider: the host lays out 390 wide, with nothing in it but a narrow trigger.
    const onDismiss = jest.fn();
    const tree = renderWithTheme(
      <LayerProvider
        toast={{position: 'bottomStart', inset: {start: 4, end: 6}}}>
        <Toast
          id="t"
          body="Changes saved"
          isAutoHide={false}
          onDismiss={onDismiss}
        />
      </LayerProvider>,
    );
    mounted.push(tree);
    act(() => jest.advanceTimersByTime(1000));
    act(() =>
      findByTestID(tree.root, 'astryx-layer-host').props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 200, height: 144}},
      }),
    );
    expect(region(tree)).toMatchObject({
      width: 200 - 2 * space.s4 - 10,
      start: space.s4 + 4,
      maxWidth: space.s12 * 6,
    });
    act(() =>
      findByTestID(tree.root, 'astryx-layer-host').props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 700, height: 144}},
      }),
    );
    expect(region(tree).width).toBe(700 - 2 * space.s4 - 10); // the style's maxWidth caps it at six space.s12 steps
    // It is inside the layer host, which the provider draws after (above) the app's content.
    expect(
      findByTestID(
        findByTestID(tree.root, 'astryx-layer-host'),
        'astryx-toast-region',
      ),
    ).toBeTruthy();
  });

  it('G2: in a stage measured outside the window (further down a page), a bottom placement sits at the stage’s bottom edge, not above the stage', () => {
    // A doc-site stage: its own LayerProvider, measured when the page mounts, below the visible window. The safe-area
    // insets are the window's; none of them reaches into a host that does not touch the window's edges.
    const H = Dimensions.get('window').height;
    const insets = {top: 47, right: 0, bottom: 34, left: 0};
    const stage = (
      position: NonNullable<LayerToastConfig['position']>,
      y: number,
      height = 144,
    ) => {
      const tree = renderWithTheme(
        <InsetsProvider insets={insets}>
          <LayerProvider toast={{position}}>
            <Toast
              id="t"
              body="Copied"
              isAutoHide={false}
              onDismiss={() => undefined}
            />
          </LayerProvider>
        </InsetsProvider>,
      );
      mounted.push(tree);
      act(() => jest.advanceTimersByTime(1000));
      const host = findByTestID(tree.root, 'astryx-layer-host');
      stubMeasure(host, callback => callback(0, y, 390, height));
      act(() =>
        host.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 390, height}},
        }),
      );
      return region(tree);
    };
    // Below the window: counting the whole off-window host as covered by the bottom inset would put the
    // region's bottom the host's height above its bottom edge — above the stage, over the example's title.
    expect(stage('bottomStart', H + 600)).toMatchObject({bottom: space.s4});
    expect(stage('bottomEnd', H + 600)).toMatchObject({bottom: space.s4});
    // Above the window (scrolled past): no top inset reaches into it either.
    expect(stage('topStart', -600)).toMatchObject({top: space.s4});
    // A stage on screen, clear of both insets: the gutter only.
    expect(stage('bottomStart', 300)).toMatchObject({bottom: space.s4});
    // A host that covers the window (the app's provider) still keeps clear of both insets.
    expect(stage('bottomEnd', 0, H)).toMatchObject({
      bottom: insets.bottom + space.s4,
    });
    expect(stage('topEnd', 0, H)).toMatchObject({top: insets.top + space.s4});
  });

  it('G2: presenting a toast measures the host again, so a stage scrolled since it mounted is placed where it is now', () => {
    const H = Dimensions.get('window').height;
    let y = H + 600;
    function Raise() {
      const [shown, setShown] = React.useState(false);
      return (
        <>
          <Pressable testID="raise" onPress={() => setShown(true)} />
          {shown ? (
            <Toast
              id="t"
              body="Copied"
              isAutoHide={false}
              onDismiss={() => undefined}
            />
          ) : null}
        </>
      );
    }
    const tree = renderWithTheme(
      <InsetsProvider insets={{top: 47, right: 0, bottom: 34, left: 0}}>
        <LayerProvider toast={{position: 'bottomStart'}}>
          <Raise />
        </LayerProvider>
      </InsetsProvider>,
    );
    mounted.push(tree);
    const host = findByTestID(tree.root, 'astryx-layer-host');
    const measure = jest.fn(
      (callback: (x: number, y: number, w: number, h: number) => void) =>
        callback(0, y, 390, 144),
    );
    stubMeasure(host, measure);
    act(() =>
      host.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 144}},
      }),
    );
    // The page scrolls until the stage's bottom edge sits 10 dp above the window's, inside the 34 dp bottom inset; then
    // the toast is raised. Measured only at mount (off screen), the inset would be missed.
    y = H - 154;
    measure.mockClear();
    act(() =>
      tree.root
        .find(
          node =>
            typeof node.type !== 'string' && node.props.testID === 'raise',
        )
        .props.onPress(),
    );
    act(() => jest.advanceTimersByTime(1000));
    expect(measure).toHaveBeenCalled();
    expect(region(tree)).toMatchObject({bottom: 34 - 10 + space.s4});
  });

  it('maxVisible shows only the newest toasts (0 shows every one)', () => {
    const toasts = (max: number) => {
      const tree = renderWithTheme(
        <LayerProvider toast={{maxVisible: max}}>
          {['a', 'b', 'c'].map(name => (
            <Toast
              key={name}
              id={name}
              body={name}
              isAutoHide={false}
              onDismiss={() => undefined}
            />
          ))}
        </LayerProvider>,
      );
      mounted.push(tree);
      act(() => jest.advanceTimersByTime(1000));
      return ['a', 'b', 'c'].filter(
        name => queryByTestID(tree.root, name) !== null,
      );
    };
    expect(toasts(2)).toEqual(['b', 'c']);
    expect(toasts(0)).toEqual(['a', 'b', 'c']);
  });
});
