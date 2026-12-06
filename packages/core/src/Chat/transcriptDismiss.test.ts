// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file transcriptDismiss.test.ts
 * @input vitest, jsdom, a stand-in visual viewport, the drag watcher and the
 *   dismissal's followers, driven by timestamped touch and pointer events
 * @output Tests that a transcript drag dismisses the keyboard as it reaches
 *   the line, once, before its lift, and that flicks above it do not. It
 *   covers a cancelled touch, a touch or a pen the browser scrolls with, a
 *   zoomed page,
 *   a primary pointer that turns fine and the drag's begin. It also covers
 *   the browser's pan to the field and which contacts each follower takes. A
 *   drag down that starts on the composer dismisses too. A drag up or across,
 *   or one in a part that scrolls on its own, keeps the keyboard.
 * @position Unit tests for Chat/transcriptDismiss.ts and Chat/dragWatcher.ts
 */

import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
  pointerQuery,
  type PointerQuery,
} from '../gestures/__tests__/pointerQuery';
import {type Drag, type DragFollower, watchDrags} from './dragWatcher';
import {
  composerDismissFollower,
  keyboardDismissFollower,
} from './transcriptDismiss';

type FakeViewport = EventTarget & {
  height: number;
  offsetTop: number;
  scale: number;
  width?: number;
};

type Kind = 'touch' | 'pen' | 'mouse';

const COVER = 300;
const COMPOSER = 60;
// jsdom's layout viewport is 768 px tall: the keyboard's top edge is at 468.
// The composer on it is 60 px tall, so its top, the line, is at 408.
const TRIGGER = 768 - COVER - COMPOSER;
// Longer than the velocity tracker's stillness (40 ms): a lift after it
// releases at 0, so the finger's own position decides.
const REST_MS = 100;

let viewport: FakeViewport;
let field: HTMLTextAreaElement;
let row: HTMLElement;
let bar: HTMLElement;
let line: () => number;
let dismissals: number[];
let query: PointerQuery;
let stopWatching: () => void;
// Every touch and pointer event the cases sent, to read what was prevented.
let sent: Event[];
// The fingers on the screen, by id, in each document.
let down: Map<number, {x: number; y: number; target: Element}>;
// The pens that also send touches, and those of them WebKit marks `stylus`.
let penTouchIds: Set<number>;
let stylusIds: Set<number>;

function showKeyboard() {
  viewport.height = window.innerHeight - COVER;
  viewport.dispatchEvent(new Event('resize'));
}

function viewOf(target: Element): Window & typeof globalThis {
  return target.ownerDocument.defaultView as Window & typeof globalThis;
}

function touchEvent(
  type: 'touchstart' | 'touchmove' | 'touchend' | 'touchcancel',
  target: Element,
  changed: ReadonlyArray<{id: number; x: number; y: number}>,
  time: number,
): Event {
  const point = (id: number, x: number, y: number, at: Element) => ({
    identifier: id,
    clientX: x,
    clientY: y,
    target: at,
    ...(stylusIds.has(id) ? {touchType: 'stylus'} : {}),
  });
  const event = new (viewOf(target).Event)(type, {
    bubbles: true,
    cancelable: type !== 'touchcancel',
    composed: true,
  });
  Object.defineProperty(event, 'changedTouches', {
    value: changed.map(({id, x, y}) => point(id, x, y, target)),
  });
  Object.defineProperty(event, 'touches', {
    value: [...down].map(([id, at]) => point(id, at.x, at.y, at.target)),
  });
  Object.defineProperty(event, 'timeStamp', {value: time});
  target.dispatchEvent(event);
  sent.push(event);
  return event;
}

