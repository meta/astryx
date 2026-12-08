// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file NavigationStack.presentedStart.test.tsx
 * @input vitest (jsdom), @testing-library/react, NavigationStack, a recording
 *   stand-in for Element.animate, a frame clock the test runs, and a card
 *   width (jsdom lays nothing out)
 * @output Checks that a push and a pop that a tap starts reach the screen at
 *   the start of their curve. The stand-in models a screen that presents each
 *   frame two frames after the page runs it, as WebKit on iOS does. It
 *   samples each animation at that presentation. An animation the page does
 *   not date starts when the screen first presents it.
 * @position Testing. Real engines prove the motion itself in
 *   __tests__/NavigationStack.interaction.browser.spec.ts; only a film of a
 *   physical iPhone shows what its screen presents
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
/** How many frames after the page runs a frame the screen presents it. */
const PRESENT_LAG_FRAMES = 2;
const WIDTH = 390;

interface Played {
  element: Element;
  keyframes: Keyframe[];
  /** Whether the page wrote the start before the browser committed it. */
  datedByPage: boolean;
  /** The page time of the frame that committed it, once one has. */
  committedIn: number | null;
  animation: {startTime: number | null};
  commit: (presentedAt: number) => void;
}

let clock = 0;
let nextFrameId = 1;
let frameCallbacks = new Map<number, FrameRequestCallback>();
let played: Played[] = [];
let uncommitted: Played[] = [];
const originalAnimate = Element.prototype.animate;
const clientWidth = Object.getOwnPropertyDescriptor(
  HTMLElement.prototype,
  'clientWidth',
);

/**
 * An `Element.animate` stand-in. An animation is pending until the frame that
 * commits it. The page may date it first (`startTime`); otherwise it starts
 * where the screen presents that frame.
 */
function animate(
  this: Element,
  keyframes: Keyframe[] | PropertyIndexedKeyframes | null,
  options?: number | KeyframeAnimationOptions,
): Animation {
  const timing =
    typeof options === 'number' ? {duration: options} : (options ?? {});
  let startTime: number | null = null;
  let committed = false;
  let resolveReady: (value: Animation) => void = () => {};
  let rejectFinished: (reason: unknown) => void = () => {};
  const ready = new Promise<Animation>(resolve => {
    resolveReady = resolve;
  });
  const finished = new Promise<Animation>((_resolve, reject) => {
    rejectFinished = reject;
  });
  finished.catch(() => {});
  const record: Played = {
    element: this,
    keyframes: (keyframes ?? []) as Keyframe[],
    datedByPage: false,
    committedIn: null,
    animation: undefined as unknown as {startTime: number | null},
    commit: presentedAt => {
      if (committed) {
        return;
      }
      committed = true;
      record.committedIn = clock;
      startTime ??= presentedAt;
      resolveReady(animation as unknown as Animation);
    },
  };
  const animation = {
    get startTime() {
      return startTime;
    },
    set startTime(value: number | null) {
      if (!committed && value != null) {
        record.datedByPage = true;
      }
      startTime = value;
    },
    currentTime: null as number | null,
    playState: 'running' as AnimationPlayState,
    pending: true,
    ready,
    finished,
    effect: {
      target: this,
      getTiming: () => ({delay: 0, ...timing}),
      getKeyframes: () => record.keyframes,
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
  };
  record.animation = animation;
  played.push(record);
  uncommitted.push(record);
  return animation as unknown as Animation;
}

/**
 * One frame: the clock moves on, the frame's callbacks run, the browser
 * commits the frame's new animations, and the screen presents the frame
 * PRESENT_LAG_FRAMES later.
 */
async function runFrame() {
  clock += FRAME_MS;
  const due = [...frameCallbacks.values()];
  frameCallbacks = new Map();
  await act(async () => {
    for (const callback of due) {
      callback(clock);
    }
  });
  const presentedAt = clock + PRESENT_LAG_FRAMES * FRAME_MS;
  for (const record of uncommitted.splice(0)) {
    record.commit(presentedAt);
  }
  await act(async () => {});
}

async function runFrames(count: number) {
  for (let index = 0; index < count; index++) {
    await runFrame();
  }
}

/**
 * How far into its curve the first presented frame that holds a card's
 * travel shows it (ms), and whether the page dated that travel's start. The
 * frame that commits an animation is the first to hold it.
 */
function firstPresented(card: Element | null) {
  const travel = played.find(
    record =>
      record.element === card &&
      record.keyframes.some(keyframe => 'translate' in keyframe),
  );
  const start = travel?.animation.startTime;
  if (travel == null || start == null || travel.committedIn == null) {
    return null;
  }
  const presented = travel.committedIn + PRESENT_LAG_FRAMES * FRAME_MS;
  return {intoCurve: presented - start, datedByPage: travel.datedByPage};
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
  nextFrameId = 1;
  frameCallbacks = new Map();
  played = [];
  uncommitted = [];
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    const id = nextFrameId++;
    frameCallbacks.set(id, callback);
    return id;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    frameCallbacks.delete(id);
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
  Element.prototype.animate = originalAnimate;
  if (clientWidth != null) {
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', clientWidth);
  }
});

describe('a change a tap starts, on a screen that presents frames late', () => {
  it('a push reaches the screen at the start of its curve', async () => {
    render(<Harness />);
    await runFrames(4);
    fireEvent.click(screen.getByRole('button', {name: 'General'}));
    await runFrames(8);

    const first = firstPresented(screenCard('General'));
    expect(first, 'the pushed card travels').not.toBeNull();
    expect(
      first?.intoCurve,
      `the push's first presented frame is ${first?.intoCurve.toFixed(1)} ms into its curve; the page ${first?.datedByPage === true ? 'dated' : 'did not date'} its start`,
    ).toBeLessThanOrEqual(FRAME_MS + 0.01);
  });

  it('a pop reaches the screen at the start of its curve', async () => {
    render(<Harness initial={['General']} />);
    await runFrames(4);
    fireEvent.click(backButton()!);
    await runFrames(8);

    const first = firstPresented(screenCard('General'));
    expect(first, 'the popped card travels').not.toBeNull();
    expect(
      first?.intoCurve,
      `the pop's first presented frame is ${first?.intoCurve.toFixed(1)} ms into its curve; the page ${first?.datedByPage === true ? 'dated' : 'did not date'} its start`,
    ).toBeLessThanOrEqual(FRAME_MS + 0.01);
  });
});
