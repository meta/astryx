// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The shared press controller (pressController.ts, Pressable.tsx; docs/research/hig/rules.md R1, R6, R7): a moving
 * press, a press that slid off and back, a touch a scroll or a gesture owner took never activates, and its highlight
 * goes with it; a still tap, a still hold with no long-press affordance and an accessibility activation do activate.
 * Driven through React Native's own Pressability with the responder model (test/responder.ts) and fake timers. These
 * are responder-model facts about which handler runs, not device feel.
 */
import React from 'react';
import {Text, View} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {finger, pressHostOf} from '../../test/responder';
import {ModelScrollView, nativeScrollView} from '../../test/scrollModel';
import {findByTestID, isHost} from '../../test/tree';
import {Button} from '../Button/Button';
import {Item} from '../Item/Item';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {PRESS_RETENTION_OFFSET, PRESS_SLOP} from './constants';
import {
  GestureOwnerContext,
  type GestureOwnerRegistry,
  createGestureOwnerRegistry,
} from './gestureOwner';
import {Pressable} from './Pressable';
import {createPressTracker, isPressControlled} from './pressController';

const PRESSED = neutralTheme.light.color.overlayPressed;

beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
});

const advance = (ms: number) =>
  act(() => {
    jest.advanceTimersByTime(ms);
  });

type Target = {
  tree: ReactTestRenderer;
  host: ReactTestInstance;
  spy: jest.Mock;
};

function row(registry: GestureOwnerRegistry | null = null): Target {
  const spy = jest.fn();
  const node = <Item id="t" label="Row" onClick={spy} />;
  const tree = renderWithTheme(
    registry ? (
      <GestureOwnerContext.Provider value={registry}>
        {node}
      </GestureOwnerContext.Provider>
    ) : (
      node
    ),
  );
  return {tree, spy, host: pressHostOf(findByTestID(tree.root, 't'))};
}
function button(
  props: Partial<React.ComponentProps<typeof Button>> = {},
): Target {
  const spy = jest.fn();
  const tree = renderWithTheme(
    <Button id="t" label="Save" onClick={spy} {...props} />,
  );
  return {tree, spy, host: pressHostOf(findByTestID(tree.root, 't'))};
}
const KINDS: ReadonlyArray<[string, () => Target]> = [
  ['a row (Item)', () => row()],
  ['a button', () => button()],
];

/** A still tap at the target's point (40, 20). */
function tap(target: Target) {
  finger(target.host, 40, 20).release();
}
/** The iOS press overlay a Button draws while pressed (usePressFeedback). */
const overlayShown = (tree: ReactTestRenderer) =>
  tree.root.findAll(
    node =>
      isHost(node) &&
      node.props.pointerEvents === 'none' &&
      [node.props.style]
        .flat(3)
        .some(
          (part: unknown) =>
            (part as {backgroundColor?: string} | null)?.backgroundColor ===
            PRESSED,
        ),
  ).length > 0;

describe('press controller: constants', () => {
  it('a 10 pt travel tolerance, no press-retention margin', () => {
    expect(PRESS_SLOP).toBe(10);
    expect(PRESS_RETENTION_OFFSET).toBe(0);
  });

  it('hands Pressable a zero press-retention rect and marks the target as controlled', () => {
    const {host, tree} = button();
    expect(isPressControlled(host.props.onTouchStart)).toBe(true);
    const rn = tree.root.find(
      node =>
        !isHost(node) &&
        node.props.pressRetentionOffset !== undefined &&
        'onPressIn' in node.props,
    );
    expect(rn.props.pressRetentionOffset).toEqual({
      top: 0,
      left: 0,
      bottom: 0,
      right: 0,
    });
  });

  it("recognises the controller's handler without a property on it; an untagged function or a non-function is not controlled", () => {
    const {host} = button();
    const handler = host.props.onTouchStart as () => void;
    expect(isPressControlled(handler)).toBe(true);
    expect(Object.getOwnPropertySymbols(handler)).toHaveLength(0);
    expect(
      Object.getOwnPropertyNames(handler).filter(
        name => !['length', 'name', 'prototype'].includes(name),
      ),
    ).toEqual([]);
    expect(isPressControlled(() => {})).toBe(false);
    expect(isPressControlled(function untagged() {})).toBe(false);
    expect(isPressControlled(undefined)).toBe(false);
    expect(isPressControlled(null)).toBe(false);
    expect(isPressControlled({})).toBe(false);
    expect(isPressControlled(true)).toBe(false);
    expect(isPressControlled('onTouchStart')).toBe(false);
  });
});