function pointerEvent(
  type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel',
  target: Element,
  {
    id,
    x,
    y,
    kind,
    isPrimary = true,
  }: {
    id: number;
    x: number;
    y: number;
    kind: Kind;
    isPrimary?: boolean;
  },
  time: number,
): Event {
  const event = new (viewOf(target).PointerEvent)(type, {
    bubbles: true,
    cancelable: type !== 'pointercancel',
    composed: true,
    pointerId: id,
    isPrimary,
    pointerType: kind,
    clientX: x,
    clientY: y,
    button: type === 'pointermove' ? -1 : 0,
    buttons: type === 'pointerup' || type === 'pointercancel' ? 0 : 1,
  });
  Object.defineProperty(event, 'timeStamp', {value: time});
  // A pointer whose element left the page goes to what is under it.
  (target.isConnected
    ? target
    : target.ownerDocument.documentElement
  ).dispatchEvent(event);
  sent.push(event);
  return event;
}

/**
 * A finger, as Chromium reports it (each pointer event before its touch
 * event), or a pen or a mouse, as pointer events. A pen with `penTouch`
 * also sends touches: marked `stylus`, as on an iPad, or unmarked, as Chrome
 * on Android sends them.
 */
function contact(id: number) {
  let target: Element | null = null;
  let kind: Kind = 'touch';
  let x = 0;
  let y = 0;
  let isPointerFed = true;
  const sendsTouches = () => kind === 'touch' || penTouchIds.has(id);
  const api = {
    down(
      atX: number,
      atY: number,
      time: number,
      options: {
        target: Element;
        pointerType?: Kind;
        isPrimary?: boolean;
        penTouch?: 'stylus' | 'unmarked';
      },
    ) {
      target = options.target;
      kind = options.pointerType ?? 'touch';
      if (kind === 'pen' && options.penTouch != null) {
        penTouchIds.add(id);
        if (options.penTouch === 'stylus') {
          stylusIds.add(id);
        }
      }
      x = atX;
      y = atY;
      const isPrimary = options.isPrimary ?? true;
      pointerEvent('pointerdown', target, {id, x, y, kind, isPrimary}, time);
      if (sendsTouches()) {
        down.set(id, {x, y, target});
        touchEvent('touchstart', target, [{id, x, y}], time);
      }
      return api;
    },
    move(toX: number, toY: number, time: number) {
      x = toX;
      y = toY;
      if (target == null) {
        throw new Error('not down');
      }
      if (isPointerFed) {
        pointerEvent('pointermove', target, {id, x, y, kind}, time);
      }
      if (sendsTouches()) {
        down.set(id, {x, y, target});
        touchEvent('touchmove', target, [{id, x, y}], time);
      }
      return api;
    },
    up(time: number, atX = x, atY = y) {
      x = atX;
      y = atY;
      if (target == null) {
        throw new Error('not down');
      }
      if (isPointerFed) {
        pointerEvent('pointerup', target, {id, x, y, kind}, time);
      }
      if (sendsTouches()) {
        down.delete(id);
        touchEvent('touchend', target, [{id, x, y}], time);
      }
      return api;
    },
    cancel(time: number) {
      if (target == null) {
        throw new Error('not down');
      }
      if (kind === 'touch') {
        down.delete(id);
        touchEvent('touchcancel', target, [{id, x, y}], time);
      } else {
        pointerEvent('pointercancel', target, {id, x, y, kind}, time);
      }
      return api;
    },
    /** The browser takes the finger to scroll: its pointer events stop. */
    takenByBrowser(time: number) {
      if (target == null) {
        throw new Error('not down');
      }
      pointerEvent('pointercancel', target, {id, x, y, kind}, time);
      isPointerFed = false;
      return api;
    },
  };
  return api;
}

interface DragOptions {
  start?: number;
  pxPerFrame?: number;
  id?: number;
  pointerType?: Kind;
  x?: number;
  toX?: number;
  penTouch?: 'stylus' | 'unmarked';
}

// A contact down at `from` on `target`, then one sample per 60 Hz frame to
// `to`.
function drag(
  target: Element,
  from: number,
  to: number,
  {
    start = 0,
    pxPerFrame = 8,
    id = 1,
    pointerType = 'touch',
    x = 100,
    toX = x,
    penTouch,
  }: DragOptions = {},
): {finger: ReturnType<typeof contact>; last: number} {
  const finger = contact(id).down(x, from, start, {
    target,
    pointerType,
    penTouch,
  });
  const distance = Math.max(Math.abs(to - from), Math.abs(toX - x));
  const steps = Math.max(1, Math.ceil(distance / pxPerFrame));
  let last = start;
  for (let i = 1; i <= steps; i++) {
    last = start + i * 16;
    finger.move(
      x + ((toX - x) * i) / steps,
      from + ((to - from) * i) / steps,
      last,
    );
  }
  return {finger, last};
}

