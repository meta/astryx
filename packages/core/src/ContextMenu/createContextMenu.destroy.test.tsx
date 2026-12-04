// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file createContextMenu.destroy.test.tsx
 * @input vitest (jsdom), a page whose first context menu attaches in this
 *   file, which has its own modules and document, so no earlier case added
 *   the page's shared listeners
 * @output Checks that destroy leaves exactly the page-wide listeners Core and
 *   React share across components, under a mouse and under a finger, and no
 *   listener of its own on the element, the document or the window
 * @position Testing for createContextMenu.tsx; createContextMenu.test.tsx has
 *   the cases that run after a page's first menu
 */

import {act} from '@testing-library/react';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  expect,
  it,
  vi,
} from 'vitest';
import {LONG_PRESS_DURATION_MS} from '../motion/uikit/longPress';
import {
  createContextMenu,
  type ContextMenuController,
} from './createContextMenu';

/**
 * What a page keeps once its first menu attaches. React DOM adds
 * `selectionchange` once per document, for any root. The input-modality
 * tracker keeps a capture `pointerdown` and `keydown` for the document's
 * life. The gesture counter, which every layer reads, keeps a capture
 * `keydown` and `click` on the document, and a `pointerdown` (through the
 * shared input stream) and a `pointerup` on the window.
 */
const SHARED_PAGE_LISTENERS = [
  'document:click:capture',
  'document:keydown:capture',
  'document:keydown:capture',
  'document:pointerdown:capture',
  'document:selectionchange:bubble',
  'window:pointerdown:capture',
  'window:pointerup:bubble',
];

interface Entry {
  readonly on: string;
  readonly type: string;
  readonly listener: EventListenerOrEventListenerObject;
  readonly capture: boolean;
}

const entries: Entry[] = [];
const restoreAll: (() => void)[] = [];
const restoreEach: (() => void)[] = [];

function isCapture(options?: boolean | EventListenerOptions): boolean {
  return typeof options === 'boolean' ? options : options?.capture === true;
}

/**
 * Records `target`'s listeners from now on, net of their removals, as the
 * DOM keeps them: one entry per type, listener and phase.
 */
function track(target: EventTarget, on: string, restore: (() => void)[]) {
  const hadAdd = Object.prototype.hasOwnProperty.call(
    target,
    'addEventListener',
  );
  const hadRemove = Object.prototype.hasOwnProperty.call(
    target,
    'removeEventListener',
  );
  const add = target.addEventListener;
  const remove = target.removeEventListener;
  const find = (
    type: string,
    listener: EventListenerOrEventListenerObject,
    capture: boolean,
  ) =>
    entries.findIndex(
      entry =>
        entry.on === on &&
        entry.type === type &&
        entry.listener === listener &&
        entry.capture === capture,
    );
  target.addEventListener = function (
    this: EventTarget,
    type: string,
    listener: EventListenerOrEventListenerObject | null,
    options?: boolean | AddEventListenerOptions,
  ) {
    const capture = isCapture(options);
    if (listener != null && find(type, listener, capture) === -1) {
      entries.push({on, type, listener, capture});
    }
    add.call(this, type, listener, options);
  };
  target.removeEventListener = function (
    this: EventTarget,
    type: string,
    listener: EventListenerOrEventListenerObject | null,
    options?: boolean | EventListenerOptions,
  ) {
    const index =
      listener == null ? -1 : find(type, listener, isCapture(options));
    if (index !== -1) {
      entries.splice(index, 1);
    }
    remove.call(this, type, listener, options);
  };
  restore.push(() => {
    if (hadAdd) {
      target.addEventListener = add;
    } else {
      Reflect.deleteProperty(target, 'addEventListener');
    }
    if (hadRemove) {
      target.removeEventListener = remove;
    } else {
      Reflect.deleteProperty(target, 'removeEventListener');
    }
  });
}

