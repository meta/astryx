// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useMobileKeyboard.inset.test.tsx
 * @input useMobileKeyboard's inset path on a stand-in sheet, a stand-in visual
 *   viewport, a frame clock the test runs, and react-dom's flushSync, counted
 * @output Proves the hook lays the keyboard's inset out synchronously only when
 *   the inset changes: a reveal that leaves it where it is forces no flush
 * @position Keyboard module tests
 */

import {useRef} from 'react';
import {flushSync} from 'react-dom';
import type * as ReactDOMModule from 'react-dom';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {act, render, screen} from '@testing-library/react';
import {__resetLayoutViewportForTest} from '../utils/layoutViewport';
import {useMobileKeyboard} from './useMobileKeyboard';

// Counts the hook's synchronous layouts. Each flush still runs.
vi.mock('react-dom', async importOriginal => {
  const actual = await importOriginal<typeof ReactDOMModule>();
  return {...actual, flushSync: vi.fn(actual.flushSync)};
});

const frames = new Map<number, FrameRequestCallback>();
let nextFrame = 1;
let viewport: EventTarget & {height: number; offsetTop: number; scale: number};

// A Tall sheet's shape: the target, and its scroll area with a field.
function Sheet() {
  const ref = useRef<HTMLDivElement | null>(null);
  const {inset} = useMobileKeyboard(ref, {
    move: 'ride',
    inset: true,
    offset: 48,
  });
  return (
    <div ref={ref}>
      <div
        data-scroll-axis="y"
        data-testid="body"
        style={{paddingBottom: inset}}>
        <input aria-label="Comment" />
      </div>
    </div>
  );
}

// Runs the frames due now, as the browser does after a task.
function runFrames() {
  act(() => {
    const due = [...frames.values()];
    frames.clear();
    for (const run of due) {
      run(performance.now());
    }
  });
}

// The keyboard reports its height through the visual viewport's resize.
function report(height: number) {
  viewport.height = height;
  act(() => {
    viewport.dispatchEvent(new Event('resize'));
  });
}

beforeEach(() => {
  vi.stubGlobal('innerHeight', 800);
  viewport = Object.assign(new EventTarget(), {
    height: 800,
    offsetTop: 0,
    scale: 1,
  });
  vi.stubGlobal('visualViewport', viewport);
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    const id = nextFrame++;
    frames.set(id, callback);
    return id;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    frames.delete(id);
  });
});

afterEach(() => {
  frames.clear();
  __resetLayoutViewportForTest();
  vi.unstubAllGlobals();
});

it('forces no layout when a reveal leaves the inset where it is', () => {
  render(<Sheet />);
  vi.mocked(flushSync).mockClear();
  // The frame after the attachment reveals with no keyboard: the inset stays 0.
  runFrames();
  expect(flushSync).not.toHaveBeenCalled();
  expect(screen.getByTestId('body').style.paddingBottom).toBe('0px');
});

it('lays a changed inset out at once, and a reveal that keeps it forces no second layout', () => {
  render(<Sheet />);
  runFrames();
  const body = screen.getByTestId('body');
  vi.spyOn(body, 'getBoundingClientRect').mockReturnValue({
    x: 0,
    y: 100,
    top: 100,
    left: 0,
    right: 400,
    bottom: 800,
    width: 400,
    height: 700,
    toJSON: () => ({}),
  });
  act(() => {
    screen.getByRole('textbox', {name: 'Comment'}).focus();
  });
  runFrames();
  vi.mocked(flushSync).mockClear();

  // A 300 px keyboard: the body ends 348 px under its top, offset included.
  report(500);
  runFrames();
  expect(flushSync).toHaveBeenCalledTimes(1);
  expect(body.style.paddingBottom).toBe('348px');

  // The same keyboard reported again reveals again, and the inset stays.
  vi.mocked(flushSync).mockClear();
  report(500);
  runFrames();
  expect(flushSync).not.toHaveBeenCalled();
  expect(body.style.paddingBottom).toBe('348px');
});