function prevented(): string[] {
  return sent.filter(event => event.defaultPrevented).map(event => event.type);
}

function setUp(html: string, followers: () => DragFollower[]) {
  viewport = Object.assign(new EventTarget(), {
    height: window.innerHeight,
    offsetTop: 0,
    scale: 1,
  });
  Object.defineProperty(window, 'visualViewport', {
    configurable: true,
    value: viewport,
  });
  query = pointerQuery(true);
  document.body.innerHTML = html;
  sent = [];
  down = new Map();
  penTouchIds = new Set();
  stylusIds = new Set();
  dismissals = [];
  stopWatching = watchDrags(document.body, followers());
}

function tearDown() {
  stopWatching();
  query.restore();
  Reflect.deleteProperty(window, 'visualViewport');
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
}

describe('keyboardDismissFollower', () => {
  beforeEach(() => {
    line = () => TRIGGER;
    setUp(
      '<div id="row">message</div><div id="bar"><textarea id="field"></textarea></div>',
      () => [
        keyboardDismissFollower(
          () => line(),
          speed => dismissals.push(speed),
        ),
      ],
    );
    row = document.getElementById('row')!;
    bar = document.getElementById('bar')!;
    field = document.getElementById('field') as HTMLTextAreaElement;
    field.focus();
    showKeyboard();
  });

  afterEach(tearDown);

  describe('one decision, as the finger reaches the line (FR10)', () => {
    it('dismisses on the move that reaches the line, before the lift', () => {
      const {finger, last} = drag(row, 200, TRIGGER + 20);
      expect(document.activeElement).not.toBe(field);
      expect(dismissals).toHaveLength(1);
      finger.up(last + 8);
      expect(dismissals).toHaveLength(1);
      // The drag watches: it never takes the touch from the browser.
      expect(prevented()).toEqual([]);
    });

    it('keeps the keyboard while the drag stays above the line, and after its lift there', () => {
      const {finger, last} = drag(row, 200, TRIGGER - 1);
      expect(document.activeElement).toBe(field);
      finger.up(last + REST_MS);
      expect(document.activeElement).toBe(field);
      expect(dismissals).toEqual([]);
    });

    it('dismisses when the finger reaches the line itself', () => {
      drag(row, 200, TRIGGER);
      expect(document.activeElement).not.toBe(field);
    });

    it('dismisses when the lift itself is the first contact on the line', () => {
      const {finger, last} = drag(row, 200, TRIGGER - 4);
      expect(document.activeElement).toBe(field);
      finger.up(last + 8, 100, TRIGGER + 4);
      expect(document.activeElement).not.toBe(field);
    });

    it('keeps the keyboard for a tap that lands just above the line and drifts onto it', () => {
      // A drag begins only once it travels UIKit's 10 px. So a tap that
      // drifts 8 px across the line is still a tap.
      const finger = contact(1)
        .down(100, TRIGGER - 4, 0, {target: row})
        .move(100, TRIGGER + 4, 16);
      expect(document.activeElement).toBe(field);
      finger.up(16 + REST_MS);
      expect(document.activeElement).toBe(field);
    });

    it('dismisses on the move that completes the 10 px begin past the line', () => {
      contact(1)
        .down(100, TRIGGER - 6, 0, {target: row})
        .move(100, TRIGGER + 4, 16);
      expect(document.activeElement).not.toBe(field);
    });

    it('keeps the keyboard for a flick that lifts above the line, however fast', () => {
      // Only where the finger is decides: nothing projects the drag past its
      // lift.
      const {finger, last} = drag(row, 100, TRIGGER - 10, {pxPerFrame: 24});
      finger.up(last + 4);
      expect(document.activeElement).toBe(field);
      expect(dismissals).toEqual([]);
    });

    it('hands over the finger’s downward speed, in px/s', () => {
      // 8 px a 16 ms frame is 500 px/s.
      drag(row, 200, TRIGGER + 20);
      expect(dismissals[0]).toBeGreaterThan(400);
      expect(dismissals[0]).toBeLessThan(600);
    });

    it('dismisses once per drag, however often the finger crosses the line', () => {
      const result = drag(row, 200, TRIGGER + 40);
      expect(dismissals).toHaveLength(1);
      // The field takes focus again while the finger stays down.
      field.focus();
      let last = result.last;
      for (const y of [TRIGGER - 40, TRIGGER + 40]) {
        last += 16;
        result.finger.move(100, y, last);
      }
      expect(document.activeElement).toBe(field);
      result.finger.up(last + 8);
      expect(dismissals).toHaveLength(1);
    });

    it('decides nothing for a touch the browser cancels short of the line', () => {
      const {finger, last} = drag(row, 200, TRIGGER - 20);
      finger.cancel(last + 8);
      expect(document.activeElement).toBe(field);
    });

    it('follows a touch the browser takes for a scroll until it reaches the line, from its touch events', () => {
      const {finger, last} = drag(row, 200, 260);
      finger.takenByBrowser(last + 1);
      let time = last + 1;
      for (let y = 268; y <= TRIGGER + 20; y += 8) {
        time += 16;
        finger.move(100, y, time);
      }
      expect(document.activeElement).not.toBe(field);
    });

    it('follows a pen the browser takes for a scroll until it reaches the line, from its stylus touch', () => {
      const {finger: pen, last} = drag(row, 200, 260, {
        pointerType: 'pen',
        penTouch: 'stylus',
      });
      pen.takenByBrowser(last + 1);
      let time = last + 1;
      for (let y = 268; y <= TRIGGER + 20; y += 8) {
        time += 16;
        pen.move(100, y, time);
      }
      expect(document.activeElement).not.toBe(field);
      // Its touch's lift ends the drag: the next drag is followed.
      pen.up(time + REST_MS);
      field.focus();
      drag(row, 200, TRIGGER + 20, {id: 3, start: time + 1000});
      expect(dismissals).toHaveLength(2);
    });

    // A pen as WebKit may report it: its stylus touch first, then its pointer
    // events, until the browser takes it and its touch goes on past the line.
    const touchFirstPen = () => {
      stylusIds.add(2);
      const at = (y: number, time: number, first: boolean) => {
        down.set(2, {x: 100, y, target: row});
        if (first) {
          touchEvent('touchstart', row, [{id: 2, x: 100, y}], time);
          pointerEvent(
            'pointerdown',
            row,
            {id: 2, x: 100, y, kind: 'pen'},
            time,
          );
          return;
        }
        touchEvent('touchmove', row, [{id: 2, x: 100, y}], time);
        pointerEvent('pointermove', row, {id: 2, x: 100, y, kind: 'pen'}, time);
      };
      at(200, 0, true);
      let time = 0;
      for (let y = 208; y <= 260; y += 8) {
        time += 16;
        at(y, time, false);
      }
      pointerEvent(
        'pointercancel',
        row,
        {id: 2, x: 100, y: 260, kind: 'pen'},
        time + 1,
      );
      for (let y = 268; y <= TRIGGER + 20; y += 8) {
        time += 16;
        down.set(2, {x: 100, y, target: row});
        touchEvent('touchmove', row, [{id: 2, x: 100, y}], time);
      }
    };

    it('follows a pen whose stylus touch comes before its pointer events', () => {
      touchFirstPen();
      expect(document.activeElement).not.toBe(field);
    });

    it('follows such a pen under a fine primary pointer, where the listeners come with its press', () => {
      query.set(false);
      touchFirstPen();
      expect(document.activeElement).not.toBe(field);
    });

    it('follows a pen whose touch carries no stylus mark, as Chrome on Android sends it', () => {
      const {finger: pen, last} = drag(row, 200, TRIGGER + 20, {
        pointerType: 'pen',
        penTouch: 'unmarked',
      });
      expect(document.activeElement).not.toBe(field);
      pen.up(last + REST_MS);
    });

    it('follows that pen from its unmarked touch once the browser takes it for a scroll', () => {
      const {finger: pen, last} = drag(row, 200, 260, {
        pointerType: 'pen',
        penTouch: 'unmarked',
      });
      pen.takenByBrowser(last + 1);
      let time = last + 1;
      for (let y = 268; y <= TRIGGER + 20; y += 8) {
        time += 16;
        pen.move(100, y, time);
      }
      expect(document.activeElement).not.toBe(field);
    });

    it('follows a finger whose element leaves the page before the lift', () => {
      const replaced = document.createElement('span');
      row.append(replaced);
      const finger = contact(1).down(100, 200, 0, {target: replaced});
      // The row re-renders: the finger's events still go to the old node,
      // which no longer reaches the document.
      replaced.remove();
      let time = 0;
      for (let y = 208; y <= TRIGGER + 8; y += 8) {
        time += 16;
        finger.move(100, y, time);
      }
      expect(document.activeElement).not.toBe(field);
    });

    it('drops a drag in flight when the primary pointer turns fine, as when a tablet docks a mouse, and blurs nothing at its lift', () => {
      const {finger, last} = drag(row, 200, TRIGGER - 20);
      query.set(false);
      finger.move(100, TRIGGER + 20, last + 16).up(last + 24);
      expect(document.activeElement).toBe(field);
      expect(dismissals).toEqual([]);
    });

    it('drops a drag in flight when the window loses focus', () => {
      const {finger, last} = drag(row, 200, TRIGGER - 20);
      window.dispatchEvent(new Event('blur'));
      finger.move(100, TRIGGER + 20, last + 16).up(last + 24);
      expect(document.activeElement).toBe(field);
    });

    it('dismisses at the line on a page WebKit pinch-zooms', () => {
      // WebKit reports innerWidth and innerHeight in the zoomed visual
      // viewport's px. clientY and the composer's box stay in layout px, and
      // the keyboard still reads as up.
      vi.stubGlobal('innerHeight', 384);
      vi.stubGlobal('innerWidth', 512);
      Object.assign(viewport, {
        scale: 2,
        width: 512,
        height: (768 - COVER) / 2,
      });
      viewport.dispatchEvent(new Event('resize'));
      const result = drag(row, 200, TRIGGER - 1);
      expect(document.activeElement).toBe(field);
      result.finger.up(result.last + REST_MS);
      drag(row, 200, TRIGGER, {start: result.last + 1000});
      expect(document.activeElement).not.toBe(field);
    });
  });

  describe('the contacts it follows', () => {
    it('ignores a drag that starts in the bar on the keyboard', () => {
      const {finger, last} = drag(bar, TRIGGER + 10, TRIGGER + 120);
      finger.up(last + 8);
      expect(document.activeElement).toBe(field);
    });

    it('ignores a drag in the focused text (moving the caret, selecting)', () => {
      const {finger, last} = drag(field, 200, TRIGGER + 20);
      finger.up(last + 8);
      expect(document.activeElement).toBe(field);
    });

    it('ignores two fingers that land together', () => {
      for (const id of [1, 2]) {
        pointerEvent(
          'pointerdown',
          row,
          {id, x: 100 + id * 40, y: 200, kind: 'touch', isPrimary: id === 1},
          0,
        );
        down.set(id, {x: 100 + id * 40, y: 200, target: row});
      }
      const both = (y: number) => [
        {id: 1, x: 140, y},
        {id: 2, x: 180, y},
      ];
      touchEvent('touchstart', row, both(200), 0);
      for (const id of [1, 2]) {
        down.set(id, {x: 100 + id * 40, y: TRIGGER + 20, target: row});
      }
      touchEvent('touchmove', row, both(TRIGGER + 20), 16);
      down.clear();
      touchEvent('touchend', row, both(TRIGGER + 20), 24);
      expect(document.activeElement).toBe(field);
    });

    it('fails when a second finger lands before the drag begins, so two fingers stay the browser’s pinch', () => {
      const first = contact(1).down(100, 200, 0, {target: row});
      contact(2).down(200, 200, 8, {target: row, isPrimary: false}).up(12);
      first.move(100, TRIGGER + 20, 16).up(16 + REST_MS);
      expect(document.activeElement).toBe(field);
    });

    it('fails when a second finger lands anywhere on the page before the drag begins', () => {
      const first = contact(1).down(100, 200, 0, {target: row});
      contact(2)
        .down(200, TRIGGER + 40, 8, {target: bar, isPrimary: false})
        .up(12);
      first.move(100, TRIGGER + 20, 16).up(16 + REST_MS);
      expect(document.activeElement).toBe(field);
    });

    it('keeps a moving drag when a second finger lands', () => {
      const first = drag(row, 200, TRIGGER - 40);
      contact(2).down(200, 200, first.last + 4, {
        target: row,
        isPrimary: false,
      });
      first.finger.move(100, TRIGGER + 20, first.last + 16);
      expect(document.activeElement).not.toBe(field);
    });

    it('does nothing while the keyboard module measures none (a hardware keyboard, or Chrome under resizes-content)', () => {
      viewport.height = window.innerHeight;
      viewport.dispatchEvent(new Event('resize'));
      const {finger, last} = drag(row, 200, 760);
      finger.up(last + 8);
      expect(document.activeElement).toBe(field);
    });

    it('does nothing in a frame, where the keyboard module measures nothing', () => {
      const frame = document.createElement('iframe');
      document.body.append(frame);
      const frameWindow = frame.contentWindow as Window & typeof globalThis;
      const frameDocument = frameWindow.document;
      frameDocument.body.innerHTML =
        '<div id="row">message</div><textarea id="field"></textarea>';
      const frameField = frameDocument.getElementById(
        'field',
      ) as HTMLTextAreaElement;
      frameField.focus();
      // The frame's own viewport reads as covered by a keyboard.
      Object.defineProperty(frameWindow, 'visualViewport', {
        configurable: true,
        value: Object.assign(new EventTarget(), {
          height: frameWindow.innerHeight - COVER,
          offsetTop: 0,
          scale: 1,
        }),
      });
      const frameQuery = pointerQuery(true, frameWindow);
      const stop = watchDrags(frameDocument.body, [
        keyboardDismissFollower(
          () => TRIGGER,
          speed => dismissals.push(speed),
        ),
      ]);
      try {
        const {finger, last} = drag(
          frameDocument.getElementById('row')!,
          200,
          TRIGGER + 20,
        );
        finger.up(last + 8);
        expect(frameDocument.activeElement).toBe(frameField);
      } finally {
        stop();
        frameQuery.restore();
      }
    });

    it('takes a pen, and a mouse never reaches it (spec:AST-094 FR43)', () => {
      let result = drag(row, 200, TRIGGER + 20, {pointerType: 'mouse'});
      result.finger.up(result.last + REST_MS);
      expect(document.activeElement).toBe(field);
      result = drag(row, 200, TRIGGER + 20, {
        pointerType: 'pen',
        start: result.last + 1000,
      });
      result.finger.up(result.last + REST_MS);
      expect(document.activeElement).not.toBe(field);
    });
  });
});

