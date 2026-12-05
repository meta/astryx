// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file reducedMotion.test.ts
 * @input reducedMotion.ts, reducedMotion.stylex.ts and the timing table
 * @output Proof of the Reduced Motion policy beside the animator. Its fade is
 *   200 ms at most under every pointer. Its dip lands a change on its own
 *   timeline. Its CSS fade constants match the table.
 * @position Testing for /packages/core/src/motion/reducedMotion.ts
 */

import {afterEach, describe, expect, it, vi} from 'vitest';
import {fakeAnimate} from './__tests__/fakeWebAnimation';
import {playReducedMotionDip, reducedMotionFade} from './reducedMotion';
import {reducedMotionFadeConsts} from './reducedMotion.stylex';
import {timing} from './uikit/timing';

/** The person's settings, through `matchMedia`: no option overrides them. */
function settings(reduced: boolean, coarse: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('prefers-reduced-motion')
      ? reduced
      : query.includes('pointer: coarse')
        ? coarse
        : false,
    media: query,
  }));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('reducedMotionFade', () => {
  it('is null when motion is not reduced', () => {
    settings(false, true);
    expect(reducedMotionFade(null)).toBeNull();
  });

  it('fades 200 ms at most on easeInOut on a coarse pointer', () => {
    settings(true, true);
    const fade = reducedMotionFade(null);
    expect(fade).toEqual({
      duration: timing.reducedMotionCrossFadeMs,
      easing: 'cubic-bezier(0.42, 0, 0.58, 1)',
    });
    expect(fade?.duration).toBeGreaterThan(0);
    expect(fade?.duration).toBeLessThanOrEqual(200);
  });

  it('fades the same way on a fine pointer, with or without a touch release', () => {
    settings(true, false);
    expect(reducedMotionFade(null)?.duration).toBe(
      timing.reducedMotionCrossFadeMs,
    );
    expect(reducedMotionFade(null, {touchRelease: true})?.duration).toBe(
      timing.reducedMotionCrossFadeMs,
    );
  });
});

describe('playReducedMotionDip', () => {
  const fade = {duration: 200, easing: 'cubic-bezier(0.42, 0, 0.58, 1)'};

  function startDip(from?: number) {
    const element = document.createElement('div');
    const {animate, animations} = fakeAnimate();
    element.animate = animate;
    const land = vi.fn();
    const dip = playReducedMotionDip(element, fade, land, from);
    return {animations, land, dip};
  }

  it('fades out over half the fade, and holds at 0 until the change lands', () => {
    const {animations} = startDip();
    expect(animations).toHaveLength(1);
    const [fadeOut] = animations;
    expect(fadeOut.keyframes.map(frame => frame.opacity)).toEqual([1, 0]);
    expect(fadeOut.keyframes[0].easing).toBe(fade.easing);
    expect(fadeOut.options).toMatchObject({duration: 100, fill: 'forwards'});
  });

  it('lands the change when the fade-out ends, however late, and never on a timer', async () => {
    vi.useFakeTimers();
    try {
      const {animations, land} = startDip();
      // A main thread held far past the middle: no timer lands the change.
      vi.advanceTimersByTime(10_000);
      expect(land).not.toHaveBeenCalled();
      animations[0].finish();
      await Promise.resolve();
      expect(land).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });

  it('fades back in only after the change, from 0, over the other half', async () => {
    const {animations, land} = startDip();
    land.mockImplementation(() => {
      // The fade-in has not started while the change lands.
      expect(animations).toHaveLength(1);
    });
    animations[0].finish();
    await Promise.resolve();
    expect(land).toHaveBeenCalledOnce();
    expect(animations).toHaveLength(2);
    const fadeIn = animations[1];
    expect(fadeIn.keyframes.map(frame => frame.opacity)).toEqual([0, 1]);
    expect(fadeIn.keyframes[0].easing).toBe(fade.easing);
    expect(fadeIn.options).toMatchObject({duration: 100});
    // The fade-in holds the opacity now, so the held 0 goes.
    expect(animations[0].cancel).toHaveBeenCalled();
  });

  /** A dip whose fade-out started at 1000 ms, and the clock its landing reads. */
  async function landAt(clockAfterLanding: number) {
    const clock = vi.spyOn(performance, 'now').mockReturnValue(1100);
    const element = document.createElement('div');
    const {animate, animations} = fakeAnimate();
    element.animate = animate;
    // The landing's own work moves the clock.
    playReducedMotionDip(element, fade, () => {
      clock.mockReturnValue(clockAfterLanding);
    });
    animations[0].animation.startTime = 1000;
    animations[0].finish();
    await Promise.resolve();
    clock.mockRestore();
    return animations;
  }

  it('starts the fade-in where the fade-out ended, counting the landing', async () => {
    // Due at 1100 ms; the landing ran until 1140 ms. The fade-in is 40 ms in.
    const animations = await landAt(1140);
    expect(animations[1].animation.startTime).toBe(1100);
  });

  it('starts an on-time fade-in on time, and after a long stall still plays half of it', async () => {
    expect((await landAt(1100))[1].animation.startTime).toBe(1100);
    const stalled = await landAt(1500);
    expect(stalled[1].animation.startTime).toBe(1450);
    // That start is after the frame that runs the landing: until then, the
    // fade-in holds 0, so the change does not show.
    expect(stalled[1].options).toMatchObject({fill: 'backwards'});
  });

  it('leaves a fade-in to start on its own when the fade-out has no start time', async () => {
    const {animations} = startDip();
    animations[0].finish();
    await Promise.resolve();
    expect(animations[1].animation.startTime).toBeNull();
  });

  it('starts the fade-out where the element is (DR2)', () => {
    const {animations} = startDip(0.5);
    expect(animations[0].keyframes.map(frame => frame.opacity)).toEqual([
      0.5, 0,
    ]);
  });

  it('lands nothing once cancelled, and stops both fades', async () => {
    const {animations, land, dip} = startDip();
    dip.cancel();
    expect(animations[0].cancel).toHaveBeenCalled();
    animations[0].finish();
    await Promise.resolve();
    expect(land).not.toHaveBeenCalled();
    expect(animations).toHaveLength(1);
  });
});

describe('the CSS side of the policy', () => {
  it('holds the same fade as the table', () => {
    expect(reducedMotionFadeConsts.duration).toBe(
      `${timing.reducedMotionCrossFadeMs}ms`,
    );
    expect(reducedMotionFadeConsts.easing).toBe(
      `cubic-bezier(${timing.curves.move.join(', ')})`,
    );
  });
});
