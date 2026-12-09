// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file NavigationStack.tapStart.test.tsx
 * @input vitest (jsdom), @testing-library/react, NavigationStack, a recording
 *   stand-in for Element.animate, a frame clock and a document timeline the
 *   test runs, and a card width (jsdom lays nothing out)
 * @output Checks that a push and a pop that a tap starts take their start at
 *   the first frame after the tap's task, both when the browser leaves the
 *   new animations undated until that frame and when it dates them at its
 *   last frame time before the task, as WebKit on iOS 26.2 does for a pop.
 * @position Testing. Real engines prove the motion itself in
 *   __tests__/NavigationStack.interaction.browser.spec.ts
 */

import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {useState} from 'react';
import {act, fireEvent, render, screen} from '@testing-library/react';
import {
  NavigationScreen,
  NavigationStack,
  useNavigationStack,
} from './NavigationStack';

const FRAME_MS = 1000 / 60;
const WIDTH = 390;

/** How the stand-in browser dates an animation that a task makes. */
type Dating = 'at its first frame' | 'before the task';

interface Played {
  element: Element;
  keyframes: Keyframe[];
  animation: {startTime: number | null};
}

let clock = 0;
/** The document timeline's time: the time of the last frame. */
let frameTime = 0;
let dating: Dating = 'at its first frame';
let inFrame = false;
let nextFrameId = 1;
let frameCallbacks = new Map<number, FrameRequestCallback>();
let played: Played[] = [];
let undated: Played[] = [];
const originalAnimate = Element.prototype.animate;
const clientWidth = Object.getOwnPropertyDescriptor(
  HTMLElement.prototype,
  'clientWidth',
);

/**
 * An `Element.animate` stand-in. A frame dates every animation that is still
 * undated when its callbacks have run. With `dating` "before the task", an
 * animation that a task makes takes the timeline's time at once: the time
 * of the last frame before that task.
 */
function animate(
  this: Element,
  keyframes: Keyframe[] | PropertyIndexedKeyframes | null,
  options?: number | KeyframeAnimationOptions,
): Animation {
  const timing =
    typeof options === 'number' ? {duration: options} : (options ?? {});
  let startTime: number | null =
    dating === 'before the task' && !inFrame ? frameTime : null;
  let resolveReady: (value: Animation) => void = () => {};
  let rejectFinished: (reason: unknown) => void = () => {};
  const ready = new Promise<Animation>(resolve => {
    resolveReady = resolve;
  });
  const finished = new Promise<Animation>((_resolve, reject) => {
    rejectFinished = reject;
  });
  finished.catch(() => {});
  const animation = {
    get startTime() {
      return startTime;
    },
    set startTime(value: number | null) {
      startTime = value;
    },
    currentTime: null as number | null,
    // The document's timeline, as for an animation `Element.animate` makes.
    get timeline() {
      return document.timeline;
    },
    playState: 'running' as AnimationPlayState,
    pending: true,
    ready,
    finished,
    effect: {
      target: this,
      getTiming: () => ({delay: 0, ...timing}),
      getKeyframes: () => (keyframes ?? []) as Keyframe[],
    },
    cancel: vi.fn(() => {
      animation.playState = 'idle';
      rejectFinished(
        new DOMException('The animation was cancelled.', 'AbortError'),
      );
    }),
    finish: vi.fn(),
    play: vi.fn(),
    pause: vi.fn(),
    persist: vi.fn(),
    commitStyles: vi.fn(),
    updatePlaybackRate: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    resolveReady: () => resolveReady(animation as unknown as Animation),
  };
  const record: Played = {
    element: this,
    keyframes: (keyframes ?? []) as Keyframe[],
    animation,
  };
  played.push(record);
  undated.push(record);
  return animation as unknown as Animation;
}

/**
 * One frame, a frame after the last one (or once a long task ends): the
 * clock and the timeline move to its time, its callbacks run, and the
 * browser dates the animations that are still undated at that time.
 */
async function runFrame() {
  frameTime = Math.max(frameTime + FRAME_MS, clock);
  clock = frameTime;
  const due = [...frameCallbacks.values()];
  frameCallbacks = new Map();
  await act(async () => {
    inFrame = true;
    try {
      for (const callback of due) {
        callback(clock);
      }
    } finally {
      inFrame = false;
    }
  });
  for (const record of undated.splice(0)) {
    const animation = record.animation as {
      startTime: number | null;
      resolveReady: () => void;
    };
    animation.startTime ??= clock;
    animation.resolveReady();
  }
  await act(async () => {});
}

async function runFrames(count: number) {
  for (let index = 0; index < count; index++) {
    await runFrame();
  }
}

/** The start of a card's travel: its animation of `translate`. */
function travelStart(card: Element | null): number | null {
  const travel = played.find(
    record =>
      record.element === card &&
      record.keyframes.some(keyframe => 'translate' in keyframe),
  );
  return travel?.animation.startTime ?? null;
}

function Root() {
  const nav = useNavigationStack<string>();
  return (
    <button type="button" onClick={() => nav.push('General')}>
      General
    </button>
  );
}

function Harness({initial = []}: {initial?: string[]}) {
  const [path, setPath] = useState<string[]>(initial);
  return (
    <NavigationStack
      label="Settings"
      root={
        <NavigationScreen title="Settings">
          <Root />
        </NavigationScreen>
      }
      path={path}
      onPathChange={setPath}
      getKey={entry => entry}
      renderScreen={entry => (
        <NavigationScreen title={entry}>
          <p>{entry} content</p>
        </NavigationScreen>
      )}
    />
  );
}

const screenCard = (key: string) =>
  document.querySelector(`[data-navigation-screen="screen-${key}"]`);

const backButton = () =>
  screen
    .getAllByRole('button', {name: 'Settings'})
    .find(button => button.hasAttribute('data-navigation-back'));

beforeEach(() => {
  clock = 1000;
  frameTime = clock;
  dating = 'at its first frame';
  inFrame = false;
  nextFrameId = 1;
  frameCallbacks = new Map();
  played = [];
  undated = [];
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    const id = nextFrameId++;
    frameCallbacks.set(id, callback);
    return id;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    frameCallbacks.delete(id);
  });
  Object.defineProperty(document, 'timeline', {
    configurable: true,
    get: () => ({currentTime: frameTime}),
  });
  Element.prototype.animate = animate;
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    get: () => WIDTH,
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(document, 'timeline');
  Element.prototype.animate = originalAnimate;
  if (clientWidth != null) {
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', clientWidth);
  }
});

describe.each<Dating>(['at its first frame', 'before the task'])(
  'a change a tap starts, in a browser that dates a new animation %s',
  browserDating => {
    it('a push starts at the first frame after the tap', async () => {
      render(<Harness />);
      await runFrames(4);
      dating = browserDating;
      // The tap comes half a frame after the last frame.
      clock += FRAME_MS / 2;
      fireEvent.click(screen.getByRole('button', {name: 'General'}));
      const firstFrame = frameTime + FRAME_MS;
      await runFrames(4);

      expect(travelStart(screenCard('General'))).toBe(firstFrame);
    });

    it('a pop starts at the first frame after the tap', async () => {
      render(<Harness initial={['General']} />);
      await runFrames(4);
      dating = browserDating;
      clock += FRAME_MS / 2;
      fireEvent.click(backButton()!);
      const firstFrame = frameTime + FRAME_MS;
      await runFrames(4);

      expect(travelStart(screenCard('General'))).toBe(firstFrame);
    });
  },
);