describe.each(KINDS)('press controller on %s', (_name, make) => {
  it('a still tap activates', () => {
    const target = make();
    tap(target);
    expect(target.spy).toHaveBeenCalledTimes(1);
  });

  it('a press that moves 5 pt still activates (inside the tolerance)', () => {
    const target = make();
    finger(target.host, 40, 20).move(45, 20).release();
    expect(target.spy).toHaveBeenCalledTimes(1);
  });

  it('a press that moves 11 pt does not activate', () => {
    const target = make();
    finger(target.host, 40, 20).move(51, 20).release();
    expect(target.spy).not.toHaveBeenCalled();
  });

  it('a press that moves 11 pt diagonally (8, 8) does not activate: travel counts in any direction', () => {
    const target = make();
    finger(target.host, 40, 20).move(48, 28).release();
    expect(target.spy).not.toHaveBeenCalled();
  });

  it('a press that moves 40 pt and comes back to where it started does not activate', () => {
    const target = make();
    finger(target.host, 40, 20).drag(80, 20).drag(40, 20).release();
    expect(target.spy).not.toHaveBeenCalled();
  });

  it('a slow 40 pt drag after the press painted does not activate', () => {
    const target = make();
    const touch = finger(target.host, 40, 20);
    advance(300);
    touch.drag(80, 20, 400).release();
    expect(target.spy).not.toHaveBeenCalled();
  });

  it('slide off the element and back (6 pt past its edge, inside the old 30 pt retention) does not activate', () => {
    const target = make();
    // The element is 200 × 44 at (0, 0); the finger goes down 2 pt above its bottom edge.
    const touch = finger(target.host, 40, 42, 0, {
      frame: {x: 0, y: 0, width: 200, height: 44},
    });
    advance(200);
    touch.move(40, 50).move(40, 42).release();
    expect(target.spy).not.toHaveBeenCalled();
  });

  it('a still press inside its frame activates even with the frame measured', () => {
    const target = make();
    const touch = finger(target.host, 40, 20, 0, {
      frame: {x: 0, y: 0, width: 200, height: 44},
    });
    advance(200);
    touch.release();
    expect(target.spy).toHaveBeenCalledTimes(1);
  });

  it('a still hold with no long-press affordance activates on release (R3: UIButton / UITableViewCell)', () => {
    const target = make();
    const touch = finger(target.host, 40, 20);
    advance(1200);
    touch.release();
    expect(target.spy).toHaveBeenCalledTimes(1);
  });

  it('a navigator or owner that claims the touch cancels the press (gesture-owner registry, the native bridge)', () => {
    const registry = createGestureOwnerRegistry();
    const spy = jest.fn();
    const content =
      _name === 'a button' ? (
        <Button id="t" label="Save" onClick={spy} />
      ) : (
        <Item id="t" label="Row" onClick={spy} />
      );
    const tree = renderWithTheme(
      <GestureOwnerContext.Provider value={registry}>
        {content}
      </GestureOwnerContext.Provider>,
    );
    const touch = finger(
      pressHostOf(findByTestID(tree.root, 't')),
      40,
      20,
      1000,
    );
    advance(200);
    // The claim cancels the press at once (a state update: the highlight goes with it).
    act(() => registry.claim(1000, 'navigator'));
    touch.release();
    expect(spy).not.toHaveBeenCalled();
  });

  it('a claim cancels the press at once, before the release: the highlight goes with the claim (a swipe row closing on this touch)', () => {
    const registry = createGestureOwnerRegistry();
    const spy = jest.fn();
    const cancels: string[] = [];
    const tree = renderWithTheme(
      <GestureOwnerContext.Provider value={registry}>
        <Pressable
          testID="t"
          onPress={spy}
          onPressCancel={reason => cancels.push(reason)}>
          <View />
        </Pressable>
      </GestureOwnerContext.Provider>,
    );
    const touch = finger(findByTestID(tree.root, 't'), 40, 20, 3000);
    act(() => registry.claim(3000, 'navigator'));
    expect(cancels).toEqual(['claim']);
    touch.release();
    expect(spy).not.toHaveBeenCalled();
  });

  it('a scroll view that takes the touch (iOS: a user-driven scroll event) — the press never activates', () => {
    const spy = jest.fn();
    const content =
      _name === 'a button' ? (
        <Button id="t" label="Save" onClick={spy} />
      ) : (
        <Item id="t" label="Row" onClick={spy} />
      );
    const tree = renderWithTheme(
      <ModelScrollView testID="scroller">{content}</ModelScrollView>,
    );
    const touch = finger(pressHostOf(findByTestID(tree.root, 't')), 40, 20);
    touch.move(40, 26);
    touch.scroll(findByTestID(tree.root, 'scroller'), {
      contentOffset: {x: 0, y: 6},
    });
    touch.release();
    expect(spy).not.toHaveBeenCalled();
  });

  it('a scroll view that pans natively without a scroll event (no bounce at its top) — 40 pt of travel cancels', () => {
    const spy = jest.fn();
    const content =
      _name === 'a button' ? (
        <Button id="t" label="Save" onClick={spy} />
      ) : (
        <Item id="t" label="Row" onClick={spy} />
      );
    const tree = renderWithTheme(
      <ModelScrollView testID="scroller">{content}</ModelScrollView>,
    );
    finger(pressHostOf(findByTestID(tree.root, 't')), 40, 20)
      .drag(40, 60)
      .release();
    expect(spy).not.toHaveBeenCalled();
  });

  it('a touch that ends 11 pt away with no move before the release does not activate (moves coalesced into the release)', () => {
    const target = make();
    finger(target.host, 40, 20).release(16, {x: 40, y: 20 + PRESS_SLOP + 1});
    expect(target.spy).not.toHaveBeenCalled();
  });

  it('a fling-speed swipe (893 px in 40 ms) that reaches the target only as touch-down and release does not activate', () => {
    const target = make();
    finger(target.host, 40, 900).release(40, {x: 40, y: 7});
    expect(target.spy).not.toHaveBeenCalled();
  });

  it('a release 5 pt from touch-down with no move before it still activates (inside the tolerance)', () => {
    const target = make();
    finger(target.host, 40, 20).release(16, {x: 43, y: 24});
    expect(target.spy).toHaveBeenCalledTimes(1);
  });

  it('granted, then the scroll view claims the touch natively (Android: intercept → terminate) — no activation', () => {
    const spy = jest.fn();
    const content =
      _name === 'a button' ? (
        <Button id="t" label="Save" onClick={spy} />
      ) : (
        <Item id="t" label="Row" onClick={spy} />
      );
    const tree = renderWithTheme(
      <ModelScrollView testID="scroller">{content}</ModelScrollView>,
    );
    const host = pressHostOf(findByTestID(tree.root, 't'));
    const touch = finger(host, 40, 20);
    expect(touch.responder()).toBe(host);
    touch.move(40, 26);
    expect(
      nativeScrollView(findByTestID(tree.root, 'scroller')).pan(
        touch,
        'android',
      ),
    ).toBe(true);
    expect(touch.release()).toBeNull();
    advance(500);
    expect(spy).not.toHaveBeenCalled();
  });

  it('a touch-down on a scroll view still moving from a fling stops it and never activates the target under it', () => {
    const spy = jest.fn();
    const content =
      _name === 'a button' ? (
        <Button id="t" label="Save" onClick={spy} />
      ) : (
        <Item id="t" label="Row" onClick={spy} />
      );
    const tree = renderWithTheme(
      <ModelScrollView testID="scroller" decelerating>
        {content}
      </ModelScrollView>,
    );
    const touch = finger(pressHostOf(findByTestID(tree.root, 't')), 40, 20);
    expect(touch.responder()).toBe(findByTestID(tree.root, 'scroller'));
    touch.release();
    advance(500);
    expect(spy).not.toHaveBeenCalled();
  });

  it('a VoiceOver / TalkBack activation still activates (an accessibility click has no travel)', () => {
    const target = make();
    const click = {
      nativeEvent: {},
      currentTarget: target.host,
      target: target.host,
      persist: () => undefined,
    };
    act(() => target.host.props.onClick(click));
    expect(target.spy).toHaveBeenCalledTimes(1);
  });

  it('an accessibility activation after a cancelled touch still activates', () => {
    const target = make();
    finger(target.host, 40, 20).drag(80, 20).release();
    expect(target.spy).not.toHaveBeenCalled();
    advance(0);
    act(() =>
      target.host.props.onClick({
        nativeEvent: {},
        currentTarget: target.host,
        target: target.host,
        persist: () => undefined,
      }),
    );
    expect(target.spy).toHaveBeenCalledTimes(1);
  });

  it('the next still tap after a cancelled one activates', () => {
    const target = make();
    finger(target.host, 40, 20).drag(80, 20).release();
    advance(200);
    tap(target);
    expect(target.spy).toHaveBeenCalledTimes(1);
  });
});