/** Every listener still added, as `target:type:phase`, sorted. */
const live = () =>
  entries
    .map(
      entry =>
        `${entry.on}:${entry.type}:${entry.capture ? 'capture' : 'bubble'}`,
    )
    .sort();

let element: HTMLElement;

beforeAll(() => {
  track(document, 'document', restoreAll);
  track(window, 'window', restoreAll);
});

afterAll(() => {
  for (const restore of restoreAll.splice(0)) {
    restore();
  }
});

beforeEach(() => {
  HTMLElement.prototype.showPopover = vi.fn(function (this: HTMLElement) {
    this.setAttribute('popover-open', '');
  });
  HTMLElement.prototype.hidePopover = vi.fn(function (this: HTMLElement) {
    this.removeAttribute('popover-open');
  });
  element = document.createElement('div');
  element.tabIndex = 0;
  element.textContent = 'Inbox';
  document.body.append(element);
  track(element, 'element', restoreEach);
});

afterEach(() => {
  for (const restore of restoreEach.splice(0)) {
    restore();
  }
  element.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function attach(label: string): ContextMenuController {
  let controller: ContextMenuController | undefined;
  act(() => {
    controller = createContextMenu(element, {items: [{label}]});
  });
  if (controller == null) {
    throw new Error('createContextMenu returned nothing');
  }
  return controller;
}

const isOpen = () =>
  document
    .querySelector('[role="menu"]')
    ?.closest('[popover]')
    ?.hasAttribute('popover-open') === true;

/** A finger as a browser reports it: its pointer event, then its touch event. */
function finger(phase: 'down' | 'up', x = 20, y = 20) {
  const pointer = new PointerEvent(
    phase === 'down' ? 'pointerdown' : 'pointerup',
    {
      bubbles: true,
      cancelable: true,
      composed: true,
      pointerId: 1,
      pointerType: 'touch',
      isPrimary: true,
      clientX: x,
      clientY: y,
      buttons: phase === 'down' ? 1 : 0,
    },
  );
  Object.defineProperty(pointer, 'timeStamp', {value: performance.now()});
  element.dispatchEvent(pointer);
  const touch = {identifier: 1, target: element, clientX: x, clientY: y};
  const event = new Event(phase === 'down' ? 'touchstart' : 'touchend', {
    bubbles: true,
    cancelable: true,
  });
  Object.defineProperties(event, {
    touches: {value: phase === 'down' ? [touch] : []},
    targetTouches: {value: phase === 'down' ? [touch] : []},
    changedTouches: {value: [touch]},
    timeStamp: {value: performance.now()},
  });
  element.dispatchEvent(event);
}

it('the page\u2019s first menu leaves only the listeners Core and React share across components, and a second menu leaves no more (spec:AST-107 FR8)', () => {
  for (const label of ['First', 'Second']) {
    const controller = attach(label);
    act(() => {
      element.dispatchEvent(
        new MouseEvent('contextmenu', {
          bubbles: true,
          cancelable: true,
          clientX: 40,
          clientY: 50,
          button: 2,
        }),
      );
    });
    expect(isOpen()).toBe(true);
    act(() => {
      controller.destroy();
    });
    expect(live()).toEqual(SHARED_PAGE_LISTENERS);
  }
});

it('a menu destroyed during a finger\u2019s long press leaves only the shared listeners once the finger lifts (spec:AST-107 FR8)', () => {
  vi.useFakeTimers({
    toFake: [
      'setTimeout',
      'clearTimeout',
      'setInterval',
      'clearInterval',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'performance',
      'Date',
    ],
  });
  vi.advanceTimersByTime(100_000);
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
  const controller = attach('Archive');
  act(() => {
    finger('down');
  });
  act(() => {
    vi.advanceTimersByTime(LONG_PRESS_DURATION_MS + 10);
  });
  expect(isOpen()).toBe(true);
  act(() => {
    controller.destroy();
  });
  act(() => {
    finger('up');
  });
  expect(live()).toEqual(SHARED_PAGE_LISTENERS);
});