describe('watchDrags', () => {
  let drags: Drag[];
  let target: HTMLElement;

  beforeEach(() => {
    setUp('<div id="target">message</div>', () => [
      {accepts: () => true, onDrag: drag => drags.push(drag)},
    ]);
    drags = [];
    target = document.getElementById('target')!;
  });

  afterEach(tearDown);

  it('leaves the 10 px begin out of the translation, up to 10 px per axis, as UIKit does', () => {
    // A slow diagonal that crosses at (10.67, 10.67) reads (0.67, 0.67).
    contact(1)
      .down(100, 100, 0, {target})
      .move(105.33, 105.33, 16)
      .move(110.67, 110.67, 32);
    expect(drags.map(drag => drag.state)).toEqual(['began']);
    const {x, y} = drags[0].translation();
    expect(x).toBeCloseTo(0.67, 2);
    expect(y).toBeCloseTo(0.67, 2);
  });

  it('keeps the overshoot of a step that crosses the begin: a 3:1 drag at (11, 3.67) reads (1, 0)', () => {
    contact(1).down(100, 100, 0, {target}).move(111, 103.67, 16);
    const {x, y} = drags[0].translation();
    expect(x).toBeCloseTo(1, 5);
    expect(y).toBeCloseTo(0, 5);
  });

  it('reports a drag that began as moving, then ended at its lift, and a drag that never began not at all', () => {
    contact(1)
      .down(100, 100, 0, {target})
      .move(100, 112, 16)
      .move(100, 120, 32)
      .up(48);
    expect(drags.map(drag => drag.state)).toEqual([
      'began',
      'changed',
      'ended',
    ]);
    drags = [];
    contact(2).down(100, 100, 1000, {target}).move(100, 104, 1016).up(1032);
    expect(drags).toEqual([]);
  });

  it('cancels a drag the system cancels', () => {
    contact(1).down(100, 100, 0, {target}).move(100, 120, 16).cancel(32);
    expect(drags.map(drag => drag.state)).toEqual(['began', 'cancelled']);
  });

  it('adds only passive listeners, and none once it stops', () => {
    const added: {type: string; options: unknown}[] = [];
    const add = EventTarget.prototype.addEventListener;
    vi.spyOn(EventTarget.prototype, 'addEventListener').mockImplementation(
      function (this: EventTarget, ...args) {
        added.push({type: args[0], options: args[2]});
        return add.apply(this, args);
      },
    );
    stopWatching();
    stopWatching = watchDrags(document.body, [
      {accepts: () => true, onDrag: drag => drags.push(drag)},
    ]);
    contact(1).down(100, 100, 0, {target}).move(100, 120, 16).up(32);
    const input = added.filter(
      entry =>
        entry.type.startsWith('touch') || entry.type.startsWith('pointer'),
    );
    expect(input.length).toBeGreaterThan(0);
    for (const entry of input) {
      expect(
        entry.options === undefined ||
          (entry.options as AddEventListenerOptions).passive !== false,
      ).toBe(true);
    }
    expect(prevented()).toEqual([]);
    vi.restoreAllMocks();
  });
});