describe('press controller: the highlight goes with the activation', () => {
  it('a button drops its pressed overlay once the finger passes the tolerance, and does not paint it again', () => {
    const {tree, host} = button();
    const touch = finger(host, 40, 20);
    expect(overlayShown(tree)).toBe(true);
    touch.move(52, 20);
    expect(overlayShown(tree)).toBe(false);
    touch.move(40, 20);
    expect(overlayShown(tree)).toBe(false);
    touch.release();
    advance(200);
    finger(host, 40, 20);
    expect(overlayShown(tree)).toBe(true);
  });

  it('the caller hears one press-out per press-in, at the cancel; a re-armed press-in is not delivered', () => {
    const calls: string[] = [];
    const tree = renderWithTheme(
      <Pressable
        testID="p"
        onPress={() => calls.push('press')}
        onPressIn={() => calls.push('in')}
        onPressOut={() => calls.push('out')}
        onPressCancel={reason => calls.push(`cancel:${reason}`)}>
        <Text>Go</Text>
      </Pressable>,
    );
    const touch = finger(findByTestID(tree.root, 'p'), 10, 18, 0, {
      frame: {x: 0, y: 0, width: 100, height: 20},
    });
    advance(200); // past Pressability's minimum press time, so its press-out is not delayed
    touch.move(10, 22); // 4 pt of travel, 2 pt past the bottom edge: Pressability's press-out
    advance(0);
    touch.move(10, 18); // back in: Pressability re-arms with a second press-in
    touch.release();
    advance(200);
    expect(calls).toEqual(['in', 'out', 'cancel:exit']);
  });

  it('a press-out Pressability delayed (a quick slide-off) is delivered once, at the cancel the re-entry causes', () => {
    const calls: string[] = [];
    const tree = renderWithTheme(
      <Pressable
        testID="p"
        onPress={() => calls.push('press')}
        onPressIn={() => calls.push('in')}
        onPressOut={() => calls.push('out')}
        onPressCancel={reason => calls.push(`cancel:${reason}`)}>
        <Text>Go</Text>
      </Pressable>,
    );
    const touch = finger(findByTestID(tree.root, 'p'), 10, 18, 0, {
      frame: {x: 0, y: 0, width: 100, height: 20},
    });
    touch.move(10, 22).move(10, 18).release();
    advance(200);
    expect(calls).toEqual(['in', 'cancel:exit', 'out']);
  });
});

