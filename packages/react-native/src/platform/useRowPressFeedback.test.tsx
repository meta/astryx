// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Row press model (useRowPressFeedback) on Item, ListItem and the pressable cards, driven through Pressability's
 * responder handlers with fake timers. These check what the view tree is handed (the fill's opacity value, the
 * animation's target, duration, curve and driver, the fill's corners, the Pressable props) and when; not what a device
 * draws, how a scroll view hands a touch over on a device, or how the press feels.
 */
import React from 'react';
import {Animated, Easing} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {finger} from '../../test/responder';
import {ModelScrollView} from '../../test/scrollModel';
import {selectingPlatform} from '../../test/platform';
import {findByTestID, isHost} from '../../test/tree';
import {Button} from '../Button/Button';
import {ClickableCard} from '../ClickableCard/ClickableCard';
import {RowGroup} from '../internal/rowGroup';
import {Item} from '../Item/Item';
import {List} from '../List/List';
import {ListItem} from '../List/ListItem';
import {SelectableCard} from '../SelectableCard/SelectableCard';
import {Dialog} from '../Dialog/Dialog';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {
  PRESS_FLASH_MS,
  PRESS_ONSET_MS,
  PRESS_RELEASE_EASING,
  PRESS_SLOP,
} from './constants';
import {
  cornerRadiiOf,
  useRowPressFeedback,
  type RowPressFeedback,
} from './useRowPressFeedback';
import {selectionFill} from '../internal/selection';

type TimingConfig = Animated.TimingAnimationConfig & {toValue: number};

const LIGHT = neutralTheme.light;
const MEDIUM = LIGHT.motion.medium;
const PRESSED = LIGHT.color.overlayPressed;
const isFade = (config: Animated.TimingAnimationConfig) =>
  config.toValue === 0 && config.duration === MEDIUM;

/** Animated.timing where the release fade lands at once, so the value can be read after it; others run as usual. */
function instantFade() {
  const original = Animated.timing;
  return jest.spyOn(Animated, 'timing').mockImplementation((value, config) => {
    if (!isFade(config)) {
      return original(value, config);
    }
    return {
      start: callback => {
        (value as Animated.Value).setValue((config as TimingConfig).toValue);
        callback?.({finished: true});
      },
      stop: () => {},
      reset: () => {},
    };
  });
}
const fadeCalls = (timing: jest.SpyInstance) =>
  timing.mock.calls.filter(([, config]) =>
    isFade(config as Animated.TimingAnimationConfig),
  );

const read = (value: Animated.Value) =>
  (value as unknown as {__getValue(): number}).__getValue();

function touch(pageY = 4): unknown {
  const nativeEvent = {
    changedTouches: [],
    touches: [],
    identifier: 1,
    locationX: 4,
    locationY: pageY,
    pageX: 4,
    pageY,
    target: 1,
    timestamp: 0,
  };
  return {
    nativeEvent,
    currentTarget: {measure: () => {}},
    target: 1,
    persist: () => {},
  };
}

function pressHost(node: ReactTestInstance): ReactTestInstance {
  for (
    let current: ReactTestInstance | null = node;
    current;
    current = current.parent
  ) {
    if (
      isHost(current) &&
      typeof current.props.onResponderGrant === 'function'
    ) {
      return current;
    }
  }
  throw new Error('pressHost: no responder on the node or its ancestors');
}

function send(
  host: ReactTestInstance,
  name: 'onResponderGrant' | 'onResponderRelease' | 'onResponderTerminate',
) {
  act(() => {
    (host.props[name] as (event: unknown) => void)(touch());
  });
}
const advance = (ms: number) =>
  act(() => {
    jest.advanceTimersByTime(ms);
  });

