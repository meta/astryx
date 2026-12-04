// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file createAnimator.test.ts
 * @input Vitest in jsdom, with a fake clock and fake frames, and the public
 *   animator. A recording stand-in replaces Element.animate, since jsdom runs
 *   no animations, and the spring and decay math checks the curves.
 * @output Checks `spec:AST-107` FR3 and FR6 for the factory, over every
 *   method and channel. `animate` plays the `springs.stateChange` role from a
 *   given or on-screen velocity. `decay` coasts on the normal deceleration.
 *   `shift` moves a channel by an amount and keeps its motion. It also covers
 *   `set`, `get`, `getVelocity`, `stop`, `destroy` and the promises. Reduce Motion is checked on a coarse and a fine pointer, and the
 *   handle exposes nothing internal.
 * @position Testing; the compositor run is proven in
 *   __tests__/createAnimator.interaction.browser.spec.ts
 */

import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {solveDecay} from '../motion/decay';
import {solveSpring, toSpring} from '../motion/spring';
import {springs} from '../motion/uikit/springs';
import {
  createAnimator,
  createAttachableAnimator,
  type AnimatorChannel,
  type AnimatorValues,
} from './createAnimator';

interface Recorded {
  keyframes: Keyframe[];
  options: KeyframeAnimationOptions;
  startTime: number | null;
  cancelled: boolean;
  readonly playState: string;
  ready: Promise<unknown>;
  finish(): void;
  cancel(): void;
}

let recorded: Recorded[] = [];
const FRAME_MS = 16;

/** The person's settings, through matchMedia as the animator reads them. */
function stubMedia({reduced = false, coarse = false} = {}) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('prefers-reduced-motion')
      ? reduced
      : query.includes('pointer: coarse')
        ? coarse
        : false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }));
}

beforeEach(() => {
  recorded = [];
  vi.useFakeTimers({
    toFake: [
      'setTimeout',
      'clearTimeout',
      'setInterval',
      'clearInterval',
      'performance',
      'requestAnimationFrame',
      'cancelAnimationFrame',
    ],
  });
  stubMedia();
  // Like a browser: a new animation starts at the next frame.
  HTMLElement.prototype.animate = function (keyframes, options) {
    let start: number | null = null;
    let resolveReady: () => void = () => {};
    const animation: Recorded = {
      keyframes: keyframes as Keyframe[],
      options: options as KeyframeAnimationOptions,
      get startTime() {
        return start;
      },
      set startTime(value) {
        start = value;
        resolveReady();
      },
      cancelled: false,
      get playState() {
        return this.cancelled ? 'idle' : 'running';
      },
      ready: new Promise<void>(resolve => {
        resolveReady = resolve;
      }),
      finish() {},
      cancel() {
        this.cancelled = true;
      },
    };
    requestAnimationFrame(() => {
      if (start == null && !animation.cancelled) {
        start = performance.now();
        resolveReady();
      }
    });
    recorded.push(animation);
    return animation as unknown as Animation;
  };
});

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(HTMLElement.prototype, 'animate');
  vi.useRealTimers();
});

async function advance(ms: number) {
  await vi.advanceTimersByTimeAsync(ms);
}

/** The time the browser started the latest animation, after its frame. */
async function started(): Promise<number> {
  await advance(FRAME_MS);
  const start = recorded.at(-1)?.startTime;
  if (start == null) {
    throw new Error('no animation started');
  }
  return start;
}

const STATE_CHANGE = toSpring(springs.stateChange);

function element(): HTMLElement {
  const box = document.createElement('div');
  document.body.append(box);
  return box;
}

/** A stylesheet that draws every element at `opacity` and sets nothing else. */
function stylesheetOpacity(opacity: string) {
  vi.stubGlobal('getComputedStyle', () => ({
    getPropertyValue: (property: string) =>
      property === 'opacity' ? opacity : '',
  }));
}

