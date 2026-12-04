// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ContextMenuTouchVisual.test.tsx
 * @input ContextMenu under a coarse pointer with its touch layer loaded, and a
 *   motion engine whose animations end when the case says so
 * @output Checks that a trigger's visual is a box only while a press grows it,
 *   and that the press reads the trigger's text cut as it lands
 * @position Unit tests of packages/core/src/ContextMenu/ContextMenu.tsx and its
 *   touch layer
 */

import {act, render, screen} from '@testing-library/react';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {ContextMenu} from './ContextMenu';
import {__loadContextMenuTouchLayerForTest} from './contextMenuTouchLoader';
import {contextMenu} from '../motion/uikit/contextMenu';

beforeAll(__loadContextMenuTouchLayerForTest, 20000);

const motion = vi.hoisted(() => ({
  ends: [] as ((isDone: boolean) => void)[],
}));

vi.mock('../motion/animator', async importOriginal => {
  const original = await importOriginal<object>();
  return {
    ...original,
    createMotionEngine: (element: HTMLElement) => {
      const animation = () => ({
        finished: new Promise<boolean>(resolve => {
          motion.ends.push(resolve);
        }),
      });
      return {
        element,
        play: animation,
        animate: animation,
        stop: () => {},
        dispose: () => {},
        get: () => 1,
        getVelocity: () => 0,
        reducedMotion: () => 'off',
      };
    },
  };
});

const observed = vi.hoisted(() => vi.fn());

vi.mock('../utils/sharedResizeObserver', async importOriginal => {
  const original = await importOriginal<{
    observeResize: (...args: unknown[]) => () => void;
  }>();
  return {
    ...original,
    observeResize: (...args: unknown[]) => {
      observed(...args);
      return original.observeResize(...args);
    },
  };
});

interface Contact {
  id: number;
  x: number;
  y: number;
}

function dispatchTouch(
  type: 'touchstart' | 'touchend',
  target: EventTarget,
  changed: Contact[],
  all: Contact[],
) {
  const event = new Event(type, {bubbles: true, cancelable: true});
  const toTouch = (contact: Contact) => ({
    identifier: contact.id,
    clientX: contact.x,
    clientY: contact.y,
    target,
  });
  Object.defineProperty(event, 'changedTouches', {value: changed.map(toTouch)});
  Object.defineProperty(event, 'touches', {value: all.map(toTouch)});
  Object.defineProperty(event, 'timeStamp', {value: performance.now()});
  target.dispatchEvent(event);
}

const advance = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });

/** Every animation the motion engine started ends, as at its rest. */
const settle = async () =>
  act(async () => {
    for (const end of motion.ends.splice(0)) {
      end(true);
    }
    await Promise.resolve();
  });

const visualOf = (trigger: HTMLElement) =>
  trigger.firstElementChild as HTMLElement;
const isBox = (trigger: HTMLElement) =>
  !visualOf(trigger).className.includes('triggerVisualNone');

// The gesture host remembers the latest event time, and each install of fake
// timers restarts `performance.now()` near 0. So every case moves the clock on.
let clockEpoch = 0;

describe('ContextMenu’s trigger visual under a finger', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockImplementation((query: string) => ({
        matches: query === '(pointer: coarse)',
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    );
    vi.useFakeTimers({
      toFake: [
        'setTimeout',
        'clearTimeout',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'performance',
        'Date',
      ],
    });
    clockEpoch += 100_000;
    vi.advanceTimersByTime(clockEpoch);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
    motion.ends.length = 0;
  });

  function renderMenus(ids: ReadonlyArray<string> = ['ctx']) {
    render(
      <>
        {ids.map(id => (
          <ContextMenu key={id} items={[{label: 'Item 1'}]} data-testid={id}>
            <div>Hold me</div>
          </ContextMenu>
        ))}
      </>,
    );
    return ids.map(id => screen.getByTestId(id));
  }

  it('is no box at rest once the touch layer has loaded, so the trigger lays out and cuts its own text', () => {
    const [trigger] = renderMenus();
    expect(isBox(trigger)).toBe(false);
  });

  it('is a box from the press until its spring back settles, and no box again after', async () => {
    const [trigger] = renderMenus();
    const finger = {id: 1, x: 20, y: 20};
    dispatchTouch('touchstart', trigger, [finger], [finger]);
    await act(async () => {});
    expect(isBox(trigger)).toBe(true);
    // Past the onset, the visual grows; a lift before the commit springs it
    // back.
    advance(200);
    dispatchTouch('touchend', trigger, [finger], []);
    await act(async () => {});
    expect(isBox(trigger)).toBe(true);
    await settle();
    expect(isBox(trigger)).toBe(false);
  });

  it('leaves another trigger no box at rest while one trigger’s long press opens its menu', async () => {
    const [held, other] = renderMenus(['held', 'other']);
    const finger = {id: 1, x: 20, y: 20};
    dispatchTouch('touchstart', held, [finger], [finger]);
    advance(contextMenu.press.menuDisplayMs);
    expect(isBox(held)).toBe(true);
    expect(isBox(other)).toBe(false);
    dispatchTouch('touchend', held, [finger], []);
    await act(async () => {});
    expect(isBox(other)).toBe(false);
  });

  it('reads the trigger’s cut as a press lands: a style set after mount, with no commit and no resize, cuts the visual’s text', async () => {
    const [trigger] = renderMenus();
    trigger.style.overflow = 'hidden';
    trigger.style.whiteSpace = 'nowrap';
    trigger.style.textOverflow = 'ellipsis';
    const finger = {id: 1, x: 20, y: 20};
    dispatchTouch('touchstart', trigger, [finger], [finger]);
    await act(async () => {});
    expect(visualOf(trigger).className).toContain('triggerVisualCut');
    dispatchTouch('touchend', trigger, [finger], []);
  });

  it('observes no trigger size for its cut as it mounts', () => {
    const [trigger] = renderMenus();
    expect(observed.mock.calls.some(([element]) => element === trigger)).toBe(
      false,
    );
  });
});