describe('press controller: long press on a target with onLongPress', () => {
  it('the hold runs onLongPress and the release does not activate (and nothing re-arms it)', () => {
    const onPress = jest.fn();
    const onLongPress = jest.fn();
    const tree = renderWithTheme(
      <Pressable testID="p" onPress={onPress} onLongPress={onLongPress}>
        <View />
      </Pressable>,
    );
    const touch = finger(findByTestID(tree.root, 'p'), 10, 10);
    advance(600);
    touch.release();
    expect(onLongPress).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('press tracker (plain logic)', () => {
  const ev = (pageX: number, pageY: number, timestamp = 1) =>
    ({nativeEvent: {pageX, pageY, timestamp, touches: [{}]}}) as never;
  const end = {nativeEvent: {touches: []}} as never;

  it('accepts press-in before its touch start (no press delay) and still measures travel from touch-down', () => {
    const onCancel = jest.fn();
    const t = createPressTracker({onCancel, onReset: () => undefined});
    expect(t.pressIn(ev(0, 0))).toBe(true);
    t.touchStart(ev(0, 0));
    t.move(ev(PRESS_SLOP, 0));
    expect(t.phase()).toBe('down');
    t.move(ev(PRESS_SLOP + 1, 0));
    expect(t.phase()).toBe('cancelled');
    expect(onCancel).toHaveBeenCalledWith('travel', expect.anything(), true);
    expect(t.press(ev(PRESS_SLOP + 1, 0))).toBe(false);
  });

  it('a release more than the tolerance away cancels with reason travel even with no move before it', () => {
    const onCancel = jest.fn();
    const t = createPressTracker({onCancel, onReset: () => undefined});
    expect(t.pressIn(ev(0, 0))).toBe(true);
    t.touchStart(ev(0, 0));
    expect(t.press(ev(0, PRESS_SLOP + 1))).toBe(false);
    expect(onCancel).toHaveBeenCalledWith('travel', expect.anything(), true);
  });

  it("a touch end far away before the release's own press cancels it too (either event order)", () => {
    const t = createPressTracker({
      onCancel: () => undefined,
      onReset: () => undefined,
    });
    t.touchStart(ev(0, 0));
    expect(t.pressIn(ev(0, 0))).toBe(true);
    t.touchEnd({nativeEvent: {pageX: 0, pageY: 300, touches: []}} as never);
    expect(t.press(ev(0, 300))).toBe(false);
  });

  it('an activation with no touch in progress passes', () => {
    const t = createPressTracker({
      onCancel: () => undefined,
      onReset: () => undefined,
    });
    expect(t.press({nativeEvent: {}} as never)).toBe(true);
  });

  it('a touch end returns it to idle after the turn; the next touch starts afresh', () => {
    const onReset = jest.fn();
    const t = createPressTracker({onCancel: () => undefined, onReset});
    t.touchStart(ev(0, 0));
    t.move(ev(30, 0));
    t.touchEnd(end);
    expect(t.phase()).toBe('cancelled');
    jest.advanceTimersByTime(0);
    expect(t.phase()).toBe('idle');
    expect(onReset).toHaveBeenCalledTimes(1);
    t.touchStart(ev(0, 0, 2));
    expect(t.phase()).toBe('down');
  });
});