describe('createAnimator', () => {
  it('hands out the seven methods and destroy, and nothing of the motion module beneath', () => {
    const animator = createAnimator(element());
    expect(Object.keys(animator).sort()).toEqual(
      [
        'animate',
        'decay',
        'destroy',
        'get',
        'getVelocity',
        'set',
        'shift',
        'stop',
      ].sort(),
    );
    for (const method of Object.values(animator)) {
      expect(typeof method).toBe('function');
    }
    animator.destroy();
  });

  it('reads every channel at rest: identity', () => {
    const animator = createAnimator(element());
    expect(animator.get()).toEqual({
      x: 0,
      y: 0,
      scale: 1,
      rotate: 0,
      opacity: 1,
    });
    expect(animator.getVelocity()).toEqual({
      x: 0,
      y: 0,
      scale: 0,
      rotate: 0,
      opacity: 0,
    });
  });

  it('animate plays the springs.stateChange role on each channel', async () => {
    const box = element();
    const animator = createAnimator(box);
    const target: Record<AnimatorChannel, number> = {
      x: 120,
      y: -80,
      scale: 1.5,
      rotate: 45,
      opacity: 0.25,
    };
    const from: Record<AnimatorChannel, number> = {
      x: 0,
      y: 0,
      scale: 1,
      rotate: 0,
      opacity: 1,
    };
    void animator.animate(target);
    const start = await started();
    await advance(150);
    const t = (performance.now() - start) / 1000;
    const now = animator.get();
    for (const channel of Object.keys(target) as AnimatorChannel[]) {
      const curve = solveSpring(STATE_CHANGE, {
        from: from[channel],
        to: target[channel],
      });
      expect(now[channel]).toBeCloseTo(curve.value(t), 6);
      expect(animator.getVelocity()[channel]).toBeCloseTo(curve.velocity(t), 4);
      // Moving, not there yet.
      expect(now[channel]).not.toBeCloseTo(target[channel], 2);
    }
  });

  it('animate starts from a given velocity, and otherwise from the one on screen', async () => {
    const animator = createAnimator(element());
    void animator.animate({x: 100}, {velocity: {x: 900}});
    const start = await started();
    await advance(100);
    const t = (performance.now() - start) / 1000;
    const withVelocity = solveSpring(STATE_CHANGE, {
      from: 0,
      to: 100,
      velocity: 900,
    });
    expect(animator.get().x).toBeCloseTo(withVelocity.value(t), 6);

    // Interrupted: the new spring keeps the velocity on screen.
    const before = animator.getVelocity().x;
    expect(before).not.toBe(0);
    void animator.animate({x: 0});
    expect(animator.getVelocity().x).toBeCloseTo(before, 4);
  });

  it('animate resolves once the channels arrive, with the values at the target', async () => {
    const animator = createAnimator(element());
    let done = false;
    void animator.animate({x: 60, opacity: 0.5}).then(() => {
      done = true;
    });
    await started();
    await advance(200);
    expect(done).toBe(false);
    await advance(3000);
    expect(done).toBe(true);
    expect(animator.get().x).toBeCloseTo(60, 3);
    expect(animator.get().opacity).toBeCloseTo(0.5, 3);
  });

  it('animate resolves early when a later call takes its channels over', async () => {
    const animator = createAnimator(element());
    let done = false;
    void animator.animate({x: 300}).then(() => {
      done = true;
    });
    await started();
    await advance(50);
    animator.set({x: 10});
    await advance(0);
    expect(done).toBe(true);
    expect(animator.get().x).toBe(10);
  });

  it('a later animate or decay on a channel resolves its earlier promise where it stopped', async () => {
    const animator = createAnimator(element());
    const settled: string[] = [];
    void animator.animate({x: 300}).then(() => settled.push('first animate'));
    await started();
    await advance(60);
    const before = animator.get().x;
    void animator.animate({x: -100}).then(() => settled.push('second animate'));
    await advance(0);
    expect(settled).toEqual(['first animate']);
    // The second picks up where the first stopped on screen.
    expect(animator.get().x).toBeCloseTo(before, 0);
    await advance(40);
    void animator.decay({x: 800}).then(() => settled.push('decay'));
    await advance(0);
    expect(settled).toEqual(['first animate', 'second animate']);
    await advance(40);
    void animator.animate({x: 0});
    await advance(0);
    expect(settled).toEqual(['first animate', 'second animate', 'decay']);
  });

  it('decay coasts x and y on the normal deceleration from the velocity', async () => {
    const animator = createAnimator(element());
    let done = false;
    void animator.decay({x: 1500, y: -600}).then(() => {
      done = true;
    });
    const start = await started();
    await advance(250);
    const t = (performance.now() - start) / 1000;
    const x = solveDecay({from: 0, velocity: 1500});
    const y = solveDecay({from: 0, velocity: -600});
    expect(animator.get().x).toBeCloseTo(x.value(t), 4);
    expect(animator.get().y).toBeCloseTo(y.value(t), 4);
    expect(animator.getVelocity().x).toBeCloseTo(x.velocity(t), 2);
    await advance(10_000);
    expect(done).toBe(true);
    // The rest is where the velocity alone carries it: no bounds.
    expect(animator.get().x).toBeCloseTo(x.rest, 0);
    expect(animator.get().y).toBeCloseTo(y.rest, 0);
  });

  it('decay coasts every channel it is given on the same momentum decay', async () => {
    const animator = createAnimator(element());
    let done = false;
    void animator.decay({scale: 0.8, rotate: 90}).then(() => {
      done = true;
    });
    const start = await started();
    await advance(250);
    const t = (performance.now() - start) / 1000;
    const scale = solveDecay({from: 1, velocity: 0.8});
    const rotate = solveDecay({from: 0, velocity: 90});
    expect(animator.get().scale).toBeCloseTo(scale.value(t), 4);
    expect(animator.get().rotate).toBeCloseTo(rotate.value(t), 3);
    await advance(10_000);
    expect(done).toBe(true);
    expect(animator.get().scale).toBeCloseTo(scale.rest, 3);
    expect(animator.get().rotate).toBeCloseTo(rotate.rest, 1);
  });

  it('a decay that coasts x with rotate resolves as soon as a later call takes x over, as animate does (spec:AST-107 FR3)', async () => {
    const animator = createAnimator(element());
    let done = false;
    void animator.decay({x: 1200, rotate: 90}).then(() => {
      done = true;
    });
    await started();
    await advance(50);
    // The rotate coast runs for seconds more; taking x over still ends the
    // call where it stopped.
    animator.set({x: 0});
    await advance(0);
    expect(done).toBe(true);
    expect(animator.get().x).toBe(0);
  });

  it('a decay that coasts x with rotate, left alone, resolves once both channels stop', async () => {
    const animator = createAnimator(element());
    let done = false;
    void animator.decay({x: 1200, rotate: 90}).then(() => {
      done = true;
    });
    await started();
    await advance(500);
    expect(done).toBe(false);
    await advance(10_000);
    expect(done).toBe(true);
  });

  it('an opacity coast stops at 0 or 1', async () => {
    const animator = createAnimator(element());
    animator.set({opacity: 0.5});
    void animator.decay({opacity: -5});
    await started();
    await advance(10_000);
    expect(animator.get().opacity).toBe(0);
  });

  it('set puts values in place at once and writes them to the element', () => {
    const box = element();
    const animator = createAnimator(box);
    animator.set({x: 40, y: 8, scale: 0.5, rotate: 90, opacity: 0.3});
    expect(animator.get()).toEqual({
      x: 40,
      y: 8,
      scale: 0.5,
      rotate: 90,
      opacity: 0.3,
    });
    expect(box.style.translate).toBe('40px 8px');
    expect(box.style.scale).toBe('0.5 0.5');
    expect(box.style.rotate).toBe('90deg');
    expect(box.style.opacity).toBe('0.3');
  });

  describe('shift', () => {
    it('moves a springing channel by the amount, and its spring goes on with its velocity and target', async () => {
      const animator = createAnimator(element());
      let done = false;
      void animator.animate({y: 100}).then(() => {
        done = true;
      });
      await started();
      await advance(100);
      const before = animator.get().y;
      const velocity = animator.getVelocity().y;
      expect(velocity).not.toBe(0);

      animator.shift({y: -600});
      // The layout moved the element by +600: the channel shows the same
      // place on screen, at the same speed.
      expect(animator.get().y).toBeCloseTo(before - 600, 6);
      expect(animator.getVelocity().y).toBeCloseTo(velocity, 4);
      await advance(0);
      expect(done).toBe(false);

      const shiftedAt = performance.now();
      await advance(100);
      // One spring from the shifted value, with the velocity it had: not a
      // new motion from rest.
      const curve = solveSpring(STATE_CHANGE, {
        from: before - 600,
        to: 100,
        velocity,
      });
      expect(animator.get().y).toBeCloseTo(
        curve.value((performance.now() - shiftedAt) / 1000),
        3,
      );

      await advance(4000);
      expect(done).toBe(true);
      expect(animator.get().y).toBeCloseTo(100, 3);
    });

    it('a channel at rest takes the amount and stays there: nothing glides', async () => {
      const box = element();
      const animator = createAnimator(box);
      const animations = recorded.length;
      animator.shift({y: -600, opacity: -0.5});
      expect(animator.get()).toMatchObject({y: -600, opacity: 0.5});
      expect(animator.getVelocity()).toMatchObject({y: 0, opacity: 0});
      await advance(500);
      expect(animator.get()).toMatchObject({y: -600, opacity: 0.5});
      expect(
        recorded
          .slice(animations)
          .some(
            animation =>
              new Set(animation.keyframes.map(frame => JSON.stringify(frame)))
                .size > 1,
          ),
      ).toBe(false);
    });

    it('shifts a coasting channel whole, its end included', async () => {
      const animator = createAnimator(element());
      void animator.decay({x: 1200});
      const start = await started();
      await advance(80);
      animator.shift({x: 250});
      const t = (performance.now() - start) / 1000;
      const glide = solveDecay({from: 0, velocity: 1200});
      expect(animator.get().x).toBeCloseTo(glide.value(t) + 250, 3);
      await advance(5000);
      expect(animator.get().x).toBeCloseTo(glide.rest + 250, 1);
    });

    it.each([0.4, -0.3])(
      'goes on with a coasting opacity shifted by %d from the shifted value, and still stops at 0',
      async amount => {
        const animator = createAnimator(element());
        let done = false;
        void animator.decay({opacity: -3}).then(() => {
          done = true;
        });
        await started();
        await advance(80);
        const before = animator.get().opacity;
        const velocity = animator.getVelocity().opacity;
        expect(velocity).toBeLessThan(0);

        animator.shift({opacity: amount});
        // A shift past 1 starts the coast at 1: opacity stays between 0 and 1.
        expect(animator.get().opacity).toBeCloseTo(
          Math.min(1, before + amount),
          6,
        );
        expect(animator.getVelocity().opacity).toBeCloseTo(velocity, 4);
        await advance(0);
        expect(done).toBe(false);

        await advance(5000);
        // An opacity coast stops at 0 or 1, wherever a shift moved it from.
        expect(done).toBe(true);
        expect(animator.get().opacity).toBe(0);
      },
    );

    it('keeps a coasting opacity shifted past 1 between 0 and 1, and stops it at 1', async () => {
      const animator = createAnimator(element());
      animator.set({opacity: 0});
      void animator.decay({opacity: 3});
      await started();
      await advance(80);
      animator.shift({opacity: 0.9});

      let highest = animator.get().opacity;
      for (let step = 0; step < 50; step++) {
        await advance(20);
        highest = Math.max(highest, animator.get().opacity);
      }
      expect(highest).toBeLessThanOrEqual(1);
      expect(animator.get().opacity).toBe(1);
    });

    it('adds the amount to the opacity the stylesheet draws, at rest', () => {
      stylesheetOpacity('0.5');
      const animator = createAnimator(element());
      animator.shift({opacity: -0.2});
      expect(animator.get().opacity).toBeCloseTo(0.3, 6);
    });

    it('keeps an opacity shifted at rest between 0 and 1, as it is drawn', () => {
      const animator = createAnimator(element());
      animator.shift({opacity: 0.5});
      expect(animator.get().opacity).toBe(1);
      animator.shift({opacity: -1.5});
      expect(animator.get().opacity).toBe(0);
    });

    it('several animators shifted by different amounts in one task each show their own shift', async () => {
      const first = createAnimator(element());
      const second = createAnimator(element());
      // Two springs alike, called in one task, shifted while they wait for
      // their frame.
      void first.animate({y: 200});
      void second.animate({y: 200});
      first.shift({y: -100});
      second.shift({y: -300});
      expect(first.get().y).toBeCloseTo(-100, 6);
      expect(second.get().y).toBeCloseTo(-300, 6);
      await started();
      await advance(50);
      // Each is one spring from its own shifted value to 200, at the same
      // point of the same curve.
      const progress = (y: number, from: number) => (y - from) / (200 - from);
      expect(progress(first.get().y, -100)).toBeGreaterThan(0.01);
      expect(progress(second.get().y, -300)).toBeCloseTo(
        progress(first.get().y, -100),
        3,
      );
    });

    it('leaves channels it is not given, ignores unknown ones, and does nothing unattached or after destroy', async () => {
      const unattached = createAttachableAnimator();
      unattached.animator.shift({x: 100});
      unattached.attach(element());
      expect(unattached.animator.get().x).toBe(0);

      const animator = createAnimator(element());
      animator.set({x: 10, y: 20});
      animator.shift({x: 5, nope: 3} as AnimatorValues);
      expect(animator.get()).toMatchObject({x: 15, y: 20});
      animator.shift({});
      expect(animator.get()).toMatchObject({x: 15, y: 20});
      animator.destroy();
      animator.shift({x: 100});
      expect(animator.get().x).toBe(15);
    });
  });

  it('a call leaves the channels it is not given where they are', async () => {
    const animator = createAnimator(element());
    animator.set({y: 30, opacity: 0.5});
    void animator.animate({x: 100});
    await started();
    await advance(5000);
    expect(animator.get()).toMatchObject({x: 100, y: 30, opacity: 0.5});
  });

  it('stop halts every channel where it is on screen', async () => {
    const animator = createAnimator(element());
    let done = false;
    void animator.animate({x: 200, rotate: 30}).then(() => {
      done = true;
    });
    await started();
    await advance(120);
    animator.stop();
    const held = animator.get();
    await advance(2000);
    expect(animator.get()).toEqual(held);
    expect(held.x).toBeGreaterThan(0);
    expect(held.x).toBeLessThan(200);
    expect(animator.getVelocity().x).toBe(0);
    expect(done).toBe(true);
  });

  it('destroy stops everything; the animator does nothing after it', async () => {
    const box = element();
    const animator = createAnimator(box);
    void animator.animate({x: 200});
    await started();
    await advance(100);
    animator.destroy();
    expect(recorded.every(animation => animation.cancelled)).toBe(true);
    const count = recorded.length;
    await expect(animator.animate({x: 0})).resolves.toBeUndefined();
    await expect(animator.decay({x: 500})).resolves.toBeUndefined();
    await expect(animator.decay({scale: 1})).resolves.toBeUndefined();
    animator.set({y: 50});
    expect(() => animator.stop()).not.toThrow();
    expect(() => animator.destroy()).not.toThrow();
    expect(recorded.length).toBe(count);
    expect(animator.get().y).toBe(0);
    expect(animator.getVelocity().x).toBe(0);
  });

  it('destroy removes every listener it added (spec:AST-107 FR6)', async () => {
    const added = vi.spyOn(EventTarget.prototype, 'addEventListener');
    const removed = vi.spyOn(EventTarget.prototype, 'removeEventListener');
    try {
      const animator = createAnimator(element());
      void animator.animate({x: 200, opacity: 0.5});
      await started();
      await advance(100);
      animator.destroy();
      await advance(1000);
      expect(removed.mock.calls.length).toBe(added.mock.calls.length);
    } finally {
      added.mockRestore();
      removed.mockRestore();
    }
  });

  it('a channel it does not know is ignored: no throw, and a call with nothing it knows resolves at once', async () => {
    const box = element();
    const animator = createAnimator(box);
    const unknown = {width: 200, x: 30} as unknown as AnimatorValues;
    expect(() => animator.set(unknown)).not.toThrow();
    expect(animator.get()).toEqual({
      x: 30,
      y: 0,
      scale: 1,
      rotate: 0,
      opacity: 1,
    });
    expect(box.style.width).toBe('');
    await expect(
      animator.animate({height: 10} as unknown as AnimatorValues),
    ).resolves.toBeUndefined();
    await expect(
      animator.decay({height: 10} as unknown as AnimatorValues),
    ).resolves.toBeUndefined();
    expect(recorded).toEqual([]);
  });

  it('an empty call resolves at once and moves nothing', async () => {
    const animator = createAnimator(element());
    await expect(animator.animate({})).resolves.toBeUndefined();
    await expect(animator.decay({})).resolves.toBeUndefined();
    expect(recorded).toEqual([]);
  });

  describe('Reduce Motion (design:reduced-motion)', () => {
    it('on a coarse pointer, a move becomes a cross-fade: the travel lands while transparent', async () => {
      stubMedia({reduced: true, coarse: true});
      const animator = createAnimator(element());
      let done = false;
      void animator.animate({x: 200}).then(() => {
        done = true;
      });
      await started();
      const samples: {x: number; opacity: number}[] = [];
      for (let i = 0; i < 40; i++) {
        await advance(FRAME_MS);
        const {x, opacity} = animator.get();
        samples.push({x, opacity});
      }
      // Never a value between the ends: the move is substituted, not slowed.
      expect(samples.every(s => s.x === 0 || s.x === 200)).toBe(true);
      // It fades: opacity dips below 1, and the jump happens out of sight.
      expect(Math.min(...samples.map(s => s.opacity))).toBeLessThan(0.05);
      const jump = samples.findIndex(s => s.x === 200);
      expect(jump).toBeGreaterThan(0);
      expect(samples[jump].opacity).toBeLessThan(0.05);
      await advance(1000);
      expect(done).toBe(true);
      expect(animator.get()).toMatchObject({x: 200, opacity: 1});
    });

    it('on a fine pointer, a move lands at once', async () => {
      stubMedia({reduced: true, coarse: false});
      const animator = createAnimator(element());
      const finished = animator.animate({x: 200, scale: 2});
      expect(animator.get()).toMatchObject({x: 200, scale: 2});
      await advance(FRAME_MS);
      await expect(finished).resolves.toBeUndefined();
    });

    it('a release coast keeps its momentum: it continues the throw', async () => {
      stubMedia({reduced: true, coarse: true});
      const animator = createAnimator(element());
      void animator.decay({x: 1200});
      const start = await started();
      await advance(200);
      const t = (performance.now() - start) / 1000;
      expect(animator.get().x).toBeCloseTo(
        solveDecay({from: 0, velocity: 1200}).value(t),
        4,
      );
    });

    it('on a coarse pointer, a shifted opacity fade plays on to its own end', async () => {
      stubMedia({reduced: true, coarse: true});
      const animator = createAnimator(element());
      let done = false;
      void animator.decay({opacity: -3}).then(() => {
        done = true;
      });
      await started();
      await advance(80);
      const before = animator.get().opacity;
      expect(before).toBeLessThan(1);

      animator.shift({opacity: 0.4});
      // A shift past 1 starts the fade at 1: opacity stays between 0 and 1.
      expect(animator.get().opacity).toBeCloseTo(Math.min(1, before + 0.4), 6);
      await advance(0);
      expect(done).toBe(false);

      await advance(5000);
      // The fade finishes where it was going, wherever a shift moved it from.
      expect(done).toBe(true);
      expect(animator.get().opacity).toBe(0);
    });

    it('on a coarse pointer, a shifted opacity animation plays on to its own end', async () => {
      stubMedia({reduced: true, coarse: true});
      const animator = createAnimator(element());
      let done = false;
      void animator.animate({opacity: 0}).then(() => {
        done = true;
      });
      await started();
      await advance(80);
      const before = animator.get().opacity;
      expect(before).toBeLessThan(1);

      animator.shift({opacity: 0.4});
      // A shift past 1 starts the fade at 1: opacity stays between 0 and 1.
      expect(animator.get().opacity).toBeCloseTo(Math.min(1, before + 0.4), 6);

      await advance(5000);
      expect(done).toBe(true);
      expect(animator.get().opacity).toBe(0);
    });

    it('on a coarse pointer, a scale coast shifted before it lands keeps the amount', async () => {
      stubMedia({reduced: true, coarse: true});
      const animator = createAnimator(element());
      void animator.decay({scale: 2});
      await started();
      animator.shift({scale: 0.4});
      expect(animator.get().scale).toBeCloseTo(1.4, 6);

      await advance(5000);
      // The coast lands at its end, and the amount with it: it shifts whole.
      expect(animator.get().scale).toBeCloseTo(
        solveDecay({from: 1, velocity: 2}).rest + 0.4,
        4,
      );
    });

    it('on a coarse pointer, a rotate coast shifted before it lands keeps the amount', async () => {
      stubMedia({reduced: true, coarse: true});
      const animator = createAnimator(element());
      void animator.decay({rotate: 90});
      await started();
      animator.shift({rotate: 10});
      expect(animator.get().rotate).toBeCloseTo(10, 6);

      await advance(5000);
      expect(animator.get().rotate).toBeCloseTo(
        solveDecay({from: 0, velocity: 90}).rest + 10,
        4,
      );
    });

    it('on a coarse pointer, a shifted animate still lands on its own target', async () => {
      stubMedia({reduced: true, coarse: true});
      const animator = createAnimator(element());
      animator.set({x: 100});
      let done = false;
      void animator.animate({x: 0}).then(() => {
        done = true;
      });
      await started();
      animator.shift({x: 200});
      expect(animator.get().x).toBeCloseTo(300, 6);

      await advance(5000);
      // A spring keeps its target through a shift, so the move lands there.
      expect(done).toBe(true);
      expect(animator.get().x).toBe(0);
    });

    it.each([
      ['its fade out, on the stylesheet’s opacity', 40, null],
      ['its fade back in, on the stylesheet’s opacity', 140, null],
      ['its fade out, on an opacity the animator set', 40, 0.8],
      ['its fade back in, on an opacity the animator set', 140, 0.8],
    ])(
      'on a coarse pointer, an opacity shift during a move’s dip, in %s, carries through to where the dip comes back',
      async (_phase, at, rest) => {
        stubMedia({reduced: true, coarse: true});
        const animator = createAnimator(element());
        if (rest != null) {
          animator.set({opacity: rest});
        }
        let done = false;
        void animator.animate({x: 200}).then(() => {
          done = true;
        });
        await started();
        await advance(at);
        animator.shift({opacity: -0.4});

        await advance(5000);
        // Full motion leaves opacity at rest, and a resting channel takes the
        // amount: the dip comes back to the shifted rest.
        expect(done).toBe(true);
        expect(animator.get().x).toBe(200);
        expect(animator.get().opacity).toBeCloseTo((rest ?? 1) - 0.4, 6);
      },
    );

    it.each([
      ['its fade out', 40],
      ['its fade back in', 140],
    ])(
      'on a coarse pointer, an opacity shift during a move that names its opacity, in %s, keeps that opacity',
      async (_phase, at) => {
        stubMedia({reduced: true, coarse: true});
        const animator = createAnimator(element());
        let done = false;
        void animator.animate({x: 200, opacity: 0.5}).then(() => {
          done = true;
        });
        await started();
        await advance(at);
        animator.shift({opacity: -0.4});

        await advance(5000);
        // A spring keeps its target through a shift, its opacity included.
        expect(done).toBe(true);
        expect(animator.get().x).toBe(200);
        expect(animator.get().opacity).toBeCloseTo(0.5, 6);
      },
    );

    it('on a coarse pointer, an opacity shift during a move’s dip adds the amount to the opacity the stylesheet draws', async () => {
      stylesheetOpacity('0.5');
      stubMedia({reduced: true, coarse: true});
      const animator = createAnimator(element());
      void animator.animate({x: 200});
      await started();
      await advance(40);
      animator.shift({opacity: -0.2});

      await advance(5000);
      expect(animator.get().x).toBe(200);
      expect(animator.get().opacity).toBeCloseTo(0.3, 6);
    });

    it.each([
      ['animate', 0.2, -0.4, 0.5],
      ['rising decay', 0.2, -0.4, 1],
      ['falling decay', 1, 0.4, 0],
    ] as const)(
      'on a coarse pointer, an opacity shift during a move that takes over a running opacity %s keeps where that opacity was heading',
      async (call, from, amount, end) => {
        stubMedia({reduced: true, coarse: true});
        const animator = createAnimator(element());
        animator.set({opacity: from});
        if (call === 'animate') {
          void animator.animate({opacity: 0.5});
        } else {
          void animator.decay({opacity: call === 'rising decay' ? 3 : -3});
        }
        await started();
        await advance(20);
        void animator.animate({x: 200});
        await advance(40);
        animator.shift({opacity: amount});

        await advance(5000);
        // The opacity call's target, or its coast's end, is its own: a shift
        // keeps it, as it keeps a spring's target.
        expect(animator.get().x).toBe(200);
        expect(animator.get().opacity).toBeCloseTo(end, 6);
      },
    );

    it.each([
      ['an opacity animation', 0.1],
      ['an opacity coast', 0.6],
      ['a move that named its opacity', 0.1],
    ] as const)(
      'on a coarse pointer, an opacity shift during a move’s dip, after %s has finished, carries through to where the dip comes back',
      async (call, end) => {
        stubMedia({reduced: true, coarse: true});
        const animator = createAnimator(element());
        if (call === 'an opacity animation') {
          void animator.animate({opacity: 0.5});
        } else if (call === 'an opacity coast') {
          animator.set({opacity: 0.2});
          void animator.decay({opacity: 3});
        } else {
          void animator.animate({x: 100, opacity: 0.5});
        }
        await started();
        await advance(5000);
        void animator.animate({x: 200});
        await advance(40);
        animator.shift({opacity: -0.4});

        await advance(5000);
        // The finished call left opacity at rest. Full motion moves a resting
        // channel by the amount, so the dip comes back to the shifted rest.
        expect(animator.get().x).toBe(200);
        expect(animator.get().opacity).toBeCloseTo(end, 6);
      },
    );

    it('on a coarse pointer, a coasting opacity shifted past 1 fades on from 1 and stays between 0 and 1', async () => {
      stubMedia({reduced: true, coarse: true});
      const animator = createAnimator(element());
      void animator.decay({opacity: -3});
      await started();
      await advance(40);
      animator.shift({opacity: 0.5});

      let highest = animator.get().opacity;
      for (let step = 0; step < 20; step++) {
        await advance(10);
        highest = Math.max(highest, animator.get().opacity);
      }
      expect(highest).toBeLessThanOrEqual(1);
      await advance(5000);
      expect(animator.get().opacity).toBe(0);
    });
  });
});