describe('composerDismissFollower', () => {
  let composer: HTMLElement;

  beforeEach(() => {
    setUp(
      '<div id="row">message</div><div id="composer"><button id="send">Send</button><textarea id="field"></textarea></div>',
      () => [composerDismissFollower(() => composer)],
    );
    row = document.getElementById('row')!;
    composer = document.getElementById('composer')!;
    field = document.getElementById('field') as HTMLTextAreaElement;
    field.focus();
    showKeyboard();
  });

  afterEach(tearDown);

  it('dismisses once a drag down that starts on the composer travels the 10 px begin', () => {
    const finger = contact(1)
      .down(100, TRIGGER + 20, 0, {target: composer})
      .move(100, TRIGGER + 26, 16);
    expect(document.activeElement).toBe(field);
    finger.move(100, TRIGGER + 31, 32);
    expect(document.activeElement).not.toBe(field);
    // The drag watches: the composer's scroll hold keeps the page still.
    expect(prevented()).toEqual([]);
  });

  it('keeps the keyboard for a drag down that starts after a press held for a long press (the caret loupe)', () => {
    // UIKit's long press takes 500 ms.
    contact(1)
      .down(100, TRIGGER + 20, 0, {target: field})
      .move(100, TRIGGER + 20, 300)
      .move(100, TRIGGER + 32, 520)
      .move(100, TRIGGER + 60, 536);
    expect(document.activeElement).toBe(field);
  });

  it('dismisses a drag down that starts before the long press', () => {
    contact(1)
      .down(100, TRIGGER + 20, 0, {target: field})
      .move(100, TRIGGER + 32, 480);
    expect(document.activeElement).not.toBe(field);
  });

  it('dismisses from a drag down that starts on the focused text or a button', () => {
    const first = drag(field, TRIGGER + 20, TRIGGER + 60);
    expect(document.activeElement).not.toBe(field);
    first.finger.up(first.last + 8);
    field.focus();
    const send = document.getElementById('send')!;
    drag(send, TRIGGER + 20, TRIGGER + 60, {start: first.last + 1000});
    expect(document.activeElement).not.toBe(field);
  });

  it('keeps the keyboard for a drag up or across that starts on the composer', () => {
    let result = drag(composer, TRIGGER + 60, TRIGGER + 10);
    result.finger.up(result.last + REST_MS);
    expect(document.activeElement).toBe(field);
    result = drag(composer, TRIGGER + 30, TRIGGER + 40, {
      x: 100,
      toX: 160,
      start: result.last + 1000,
    });
    result.finger.up(result.last + REST_MS);
    expect(document.activeElement).toBe(field);
  });

  it('leaves a drag down to a long draft that can scroll down, and dismisses one at the draft’s top', () => {
    field.style.overflowY = 'auto';
    Object.defineProperty(field, 'scrollHeight', {value: 400});
    Object.defineProperty(field, 'clientHeight', {value: 100});
    field.scrollTop = 120;
    const first = drag(field, TRIGGER + 20, TRIGGER + 60);
    first.finger.up(first.last + REST_MS);
    expect(document.activeElement).toBe(field);
    // At its top the draft has no room to scroll down, so the page would.
    field.scrollTop = 0;
    drag(field, TRIGGER + 20, TRIGGER + 60, {start: first.last + 1000});
    expect(document.activeElement).not.toBe(field);
  });

  it('leaves a drag down to a long draft made in another window, which can scroll down', () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    // Made by the frame's document, the draft keeps that window's realm here.
    const draft = (frame.contentDocument as Document).createElement('div');
    expect(draft instanceof Element).toBe(false);
    draft.style.overflowY = 'auto';
    Object.defineProperty(draft, 'scrollHeight', {value: 400});
    Object.defineProperty(draft, 'clientHeight', {value: 100});
    draft.scrollTop = 120;
    composer.append(draft);
    drag(draft, TRIGGER + 20, TRIGGER + 60);
    expect(document.activeElement).toBe(field);
  });

  it('dismisses from a drag down on a strip of attachments, which scrolls only sideways', () => {
    const strip = document.createElement('div');
    strip.style.overflowX = 'auto';
    Object.defineProperty(strip, 'scrollWidth', {value: 600});
    Object.defineProperty(strip, 'clientWidth', {value: 200});
    composer.prepend(strip);
    drag(strip, TRIGGER + 20, TRIGGER + 60);
    expect(document.activeElement).not.toBe(field);
  });

  it('dismisses from a drag down on that strip that drifts a little sideways, as the browser locks to the major axis', () => {
    const strip = document.createElement('div');
    strip.style.overflowX = 'auto';
    Object.defineProperty(strip, 'scrollWidth', {value: 600});
    Object.defineProperty(strip, 'clientWidth', {value: 200});
    composer.prepend(strip);
    // One move past the begin, 30 px down and 12 px across: the drag reads
    // it as mostly down.
    drag(strip, TRIGGER + 20, TRIGGER + 50, {x: 100, toX: 88, pxPerFrame: 40});
    expect(document.activeElement).not.toBe(field);
  });

  it('ignores a contact outside the composer', () => {
    drag(row, 200, 260);
    expect(document.activeElement).toBe(field);
  });

  it('does nothing while the keyboard module measures none (a hardware keyboard)', () => {
    viewport.height = window.innerHeight;
    viewport.dispatchEvent(new Event('resize'));
    drag(composer, TRIGGER + 20, TRIGGER + 60);
    expect(document.activeElement).toBe(field);
  });

  it('takes a pen, and a mouse never reaches it (spec:AST-094 FR43)', () => {
    const result = drag(composer, TRIGGER + 20, TRIGGER + 60, {
      pointerType: 'mouse',
    });
    result.finger.up(result.last + REST_MS);
    expect(document.activeElement).toBe(field);
    drag(composer, TRIGGER + 20, TRIGGER + 60, {
      pointerType: 'pen',
      start: result.last + 1000,
    });
    expect(document.activeElement).not.toBe(field);
  });
});