/** The fill element (the composite Animated.View): its raw style keeps the Animated.Value. */
function fillNode(tree: ReactTestRenderer): ReactTestInstance | null {
  const found = tree.root.findAll(
    node =>
      !isHost(node) &&
      Array.isArray(node.props.style) &&
      node.props.style.some(
        (part: unknown) =>
          part !== null &&
          typeof part === 'object' &&
          (part as {opacity?: unknown}).opacity instanceof Animated.Value,
      ),
  );
  return found[0] ?? null;
}
/** The fill's opacity; 0 while it is not mounted yet (it mounts at the row's first press-in). */
function fillOpacity(tree: ReactTestRenderer): number {
  const node = fillNode(tree);
  if (!node) {
    return 0;
  }
  const part = (
    node.props.style as Array<{opacity?: Animated.Value} | null>
  ).find(entry => entry?.opacity instanceof Animated.Value)!;
  return read(part.opacity!);
}
/**
 * The fill's resolved style. The fill mounts at a row's first press-in, so a tree with none yet gets one press on its
 * first press target (a whole tap; the fill has faded out before the test goes on).
 */
function fillStyle(tree: ReactTestRenderer): Record<string, unknown> {
  if (!fillNode(tree)) {
    const host = tree.root.findAll(
      node => isHost(node) && typeof node.props.onResponderGrant === 'function',
    )[0];
    if (host) {
      // A whole tap, then the fill back at rest (the release fade is an animation the test does not run here).
      send(host, 'onResponderGrant');
      advance(PRESS_ONSET_MS);
      send(host, 'onResponderRelease');
      advance(PRESS_FLASH_MS);
      const mounted = fillNode(tree);
      const part =
        mounted &&
        (mounted.props.style as Array<{opacity?: Animated.Value} | null>).find(
          entry => entry?.opacity instanceof Animated.Value,
        );
      if (part) {
        act(() => part.opacity!.stopAnimation());
      }
      if (part) {
        act(() => part.opacity!.setValue(0));
      }
    }
  }
  const node = fillNode(tree);
  if (!node) {
    throw new Error('no press fill');
  }
  return flattenedStyle(node.findAll(isHost)[0]!);
}
/** The Pressable element around a press host (the composite that holds the Pressable props). */
function pressableAround(host: ReactTestInstance): ReactTestInstance {
  for (
    let node: ReactTestInstance | null = host.parent;
    node;
    node = node.parent
  ) {
    if (!isHost(node) && 'onPress' in node.props) {
      return node;
    }
  }
  throw new Error('pressableAround: no Pressable');
}
/** A press host's own children, without Pressable's development-only debug view. */
const ownChildren = (host: ReactTestInstance) =>
  host.children.filter(
    (child): child is ReactTestInstance =>
      typeof child !== 'string' &&
      (child.type as {name?: string}).name !== 'PressabilityDebugView',
  );
const RADIUS_KEYS = /^border.*Radius$/;
const radiusOf = (style: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(style).filter(([key]) => RADIUS_KEYS.test(key)),
  );

function row(props: Partial<React.ComponentProps<typeof Item>> = {}) {
  const onClick = jest.fn();
  const tree = renderWithTheme(
    <Item id="row" label="Row" onClick={onClick} {...props} />,
  );
  return {tree, onClick, host: pressHost(findByTestID(tree.root, 'row'))};
}

beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('row press model on iOS (Item)', () => {
  it('constants are core pressGesture.ts numbers', () => {
    expect(PRESS_ONSET_MS).toBe(150);
    expect(PRESS_FLASH_MS).toBe(100);
    expect(PRESS_RELEASE_EASING).toEqual([0, 0, 0.2, 1]);
  });

  it('mounts the fill at the first press-in, not with the row (most rows are never pressed), and keeps it', () => {
    const {tree, host} = row();
    expect(fillNode(tree)).toBeNull();
    send(host, 'onResponderGrant');
    advance(PRESS_ONSET_MS - 1);
    expect(fillNode(tree)).toBeNull();
    advance(1);
    expect(fillOpacity(tree)).toBe(1);
    send(host, 'onResponderRelease');
    advance(PRESS_FLASH_MS + MEDIUM + 50);
    expect(fillNode(tree)).not.toBeNull();
  });

  it('no fill before the onset delay; full strength once it elapses', () => {
    const {tree, host} = row();
    expect(fillOpacity(tree)).toBe(0);
    send(host, 'onResponderGrant');
    advance(PRESS_ONSET_MS - 1);
    expect(fillOpacity(tree)).toBe(0);
    advance(1);
    expect(fillOpacity(tree)).toBe(1);
  });

  it('hands Pressable the onset as unstable_pressDelay', () => {
    const {host} = row();
    const pressable = pressableAround(host);
    expect(pressable.props.unstable_pressDelay).toBe(PRESS_ONSET_MS);
    expect(pressable.props.android_ripple).toBeUndefined();
  });

  it('a tap shorter than the delay flashes the fill at the lift, holds it PRESS_FLASH_MS, then fades', () => {
    const timing = instantFade();
    const {tree, host, onClick} = row();
    send(host, 'onResponderGrant');
    advance(40);
    expect(fillOpacity(tree)).toBe(0);
    send(host, 'onResponderRelease');
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(fillOpacity(tree)).toBe(1);
    advance(PRESS_FLASH_MS - 1);
    expect(fillOpacity(tree)).toBe(1);
    expect(fadeCalls(timing)).toHaveLength(0);
    advance(1);
    expect(fadeCalls(timing)).toHaveLength(1);
    expect(fillOpacity(tree)).toBe(0);
    // Pressability's own late press-out (its minimum press time) changes nothing.
    advance(200);
    expect(fadeCalls(timing)).toHaveLength(1);
  });

  it('a release animates opacity to 0 over motion.medium on the native driver with the release curve', () => {
    const timing = instantFade();
    const {tree, host} = row();
    send(host, 'onResponderGrant');
    advance(PRESS_ONSET_MS + 300);
    expect(fillOpacity(tree)).toBe(1);
    send(host, 'onResponderRelease');
    const calls = fadeCalls(timing);
    expect(calls).toHaveLength(1);
    const [value, config] = calls[0] as [Animated.Value, TimingConfig];
    expect(config).toMatchObject({
      toValue: 0,
      duration: MEDIUM,
      useNativeDriver: true,
      isInteraction: false,
    });
    const curve = Easing.bezier(...PRESS_RELEASE_EASING);
    for (const t of [0.25, 0.5, 0.75]) {
      expect(config.easing?.(t)).toBeCloseTo(curve(t));
    }
    expect(config.easing?.(0.5)).not.toBeCloseTo(
      Easing.bezier(...LIGHT.motion.easeStandard)(0.5),
      2,
    );
    expect(read(value)).toBe(0);
    act(() => {
      jest.runOnlyPendingTimers();
    });
    expect(fadeCalls(timing)).toHaveLength(1);
  });

  it('Reduce Motion: the highlight still shows, then goes with no fade', () => {
    const timing = instantFade();
    const {tree, host} = row();
    fakeAccessibilityInfo.set('reduceMotion', true);
    send(host, 'onResponderGrant');
    advance(10);
    send(host, 'onResponderRelease');
    expect(fillOpacity(tree)).toBe(1);
    advance(PRESS_FLASH_MS);
    expect(fillOpacity(tree)).toBe(0);
    expect(fadeCalls(timing)).toHaveLength(0);
    expect(
      timing.mock.calls.filter(
        ([, config]) => (config as TimingConfig).toValue === 0,
      ),
    ).toHaveLength(0);
  });

  it('a scroll that takes the touch during the delay never paints', () => {
    const {tree, host, onClick} = row();
    send(host, 'onResponderGrant');
    advance(60);
    send(host, 'onResponderTerminate');
    advance(1000);
    expect(fillOpacity(tree)).toBe(0);
    expect(onClick).not.toHaveBeenCalled();
  });

  describe('a drag that starts during the onset (scroll start) never paints', () => {
    /** The row inside the model scroll view, with the highest fill opacity seen at every 10 ms step of the gesture. */
    function scrollingRow() {
      const onClick = jest.fn();
      const tree = renderWithTheme(
        <ModelScrollView testID="scroller">
          <Item id="row" label="Row" onClick={onClick} />
        </ModelScrollView>,
      );
      let peak = 0;
      const sample = () => {
        peak = Math.max(peak, fillOpacity(tree));
      };
      const wait = (ms: number) => {
        for (let elapsed = 0; elapsed < ms; elapsed += 10) {
          advance(Math.min(10, ms - elapsed));
          sample();
        }
      };
      return {
        tree,
        onClick,
        target: findByTestID(tree.root, 'row'),
        scroller: findByTestID(tree.root, 'scroller'),
        wait,
        peak: () => peak,
        sample,
      };
    }

    it('reproduces the judge’s synthetic drag (first move ≈100 ms after down, the scroll claims later): no flash', () => {
      const {target, scroller, wait, peak, sample, onClick} = scrollingRow();
      const f = finger(target, 40, 40, 0);
      sample();
      wait(100);
      // The first move travels past the touch slop before PRESS_ONSET_MS elapses…
      f.move(40, 40 + PRESS_SLOP + 4, 100);
      sample();
      // …and the delay elapses while the finger is still down, before the scroll view's first scroll event.
      wait(PRESS_ONSET_MS);
      f.drag(40, 120, 60, 4);
      f.scroll(scroller);
      expect(f.responder()).toBe(scroller);
      wait(200);
      f.release();
      wait(400);
      expect(peak()).toBe(0);
      expect(onClick).not.toHaveBeenCalled();
    });

    it('any move past the slop cancels the pending highlight, even if the finger then lifts inside the row', () => {
      const {target, wait, peak} = scrollingRow();
      const f = finger(target, 40, 40, 0);
      wait(30);
      f.move(40 + PRESS_SLOP + 1, 40, 30);
      wait(PRESS_ONSET_MS + 50);
      f.release();
      wait(400);
      expect(peak()).toBe(0);
    });

    it('travel within the slop before the onset keeps the press: the fill shows once the delay elapses', () => {
      const {tree, target, wait} = scrollingRow();
      const f = finger(target, 40, 40, 0);
      wait(50);
      f.move(40, 40 + PRESS_SLOP, 50);
      wait(PRESS_ONSET_MS);
      expect(fillOpacity(tree)).toBe(1);
      f.release();
    });

    it('the next touch after a cancelled one paints normally', () => {
      const {tree, target, wait} = scrollingRow();
      const first = finger(target, 40, 40, 0);
      first.move(40, 40 + PRESS_SLOP * 3, 20);
      wait(PRESS_ONSET_MS + 20);
      first.release();
      wait(400);
      expect(fillOpacity(tree)).toBe(0);
      const second = finger(target, 40, 40, 1000);
      wait(PRESS_ONSET_MS + 10);
      expect(fillOpacity(tree)).toBe(1);
      second.release();
    });
  });

  it('termination after the delay clears the fill at once, with no fade', () => {
    const timing = instantFade();
    const {tree, host, onClick} = row();
    send(host, 'onResponderGrant');
    advance(PRESS_ONSET_MS + 300);
    expect(fillOpacity(tree)).toBe(1);
    send(host, 'onResponderTerminate');
    advance(0);
    expect(fillOpacity(tree)).toBe(0);
    expect(fadeCalls(timing)).toHaveLength(0);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('the shared controller’s cancel ends the press without a fade (the row does not measure travel itself)', () => {
    let feedback: RowPressFeedback | undefined;
    function Probe() {
      feedback = useRowPressFeedback();
      return null;
    }
    renderWithTheme(<Probe />);
    const props = feedback!.pressableProps;
    expect(Object.keys(props).sort()).toEqual([
      'onPressCancel',
      'onPressIn',
      'unstable_pressDelay',
    ]);
    const timing = instantFade();
    act(() => props.onPressIn?.(touch(0) as never));
    const fill = renderWithTheme(<>{feedback!.layer({pressed: true})}</>);
    expect(fillOpacity(fill)).toBe(1);
    act(() => props.onPressCancel?.('travel'));
    expect(fillOpacity(fill)).toBe(0);
    act(() => feedback!.release());
    expect(fadeCalls(timing)).toHaveLength(0);
  });

  describe('highlight and activation cancel together (rules.md R6; audit row 1, M1 regression 7)', () => {
    const KINDS: ReadonlyArray<
      [string, (onClick: jest.Mock) => React.ReactElement]
    > = [
      ['Item', onClick => <Item id="row" label="Row" onClick={onClick} />],
      [
        'ClickableCard',
        onClick => (
          <ClickableCard id="row" label="Card" onClick={onClick}>
            Body
          </ClickableCard>
        ),
      ],
    ];
    describe.each(KINDS)('%s', (_name, element) => {
      const mount = () => {
        const onClick = jest.fn();
        const tree = renderWithTheme(element(onClick));
        return {
          tree,
          onClick,
          target: pressHost(findByTestID(tree.root, 'row')),
        };
      };

      it('travel past PRESS_SLOP after the fill painted hides it at once, and the lift does not activate', () => {
        const timing = instantFade();
        const {tree, onClick, target} = mount();
        const f = finger(target, 40, 20, 0);
        advance(PRESS_ONSET_MS + 50);
        expect(fillOpacity(tree)).toBe(1);
        f.move(40 + PRESS_SLOP + 1, 20);
        expect(fillOpacity(tree)).toBe(0);
        f.drag(40, 20);
        expect(fillOpacity(tree)).toBe(0);
        f.release();
        advance(400);
        expect(onClick).not.toHaveBeenCalled();
        expect(fadeCalls(timing)).toHaveLength(0);
      });

      it('a slow 180 pt sideways drag across it (the M1 repro) neither keeps the fill nor activates', () => {
        const {tree, onClick, target} = mount();
        const f = finger(target, 20, 20, 0);
        advance(PRESS_ONSET_MS + 50);
        f.drag(200, 20, 1200, 24);
        expect(fillOpacity(tree)).toBe(0);
        f.release();
        expect(onClick).not.toHaveBeenCalled();
      });

      it('slide off and back: the fill goes at the edge and does not come back; the lift does not activate', () => {
        const {tree, onClick, target} = mount();
        const f = finger(target, 40, 42, 0, {
          frame: {x: 0, y: 0, width: 300, height: 44},
        });
        advance(PRESS_ONSET_MS + 200);
        expect(fillOpacity(tree)).toBe(1);
        f.move(40, 48);
        advance(0);
        expect(fillOpacity(tree)).toBe(0);
        f.move(40, 42);
        advance(PRESS_ONSET_MS);
        expect(fillOpacity(tree)).toBe(0);
        f.release();
        expect(onClick).not.toHaveBeenCalled();
      });
    });
  });

  it('a press that only closes an open swipe row ends with no fade', () => {
    let feedback: RowPressFeedback | undefined;
    function Probe() {
      feedback = useRowPressFeedback();
      return null;
    }
    renderWithTheme(<Probe />);
    const timing = instantFade();
    act(() => feedback!.pressableProps.onPressIn?.(touch() as never));
    act(() => feedback!.cancel());
    const fill = renderWithTheme(<>{feedback!.layer({pressed: true})}</>);
    expect(fillOpacity(fill)).toBe(0);
    expect(fadeCalls(timing)).toHaveLength(0);
  });

  it('a disabled row has no press layer and no press props', () => {
    const tree = renderWithTheme(
      <Item id="row" label="Row" onClick={jest.fn()} isDisabled />,
    );
    expect(fillNode(tree)).toBeNull();
    expect(
      pressableAround(pressHost(findByTestID(tree.root, 'row'))).props
        .unstable_pressDelay,
    ).toBeUndefined();
  });
});

describe('row press fill: colour, place and corners', () => {
  it('is color.overlayPressed, absolute, behind the row content and on top of the selected fill', () => {
    const {tree} = row({isSelected: true});
    const style = fillStyle(tree);
    expect(style).toMatchObject({
      position: 'absolute',
      backgroundColor: PRESSED,
    });
    const pressableHost = pressHost(findByTestID(tree.root, 'row'));
    expect(flattenedStyle(pressableHost).backgroundColor).toBe(
      selectionFill({tokens: LIGHT}),
    );
    // First child of the row: under the label and slots, over the row's own (selected) background.
    const firstChild = ownChildren(pressableHost)[0]!;
    expect(flattenedStyle(firstChild).backgroundColor).toBe(PRESSED);
  });

  it('the fill has no radius of its own', () => {
    let feedback: RowPressFeedback | undefined;
    function Probe() {
      feedback = useRowPressFeedback();
      return null;
    }
    renderWithTheme(<Probe />);
    // The fill mounts at the first press-in: press once, then draw the layer the hook returns after it.
    act(() => feedback!.pressableProps.onPressIn?.(touch() as never));
    const fill = renderWithTheme(<>{feedback!.layer({pressed: true})}</>);
    expect(radiusOf(fillStyle(fill))).toEqual({});
    expect(cornerRadiiOf([{padding: 4}])).toBeNull();
    expect(
      cornerRadiiOf([{borderRadius: 10}, {borderTopLeftRadius: 2}]),
    ).toEqual({borderRadius: 10, borderTopLeftRadius: 2});
  });

  it('a row standing alone keeps its own radius: the fill takes the row corners', () => {
    const {tree} = row();
    expect(radiusOf(fillStyle(tree))).toEqual({
      borderRadius: LIGHT.radius.element,
    });
  });

  it('a row in a group is square and its fill reaches the row edges (RowGroup, divided and bleed Lists)', () => {
    const grouped = renderWithTheme(
      <RowGroup>
        <Item id="row" label="Row" onClick={jest.fn()} />
      </RowGroup>,
    );
    expect(
      flattenedStyle(pressHost(findByTestID(grouped.root, 'row'))).borderRadius,
    ).toBe(0);
    expect(radiusOf(fillStyle(grouped))).toEqual({borderRadius: 0});
    for (const list of [
      <List key="d" hasDividers>
        <ListItem label="A" onClick={jest.fn()} />
      </List>,
      <List key="b" edge="bleed">
        <ListItem label="A" onClick={jest.fn()} />
      </List>,
    ]) {
      const tree = renderWithTheme(list);
      expect(radiusOf(fillStyle(tree))).toEqual({borderRadius: 0});
    }
    const padded = renderWithTheme(
      <RowGroup>
        <List>
          <ListItem label="A" onClick={jest.fn()} />
        </List>
      </RowGroup>,
    );
    expect(radiusOf(fillStyle(padded))).toEqual({
      borderRadius: LIGHT.radius.element,
    });
  });

  it('a surface ends row-group membership', () => {
    const tree = renderWithTheme(
      <RowGroup>
        <Dialog isOpen onOpenChange={() => undefined} isInline>
          <Item id="inner" label="Row" onClick={jest.fn()} />
        </Dialog>
      </RowGroup>,
    );
    expect(
      flattenedStyle(pressHost(findByTestID(tree.root, 'inner'))).borderRadius,
    ).toBe(LIGHT.radius.element);
  });
});

describe('pressable cards follow the same model (core ClickableCard/SelectableCard)', () => {
  it.each([
    [
      'ClickableCard',
      <ClickableCard
        key="c"
        id="card"
        label="Card"
        onClick={() => undefined}
      />,
    ],
    [
      'SelectableCard',
      <SelectableCard
        key="s"
        id="card"
        label="Card"
        isSelected={false}
        onChange={() => undefined}
      />,
    ],
  ])('%s: delayed fill over the content in the card corners', (_name, node) => {
    const tree = renderWithTheme(node);
    const host = pressHost(findByTestID(tree.root, 'card'));
    expect(radiusOf(fillStyle(tree))).toEqual({
      borderRadius: LIGHT.radius.container,
    });
    // Last child: over the content, as core's `::after`.
    const last = ownChildren(host).at(-1)!;
    expect(flattenedStyle(last).backgroundColor).toBe(PRESSED);
    send(host, 'onResponderGrant');
    advance(PRESS_ONSET_MS - 1);
    expect(fillOpacity(tree)).toBe(0);
    advance(1);
    expect(fillOpacity(tree)).toBe(1);
  });
});

describe('row press model on Android', () => {
  it('keeps the bounded foreground ripple, no delay, no fill', () => {
    selectingPlatform('android', () => {
      let feedback: RowPressFeedback | undefined;
      function Probe() {
        feedback = useRowPressFeedback();
        return null;
      }
      renderWithTheme(<Probe />);
      // No delay and no paint handlers: only the ripple. A drag is told from a tap by the shared press controller (the
      // library Pressable), not by the row model (supersedes M1's row-level travel tracking).
      expect(feedback!.pressableProps).toEqual({
        android_ripple: {color: PRESSED, foreground: true, borderless: false},
      });
      expect(feedback!.layer({pressed: true})).toBeNull();
    });
  });
});

describe('Buttons keep their own feedback', () => {
  it('Button paints its pressed overlay at press-in with no delay and gets no row props', () => {
    const tree = renderWithTheme(<Button id="b" label="Save" />);
    const host = pressHost(findByTestID(tree.root, 'b'));
    expect(pressableAround(host).props.unstable_pressDelay).toBeUndefined();
    expect(fillNode(tree)).toBeNull();
    send(host, 'onResponderGrant');
    const overlay = tree.root.findAll(
      node =>
        isHost(node) &&
        flattenedStyle(node).backgroundColor === PRESSED &&
        flattenedStyle(node).position === 'absolute',
    );
    expect(overlay.length).toBeGreaterThan(0);
  });
});

describe('a drag past the touch slop never activates (M1: a slow sideways drag across a Browse row must not push its page; the press controller)', () => {
  // A full-width row in a vertical list: a slow sideways drag never leaves the row's press rect and no scroll view
  // claims it (the model scroll view, like React Native's, takes only vertical travel), so Pressability alone would keep the touch
  // and send onPress at the lift.
  function sideways(
    os: 'ios' | 'android',
    element: (onClick: () => void) => React.ReactElement,
    travel: number,
  ) {
    const onClick = jest.fn();
    const tree = selectingPlatform(os, () =>
      renderWithTheme(
        <ModelScrollView testID="scroller">{element(onClick)}</ModelScrollView>,
      ),
    );
    const f = finger(findByTestID(tree.root, 'row'), 40, 40, 0);
    advance(50);
    // Slow: a step every 50 ms, the whole drag taking far longer than the onset.
    for (let step = 1; step <= 6; step += 1) {
      f.move(40 + (travel * step) / 6, 40, 50 + step * 50);
      advance(50);
    }
    f.release();
    advance(400);
    return onClick;
  }
  const itemRow = (onClick: () => void) => (
    <Item id="row" label="Row" onClick={onClick} />
  );
  const card = (onClick: () => void) => (
    <ClickableCard id="row" label="Card" onClick={onClick}>
      <></>
    </ClickableCard>
  );

  it.each(['ios', 'android'] as const)(
    '%s: an Item dragged 180 pt sideways and lifted inside does not activate',
    os => {
      expect(sideways(os, itemRow, 180)).not.toHaveBeenCalled();
    },
  );

  it.each(['ios', 'android'] as const)(
    '%s: travel within the slop is still a tap',
    os => {
      expect(sideways(os, itemRow, LIGHT.space.s2)).toHaveBeenCalledTimes(1);
    },
  );

  it('a pressable card dragged sideways does not activate either', () => {
    expect(sideways('ios', card, 180)).not.toHaveBeenCalled();
  });

  it('the next tap after a drag activates', () => {
    const onClick = jest.fn();
    const tree = renderWithTheme(
      <ModelScrollView testID="scroller">{itemRow(onClick)}</ModelScrollView>,
    );
    const target = findByTestID(tree.root, 'row');
    const drag = finger(target, 40, 40, 0);
    drag.move(40 + LIGHT.space.s2 * 4, 40, 100);
    drag.release();
    advance(400);
    expect(onClick).not.toHaveBeenCalled();
    const tap = finger(target, 40, 40, 1000);
    advance(30);
    tap.release();
    advance(400);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
