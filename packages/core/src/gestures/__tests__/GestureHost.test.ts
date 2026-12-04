// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file GestureHost.test.ts
 * @input A GestureHost on the jsdom document, real DOM listeners, and
 *   dispatched touch, pointer, click, contextmenu and scroll events with
 *   explicit timestamps
 * @output The DOM integration: hit-path collection (shadow DOM included),
 *   touch-action negotiation, cancelling touchmove only while claimed,
 *   click suppression and replay, browser takeover, the mouse path,
 *   context menus, focus loss, and telling a finger's scroll (until the
 *   scroller's scrollend) from the program's
 * @position jsdom integration tests of packages/core/src/gestures
 */

import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {UIKIT_GESTURES} from '../../motion/uikit/gestures';
import {isFingerScroll, watchFingerScrolls} from '../fingerScroll';
import {browserClock} from '../GestureArena';
import {GestureHost} from '../GestureHost';
import {LongPressGestureRecognizer} from '../LongPressGestureRecognizer';
import {PanGestureRecognizer} from '../PanGestureRecognizer';
import {createPressTracker} from '../PressTracker';
import type {SelectionLock} from '../GestureRecognizer';
import {VelocityTracker} from '../VelocityTracker';
import {ScreenEdgePanGestureRecognizer} from '../ScreenEdgePanGestureRecognizer';
import {SwipeGestureRecognizer} from '../SwipeGestureRecognizer';
import {lockSelection} from '../../utils/selectionLock';
import {TapGestureRecognizer} from '../TapGestureRecognizer';
import {createNativeScrollProbe} from '../nativeScroll';
import {gestureHosts} from '../hostRegistry';
import {holdPageScroll, type PageScrollDecision} from '../pageHold';
import {holdInput} from '../../Layer/inputHold';
import {ManualClock, RecordingConsumer} from './harness';
import {TOUCH_QUERY} from '../../utils/touchQueries';
import {registerPresentedOffset} from '../../motion/presentation';
import {
  __resetClickGuardForTest,
  isClickGuardArmed,
} from '../../utils/clickGuard';
import {coarsePrimaryPointer, pointerQuery} from './pointerQuery';
import type {GestureTouch} from '../types';

interface Contact {
  id: number;
  x: number;
  y: number;
  target?: EventTarget;
}

function touch(
  type: 'touchstart' | 'touchmove' | 'touchend' | 'touchcancel',
  target: EventTarget,
  changed: Contact[],
  all: Contact[],
  time: number,
  cancelable = true,
): Event {
  const event = new Event(type, {bubbles: true, cancelable, composed: true});
  const toTouch = (contact: Contact) => ({
    identifier: contact.id,
    clientX: contact.x,
    clientY: contact.y,
    target: contact.target ?? target,
  });
  Object.defineProperty(event, 'changedTouches', {value: changed.map(toTouch)});
  Object.defineProperty(event, 'touches', {value: all.map(toTouch)});
  Object.defineProperty(event, 'timeStamp', {value: time});
  target.dispatchEvent(event);
  return event;
}

function pointer(
  type: string,
  target: EventTarget,
  init: {
    id?: number;
    pointerType: string;
    x: number;
    y: number;
    button?: number;
    buttons?: number;
    ctrlKey?: boolean;
    isPrimary?: boolean;
    time: number;
  },
): Event {
  const event = new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    composed: true,
    pointerId: init.id ?? 1,
    isPrimary: init.isPrimary ?? true,
    pointerType: init.pointerType,
    clientX: init.x,
    clientY: init.y,
    button: init.button ?? 0,
    buttons: init.buttons ?? 0,
    ctrlKey: init.ctrlKey ?? false,
  });
  Object.defineProperty(event, 'timeStamp', {value: init.time});
  target.dispatchEvent(event);
  return event;
}

let host: GestureHost;
let clock: ManualClock;
let detachers: (() => void)[];
/** A phone: the host attaches only where the primary pointer is coarse. */
let restorePointer: () => void;

/** jsdom computes no layout: give a scroller its metrics. */
function scrollable(
  element: HTMLElement,
  metrics: {
    scrollTop?: number;
    scrollHeight?: number;
    clientHeight?: number;
    scrollLeft?: number;
    scrollWidth?: number;
    clientWidth?: number;
  },
): void {
  for (const [key, value] of Object.entries(metrics)) {
    Object.defineProperty(element, key, {configurable: true, value});
  }
}

/**
 * jsdom drops `touch-action` from styles: elements under test carry it in
 * `data-touch-action`, and computed style reports it from there.
 */
function touchActionFromData(): () => void {
  const original = window.getComputedStyle.bind(window);
  const spy = vi
    .spyOn(window, 'getComputedStyle')
    .mockImplementation((element: Element, pseudo?: string | null) => {
      const style = original(element, pseudo);
      // The author's rule outranks the host's zero-specificity rule, which
      // applies where the author sets nothing.
      const touchAction =
        element.getAttribute('data-touch-action') ??
        element.getAttribute('data-astryx-touch-action');
      if (touchAction == null) {
        return style;
      }
      return new Proxy(style, {
        get(target, key): string | number | object | null | undefined {
          if (key === 'touchAction') {
            return touchAction;
          }
          if (key === 'getPropertyValue') {
            return (name: string) =>
              name === 'touch-action'
                ? touchAction
                : target.getPropertyValue(name);
          }
          const value = Reflect.get(target, key) as
            string | number | object | null | undefined;
          return typeof value === 'function' ? value.bind(target) : value;
        },
      });
    });
  return () => spy.mockRestore();
}

/** The host's touch-action rules in a document or shadow root. */
function hostRules(root: Document | ShadowRoot): string {
  const adopted = (root.adoptedStyleSheets ?? []).flatMap(sheet =>
    [...sheet.cssRules].map(rule => rule.cssText),
  );
  const styles = [...root.querySelectorAll('style')].map(
    style => style.textContent ?? '',
  );
  return [...adopted, ...styles].join('\n');
}

/**
 * Make `CSS.supports` answer as iOS WebKit does for its touch callout: there
 * the selection lock is an inline style (`spec:AST-094` FR41), which these
 * cases read.
 */
function asIosWebKit(): () => void {
  const original = globalThis.CSS;
  Object.defineProperty(globalThis, 'CSS', {
    configurable: true,
    value: {
      ...original,
      supports: (query: string) => query === '(-webkit-touch-callout: none)',
    },
  });
  return () => {
    Object.defineProperty(globalThis, 'CSS', {
      configurable: true,
      value: original,
    });
  };
}

function mount(html: string): Record<string, HTMLElement> {
  document.body.innerHTML = html;
  const elements: Record<string, HTMLElement> = {};
  for (const element of document.querySelectorAll<HTMLElement>('[id]')) {
    elements[element.id] = element;
  }
  return elements;
}

beforeEach(() => {
  clock = new ManualClock();
  // A phone by default: the shared host follows (pointer: coarse), which a
  // test can turn fine with pointerQuery.
  host = new GestureHost(document, {clock});
  detachers = [];
  restorePointer = coarsePrimaryPointer();
});

afterEach(() => {
  for (const detach of detachers) {
    detach();
  }
  document.body.innerHTML = '';
  restorePointer();
  // A guard a case armed would keep its pointerdown subscription into the
  // next case.
  __resetClickGuardForTest();
  // A spy stays on its object after its case unless the case restores it.
  // vi.spyOn returns a spy that is already there and does not wrap it, so a
  // later case that binds the method as its original calls that spy itself.
  vi.restoreAllMocks();
});

/** A press tracker whose hold acts, as a stepper's hold-repeat (FR41). */
class LockingConsumer extends RecordingConsumer {
  constructor(readonly selectionLock: SelectionLock = lockSelection) {
    super();
  }
}

describe('GestureHost', () => {
  it("measures a screen-edge pan's view, so an edge-zone strip takes the axis at UIKit's 15 px, not 10 (spec:AST-094 FR18)", () => {
    const {strip} = mount('<div id="strip"></div>');
    strip.getBoundingClientRect = () =>
      DOMRect.fromRect({x: 0, y: 0, width: 40, height: 800});
    const pan = new ScreenEdgePanGestureRecognizer({
      name: 'edge',
      edges: ['leading'],
    });
    detachers.push(host.attach(strip, pan));
    const down = {id: 1, x: 5, y: 300};
    touch('touchstart', strip, [down], [down], 0);
    const at14 = {...down, x: 19};
    touch('touchmove', strip, [at14], [at14], 16);
    expect(pan.state).toBe('possible');
    const at15 = {...down, x: 20};
    touch('touchmove', strip, [at15], [at15], 32);
    expect(pan.state).toBe('began');
    touch('touchend', strip, [at15], [], 48);
  });

  it("re-derives a screen-edge pan's touch-action when its box or the viewport resizes, with no listener of its own (spec:AST-094 FR19, FR24, DEC-22)", () => {
    // jsdom has no ResizeObserver: a stand-in the test drives.
    const observed = new Set<Element>();
    const callbacks: (() => void)[] = [];
    class StandInResizeObserver {
      constructor(callback: () => void) {
        callbacks.push(callback);
      }
      observe(target: Element): void {
        observed.add(target);
      }
      unobserve(target: Element): void {
        observed.delete(target);
      }
      disconnect(): void {
        observed.clear();
      }
    }
    const original = Object.getOwnPropertyDescriptor(window, 'ResizeObserver');
    const width = Object.getOwnPropertyDescriptor(window, 'innerWidth');
    Object.defineProperty(window, 'ResizeObserver', {
      configurable: true,
      value: StandInResizeObserver,
    });
    const listen = vi.spyOn(window, 'addEventListener');
    try {
      const {strip, trail} = mount(
        '<div id="strip"></div><div id="trail"></div>',
      );
      let stripWidth = 40;
      strip.getBoundingClientRect = () =>
        DOMRect.fromRect({x: 0, y: 0, width: stripWidth, height: 800});
      trail.getBoundingClientRect = () =>
        DOMRect.fromRect({x: 1004, y: 0, width: 20, height: 800});
      Object.defineProperty(window, 'innerWidth', {
        configurable: true,
        value: 1024,
      });
      const leading = new ScreenEdgePanGestureRecognizer({name: 'edge'});
      const detachStrip = host.attach(strip, leading);
      // A leading pan in LTR watches the left side: the viewport cannot move
      // its band, so only its own box is watched.
      expect(observed).toEqual(new Set([strip]));
      const trailing = new ScreenEdgePanGestureRecognizer({
        name: 'back',
        edges: ['trailing'],
      });
      const detachTrail = host.attach(trail, trailing);
      // The trailing pan's band moves with the viewport: the root is watched.
      expect(observed).toEqual(
        new Set([strip, trail, document.documentElement]),
      );
      expect(strip.getAttribute('data-astryx-touch-action')).toBe(
        'pan-y pinch-zoom',
      );
      expect(trail.getAttribute('data-astryx-touch-action')).toBe(
        'pan-y pinch-zoom',
      );
      // The strip grows past the band: its claim goes.
      stripWidth = 390;
      callbacks.forEach(callback => callback());
      expect(strip.hasAttribute('data-astryx-touch-action')).toBe(false);
      // The viewport widens, so the root resizes: the trailing strip no
      // longer sits at its edge.
      Object.defineProperty(window, 'innerWidth', {
        configurable: true,
        value: 1280,
      });
      callbacks.forEach(callback => callback());
      expect(trail.hasAttribute('data-astryx-touch-action')).toBe(false);
      // A disabled pan is not watched (FR24).
      trailing.setEnabled(false);
      expect(observed).toEqual(new Set([strip]));
      // Nothing is watched once the last edge pan lets go, and no listener
      // was ever added for a resize.
      detachStrip();
      detachTrail();
      expect(observed.size).toBe(0);
      expect(listen).not.toHaveBeenCalledWith(
        'resize',
        expect.anything(),
        expect.anything(),
      );
    } finally {
      listen.mockRestore();
      if (original == null) {
        delete (window as {ResizeObserver?: unknown}).ResizeObserver;
      } else {
        Object.defineProperty(window, 'ResizeObserver', original);
      }
      if (width != null) {
        Object.defineProperty(window, 'innerWidth', width);
      }
    }
  });

  it('tells a recognizer tracking a finger about a second finger on plain page content, and leaves that finger to the page (spec:AST-094 FR28)', () => {
    const {box} = mount('<div id="box"></div><p id="page">text</p>');
    const page = document.getElementById('page')!;
    const elsewhere: number[] = [];
    class Recorder extends LongPressGestureRecognizer {
      protected override touchBeganElsewhere(
        touches: ReadonlyArray<GestureTouch>,
      ): void {
        elsewhere.push(...touches.map(t => t.id));
      }
    }
    const recorder = new Recorder({name: 'recorder'});
    detachers.push(host.attach(box, recorder));
    const first = {id: 1, x: 10, y: 10};
    touch('touchstart', box, [first], [first], 0);
    const second = {id: 2, x: 200, y: 300};
    const start = touch('touchstart', page, [second], [first, second], 20);
    expect(elsewhere).toHaveLength(1);
    expect(start.defaultPrevented).toBe(false);
    const moved = {...second, y: 340};
    const move = touch('touchmove', page, [moved], [first, moved], 36);
    expect(move.defaultPrevented).toBe(false);
    const end = touch('touchend', page, [moved], [first], 50);
    expect(end.defaultPrevented).toBe(false);
    touch('touchend', box, [first], [], 60);
  });

  it('leaves a finger on plain page content alone when no finger is being tracked', () => {
    const {box} = mount('<div id="box"></div><p id="page">text</p>');
    const page = document.getElementById('page')!;
    const elsewhere: number[] = [];
    class Recorder extends LongPressGestureRecognizer {
      protected override touchBeganElsewhere(
        touches: ReadonlyArray<GestureTouch>,
      ): void {
        elsewhere.push(...touches.map(t => t.id));
      }
    }
    detachers.push(host.attach(box, new Recorder({name: 'recorder'})));
    const finger = {id: 1, x: 200, y: 300};
    touch('touchstart', page, [finger], [finger], 0);
    touch('touchend', page, [finger], [], 30);
    expect(elsewhere).toEqual([]);
  });

  it("does not read a recognizer's own scroll write as the browser taking the finger (spec:AST-094 FR30)", async () => {
    const {list} = mount('<div id="list"><div id="row"></div></div>');
    scrollable(list, {scrollHeight: 1000, clientHeight: 200});
    const row = document.getElementById('row')!;
    // Tolerant enough to keep tracking a finger that has travelled the
    // press slop: only such a finger's touch can be the browser's pan.
    const press = new LongPressGestureRecognizer({
      name: 'press',
      allowableMovement: 100,
    });
    detachers.push(host.attach(row, press));
    const finger = {id: 1, x: 10, y: 10};
    touch('touchstart', row, [finger], [finger], 0);
    const moved = {...finger, y: 40};
    touch('touchmove', row, [moved], [moved], 16);
    host.ownScroll(list);
    list.dispatchEvent(new Event('scroll'));
    expect(press.numberOfTouches).toBe(1);
    // After the next frame, a scroll nobody announced is the browser's again.
    await new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
    await new Promise(resolve => requestAnimationFrame(resolve));
    list.dispatchEvent(new Event('scroll'));
    expect(press.numberOfTouches).toBe(0);
  });

  it("keeps a recognizer's own-scroll exemption until the newest call's frame has passed, so an autoscroll every frame keeps its finger (spec:AST-094 FR30)", async () => {
    const {list} = mount('<div id="list"><div id="row"></div></div>');
    scrollable(list, {scrollHeight: 1000, clientHeight: 200});
    const row = document.getElementById('row')!;
    const press = new LongPressGestureRecognizer({
      name: 'press',
      allowableMovement: 100,
    });
    detachers.push(host.attach(row, press));
    const finger = {id: 1, x: 10, y: 10};
    touch('touchstart', row, [finger], [finger], 0);
    const moved = {...finger, y: 40};
    touch('touchmove', row, [moved], [moved], 16);
    const frame = async () =>
      new Promise(resolve => requestAnimationFrame(resolve));
    // An edge autoscroll writes every frame, announcing each write.
    host.ownScroll(list);
    await frame();
    host.ownScroll(list);
    await frame();
    // The first call's frame has passed, the newest one's has not.
    list.dispatchEvent(new Event('scroll'));
    expect(press.numberOfTouches).toBe(1);
  });

  it('watches the pointer kind only while something is attached (spec:AST-094 FR24)', () => {
    const {box} = mount('<div id="box"></div>');
    const add = vi.fn();
    const remove = vi.fn();
    const matchMedia = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches: false,
      media: query,
      addEventListener: add,
      removeEventListener: remove,
    })) as unknown as typeof window.matchMedia;
    try {
      const host2 = new GestureHost(document, {clock});
      expect(add).not.toHaveBeenCalled();
      const detach = host2.attach(box, new PanGestureRecognizer());
      expect(add).toHaveBeenCalledTimes(1);
      detach();
      expect(remove).toHaveBeenCalledWith('change', add.mock.calls[0][1]);
    } finally {
      window.matchMedia = matchMedia;
    }
  });

  it('sets touch-action while a recognizer is enabled, for every pointer (spec:AST-094 FR18, FR43)', () => {
    const {box} = mount('<div id="box"></div>');
    const mark = () => box.getAttribute('data-astryx-touch-action');
    let coarse = false;
    const host2 = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => coarse,
    });
    const pan = new PanGestureRecognizer({direction: 'horizontal'});
    const detach = host2.attach(box, pan);
    // A touchscreen laptop's finger needs it as much as a phone's.
    expect(mark()).toBe('pan-y pinch-zoom');
    pan.setEnabled(false);
    expect(mark()).toBeNull();
    pan.setEnabled(true);
    expect(mark()).toBe('pan-y pinch-zoom');
    coarse = true;
    host2.update(box);
    expect(mark()).toBe('pan-y pinch-zoom');
    detach();
    expect(mark()).toBeNull();
  });

  it('registers no document listener for a disabled consumer until it is enabled (spec:AST-094 FR24)', () => {
    const {box} = mount('<div id="box"></div>');
    // The host listens through the window's input stream (utils/inputStream).
    const addSpy = vi.spyOn(window, 'addEventListener');
    const removeSpy = vi.spyOn(window, 'removeEventListener');
    // The window is shared: give its methods back after this test.
    detachers.push(() => {
      addSpy.mockRestore();
      removeSpy.mockRestore();
    });
    const added = addSpy;
    const removed = removeSpy;
    const types = (spy: typeof addSpy) =>
      spy.mock.calls
        .map(call => call[0])
        .filter(t => /^(touch|pointer)/.test(t));
    const coarse = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => true,
    });
    let enabled = false;
    const consumer = new RecordingConsumer();
    Object.assign(consumer, {isEnabled: () => enabled});
    const detach = coarse.attachConsumer(box, consumer);
    expect(types(added)).toEqual([]);
    enabled = true;
    coarse.update(box);
    expect(types(added)).toContain('touchstart');
    enabled = false;
    coarse.update(box);
    expect(types(removed)).toContain('touchstart');
    detach();
  });

  it('stops listening when a detach leaves an element only disabled recognizers, or a consumer leaves only them (spec:AST-094 FR24)', () => {
    const {box} = mount('<div id="box"></div>');
    // The host listens through the window's input stream (utils/inputStream).
    const removed = vi.spyOn(window, 'removeEventListener');
    // The window is shared: give its method back after this test.
    detachers.push(() => removed.mockRestore());
    const types = () =>
      removed.mock.calls
        .map(call => call[0])
        .filter(t => /^(touch|pointer)/.test(t));
    const coarse = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => true,
    });
    const detachOff = coarse.attach(
      box,
      new PanGestureRecognizer({isEnabled: false}),
    );
    const detachOn = coarse.attach(box, new TapGestureRecognizer());
    removed.mockClear();
    detachOn();
    expect(types()).toContain('touchstart');
    const detachConsumer = coarse.attachConsumer(box, new RecordingConsumer());
    removed.mockClear();
    detachConsumer();
    expect(types()).toContain('touchstart');
    detachOff();
  });

  it('registers no page listener while idle where the primary pointer is fine, or while nothing enabled is attached (spec:AST-094 FR24, FR43)', () => {
    const {box} = mount('<div id="box"></div>');
    // The host listens through the window's input stream (utils/inputStream).
    const addSpy = vi.spyOn(window, 'addEventListener');
    const removeSpy = vi.spyOn(window, 'removeEventListener');
    // The window is shared: give its methods back after this test.
    detachers.push(() => {
      addSpy.mockRestore();
      removeSpy.mockRestore();
    });
    const added = addSpy;
    const removed = removeSpy;
    const types = (spy: typeof addSpy) =>
      spy.mock.calls
        .map(call => call[0])
        .filter(t => /^(touch|pointer)/.test(t));
    // A fine primary pointer: nothing on the page while idle, and on the
    // element the one listener its press needs, plus the claiming pan's
    // blocking touchmove, which FR24 counts outside that budget (FR19). A pan
    // takes no scroll unless its owner allows a trackpad's, so no wheel
    // listener (FR43, DEC-24).
    const fine = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => false,
    });
    const boxAdded = vi.spyOn(box, 'addEventListener');
    const detachFine = fine.attach(box, new PanGestureRecognizer());
    expect(types(added)).toEqual([]);
    expect(boxAdded.mock.calls.map(call => call[0]).sort()).toEqual([
      'pointerdown',
      'touchmove',
    ]);
    detachFine();
    boxAdded.mockClear();
    // A coarse one, with only a disabled recognizer: still nothing.
    const coarse = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => true,
    });
    const pan = new PanGestureRecognizer({isEnabled: false});
    const detach = coarse.attach(box, pan);
    expect(types(added)).toEqual([]);
    expect(boxAdded).not.toHaveBeenCalled();
    // Enabling it registers the listeners; disabling removes them.
    pan.setEnabled(true);
    expect(types(added)).toContain('touchstart');
    expect(boxAdded).toHaveBeenCalledWith('touchmove', expect.any(Function), {
      passive: false,
    });
    pan.setEnabled(false);
    expect(types(removed)).toContain('touchstart');
    detach();
  });

  it('sets touch-action on attach and restores it on detach; the long-press styles wait for a held press', () => {
    // The author's value is read in the next frame (FR18): fake the frame.
    vi.useFakeTimers({toFake: ['setTimeout', 'requestAnimationFrame']});
    detachers.push(() => vi.useRealTimers());
    const {box} = mount('<div id="box" style="color: red"></div>');
    const set = vi.spyOn(box.style, 'setProperty');
    const remove = vi.spyOn(box.style, 'removeProperty');
    const detachPan = host.attach(
      box,
      new PanGestureRecognizer({direction: 'horizontal'}),
    );
    const detachPress = host.attach(box, new LongPressGestureRecognizer());
    vi.advanceTimersByTime(16);
    expect(set).toHaveBeenCalledWith('touch-action', 'pan-y pinch-zoom');
    expect(set).not.toHaveBeenCalledWith('-webkit-touch-callout', 'none');
    detachPress();
    detachPan();
    expect(remove).toHaveBeenCalledWith('touch-action');
  });
  it("writes a touch-action no wider than the caller's own", () => {
    vi.useFakeTimers({toFake: ['setTimeout', 'requestAnimationFrame']});
    const restore = touchActionFromData();
    try {
      const {trigger, strip} = mount(
        '<div id="trigger" data-touch-action="none"></div><div id="strip" data-touch-action="pan-y"></div>',
      );
      const set = vi.spyOn(trigger.style, 'setProperty');
      const setStrip = vi.spyOn(strip.style, 'setProperty');
      detachers.push(
        host.attach(trigger, new LongPressGestureRecognizer({name: 'hold'})),
        host.attach(
          strip,
          new PanGestureRecognizer({name: 'h', direction: 'horizontal'}),
        ),
      );
      vi.advanceTimersByTime(16);
      // manipulation (the hold's) with none, and pan-y pinch-zoom (the
      // pan's) with pan-y, allow the caller's own: its rule stays in force.
      expect(window.getComputedStyle(trigger).touchAction).toBe('none');
      expect(window.getComputedStyle(strip).touchAction).toBe('pan-y');
      expect(set).not.toHaveBeenCalledWith('touch-action', expect.anything());
      expect(setStrip).not.toHaveBeenCalledWith(
        'touch-action',
        expect.anything(),
      );
    } finally {
      restore();
      vi.useRealTimers();
    }
  });
  it('marks an element with its derived touch-action as it attaches, under a rule any author rule outranks, with no inline write and no style read (spec:AST-094 FR18, DEC-8)', () => {
    const restore = touchActionFromData();
    try {
      const {box} = mount('<div id="box"></div>');
      const set = vi.spyOn(box.style, 'setProperty');
      const read = vi.mocked(window.getComputedStyle);
      read.mockClear();
      detachers.push(
        host.attach(box, new PanGestureRecognizer({direction: 'horizontal'})),
      );
      expect(box.getAttribute('data-astryx-touch-action')).toBe(
        'pan-y pinch-zoom',
      );
      expect(hostRules(document)).toContain(
        ':where([data-astryx-touch-action="pan-y pinch-zoom"])',
      );
      expect(set).not.toHaveBeenCalledWith('touch-action', expect.anything());
      expect(read).not.toHaveBeenCalled();
    } finally {
      restore();
    }
  });
  it('leaves no touch-action rule in a document or shadow root once its last marked element lets go (spec:AST-094 FR24)', () => {
    const restore = touchActionFromData();
    try {
      const {box, other, outer} = mount(
        '<div id="box"></div><div id="other"></div><div id="outer"></div>',
      );
      const shadow = outer.attachShadow({mode: 'open'});
      shadow.innerHTML = '<div id="inner"></div>';
      const inner = shadow.getElementById('inner') as HTMLElement;
      const releaseBox = host.attach(
        box,
        new PanGestureRecognizer({direction: 'horizontal'}),
      );
      const releaseOther = host.attach(
        other,
        new PanGestureRecognizer({direction: 'vertical'}),
      );
      const releaseInner = host.attach(
        inner,
        new PanGestureRecognizer({direction: 'horizontal'}),
      );
      expect(hostRules(document)).toContain('data-astryx-touch-action');
      expect(hostRules(shadow)).toContain('data-astryx-touch-action');
      // One element still marked keeps its root's rules.
      releaseBox();
      expect(hostRules(document)).toContain('data-astryx-touch-action');
      releaseOther();
      expect(hostRules(document)).not.toContain('data-astryx-touch-action');
      releaseInner();
      expect(hostRules(shadow)).not.toContain('data-astryx-touch-action');
      // A later attach brings its rule back.
      detachers.push(
        host.attach(box, new PanGestureRecognizer({direction: 'horizontal'})),
      );
      expect(hostRules(document)).toContain(
        ':where([data-astryx-touch-action="pan-y pinch-zoom"])',
      );
    } finally {
      restore();
    }
  });
  it("keeps an author rule in force from the first frame, and writes the intersection inline only where it is narrower than the author's (spec:AST-094 FR18)", () => {
    vi.useFakeTimers({toFake: ['setTimeout', 'requestAnimationFrame']});
    const restore = touchActionFromData();
    try {
      const {both, strip} = mount(
        '<div id="both" data-touch-action="pan-x pan-y"></div><div id="strip" data-touch-action="pan-y"></div>',
      );
      const setBoth = vi.spyOn(both.style, 'setProperty');
      const setStrip = vi.spyOn(strip.style, 'setProperty');
      detachers.push(
        host.attach(both, new PanGestureRecognizer({direction: 'horizontal'})),
        host.attach(strip, new PanGestureRecognizer({direction: 'horizontal'})),
      );
      // Before the host reads anything, the author's value stands.
      expect(both.getAttribute('data-astryx-touch-action')).toBe(
        'pan-y pinch-zoom',
      );
      expect(window.getComputedStyle(both).touchAction).toBe('pan-x pan-y');
      expect(setBoth).not.toHaveBeenCalledWith(
        'touch-action',
        expect.anything(),
      );
      vi.advanceTimersByTime(16);
      // pan-y pinch-zoom with pan-x pan-y allows pan-y: narrower than the
      // author's, so it is written.
      expect(setBoth).toHaveBeenLastCalledWith('touch-action', 'pan-y');
      // With pan-y it is the author's own value: nothing to write.
      expect(setStrip).not.toHaveBeenCalledWith(
        'touch-action',
        expect.anything(),
      );
    } finally {
      restore();
      vi.useRealTimers();
    }
  });
  for (const {keyword, resolved, make, written} of [
    {
      keyword: 'initial',
      resolved: 'auto',
      make: () => new TapGestureRecognizer({name: 'tap'}),
      written: 'manipulation',
    },
    {
      keyword: 'inherit',
      resolved: 'pan-y',
      make: () =>
        new PanGestureRecognizer({name: 'h', direction: 'horizontal'}),
      written: null,
    },
  ]) {
    it(`reads a caller's inline \`touch-action: ${keyword}\` as what it resolves to, never intersecting the keyword itself (spec:AST-094 FR18, DEC-8)`, () => {
      vi.useFakeTimers({toFake: ['setTimeout', 'requestAnimationFrame']});
      const restore = touchActionFromData();
      try {
        // jsdom keeps no touch-action: the inline keyword stands in through
        // getPropertyValue, and what it resolves to through computed style.
        const {box} = mount(
          `<div id="box" data-touch-action="${resolved}"></div>`,
        );
        vi.spyOn(box.style, 'getPropertyValue').mockImplementation(name =>
          name === 'touch-action' ? keyword : '',
        );
        const set = vi.spyOn(box.style, 'setProperty');
        detachers.push(host.attach(box, make()));
        // A keyword names no touch-action of its own: nothing is written
        // from it at once, and never none.
        expect(set).not.toHaveBeenCalledWith('touch-action', expect.anything());
        vi.advanceTimersByTime(16);
        expect(set).not.toHaveBeenCalledWith('touch-action', 'none');
        if (written == null) {
          // What the derived value allows of it is its own value: nothing
          // to narrow.
          expect(set).not.toHaveBeenCalledWith(
            'touch-action',
            expect.anything(),
          );
        } else {
          expect(set).toHaveBeenLastCalledWith('touch-action', written);
        }
      } finally {
        restore();
        vi.useRealTimers();
      }
    });
  }
  it('removes the mark when the last recognizer detaches', () => {
    const {box} = mount('<div id="box"></div>');
    const detach = host.attach(
      box,
      new PanGestureRecognizer({direction: 'horizontal'}),
    );
    expect(box.hasAttribute('data-astryx-touch-action')).toBe(true);
    detach();
    expect(box.hasAttribute('data-astryx-touch-action')).toBe(false);
  });
  it('adds the rule to the shadow root an element is in', () => {
    const {box} = mount('<div id="box"></div>');
    const shadow = box.attachShadow({mode: 'open'});
    const inner = document.createElement('div');
    shadow.append(inner);
    detachers.push(host.attach(inner, new LongPressGestureRecognizer()));
    expect(inner.getAttribute('data-astryx-touch-action')).toBe('manipulation');
    expect(hostRules(shadow)).toContain(
      ':where([data-astryx-touch-action="manipulation"])',
    );
  });
  it("is never wider than the author's touch-action, at any frame (spec:AST-094 FR18, DEC-8)", () => {
    vi.useFakeTimers({toFake: ['setTimeout', 'requestAnimationFrame']});
    const restore = touchActionFromData();
    try {
      const {trigger} = mount(
        '<div id="trigger" data-touch-action="none"></div>',
      );
      const set = vi.spyOn(trigger.style, 'setProperty');
      detachers.push(
        host.attach(trigger, new LongPressGestureRecognizer({name: 'hold'})),
      );
      // The author's none outranks the host's manipulation from the attach
      // on, and the read finds nothing to narrow.
      expect(window.getComputedStyle(trigger).touchAction).toBe('none');
      vi.advanceTimersByTime(16);
      expect(window.getComputedStyle(trigger).touchAction).toBe('none');
      expect(set).not.toHaveBeenCalledWith('touch-action', expect.anything());
    } finally {
      restore();
      vi.useRealTimers();
    }
  });
  it('gives an element attached while on screen its touch-action in the attach itself', () => {
    const restore = touchActionFromData();
    try {
      const {box} = mount('<div id="box"></div>');
      detachers.push(host.attach(box, new TapGestureRecognizer({name: 'tap'})));
      expect(window.getComputedStyle(box).touchAction).toBe('manipulation');
    } finally {
      restore();
    }
  });
  it("reads no computed style while attaching: a caller's inline touch-action applies at once, a stylesheet's is read in the next frame", () => {
    vi.useFakeTimers({toFake: ['setTimeout', 'requestAnimationFrame']});
    const restore = touchActionFromData();
    try {
      const {trigger, strip} = mount(
        '<div id="trigger" data-touch-action="none"></div><div id="strip"></div>',
      );
      // jsdom keeps no touch-action in a style: this stands in for the
      // caller's inline `touch-action: pan-y`.
      vi.spyOn(strip.style, 'getPropertyValue').mockImplementation(name =>
        name === 'touch-action' ? 'pan-y' : '',
      );
      const set = vi.spyOn(trigger.style, 'setProperty');
      const setStrip = vi.spyOn(strip.style, 'setProperty');
      const read = vi.mocked(window.getComputedStyle);
      read.mockClear();
      detachers.push(
        host.attach(trigger, new LongPressGestureRecognizer({name: 'hold'})),
        host.attach(
          strip,
          new PanGestureRecognizer({name: 'h', direction: 'horizontal'}),
        ),
      );
      // Attaching forces no style recalc over whatever just mounted.
      expect(read).not.toHaveBeenCalled();
      // The caller's inline value: pan-y pinch-zoom ∩ pan-y, at once.
      expect(setStrip).toHaveBeenLastCalledWith('touch-action', 'pan-y');
      // A stylesheet's value: read once in the next frame, where none is
      // already no wider than both allow.
      vi.advanceTimersByTime(16);
      expect(read).toHaveBeenCalledTimes(1);
      expect(set).not.toHaveBeenCalledWith('touch-action', expect.anything());
    } finally {
      restore();
      vi.useRealTimers();
    }
  });

  it('cancels touchmove only once a recognizer owns the touch, and swallows the click', () => {
    const {box, child} = mount('<div id="box"><span id="child">x</span></div>');
    const pan = new PanGestureRecognizer({name: 'pan'});
    const states: string[] = [];
    pan.addListener(r => states.push(r.state));
    detachers.push(host.attach(box, pan));
    const finger = {id: 7, x: 10, y: 10};
    touch('touchstart', child, [finger], [finger], 0);
    const early = touch(
      'touchmove',
      child,
      [{...finger, x: 15}],
      [{...finger, x: 15}],
      16,
    );
    expect(early.defaultPrevented).toBe(false);
    expect(pan.state).toBe('possible');
    const claimed = touch(
      'touchmove',
      child,
      [{...finger, x: 30}],
      [{...finger, x: 30}],
      32,
    );
    expect(claimed.defaultPrevented).toBe(true);
    expect(states).toEqual(['began']);
    const end = touch('touchend', child, [{...finger, x: 30}], [], 48);
    expect(end.defaultPrevented).toBe(true);
    expect(states).toEqual(['began', 'ended']);
  });

  it('leaves the touchend (and the click) alone when nothing claimed the touch', () => {
    const {box} = mount('<div id="box"></div>');
    const pan = new PanGestureRecognizer({name: 'pan'});
    detachers.push(host.attach(box, pan));
    const finger = {id: 1, x: 10, y: 10};
    touch('touchstart', box, [finger], [finger], 0);
    touch('touchmove', box, [{...finger, x: 13}], [{...finger, x: 13}], 16);
    const end = touch('touchend', box, [{...finger, x: 13}], [], 40);
    expect(end.defaultPrevented).toBe(false);
  });

  it("fails a one-finger pan that a pinch's second finger lands on, as well as the first finger's: neither row claims mid-pinch (spec:AST-094 FR10)", () => {
    const {rowA, rowB} = mount('<div id="rowA"></div><div id="rowB"></div>');
    const states: Record<string, string[]> = {a: [], b: []};
    for (const [key, row] of [
      ['a', rowA],
      ['b', rowB],
    ] as const) {
      const pan = new PanGestureRecognizer({
        name: key,
        direction: 'horizontal',
        maximumNumberOfTouches: 1,
      });
      pan.addTransitionListener((_recognizer, _from, to) =>
        states[key].push(to),
      );
      detachers.push(host.attach(row, pan));
    }
    const first = {id: 1, x: 10, y: 10};
    touch('touchstart', rowA, [first], [first], 0);
    const second = {id: 2, x: 10, y: 60};
    touch('touchstart', rowB, [second], [first, second], 16);
    for (const [dx, time] of [
      [20, 32],
      [40, 48],
    ] as const) {
      const a = {...first, x: 10 + dx};
      const b = {...second, x: 10 - dx};
      touch('touchmove', rowA, [a, b], [a, b], time);
    }
    expect(states.a).not.toContain('began');
    expect(states.b).not.toContain('began');
  });

  it('keeps a claimed one-finger drag when a second finger lands on it (AST-094 FR10)', () => {
    const {box} = mount('<div id="box"></div>');
    const pan = new PanGestureRecognizer({maximumNumberOfTouches: 1});
    detachers.push(host.attach(box, pan));
    const first = {id: 1, x: 10, y: 10};
    touch('touchstart', box, [first], [first], 0);
    const moved = {...first, x: 40};
    touch('touchmove', box, [moved], [moved], 16);
    expect(pan.state).toBe('began');
    const before = pan.translation().x;
    const second = {id: 2, x: 200, y: 200};
    touch('touchstart', box, [second], [moved, second], 20);
    // The first finger keeps driving it, and its moves stay the pan's.
    const next = {...first, x: 70};
    const drag = touch('touchmove', box, [next], [next, second], 32);
    expect(pan.state).toBe('changed');
    expect(pan.translation().x).toBe(before + 30);
    expect(drag.defaultPrevented).toBe(true);
  });

  it('leaves a second finger no recognizer owns to the page while the claimed one is held (spec:AST-094 FR19)', () => {
    const {box} = mount('<div id="box"></div>');
    const pan = new PanGestureRecognizer({maximumNumberOfTouches: 1});
    detachers.push(host.attach(box, pan));
    const first = {id: 1, x: 10, y: 10};
    touch('touchstart', box, [first], [first], 0);
    const moved = {...first, x: 40};
    touch('touchmove', box, [moved], [moved], 16);
    expect(pan.state).toBe('began');
    const before = pan.translation().x;
    const second = {id: 2, x: 200, y: 200};
    touch('touchstart', box, [second], [moved, second], 20);
    const pinchLike = touch(
      'touchmove',
      box,
      [{...second, x: 260}],
      [moved, {...second, x: 260}],
      32,
    );
    expect(pinchLike.defaultPrevented).toBe(false);
    expect(pan.state).toBe('began');
    expect(pan.numberOfTouches).toBe(1);
    // The second finger's move never moves the pan.
    expect(pan.translation().x).toBe(before);
    // The claimed finger's own moves stay cancelled.
    const own = touch(
      'touchmove',
      box,
      [{...moved, x: 60}],
      [
        {...moved, x: 60},
        {...second, x: 260},
      ],
      48,
    );
    expect(own.defaultPrevented).toBe(true);
  });

  it("gives a finger's target no blocking listener for a disabled recognizer that would claim it (spec:AST-094 FR19)", () => {
    const {box} = mount('<div id="box"></div>');
    const pan = new PanGestureRecognizer({direction: 'horizontal'});
    pan.isEnabled = false;
    detachers.push(
      host.attach(box, pan),
      host.attach(box, new TapGestureRecognizer({claimsTouches: false})),
    );
    const blocking: string[] = [];
    const add = box.addEventListener.bind(box);
    box.addEventListener = ((
      type: string,
      listener: never,
      options?: AddEventListenerOptions | boolean,
    ) => {
      if (
        typeof options === 'object' &&
        options.passive === false &&
        (type === 'touchmove' || type === 'touchend')
      ) {
        blocking.push(type);
      }
      add(type, listener, options);
    }) as typeof box.addEventListener;
    const finger = {id: 1, x: 10, y: 10};
    touch('touchstart', box, [finger], [finger], 0);
    expect(blocking).toEqual([]);
    touch('touchend', box, [finger], [], 40);
  });

  it('reads pointercancel on a finger as the browser taking it', () => {
    const {box} = mount('<div id="box"></div>');
    const pan = new PanGestureRecognizer({name: 'pan'});
    const view = new RecordingConsumer();
    const events: string[] = [];
    detachers.push(host.attach(box, pan), host.attachConsumer(box, view));
    pan.addTransitionListener((_r, _from, to) => events.push(to));
    const finger = {id: 3, x: 10, y: 10};
    touch('touchstart', box, [finger], [finger], 0);
    pointer('pointercancel', box, {
      id: 99,
      pointerType: 'touch',
      x: 10,
      y: 14,
      time: 20,
    });
    expect(events).toEqual(['failed', 'possible']);
    // The view's touch is cancelled, with no release.
    expect(view.events.map(event => event.split(':')[0])).toEqual([
      'began',
      'cancelled',
    ]);
  });

  it("pairs a finger's pointer with its touch: pointermoves inside the browser's touchmove slop count", () => {
    const {box} = mount('<div id="box"></div>');
    const pan = new PanGestureRecognizer({name: 'pan'});
    const states: string[] = [];
    pan.addListener(r => states.push(`${r.state}:${r.translation().x}`));
    detachers.push(host.attach(box, pan));
    // Chromium's order: pointerdown, then touchstart, at the same spot.
    pointer('pointerdown', box, {
      id: 21,
      pointerType: 'touch',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    const finger = {id: 0, x: 10, y: 10};
    touch('touchstart', box, [finger], [finger], 0);
    // No touchmove yet (inside the slop), but the pointer moved 12 px.
    pointer('pointermove', box, {
      id: 21,
      pointerType: 'touch',
      x: 16,
      y: 10,
      buttons: 1,
      time: 16,
    });
    pointer('pointermove', box, {
      id: 21,
      pointerType: 'touch',
      x: 22,
      y: 10,
      buttons: 1,
      time: 32,
    });
    // Translation 2: the 10 px hysteresis is left out, as in UIKit.
    expect(states).toEqual(['began:2']);
    // The first touchmove (the same input as a pointermove) is cancelled
    // and not read twice.
    pointer('pointermove', box, {
      id: 21,
      pointerType: 'touch',
      x: 26,
      y: 10,
      buttons: 1,
      time: 48,
    });
    const first = touch(
      'touchmove',
      box,
      [{...finger, x: 26}],
      [{...finger, x: 26}],
      48,
    );
    expect(first.defaultPrevented).toBe(true);
    expect(states).toEqual(['began:2', 'changed:6']);
    // pointercancel names the finger exactly, whatever its coordinates say.
    pointer('pointercancel', box, {
      id: 21,
      pointerType: 'touch',
      x: 0,
      y: 0,
      time: 60,
    });
    expect(host.arena.getTouch(1)?.takenByBrowser).toBe(true);
  });

  it.each([
    ['WebKit, the touch copy 1 ms later', 1],
    ['Chromium, both copies at one time', 0],
  ])('samples a finger from its pointer events alone: %s', (_, offset) => {
    const {box} = mount('<div id="box"></div>');
    const pan = new PanGestureRecognizer({name: 'pan'});
    let released = Number.NaN;
    pan.addListener(r => {
      if (r.state === 'ended') {
        released = pan.velocity().x;
      }
    });
    detachers.push(host.attach(box, pan));
    pointer('pointerdown', box, {
      id: 21,
      pointerType: 'touch',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    const finger = {id: 0, x: 10, y: 10};
    touch('touchstart', box, [finger], [finger], 0);
    let x = 10;
    for (let step = 1; step <= 10; step++) {
      x += 10;
      const time = step * 16;
      pointer('pointermove', box, {
        id: 21,
        pointerType: 'touch',
        x,
        y: 10,
        buttons: 1,
        time,
      });
      touch(
        'touchmove',
        box,
        [{...finger, x}],
        [{...finger, x}],
        time + offset,
      );
    }
    pointer('pointerup', box, {
      id: 21,
      pointerType: 'touch',
      x,
      y: 10,
      time: 168,
    });
    touch('touchend', box, [{...finger, x}], [], 168);
    // 10 px every 16 ms: 625 px/s, the steady drag's own speed.
    expect(released).toBeCloseTo(625, 6);
  });

  /** A paired finger drags 10 px every 16 ms, then lifts at 168 ms. */
  const pairedDrag = (
    box: HTMLElement,
    touchendAt: number,
    withPointer: boolean,
  ) => {
    const finger = {id: 0, x: 10, y: 10};
    if (withPointer) {
      pointer('pointerdown', box, {
        id: 21,
        pointerType: 'touch',
        x: 10,
        y: 10,
        buttons: 1,
        time: 0,
      });
    }
    touch('touchstart', box, [finger], [finger], 0);
    let x = 10;
    for (let step = 1; step <= 10; step++) {
      x += 10;
      const time = step * 16;
      if (withPointer) {
        pointer('pointermove', box, {
          id: 21,
          pointerType: 'touch',
          x,
          y: 10,
          buttons: 1,
          time,
        });
      }
      touch('touchmove', box, [{...finger, x}], [{...finger, x}], time);
    }
    if (withPointer) {
      pointer('pointerup', box, {
        id: 21,
        pointerType: 'touch',
        x,
        y: 10,
        time: 168,
      });
    }
    touch('touchend', box, [{...finger, x}], [], touchendAt);
  };

  it.each([
    ['with it', 168],
    ['60 ms after it, held by a busy pointerup listener', 228],
  ])(
    'reads a finger sampled from its pointer events as lifting at its pointerup: the touchend %s',
    (_, touchendAt) => {
      const {box} = mount('<div id="box"></div>');
      const pan = new PanGestureRecognizer({name: 'pan'});
      let released = Number.NaN;
      pan.addListener(r => {
        if (r.state === 'ended') {
          released = pan.velocity().x;
        }
      });
      detachers.push(host.attach(box, pan));
      pairedDrag(box, touchendAt, true);
      // 10 px every 16 ms: 625 px/s, whenever the touchend came.
      expect(released).toBeCloseTo(625, 6);
    },
  );

  it('reads a finger sampled from its touch events as lifting at its touchend', () => {
    const {box} = mount('<div id="box"></div>');
    const pan = new PanGestureRecognizer({name: 'pan'});
    let released = Number.NaN;
    pan.addListener(r => {
      if (r.state === 'ended') {
        released = pan.velocity().x;
      }
    });
    detachers.push(host.attach(box, pan));
    // No pointer events: the touchend is the lift, 68 ms after the last move.
    pairedDrag(box, 228, false);
    expect(released).toBe(0);
  });

  it('ends a tap whose pointerup comes before the long press’s time as a tap, however late its touchend', () => {
    const {box} = mount('<div id="box"></div>');
    const recognized: string[] = [];
    const tap = new TapGestureRecognizer({name: 'tap'});
    tap.addListener(r => {
      if (r.state === 'ended') {
        recognized.push('tap');
      }
    });
    const hold = new LongPressGestureRecognizer({name: 'hold'});
    hold.addListener(r => {
      if (r.state === 'began') {
        recognized.push('hold');
      }
    });
    detachers.push(host.attach(box, tap), host.attach(box, hold));
    const finger = {id: 0, x: 10, y: 10};
    pointer('pointerdown', box, {
      id: 21,
      pointerType: 'touch',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    touch('touchstart', box, [finger], [finger], 0);
    pointer('pointerup', box, {
      id: 21,
      pointerType: 'touch',
      x: 10,
      y: 10,
      time: 450,
    });
    // A pointerup listener ran 70 ms: past the long press's 500 ms.
    touch('touchend', box, [finger], [], 520);
    expect(recognized).toEqual(['tap']);
  });

  /** Each finger's place and time as it ends. */
  const endings = () => {
    const ended: Pick<GestureTouch, 'x' | 'y' | 'time'>[] = [];
    return {
      ended,
      consumer: {
        touchBegan() {},
        touchMoved() {},
        touchEnded(touch: GestureTouch) {
          ended.push({x: touch.x, y: touch.y, time: touch.time});
        },
        touchCancelled() {},
        allowsAncestorRecognizer: () => true,
      },
    };
  };

  it('lifts each finger of one touchend at its own time, whatever order its touch list gives', () => {
    const {box} = mount('<div id="box"></div>');
    const {ended, consumer} = endings();
    detachers.push(host.attachConsumer(box, consumer));
    const sampled = {id: 0, x: 10, y: 10};
    const touchOnly = {id: 1, x: 200, y: 10};
    pointer('pointerdown', box, {
      id: 21,
      pointerType: 'touch',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    touch('touchstart', box, [sampled], [sampled], 0);
    touch('touchstart', box, [touchOnly], [sampled, touchOnly], 10);
    pointer('pointerup', box, {
      id: 21,
      pointerType: 'touch',
      x: 10,
      y: 10,
      time: 168,
    });
    // The later lift comes first in the list.
    touch('touchend', box, [touchOnly, sampled], [], 228);
    expect(ended).toEqual([
      {x: 10, y: 10, time: 168},
      {x: 200, y: 10, time: 228},
    ]);
  });

  it('ends a finger sampled from its pointer events where its pointerup lifted', () => {
    const {box} = mount('<div id="box"></div>');
    const {ended, consumer} = endings();
    detachers.push(host.attachConsumer(box, consumer));
    const finger = {id: 0, x: 10, y: 10};
    pointer('pointerdown', box, {
      id: 21,
      pointerType: 'touch',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    touch('touchstart', box, [finger], [finger], 0);
    pointer('pointermove', box, {
      id: 21,
      pointerType: 'touch',
      x: 40.5,
      y: 10.5,
      buttons: 1,
      time: 16,
    });
    touch(
      'touchmove',
      box,
      [{...finger, x: 40, y: 10}],
      [{...finger, x: 40, y: 10}],
      16,
    );
    pointer('pointerup', box, {
      id: 21,
      pointerType: 'touch',
      x: 40.5,
      y: 10.5,
      time: 32,
    });
    // The touch list reports the place on its own channel, half a pixel off.
    touch('touchend', box, [{...finger, x: 40, y: 10}], [], 32);
    expect(ended).toEqual([{x: 40.5, y: 10.5, time: 32}]);
  });

  it('samples a finger from its touch events once the browser cancels its pointer', () => {
    const {box} = mount('<div id="box"></div>');
    // A watcher follows the touch the browser takes (AST-094 FR20, DEC-7).
    const pan = new PanGestureRecognizer({
      name: 'pan',
      claimsTouches: false,
      direction: 'vertical',
    });
    detachers.push(host.attach(box, pan));
    pointer('pointerdown', box, {
      id: 21,
      pointerType: 'touch',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    const finger = {id: 0, x: 10, y: 10};
    touch('touchstart', box, [finger], [finger], 0);
    pointer('pointermove', box, {
      id: 21,
      pointerType: 'touch',
      x: 10,
      y: 14,
      buttons: 1,
      time: 16,
    });
    expect(host.arena.getTouch(1)?.y).toBe(14);
    // The browser takes the touch to scroll: the pointer channel ends, the
    // finger keeps moving, and only touch events report it now.
    pointer('pointercancel', box, {
      id: 21,
      pointerType: 'touch',
      x: 10,
      y: 14,
      time: 20,
    });
    touch('touchmove', box, [{...finger, y: 60}], [{...finger, y: 60}], 32);
    expect(host.arena.getTouch(1)?.y).toBe(60);
  });

  it('keeps every report of a 120 Hz finger', () => {
    const {box} = mount('<div id="box"></div>');
    const pan = new PanGestureRecognizer({name: 'pan'});
    let released = Number.NaN;
    pan.addListener(r => {
      if (r.state === 'ended') {
        released = pan.velocity().x;
      }
    });
    detachers.push(host.attach(box, pan));
    pointer('pointerdown', box, {
      id: 21,
      pointerType: 'touch',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    const finger = {id: 0, x: 10, y: 10};
    touch('touchstart', box, [finger], [finger], 0);
    // An accelerating drag reported every 8 ms on both channels.
    const expected = new VelocityTracker();
    expected.add(10, 10, 0);
    let last = {x: 10, time: 0};
    for (let step = 1; step <= 12; step++) {
      const x = 10 + 3 * step * step;
      const time = step * 8;
      pointer('pointermove', box, {
        id: 21,
        pointerType: 'touch',
        x,
        y: 10,
        buttons: 1,
        time,
      });
      touch('touchmove', box, [{...finger, x}], [{...finger, x}], time);
      expected.add(x, 10, time);
      last = {x, time};
    }
    pointer('pointerup', box, {
      id: 21,
      pointerType: 'touch',
      x: last.x,
      y: 10,
      time: last.time,
    });
    touch('touchend', box, [{...finger, x: last.x}], [], last.time);
    // Every report counted once: the blend of the last two intervals.
    expect(released).toBeCloseTo(expected.velocity().x, 6);
  });

  it("gives a finger's target a passive touchmove listener unless a recognizer on that touch can claim while it moves (spec:AST-094 FR19)", () => {
    const {taps, pan} = mount(
      '<div id="taps"><span id="tapChild">t</span></div><div id="pan"><span id="panChild">p</span></div>',
    );
    detachers.push(host.attach(taps, new TapGestureRecognizer({name: 'tap'})));
    detachers.push(host.attach(pan, new PanGestureRecognizer({name: 'pan'})));
    const moveListenerFlags = (element: Element) => {
      const added = vi.spyOn(element, 'addEventListener');
      return () =>
        added.mock.calls
          .filter(([type]) => type === 'touchmove')
          .map(([, , options]) => (options as AddEventListenerOptions).passive);
    };
    const tapChild = taps.querySelector('#tapChild')!;
    const panChild = pan.querySelector('#panChild')!;
    const onTapChild = moveListenerFlags(tapChild);
    const onPanChild = moveListenerFlags(panChild);
    const tapFinger = {id: 1, x: 10, y: 10};
    touch('touchstart', tapChild, [tapFinger], [tapFinger], 0);
    const panFinger = {id: 2, x: 10, y: 10};
    touch('touchstart', panChild, [panFinger], [tapFinger, panFinger], 0);
    expect(onTapChild()).toEqual([true]);
    expect(onPanChild()).toEqual([false]);
    touch('touchend', tapChild, [tapFinger], [panFinger], 20);
    touch('touchend', panChild, [panFinger], [], 20);
  });

  it('gives the blocking touchmove listener only to elements whose recognizers claim while moving', () => {
    const {taps, pan, press, both, row} = mount(
      '<div id="taps"></div><div id="pan"></div><div id="press"></div><div id="both"></div><div id="row"></div>',
    );
    const blocking = (element: HTMLElement) => {
      const added = vi.spyOn(element, 'addEventListener');
      const removed = vi.spyOn(element, 'removeEventListener');
      return {
        added: () =>
          added.mock.calls.filter(([type, , options]) => {
            const flags = options as AddEventListenerOptions | undefined;
            return type === 'touchmove' && flags?.passive === false;
          }).length,
        removed: () =>
          removed.mock.calls.filter(([type]) => type === 'touchmove').length,
      };
    };
    // Taps claim only at the lift: a scroll starting on them never waits.
    const onTaps = blocking(taps);
    detachers.push(host.attach(taps, new TapGestureRecognizer({name: 'tap'})));
    detachers.push(
      host.attach(
        taps,
        new TapGestureRecognizer({name: 'double', numberOfTapsRequired: 2}),
      ),
    );
    expect(onTaps.added()).toBe(0);
    // A press consumer adds none either.
    const onRow = blocking(row);
    detachers.push(host.attachConsumer(row, new RecordingConsumer()));
    expect(onRow.added()).toBe(0);
    // A pan and a long press can take a moving touch: they get one.
    const onPan = blocking(pan);
    detachers.push(host.attach(pan, new PanGestureRecognizer({name: 'pan'})));
    expect(onPan.added()).toBe(1);
    const onPress = blocking(press);
    detachers.push(
      host.attach(press, new LongPressGestureRecognizer({name: 'press'})),
    );
    expect(onPress.added()).toBe(1);
    // A tap beside a pan: the listener comes with the pan and leaves with it.
    const onBoth = blocking(both);
    detachers.push(host.attach(both, new TapGestureRecognizer({name: 'tap2'})));
    expect(onBoth.added()).toBe(0);
    const detachPan = host.attach(
      both,
      new PanGestureRecognizer({name: 'pan2', direction: 'horizontal'}),
    );
    expect(onBoth.added()).toBe(1);
    detachPan();
    expect(onBoth.removed()).toBe(1);
  });

  it("leaves a one-way pan's touch to the page until the pan begins (spec:AST-094 FR19)", () => {
    const {card} = mount('<div id="card"></div>');
    const pan = new PanGestureRecognizer({name: 'pan', direction: 'up'});
    detachers.push(host.attach(card, pan));
    const finger = {id: 1, x: 50, y: 100};
    touch('touchstart', card, [finger], [finger], 0);
    const at = (y: number, time: number) =>
      touch('touchmove', card, [{...finger, y}], [{...finger, y}], time);
    expect(at(97, 16).defaultPrevented).toBe(false);
    expect(at(95, 32).defaultPrevented).toBe(false);
    expect(pan.state).toBe('possible');
    expect(at(88, 48).defaultPrevented).toBe(true);
    expect(pan.state).toBe('began');
    touch('touchend', card, [{...finger, y: 88}], [], 64);
  });

  describe("a scroll-edge pan's first moves (spec:AST-094 FR19, DEC-18)", () => {
    /** A sheet whose own list sits under the finger, scrolled to `scrollTop`. */
    function sheetOverList(scrollTop: number, options = {scrollEdge: true}) {
      const {list, row} = mount(
        '<div id="list" style="overflow-y: auto"><div id="row"></div></div>',
      );
      scrollable(list, {scrollTop, scrollHeight: 1000, clientHeight: 400});
      const pan = new PanGestureRecognizer({
        name: 'sheet',
        direction: 'down',
        ...options,
      });
      detachers.push(host.attach(row, pan));
      const finger = {id: 1, x: 50, y: 100};
      touch('touchstart', row, [finger], [finger], 0);
      const at = (y: number, time: number, cancelable = true) =>
        touch(
          'touchmove',
          row,
          [{...finger, y}],
          [{...finger, y}],
          time,
          cancelable,
        );
      const lift = (y: number, time: number) =>
        touch('touchend', row, [{...finger, y}], [], time);
      return {list, pan, at, lift};
    }

    it('leaves a tap\u2019s wobble under 5 px to the browser, then cancels the moves from the one that reaches 5 px while every scroller under the finger is at its edge and the finger pulls away from it; the pan still begins at 10 px (spec:AST-094 FR19, DEC-30)', () => {
      const {pan, at, lift} = sheetOverList(0);
      // WebKit ends a touch's click when one of its moves is cancelled.
      expect(at(102, 16).defaultPrevented).toBe(false);
      expect(at(104, 24).defaultPrevented).toBe(false);
      expect(pan.state).toBe('possible');
      // Mobile Safari commits its native pan on a kept move of 5 px.
      expect(at(105, 32).defaultPrevented).toBe(true);
      expect(pan.state).toBe('possible');
      expect(at(107, 40).defaultPrevented).toBe(true);
      expect(at(112, 48).defaultPrevented).toBe(true);
      expect(pan.state).toBe('began');
      lift(112, 64);
    });

    it('cancels a first move that reaches 5 px at once', () => {
      const {pan, at, lift} = sheetOverList(0);
      expect(at(105, 16).defaultPrevented).toBe(true);
      expect(pan.state).toBe('possible');
      lift(105, 32);
    });

    it('leaves every move of a tap that wobbles under 5 px to the browser, so its click runs', () => {
      const {pan, at, lift} = sheetOverList(0);
      expect(at(103, 16).defaultPrevented).toBe(false);
      expect(at(104, 24).defaultPrevented).toBe(false);
      expect(at(101, 32).defaultPrevented).toBe(false);
      lift(101, 48);
      expect(pan.state).not.toBe('began');
    });

    it('measures the wobble along the pan\u2019s own axis: a sideways move is never held', () => {
      const {list, row} = mount(
        '<div id="list" style="overflow-y: auto"><div id="row"></div></div>',
      );
      scrollable(list, {scrollTop: 0, scrollHeight: 1000, clientHeight: 400});
      const pan = new PanGestureRecognizer({
        name: 'sheet',
        direction: 'down',
        scrollEdge: true,
      });
      detachers.push(host.attach(row, pan));
      const finger = {id: 1, x: 50, y: 100};
      touch('touchstart', row, [finger], [finger], 0);
      const moved = {...finger, x: 58, y: 101};
      expect(
        touch('touchmove', row, [moved], [moved], 16).defaultPrevented,
      ).toBe(false);
      touch('touchend', row, [moved], [], 32);
    });

    it('measures the wobble along the pan\u2019s axis: a pan that claims drags off its axis holds only from 5 px along it', () => {
      const {list, row} = mount(
        '<div id="list" style="overflow-y: auto"><div id="row"></div></div>',
      );
      scrollable(list, {scrollTop: 0, scrollHeight: 1000, clientHeight: 400});
      const pan = new PanGestureRecognizer({
        name: 'sheet',
        direction: 'down',
        scrollEdge: true,
        axisRatio: 0.5,
      });
      detachers.push(host.attach(row, pan));
      const finger = {id: 1, x: 50, y: 100};
      touch('touchstart', row, [finger], [finger], 0);
      const at = (x: number, y: number, time: number) =>
        touch('touchmove', row, [{...finger, x, y}], [{...finger, x, y}], time);
      // 6 px across but 4 px along: still a tap's wobble.
      expect(at(56, 104, 16).defaultPrevented).toBe(false);
      expect(at(56, 105, 32).defaultPrevented).toBe(true);
      touch('touchend', row, [{...finger, x: 56, y: 105}], [], 48);
    });

    it('waits out the same wobble for a horizontal scroll-edge pan over content with no scroller (a back swipe from the content)', () => {
      const {row} = mount('<div id="row"></div>');
      const pan = new PanGestureRecognizer({
        name: 'back',
        direction: 'right',
        scrollEdge: true,
      });
      detachers.push(host.attach(row, pan));
      const finger = {id: 1, x: 100, y: 100};
      touch('touchstart', row, [finger], [finger], 0);
      const at = (x: number, time: number) =>
        touch('touchmove', row, [{...finger, x}], [{...finger, x}], time);
      expect(at(103, 16).defaultPrevented).toBe(false);
      expect(at(104, 24).defaultPrevented).toBe(false);
      expect(at(105, 32).defaultPrevented).toBe(true);
      touch('touchend', row, [{...finger, x: 105}], [], 48);
    });

    it('leaves the moves to the browser while a scroller under the finger can still scroll that way', () => {
      const {pan, at, lift} = sheetOverList(50);
      expect(at(102, 16).defaultPrevented).toBe(false);
      expect(at(107, 32).defaultPrevented).toBe(false);
      expect(at(112, 48).defaultPrevented).toBe(false);
      expect(pan.state).toBe('failed');
      lift(112, 64);
    });

    it('leaves a first move toward the content to the browser', () => {
      const {at, lift} = sheetOverList(0);
      expect(at(98, 16).defaultPrevented).toBe(false);
      lift(98, 32);
    });

    it('cancels nothing before a pan without scrollEdge begins', () => {
      const {pan, at, lift} = sheetOverList(0, {scrollEdge: false});
      expect(at(102, 16).defaultPrevented).toBe(false);
      expect(at(107, 32).defaultPrevented).toBe(false);
      expect(at(112, 48).defaultPrevented).toBe(true);
      expect(pan.state).toBe('began');
      lift(112, 64);
    });

    it('holds nothing while two fingers are down: a pinch at the edge stays the page\u2019s (spec:AST-094 FR10)', () => {
      const {list, row} = mount(
        '<div id="list" style="overflow-y: auto"><div id="row"></div></div>',
      );
      scrollable(list, {scrollTop: 0, scrollHeight: 1000, clientHeight: 400});
      const pan = new PanGestureRecognizer({
        name: 'sheet',
        direction: 'down',
        scrollEdge: true,
      });
      detachers.push(host.attach(row, pan));
      const a = {id: 1, x: 50, y: 100};
      const b = {id: 2, x: 150, y: 100};
      touch('touchstart', row, [a], [a], 0);
      touch('touchstart', row, [b], [a, b], 8);
      // Both fingers move apart and down: a pinch, never cancelled.
      const moved = [
        {...a, x: 40, y: 104},
        {...b, x: 160, y: 104},
      ];
      expect(touch('touchmove', row, moved, moved, 16).defaultPrevented).toBe(
        false,
      );
      touch('touchend', row, moved, [], 32);
    });

    it('holds nothing while a second finger is down off the sheet: a pinch across the edge stays the page\u2019s (spec:AST-094 FR10)', () => {
      const {pan} = sheetOverList(0);
      const row = document.getElementById('row') as HTMLElement;
      const page = document.createElement('div');
      document.body.append(page);
      const first = {id: 1, x: 50, y: 100};
      const second = {id: 2, x: 150, y: 20};
      touch('touchstart', page, [second], [first, second], 8);
      // The sheet's finger pulls away from the list's top edge while the
      // other finger, on plain page content, moves up: a pinch.
      const moved = [
        {...first, y: 108},
        {...second, y: 12},
      ];
      expect(
        touch('touchmove', row, [moved[0]], moved, 16).defaultPrevented,
      ).toBe(false);
      expect(pan.state).not.toBe('began');
      touch('touchend', row, moved, [], 32);
      page.remove();
    });

    it('cancels nothing once the browser has taken the touch for a scroll', () => {
      const {list, at, lift} = sheetOverList(50);
      // The browser scrolls the list: its moves can no longer be cancelled.
      at(102, 16, false);
      // The list reaches its edge under the same finger: still the browser's.
      scrollable(list, {scrollTop: 0});
      expect(at(107, 32).defaultPrevented).toBe(false);
      lift(107, 48);
    });
  });

  describe('a pan whose first move decides (firstMoveDecides)', () => {
    /** A toast card whose one-way pan toward the bottom decides on the first move. */
    function toastCard() {
      const {card} = mount('<div id="card"></div>');
      const pan = new PanGestureRecognizer({
        name: 'toast',
        direction: 'down',
        firstMoveDecides: true,
      });
      detachers.push(host.attach(card, pan));
      const finger = {id: 1, x: 50, y: 100};
      touch('touchstart', card, [finger], [finger], 0);
      const at = (x: number, y: number, time: number) =>
        touch(
          'touchmove',
          card,
          [{...finger, x, y}],
          [{...finger, x, y}],
          time,
        );
      const lift = (x: number, y: number, time: number) =>
        touch('touchend', card, [{...finger, x, y}], [], time);
      return {card, pan, finger, at, lift};
    }

    it('holds every move from a first move its own way, and still begins at 10 px', () => {
      const {pan, at, lift} = toastCard();
      expect(at(50, 101, 16).defaultPrevented).toBe(true);
      expect(pan.state).toBe('possible');
      // The first move decided: a move back the other way stays held.
      expect(at(50, 98, 32).defaultPrevented).toBe(true);
      expect(pan.state).toBe('possible');
      expect(at(50, 112, 48).defaultPrevented).toBe(true);
      expect(pan.state).toBe('began');
      lift(50, 112, 64);
    });

    it('fails on a first move the other way and leaves every move to the page', () => {
      const {pan, at, lift} = toastCard();
      expect(at(50, 99, 16).defaultPrevented).toBe(false);
      expect(pan.state).toBe('failed');
      expect(at(50, 120, 32).defaultPrevented).toBe(false);
      lift(50, 120, 48);
    });

    it('fails on a sideways first move', () => {
      const {pan, at, lift} = toastCard();
      expect(at(51, 100, 16).defaultPrevented).toBe(false);
      expect(pan.state).toBe('failed');
      lift(51, 100, 32);
    });

    it('fails on a diagonal first move that is no more down than across', () => {
      const {pan, at, lift} = toastCard();
      expect(at(51, 101, 16).defaultPrevented).toBe(false);
      expect(pan.state).toBe('failed');
      lift(51, 101, 32);
    });

    it('holds nothing while two fingers are down, so a pinch stays the page\u2019s', () => {
      const {card, finger, at} = toastCard();
      expect(at(50, 101, 16).defaultPrevented).toBe(true);
      const second = {id: 2, x: 150, y: 100};
      touch('touchstart', card, [second], [{...finger, y: 101}, second], 24);
      const moved = [
        {...finger, y: 104},
        {...second, y: 96},
      ];
      expect(touch('touchmove', card, moved, moved, 32).defaultPrevented).toBe(
        false,
      );
      touch('touchend', card, moved, [], 48);
    });
  });

  it('names the pointer a finger, a pen or a mouse is driven by', () => {
    const {box} = mount('<div id="box"></div>');
    const press = new LongPressGestureRecognizer({name: 'press'});
    detachers.push(host.attach(box, press));
    // A finger: its pointerdown pairs with its touchstart.
    pointer('pointerdown', box, {
      id: 31,
      pointerType: 'touch',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    const finger = {id: 0, x: 10, y: 10};
    touch('touchstart', box, [finger], [finger], 0);
    const [held] = press.trackedTouches;
    expect(host.pointerIdOf(held)).toBe(31);
    expect(host.pointerIdOf(held.id)).toBe(31);
    touch('touchend', box, [finger], [], 40);
    // A pen is its own pointer.
    pointer('pointerdown', box, {
      id: 7,
      pointerType: 'pen',
      x: 10,
      y: 10,
      buttons: 1,
      time: 100,
    });
    const [pen] = press.trackedTouches;
    expect(host.pointerIdOf(pen)).toBe(7);
    pointer('pointerup', box, {
      id: 7,
      pointerType: 'pen',
      x: 10,
      y: 10,
      time: 140,
    });
    expect(host.pointerIdOf(pen)).toBeNull();
  });

  it('reads a touchmove that can no longer be cancelled as the browser taking it, where it could pan', () => {
    const {list, box} = mount(
      '<div id="list" style="overflow-y: auto"><div id="box"></div></div>',
    );
    scrollable(list, {scrollTop: 0, scrollHeight: 1000, clientHeight: 400});
    const tap = new TapGestureRecognizer({name: 'tap'});
    const events: string[] = [];
    tap.addTransitionListener((_r, _from, to) => events.push(to));
    detachers.push(host.attach(box, tap));
    const finger = {id: 1, x: 10, y: 30};
    touch('touchstart', box, [finger], [finger], 0);
    touch(
      'touchmove',
      box,
      [{...finger, y: 14}],
      [{...finger, y: 14}],
      16,
      false,
    );
    expect(events).toEqual(['failed', 'possible']);
  });

  it('keeps a horizontal drag under pan-y when Chromium stops asking after one unconsumed move', () => {
    const restore = touchActionFromData();
    try {
      const {list, row} = mount(
        '<div id="list" style="overflow-y: auto"><div id="row" data-touch-action="pan-y pinch-zoom"></div></div>',
      );
      scrollable(list, {scrollTop: 0, scrollHeight: 1000, clientHeight: 400});
      const consumer = new RecordingConsumer();
      detachers.push(host.attachConsumer(row, consumer));
      const finger = {id: 1, x: 100, y: 30};
      touch('touchstart', row, [finger], [finger], 0);
      // The first move goes unconsumed; Chromium sends the rest uncancelable
      // although pan-y keeps it from panning sideways.
      touch('touchmove', row, [{...finger, x: 120}], [{...finger, x: 120}], 16);
      touch(
        'touchmove',
        row,
        [{...finger, x: 140, y: 33}],
        [{...finger, x: 140, y: 33}],
        32,
        false,
      );
      touch(
        'touchmove',
        row,
        [{...finger, x: 160, y: 35}],
        [{...finger, x: 160, y: 35}],
        48,
        false,
      );
      expect(consumer.events).toEqual([
        'began:1',
        'moved:1',
        'moved:1',
        'moved:1',
      ]);
    } finally {
      restore();
    }
  });

  it('keeps a vertical drag under pan-x when Chromium stops asking after one unconsumed move', () => {
    // The case above turned 90°: a row of a sideways list, dragged down.
    const restore = touchActionFromData();
    try {
      const {list, row} = mount(
        '<div id="list" style="overflow-x: auto"><div id="row" data-touch-action="pan-x pinch-zoom"></div></div>',
      );
      scrollable(list, {scrollLeft: 0, scrollWidth: 1000, clientWidth: 400});
      const consumer = new RecordingConsumer();
      detachers.push(host.attachConsumer(row, consumer));
      const finger = {id: 1, x: 30, y: 100};
      touch('touchstart', row, [finger], [finger], 0);
      // The first move goes unconsumed; Chromium sends the rest uncancelable
      // although pan-x keeps it from panning vertically.
      touch('touchmove', row, [{...finger, y: 120}], [{...finger, y: 120}], 16);
      touch(
        'touchmove',
        row,
        [{...finger, x: 33, y: 140}],
        [{...finger, x: 33, y: 140}],
        32,
        false,
      );
      touch(
        'touchmove',
        row,
        [{...finger, x: 35, y: 160}],
        [{...finger, x: 35, y: 160}],
        48,
        false,
      );
      expect(consumer.events).toEqual([
        'began:1',
        'moved:1',
        'moved:1',
        'moved:1',
      ]);
    } finally {
      restore();
    }
  });

  it("judges only the first uncancelable move: a sideways drag that turns vertical stays the page's", () => {
    const restore = touchActionFromData();
    try {
      const {list, row} = mount(
        '<div id="list" style="overflow-y: auto"><div id="row" data-touch-action="pan-y pinch-zoom"></div></div>',
      );
      scrollable(list, {scrollTop: 0, scrollHeight: 1000, clientHeight: 400});
      const consumer = new RecordingConsumer();
      detachers.push(host.attachConsumer(row, consumer));
      const finger = {id: 1, x: 100, y: 100};
      touch('touchstart', row, [finger], [finger], 0);
      touch('touchmove', row, [{...finger, x: 120}], [{...finger, x: 120}], 16);
      touch(
        'touchmove',
        row,
        [{...finger, x: 130, y: 98}],
        [{...finger, x: 130, y: 98}],
        32,
        false,
      );
      // Chromium dropped the scroll when it began sideways; the finger
      // turning upward later does not make it a pan.
      touch(
        'touchmove',
        row,
        [{...finger, x: 132, y: 40}],
        [{...finger, x: 132, y: 40}],
        48,
        false,
      );
      expect(
        consumer.events.filter(event => event.startsWith('cancelled')),
      ).toEqual([]);
      expect(consumer.events.at(-1)).toBe('moved:1');
    } finally {
      restore();
    }
  });

  it('reads a scroll above an unclaimed touch that travelled its slop as the browser taking it', () => {
    const {list, row} = mount('<div id="list"><div id="row"></div></div>');
    const consumer = new RecordingConsumer();
    detachers.push(host.attachConsumer(row, consumer));
    const finger = {id: 1, x: 10, y: 10};
    touch('touchstart', row, [finger], [finger], 0);
    const moved = {...finger, y: 10 + UIKIT_GESTURES.press.slop.value};
    touch('touchmove', row, [moved], [moved], 16, false);
    list.dispatchEvent(new Event('scroll'));
    expect(consumer.events.at(-1)).toMatch(/^cancelled/);
  });

  it('lets a scroll take an unclaimed touch from 10 px of travel, straight or diagonal, and not before (spec:AST-094 FR20)', () => {
    const takenAfter = (dx: number, dy: number) => {
      const {list, row} = mount('<div id="list"><div id="row"></div></div>');
      const consumer = new RecordingConsumer();
      const detach = host.attachConsumer(row, consumer);
      const finger = {id: 1, x: 10, y: 10};
      touch('touchstart', row, [finger], [finger], 0);
      const moved = {...finger, x: 10 + dx, y: 10 + dy};
      touch('touchmove', row, [moved], [moved], 16);
      list.dispatchEvent(new Event('scroll'));
      const taken = consumer.events.some(event =>
        event.startsWith('cancelled'),
      );
      touch('touchend', row, [moved], [], 32);
      detach();
      return taken;
    };
    expect(takenAfter(0, 9)).toBe(false);
    expect(takenAfter(0, 10)).toBe(true);
    // 9.9 px and 11.3 px from where it landed.
    expect(takenAfter(7, 7)).toBe(false);
    expect(takenAfter(8, 8)).toBe(true);
  });

  it('lets a scroll take a finger inside an open shadow root too, comparing it with the scroller along the flat tree (spec:AST-094 FR20)', () => {
    const {list, outer} = mount('<div id="list"><div id="outer"></div></div>');
    const shadow = outer.attachShadow({mode: 'open'});
    shadow.innerHTML = '<div id="row">x</div>';
    const row = shadow.getElementById('row') as HTMLElement;
    const consumer = new RecordingConsumer();
    detachers.push(host.attachConsumer(row, consumer));
    // At the document, a touch's target is the shadow host.
    const finger = {id: 1, x: 10, y: 10, target: outer};
    touch('touchstart', row, [finger], [finger], 0);
    const moved = {...finger, y: 22};
    touch('touchmove', row, [moved], [moved], 16);
    list.dispatchEvent(new Event('scroll'));
    expect(consumer.events.some(event => event.startsWith('cancelled'))).toBe(
      true,
    );
    touch('touchend', row, [moved], [], 32);
  });

  it("leaves a still finger's press and click alone when the page scrolls under it", () => {
    const {list, button} = mount(
      '<div id="list"><button id="button">Go</button></div>',
    );
    const consumer = new RecordingConsumer();
    detachers.push(host.attachConsumer(button, consumer));
    const clicks: number[] = [];
    button.addEventListener('click', () => clicks.push(1));
    const finger = {id: 1, x: 10, y: 10};
    touch('touchstart', button, [finger], [finger], 0);
    // The program scrolls (a transcript pinned to its end, scrollIntoView).
    scrollable(list, {scrollTop: 50, scrollHeight: 2000, clientHeight: 300});
    list.dispatchEvent(new Event('scroll'));
    expect(consumer.events.some(event => event.startsWith('cancelled'))).toBe(
      false,
    );
    const end = touch('touchend', button, [finger], [], 120);
    expect(end.defaultPrevented).toBe(false);
    expect(consumer.events.at(-1)).toMatch(/^ended/);
  });

  it("cancels a finger's moves only when a claimed pen's own stylus touch moves, never a finger nobody owns", () => {
    const {pad, list} = mount('<div id="pad"></div><div id="list"></div>');
    const drawing = new PanGestureRecognizer({name: 'draw'});
    detachers.push(
      host.attach(pad, drawing),
      host.attach(
        list,
        new PanGestureRecognizer({name: 'other', direction: 'horizontal'}),
      ),
    );
    for (const [x, time] of [
      [0, 0],
      [5, 16],
      [30, 32],
    ] as const) {
      pointer(time === 0 ? 'pointerdown' : 'pointermove', pad, {
        id: 9,
        pointerType: 'pen',
        x,
        y: 0,
        buttons: 1,
        time,
      });
    }
    expect(drawing.state).toBe('began');
    // A finger on the list, which no recognizer owns: its moves scroll.
    const finger = {id: 4, x: 10, y: 10};
    touch('touchstart', list, [finger], [finger], 40);
    const move = touch(
      'touchmove',
      list,
      [{...finger, y: 40}],
      [{...finger, y: 40}],
      56,
    );
    expect(move.defaultPrevented).toBe(false);
    // The pen's own stylus touch is held: the browser must not pan with it.
    const stylus = new Event('touchmove', {bubbles: true, cancelable: true});
    const pen = {
      identifier: 77,
      clientX: 31,
      clientY: 0,
      target: pad,
      touchType: 'stylus',
    };
    Object.defineProperty(stylus, 'changedTouches', {value: [pen]});
    Object.defineProperty(stylus, 'touches', {value: [pen]});
    Object.defineProperty(stylus, 'timeStamp', {value: 60});
    pad.dispatchEvent(stylus);
    expect(stylus.defaultPrevented).toBe(true);
    pointer('pointerup', pad, {
      id: 9,
      pointerType: 'pen',
      x: 31,
      y: 0,
      time: 80,
    });
  });

  it('keeps every touchmove listener passive on a finger nothing can claim as it moves', () => {
    const {taps, quiet} = mount('<div id="taps"></div><div id="quiet"></div>');
    class Watcher extends PanGestureRecognizer {
      override get claimsTouches(): boolean {
        return false;
      }
    }
    detachers.push(
      host.attach(taps, new TapGestureRecognizer({name: 'tap'})),
      host.attachConsumer(taps, new RecordingConsumer()),
      host.attach(quiet, new Watcher({name: 'watcher'})),
    );
    for (const element of [taps, quiet]) {
      const added = vi.spyOn(element, 'addEventListener');
      const finger = {id: 1, x: 10, y: 10};
      touch('touchstart', element, [finger], [finger], 0);
      const blocking = added.mock.calls.filter(
        ([type, , options]) =>
          type === 'touchmove' &&
          (options as AddEventListenerOptions | undefined)?.passive === false,
      );
      expect(blocking).toHaveLength(0);
      touch('touchend', element, [finger], [], 50);
    }
  });

  it('follows the flat tree: content slotted into a shadow scroller scrolls with it', () => {
    const {host: shell, item} = mount(
      '<div id="host"><div id="item">row</div></div>',
    );
    const shadow = shell.attachShadow({mode: 'open'});
    shadow.innerHTML =
      '<div id="scroller" style="overflow-y: auto; height: 300px"><slot></slot></div>';
    const scroller = shadow.getElementById('scroller') as HTMLElement;
    scrollable(scroller, {
      scrollTop: 200,
      scrollHeight: 2000,
      clientHeight: 300,
    });
    const probe = createNativeScrollProbe(item);
    expect(probe.canScroll(0, 10)).toBe(true);
    expect(probe.isInsideScroller).toBe(true);
  });

  it("writes a touch-action no wider than the caller's own", () => {
    vi.useFakeTimers({toFake: ['setTimeout', 'requestAnimationFrame']});
    const restore = touchActionFromData();
    try {
      const {trigger, strip} = mount(
        '<div id="trigger" data-touch-action="none"></div><div id="strip" data-touch-action="pan-y"></div>',
      );
      const set = vi.spyOn(trigger.style, 'setProperty');
      const setStrip = vi.spyOn(strip.style, 'setProperty');
      detachers.push(
        host.attach(trigger, new LongPressGestureRecognizer({name: 'hold'})),
        host.attach(
          strip,
          new PanGestureRecognizer({name: 'h', direction: 'horizontal'}),
        ),
      );
      vi.advanceTimersByTime(16);
      // manipulation (the hold's) with none, and pan-y pinch-zoom (the
      // pan's) with pan-y, allow the caller's own: its rule stays in force.
      expect(window.getComputedStyle(trigger).touchAction).toBe('none');
      expect(window.getComputedStyle(strip).touchAction).toBe('pan-y');
      expect(set).not.toHaveBeenCalledWith('touch-action', expect.anything());
      expect(setStrip).not.toHaveBeenCalledWith(
        'touch-action',
        expect.anything(),
      );
    } finally {
      restore();
      vi.useRealTimers();
    }
  });

  it('marks an element with its derived touch-action as it attaches, under a rule any author rule outranks, with no inline write and no style read (spec:AST-094 FR18, DEC-8)', () => {
    const restore = touchActionFromData();
    try {
      const {box} = mount('<div id="box"></div>');
      const set = vi.spyOn(box.style, 'setProperty');
      const read = vi.mocked(window.getComputedStyle);
      read.mockClear();
      detachers.push(
        host.attach(box, new PanGestureRecognizer({direction: 'horizontal'})),
      );
      expect(box.getAttribute('data-astryx-touch-action')).toBe(
        'pan-y pinch-zoom',
      );
      expect(hostRules(document)).toContain(
        ':where([data-astryx-touch-action="pan-y pinch-zoom"])',
      );
      expect(set).not.toHaveBeenCalledWith('touch-action', expect.anything());
      expect(read).not.toHaveBeenCalled();
    } finally {
      restore();
    }
  });

  it('leaves no touch-action rule in a document or shadow root once its last marked element lets go (spec:AST-094 FR24)', () => {
    const restore = touchActionFromData();
    try {
      const {box, other, outer} = mount(
        '<div id="box"></div><div id="other"></div><div id="outer"></div>',
      );
      const shadow = outer.attachShadow({mode: 'open'});
      shadow.innerHTML = '<div id="inner"></div>';
      const inner = shadow.getElementById('inner') as HTMLElement;
      const releaseBox = host.attach(
        box,
        new PanGestureRecognizer({direction: 'horizontal'}),
      );
      const releaseOther = host.attach(
        other,
        new PanGestureRecognizer({direction: 'vertical'}),
      );
      const releaseInner = host.attach(
        inner,
        new PanGestureRecognizer({direction: 'horizontal'}),
      );
      expect(hostRules(document)).toContain('data-astryx-touch-action');
      expect(hostRules(shadow)).toContain('data-astryx-touch-action');
      // One element still marked keeps its root's rules.
      releaseBox();
      expect(hostRules(document)).toContain('data-astryx-touch-action');
      releaseOther();
      expect(hostRules(document)).not.toContain('data-astryx-touch-action');
      releaseInner();
      expect(hostRules(shadow)).not.toContain('data-astryx-touch-action');
      // A later attach brings its rule back.
      detachers.push(
        host.attach(box, new PanGestureRecognizer({direction: 'horizontal'})),
      );
      expect(hostRules(document)).toContain(
        ':where([data-astryx-touch-action="pan-y pinch-zoom"])',
      );
    } finally {
      restore();
    }
  });

  it("keeps an author rule in force from the first frame, and writes the intersection inline only where it is narrower than the author's (spec:AST-094 FR18)", () => {
    vi.useFakeTimers({toFake: ['setTimeout', 'requestAnimationFrame']});
    const restore = touchActionFromData();
    try {
      const {both, strip} = mount(
        '<div id="both" data-touch-action="pan-x pan-y"></div><div id="strip" data-touch-action="pan-y"></div>',
      );
      const setBoth = vi.spyOn(both.style, 'setProperty');
      const setStrip = vi.spyOn(strip.style, 'setProperty');
      detachers.push(
        host.attach(both, new PanGestureRecognizer({direction: 'horizontal'})),
        host.attach(strip, new PanGestureRecognizer({direction: 'horizontal'})),
      );
      // Before the host reads anything, the author's value stands.
      expect(both.getAttribute('data-astryx-touch-action')).toBe(
        'pan-y pinch-zoom',
      );
      expect(window.getComputedStyle(both).touchAction).toBe('pan-x pan-y');
      expect(setBoth).not.toHaveBeenCalledWith(
        'touch-action',
        expect.anything(),
      );
      vi.advanceTimersByTime(16);
      // pan-y pinch-zoom with pan-x pan-y allows pan-y: narrower than the
      // author's, so it is written.
      expect(setBoth).toHaveBeenLastCalledWith('touch-action', 'pan-y');
      // With pan-y it is the author's own value: nothing to write.
      expect(setStrip).not.toHaveBeenCalledWith(
        'touch-action',
        expect.anything(),
      );
    } finally {
      restore();
      vi.useRealTimers();
    }
  });

  it('removes the mark when the last recognizer detaches', () => {
    const {box} = mount('<div id="box"></div>');
    const detach = host.attach(
      box,
      new PanGestureRecognizer({direction: 'horizontal'}),
    );
    expect(box.hasAttribute('data-astryx-touch-action')).toBe(true);
    detach();
    expect(box.hasAttribute('data-astryx-touch-action')).toBe(false);
  });

  it('adds the rule to the shadow root an element is in', () => {
    const {box} = mount('<div id="box"></div>');
    const shadow = box.attachShadow({mode: 'open'});
    const inner = document.createElement('div');
    shadow.append(inner);
    detachers.push(host.attach(inner, new LongPressGestureRecognizer()));
    expect(inner.getAttribute('data-astryx-touch-action')).toBe('manipulation');
    expect(hostRules(shadow)).toContain(
      ':where([data-astryx-touch-action="manipulation"])',
    );
  });

  it("is never wider than the author's touch-action, at any frame (spec:AST-094 FR18, DEC-8)", () => {
    vi.useFakeTimers({toFake: ['setTimeout', 'requestAnimationFrame']});
    const restore = touchActionFromData();
    try {
      const {trigger} = mount(
        '<div id="trigger" data-touch-action="none"></div>',
      );
      const set = vi.spyOn(trigger.style, 'setProperty');
      detachers.push(
        host.attach(trigger, new LongPressGestureRecognizer({name: 'hold'})),
      );
      // The author's none outranks the host's manipulation from the attach
      // on, and the read finds nothing to narrow.
      expect(window.getComputedStyle(trigger).touchAction).toBe('none');
      vi.advanceTimersByTime(16);
      expect(window.getComputedStyle(trigger).touchAction).toBe('none');
      expect(set).not.toHaveBeenCalledWith('touch-action', expect.anything());
    } finally {
      restore();
      vi.useRealTimers();
    }
  });

  it('gives an element attached while on screen its touch-action in the attach itself', () => {
    const restore = touchActionFromData();
    try {
      const {box} = mount('<div id="box"></div>');
      detachers.push(host.attach(box, new TapGestureRecognizer({name: 'tap'})));
      expect(window.getComputedStyle(box).touchAction).toBe('manipulation');
    } finally {
      restore();
    }
  });

  it("reads no computed style while attaching: a caller's inline touch-action applies at once, a stylesheet's is read in the next frame", () => {
    vi.useFakeTimers({toFake: ['setTimeout', 'requestAnimationFrame']});
    const restore = touchActionFromData();
    try {
      const {trigger, strip} = mount(
        '<div id="trigger" data-touch-action="none"></div><div id="strip"></div>',
      );
      // jsdom keeps no touch-action in a style: this stands in for the
      // caller's inline `touch-action: pan-y`.
      vi.spyOn(strip.style, 'getPropertyValue').mockImplementation(name =>
        name === 'touch-action' ? 'pan-y' : '',
      );
      const set = vi.spyOn(trigger.style, 'setProperty');
      const setStrip = vi.spyOn(strip.style, 'setProperty');
      const read = vi.mocked(window.getComputedStyle);
      read.mockClear();
      detachers.push(
        host.attach(trigger, new LongPressGestureRecognizer({name: 'hold'})),
        host.attach(
          strip,
          new PanGestureRecognizer({name: 'h', direction: 'horizontal'}),
        ),
      );
      // Attaching forces no style recalc over whatever just mounted.
      expect(read).not.toHaveBeenCalled();
      // The caller's inline value: pan-y pinch-zoom ∩ pan-y, at once.
      expect(setStrip).toHaveBeenLastCalledWith('touch-action', 'pan-y');
      // A stylesheet's value: read once in the next frame, where none is
      // already no wider than both allow.
      vi.advanceTimersByTime(16);
      expect(read).toHaveBeenCalledTimes(1);
      expect(set).not.toHaveBeenCalledWith('touch-action', expect.anything());
    } finally {
      restore();
      vi.useRealTimers();
    }
  });

  it('releases the same velocity for one stroke from a finger, a pen and a mouse (spec:AST-100 FR1, FR4)', () => {
    const velocities: number[] = [];
    for (const kind of ['touch', 'pen', 'mouse'] as const) {
      const {box} = mount('<div id="box"></div>');
      const pan = new PanGestureRecognizer({name: kind});
      let released = 0;
      pan.addListener(r => {
        if (r.state === 'ended') {
          released = r.velocity().x;
        }
      });
      const detach = host.attach(box, pan);
      const at = (x: number, time: number, type: 'down' | 'move' | 'up') => {
        if (kind === 'touch') {
          const finger = {id: 1, x, y: 0};
          touch(
            type === 'down'
              ? 'touchstart'
              : type === 'move'
                ? 'touchmove'
                : 'touchend',
            box,
            [finger],
            type === 'up' ? [] : [finger],
            time,
          );
        } else {
          pointer(
            type === 'down'
              ? 'pointerdown'
              : type === 'move'
                ? 'pointermove'
                : 'pointerup',
            box,
            {
              id: 5,
              pointerType: kind,
              x,
              y: 0,
              buttons: type === 'up' ? 0 : 1,
              time,
            },
          );
        }
      };
      // Each stroke later than the last: the arena's clock never goes back.
      const start = 1000 * (velocities.length + 1);
      at(0, start, 'down');
      for (let step = 1; step <= 10; step++) {
        at(step * 12, start + step * 8, 'move');
      }
      at(120, start + 80, 'up');
      velocities.push(released);
      detach();
    }
    expect(velocities[0]).toBeGreaterThan(0);
    expect(velocities[1]).toBeCloseTo(velocities[0], 6);
    expect(velocities[2]).toBeCloseTo(velocities[0], 6);
  });

  describe('finger scrolls', () => {
    it('reads a scroll while a finger that landed inside is down as the finger’s, until the scroller’s scrollend', () => {
      const {list, row} = mount('<div id="list"><div id="row"></div></div>');
      detachers.push(watchFingerScrolls(host, list));
      const finger = {id: 1, x: 10, y: 10};
      touch('touchstart', row, [finger], [finger], 0);
      list.dispatchEvent(new Event('scroll'));
      expect(isFingerScroll(host, list)).toBe(true);
      // The lift starts the momentum: still the finger's scroll.
      touch('touchend', row, [finger], [], 120);
      list.dispatchEvent(new Event('scroll'));
      expect(isFingerScroll(host, list)).toBe(true);
      list.dispatchEvent(new Event('scrollend'));
      expect(isFingerScroll(host, list)).toBe(false);
    });

    it('forgets a finger scroll in progress when the watch stops listening, so a later program scroll is not the finger’s', () => {
      const pointer = pointerQuery(true);
      detachers.push(pointer.restore);
      const {list, row} = mount('<div id="list"><div id="row"></div></div>');
      detachers.push(watchFingerScrolls(host, list));
      const finger = {id: 1, x: 10, y: 10};
      touch('touchstart', row, [finger], [finger], 0);
      list.dispatchEvent(new Event('scroll'));
      expect(isFingerScroll(host, list)).toBe(true);
      // The pointer turns fine mid-scroll: the watch stops listening, and its
      // scrollend never comes.
      pointer.set(false);
      pointer.set(true);
      list.dispatchEvent(new Event('scroll'));
      expect(isFingerScroll(host, list)).toBe(false);
    });

    it('reads a scroll under a finger inside an open shadow root as the finger’s, comparing them along the flat tree', () => {
      const {list, outer} = mount(
        '<div id="list"><div id="outer"></div></div>',
      );
      const shadow = outer.attachShadow({mode: 'open'});
      shadow.innerHTML = '<div id="row">x</div>';
      const row = shadow.getElementById('row') as HTMLElement;
      detachers.push(watchFingerScrolls(host, list));
      const finger = {id: 1, x: 10, y: 10, target: outer};
      touch('touchstart', row, [finger], [finger], 0);
      list.dispatchEvent(new Event('scroll'));
      expect(isFingerScroll(host, list)).toBe(true);
    });

    it('counts a finger on a recognizer inside an open shadow root as down in a light-DOM scroller around it, whichever listener saw it last (spec:AST-094 FR20)', () => {
      const {list, outer} = mount(
        '<div id="list"><div id="outer"></div></div>',
      );
      const shadow = outer.attachShadow({mode: 'open'});
      shadow.innerHTML = '<div id="row">x</div>';
      const row = shadow.getElementById('row') as HTMLElement;
      // A recognizer on the inner node: the host also listens there, where
      // the browser hands the touch's target as that node.
      detachers.push(
        host.attach(row, new PanGestureRecognizer({direction: 'vertical'})),
      );
      const finger = {id: 1, x: 10, y: 10, target: row};
      touch('touchstart', row, [finger], [finger], 0);
      const moved = {...finger, y: 12};
      touch('touchmove', row, [moved], [moved], 16);
      expect(host.isFingerDownIn(list)).toBe(true);
      expect(host.isFingerDownIn(outer)).toBe(true);
    });

    it('arms the scroll brake for a flick by a finger inside an open shadow root, and brakes a touch there, comparing along the flat tree', () => {
      const {list, outer} = mount(
        '<div id="list"><div id="outer"></div></div>',
      );
      const shadow = outer.attachShadow({mode: 'open'});
      shadow.innerHTML = '<div id="row">x</div>';
      const row = shadow.getElementById('row') as HTMLElement;
      const consumer = new RecordingConsumer();
      detachers.push(host.attachConsumer(row, consumer));
      const finger = {id: 1, x: 10, y: 10, target: outer};
      touch('touchstart', row, [finger], [finger], 0);
      const moved = {...finger, y: 40};
      touch('touchmove', row, [moved], [moved], 16);
      // Each scroll at its own time, on the touches' clock.
      const scroll = (time: number) => {
        const event = new Event('scroll');
        Object.defineProperty(event, 'timeStamp', {value: time});
        list.dispatchEvent(event);
      };
      scroll(24);
      touch('touchend', row, [moved], [], 32);
      scroll(48);
      expect(host.isScrollBraking(row)).toBe(true);
    });

    it('counts a scroll as the finger’s momentum from its lift at the pointerup, not its late touchend', () => {
      const {list, row} = mount('<div id="list"><div id="row"></div></div>');
      const consumer = new RecordingConsumer();
      detachers.push(host.attachConsumer(row, consumer));
      const finger = {id: 1, x: 10, y: 10, target: row};
      pointer('pointerdown', row, {
        id: 21,
        pointerType: 'touch',
        x: 10,
        y: 10,
        buttons: 1,
        time: 1000,
      });
      touch('touchstart', row, [finger], [finger], 1000);
      pointer('pointerup', row, {
        id: 21,
        pointerType: 'touch',
        x: 10,
        y: 10,
        time: 1100,
      });
      // A pointerup listener ran 60 ms before the touchend.
      touch('touchend', row, [finger], [], 1160);
      const scroll = (time: number) => {
        const event = new Event('scroll');
        Object.defineProperty(event, 'timeStamp', {value: time});
        list.dispatchEvent(event);
      };
      const memory = UIKIT_GESTURES.press.momentumMemory.value;
      scroll(1100 + memory + 20);
      expect(host.isScrollBraking(row)).toBe(false);
      scroll(1100 + memory - 20);
      expect(host.isScrollBraking(row)).toBe(true);
    });

    it('reads a scroll with no finger down as the program’s, even right after a tap', () => {
      const {list, row} = mount('<div id="list"><div id="row"></div></div>');
      detachers.push(watchFingerScrolls(host, list));
      list.dispatchEvent(new Event('scroll'));
      expect(isFingerScroll(host, list)).toBe(false);
      // A tap whose click scrolls the list (a scrollTo after the lift).
      const finger = {id: 1, x: 10, y: 10};
      touch('touchstart', row, [finger], [finger], 0);
      touch('touchend', row, [finger], [], 80);
      list.dispatchEvent(new Event('scroll'));
      expect(isFingerScroll(host, list)).toBe(false);
    });

    it('reads the page’s own scroll on the document', () => {
      const {row} = mount('<div id="row"></div>');
      detachers.push(watchFingerScrolls(host, document));
      const finger = {id: 1, x: 10, y: 10};
      touch('touchstart', row, [finger], [finger], 0);
      document.dispatchEvent(new Event('scroll'));
      expect(isFingerScroll(host, document)).toBe(true);
      touch('touchend', row, [finger], [], 120);
      document.dispatchEvent(new Event('scrollend'));
      expect(isFingerScroll(host, document)).toBe(false);
    });

    it('does not count a finger down outside the scroller', () => {
      const {list, other} = mount(
        '<div id="list"><div id="row"></div></div><div id="other"></div>',
      );
      detachers.push(watchFingerScrolls(host, list));
      const finger = {id: 1, x: 10, y: 10};
      touch('touchstart', other, [finger], [finger], 0);
      list.dispatchEvent(new Event('scroll'));
      expect(isFingerScroll(host, list)).toBe(false);
    });

    it('keeps a scroll that ends while the finger still rests the finger’s until the lift', () => {
      const {list, row} = mount('<div id="list"><div id="row"></div></div>');
      detachers.push(watchFingerScrolls(host, list));
      const finger = {id: 1, x: 10, y: 10};
      touch('touchstart', row, [finger], [finger], 0);
      list.dispatchEvent(new Event('scroll'));
      list.dispatchEvent(new Event('scrollend'));
      expect(isFingerScroll(host, list)).toBe(true);
      // Lifting without moving the list again ends it.
      touch('touchend', row, [finger], [], 300);
      expect(isFingerScroll(host, list)).toBe(false);
    });

    it('ends a finger’s scroll after a quiet spell where the browser sends no scrollend', () => {
      vi.useFakeTimers();
      const own = Object.getOwnPropertyDescriptor(window, 'onscrollend');
      const proto = Object.getPrototypeOf(window) as object;
      const inherited = Object.getOwnPropertyDescriptor(proto, 'onscrollend');
      Reflect.deleteProperty(window, 'onscrollend');
      Reflect.deleteProperty(proto, 'onscrollend');
      try {
        expect('onscrollend' in window).toBe(false);
        const {list, row} = mount('<div id="list"><div id="row"></div></div>');
        detachers.push(watchFingerScrolls(host, list));
        const finger = {id: 1, x: 10, y: 10};
        touch('touchstart', row, [finger], [finger], 0);
        list.dispatchEvent(new Event('scroll'));
        touch('touchend', row, [finger], [], 120);
        // The momentum keeps scrolling: still the finger's.
        vi.advanceTimersByTime(100);
        list.dispatchEvent(new Event('scroll'));
        vi.advanceTimersByTime(100);
        expect(isFingerScroll(host, list)).toBe(true);
        // Quiet for the fallback spell: the scroll has ended.
        vi.advanceTimersByTime(60);
        expect(isFingerScroll(host, list)).toBe(false);
        // A program's scroll afterwards is not the finger's.
        list.dispatchEvent(new Event('scroll'));
        expect(isFingerScroll(host, list)).toBe(false);
      } finally {
        if (inherited != null) {
          Object.defineProperty(proto, 'onscrollend', inherited);
        }
        if (own != null) {
          Object.defineProperty(window, 'onscrollend', own);
        }
        vi.useRealTimers();
      }
    });

    it('forgets a scroller once nobody watches it', () => {
      const {list, row} = mount('<div id="list"><div id="row"></div></div>');
      const stop = watchFingerScrolls(host, list);
      const finger = {id: 1, x: 10, y: 10};
      touch('touchstart', row, [finger], [finger], 0);
      list.dispatchEvent(new Event('scroll'));
      expect(isFingerScroll(host, list)).toBe(true);
      stop();
      expect(isFingerScroll(host, list)).toBe(false);
      list.dispatchEvent(new Event('scroll'));
      expect(isFingerScroll(host, list)).toBe(false);
    });
  });

  it('drives mouse input through Pointer Events', () => {
    const {box} = mount('<div id="box"></div>');
    const pan = new PanGestureRecognizer({name: 'pan'});
    let released = {x: 0, y: 0};
    pan.addListener(r => {
      if (r.state === 'ended') {
        released = r.velocity();
      }
    });
    detachers.push(host.attach(box, pan));
    pointer('pointerdown', box, {
      pointerType: 'mouse',
      x: 0,
      y: 0,
      buttons: 1,
      time: 0,
    });
    for (let t = 8; t <= 96; t += 8) {
      pointer('pointermove', box, {
        pointerType: 'mouse',
        x: t * 2,
        y: 0,
        buttons: 1,
        time: t,
      });
    }
    pointer('pointerup', box, {pointerType: 'mouse', x: 192, y: 0, time: 104});
    expect(pan.state).toBe('possible');
    expect(released.x).toBeCloseTo(2000, 0);
  });

  it('ends a mouse press whose release went outside the document at the next pointer event that reports the button up', () => {
    const {box} = mount('<div id="box"></div>');
    const pan = new PanGestureRecognizer({name: 'pan'});
    const states: string[] = [];
    let released: {x: number; y: number} | null = null;
    pan.addListener(r => {
      states.push(r.state);
      if (r.state === 'ended') {
        released = r.translation();
      }
    });
    detachers.push(host.attach(box, pan));
    pointer('pointerdown', box, {
      pointerType: 'mouse',
      x: 0,
      y: 0,
      buttons: 1,
      time: 0,
    });
    for (let t = 8; t <= 64; t += 8) {
      pointer('pointermove', box, {
        pointerType: 'mouse',
        x: t * 2,
        y: 0,
        buttons: 1,
        time: t,
      });
    }
    expect(pan.state).toBe('changed');
    const heldAt = pan.translation();
    // The button went up over the page around this document: its pointerup
    // never came here. The pointer comes back with no button down.
    pointer('pointermove', document.body, {
      pointerType: 'mouse',
      x: 400,
      y: 300,
      buttons: 0,
      time: 900,
    });
    expect(states).toContain('ended');
    // A lift at its last place: the pointer's way back moves nothing.
    expect(released).toEqual(heldAt);
    expect(pan.state).toBe('possible');
  });

  it('ends a mouse press whose release went outside the document before the next press starts', () => {
    const {box} = mount('<div id="box"></div>');
    const pan = new PanGestureRecognizer({name: 'pan'});
    const states: string[] = [];
    pan.addListener(r => states.push(r.state));
    detachers.push(host.attach(box, pan));
    pointer('pointerdown', box, {
      pointerType: 'mouse',
      x: 0,
      y: 0,
      buttons: 1,
      time: 0,
    });
    for (let t = 8; t <= 64; t += 8) {
      pointer('pointermove', box, {
        pointerType: 'mouse',
        x: t * 2,
        y: 0,
        buttons: 1,
        time: t,
      });
    }
    // The next thing this document hears from the mouse is a new press.
    pointer('pointerdown', box, {
      pointerType: 'mouse',
      x: 50,
      y: 0,
      buttons: 1,
      time: 900,
    });
    expect(states.filter(state => state === 'ended')).toHaveLength(1);
    pointer('pointerup', box, {pointerType: 'mouse', x: 50, y: 0, time: 950});
    expect(pan.state).toBe('possible');
  });

  it('keeps a mouse press held while its button stays down', () => {
    const {box} = mount('<div id="box"></div>');
    const pan = new PanGestureRecognizer({name: 'pan'});
    detachers.push(host.attach(box, pan));
    pointer('pointerdown', box, {
      pointerType: 'mouse',
      x: 0,
      y: 0,
      buttons: 1,
      time: 0,
    });
    for (let t = 8; t <= 64; t += 8) {
      pointer('pointermove', box, {
        pointerType: 'mouse',
        x: t * 2,
        y: 0,
        // A second button pressed with the first, a chord, keeps the press.
        buttons: t > 32 ? 3 : 1,
        time: t,
      });
    }
    expect(pan.state).toBe('changed');
  });

  it('cancels the context menu while a long press owns the touch', () => {
    const {box} = mount('<div id="box"></div>');
    const press = new LongPressGestureRecognizer({name: 'press'});
    detachers.push(host.attach(box, press));
    const finger = {id: 1, x: 10, y: 10};
    touch('touchstart', box, [finger], [finger], 0);
    const before = new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
    });
    box.dispatchEvent(before);
    expect(before.defaultPrevented).toBe(false);
    host.arena.advanceTime(500);
    expect(press.state).toBe('began');
    const during = new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
    });
    box.dispatchEvent(during);
    expect(during.defaultPrevented).toBe(true);
  });

  it('cancels the context menu while a press consumer holds it closed, and only while its touch is down', () => {
    const {box} = mount('<div id="box"></div>');
    let isHeld = false;
    const tracker = createPressTracker({
      getBounds: () => null,
      holdsContextMenu: () => isHeld,
    });
    detachers.push(host.attachConsumer(box, tracker));
    const opensMenu = () => {
      const event = new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
      });
      box.dispatchEvent(event);
      return !event.defaultPrevented;
    };
    const finger = {id: 1, x: 10, y: 10};
    touch('touchstart', box, [finger], [finger], 0);
    expect(opensMenu()).toBe(true);
    isHeld = true;
    expect(opensMenu()).toBe(false);
    touch('touchend', box, [finger], [], 600);
    expect(opensMenu()).toBe(true);
  });

  it('leaves the context menu to the browser for a press consumer that does not hold it', () => {
    const {box} = mount('<div id="box"></div>');
    detachers.push(
      host.attachConsumer(box, createPressTracker({getBounds: () => null})),
    );
    const finger = {id: 1, x: 10, y: 10};
    touch('touchstart', box, [finger], [finger], 0);
    host.arena.advanceTime(600);
    const event = new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
    });
    box.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    touch('touchend', box, [finger], [], 700);
  });

  it('holds the click of a tap a double tap may claim, and replays it when the double tap fails', () => {
    const {row, button} = mount(
      '<div id="row"><button id="button">Go</button></div>',
    );
    const double = new TapGestureRecognizer({
      name: 'double',
      numberOfTapsRequired: 2,
    });
    detachers.push(host.attach(row, double));
    const clicks: {target: EventTarget | null; detail: number}[] = [];
    button.addEventListener('click', event =>
      clicks.push({target: event.target, detail: event.detail}),
    );
    const finger = {id: 1, x: 10, y: 10};
    touch('touchstart', button, [finger], [finger], 0);
    const end = touch('touchend', button, [finger], [], 60);
    expect(end.defaultPrevented).toBe(true);
    expect(clicks).toEqual([]);
    const interval = UIKIT_GESTURES.tap.maximumIntervalBetweenTaps.value;
    host.arena.advanceTime(60 + interval);
    expect(clicks).toEqual([{target: button, detail: 1}]);
  });

  it('collects recognizers across shadow roots', () => {
    const {outer} = mount('<div id="outer"></div>');
    const shadow = outer.attachShadow({mode: 'open'});
    shadow.innerHTML = '<span id="inner">x</span>';
    const inner = shadow.getElementById('inner') as HTMLElement;
    const tap = new TapGestureRecognizer({name: 'tap'});
    const actions: string[] = [];
    tap.addListener(r => actions.push(r.state));
    detachers.push(host.attach(outer, tap));
    const finger = {id: 1, x: 5, y: 5, target: inner};
    touch('touchstart', inner, [finger], [finger], 0);
    touch('touchend', inner, [finger], [], 50);
    expect(actions).toEqual(['ended']);
  });

  it('gives a recognizer inside a shadow root its finger: a touch reaches the page retargeted to the shadow host, and the composed path names what it landed on', () => {
    const {outer} = mount('<div id="outer"></div>');
    const shadow = outer.attachShadow({mode: 'open'});
    shadow.innerHTML = '<span id="inner">x</span>';
    const inner = shadow.getElementById('inner') as HTMLElement;
    const tap = new TapGestureRecognizer({name: 'tap'});
    const actions: string[] = [];
    tap.addListener(r => actions.push(r.state));
    detachers.push(host.attach(inner, tap));
    // At the document, a touch's target is the shadow host, as the event's.
    const finger = {id: 1, x: 5, y: 5, target: outer};
    touch('touchstart', inner, [finger], [finger], 0);
    touch('touchend', inner, [finger], [], 50);
    expect(actions).toEqual(['ended']);
  });

  it('gives a recognizer inside a shadow root a mouse press too, the pointer event retargeted to the shadow host at the document', () => {
    const {outer} = mount('<div id="outer"></div>');
    const shadow = outer.attachShadow({mode: 'open'});
    shadow.innerHTML = '<span id="inner">x</span>';
    const inner = shadow.getElementById('inner') as HTMLElement;
    const tap = new TapGestureRecognizer({name: 'tap'});
    const actions: string[] = [];
    tap.addListener(r => actions.push(r.state));
    detachers.push(host.attach(inner, tap));
    pointer('pointerdown', inner, {
      pointerType: 'mouse',
      x: 5,
      y: 5,
      buttons: 1,
      time: 0,
    });
    pointer('pointerup', inner, {pointerType: 'mouse', x: 5, y: 5, time: 50});
    expect(actions).toEqual(['ended']);
  });

  it("hands a press's selection lock what it landed on inside an open shadow root, not the shadow host the document sees", () => {
    const {outer} = mount('<div id="outer"></div>');
    const shadow = outer.attachShadow({mode: 'open'});
    shadow.innerHTML = '<div id="row"><input id="field" type="checkbox"></div>';
    const row = shadow.getElementById('row') as HTMLElement;
    const field = shadow.getElementById('field') as HTMLElement;
    const seen: (EventTarget | null)[] = [];
    const hold = new LongPressGestureRecognizer({
      name: 'hold',
      selectionLock: (_elements, target) => {
        seen.push(target);
        return () => {};
      },
    });
    detachers.push(host.attach(row, hold));
    pointer('pointerdown', field, {
      pointerType: 'pen',
      x: 5,
      y: 5,
      buttons: 1,
      time: 0,
    });
    expect(seen).toEqual([field]);
  });

  it.each([
    ['stopPropagation on the window', window, 'stopPropagation'],
    [
      'stopImmediatePropagation on the document',
      document,
      'stopImmediatePropagation',
    ],
  ] as const)(
    "recognizes a touch an app's capture-phase listener, registered first, stops (%s)",
    (_name, node, stop) => {
      const {box} = mount('<div id="box"></div>');
      const listener = (event: Event) => event[stop]();
      const types = ['touchstart', 'touchmove', 'touchend'] as const;
      // The app listens before any recognizer exists (the host installs on
      // its first attach), as an app shell does.
      for (const type of types) {
        node.addEventListener(type, listener, {capture: true});
      }
      try {
        const pan = new PanGestureRecognizer({name: 'pan'});
        const states: string[] = [];
        pan.addListener(r => states.push(r.state));
        detachers.push(host.attach(box, pan));
        const finger = {id: 1, x: 10, y: 10};
        touch('touchstart', box, [finger], [finger], 0);
        touch('touchmove', box, [{...finger, x: 40}], [{...finger, x: 40}], 16);
        touch('touchend', box, [{...finger, x: 40}], [], 32);
        // The host hears the window's capture phase: a listener on the same
        // node still runs after stopPropagation, and the window comes before
        // the document.
        expect(states).toEqual(['began', 'ended']);
      } finally {
        for (const type of types) {
          node.removeEventListener(type, listener, {capture: true});
        }
      }
    },
  );

  it('cancels every touch in flight when the window loses focus', () => {
    const {box} = mount('<div id="box"></div>');
    const pan = new PanGestureRecognizer({name: 'pan'});
    const states: string[] = [];
    pan.addListener(r => states.push(r.state));
    detachers.push(host.attach(box, pan));
    const finger = {id: 1, x: 10, y: 10};
    touch('touchstart', box, [finger], [finger], 0);
    touch('touchmove', box, [{...finger, x: 40}], [{...finger, x: 40}], 16);
    window.dispatchEvent(new Event('blur'));
    expect(states).toEqual(['began', 'cancelled']);
  });

  it('remembers a finger the window blur cancelled until it lifts, and refuses that lift its click: nothing acts (spec:AST-094 FR44)', () => {
    const {box, page} = mount('<div id="box"></div><p id="page">text</p>');
    const tap = new TapGestureRecognizer({name: 'tap'});
    const states: string[] = [];
    tap.addTransitionListener((_r, _from, to) => states.push(to));
    detachers.push(host.attach(box, tap));
    const finger = {id: 1, x: 10, y: 10};
    touch('touchstart', box, [finger], [finger], 0);
    window.dispatchEvent(new Event('blur'));
    // The browser kept the touch alive: its lift would click the box.
    const lift = touch('touchend', box, [finger], [], 80);
    expect(lift.defaultPrevented).toBe(true);
    expect(states).not.toContain('ended');
    // Only that lift: a later finger with the same identifier keeps its
    // click.
    touch('touchstart', page, [finger], [finger], 200);
    expect(touch('touchend', page, [finger], [], 260).defaultPrevented).toBe(
      false,
    );
    // A cancelled finger whose lift never came: the next touch with its
    // identifier is a new finger, and its lift keeps its click too.
    touch('touchstart', box, [finger], [finger], 300);
    window.dispatchEvent(new Event('blur'));
    touch('touchstart', page, [finger], [finger], 400);
    expect(touch('touchend', page, [finger], [], 460).defaultPrevented).toBe(
      false,
    );
  });

  it('refuses its click to a pen the window blur cancelled, at its later lift, as a finger (spec:AST-094 FR44)', () => {
    const {box} = mount('<div id="box"></div>');
    const tap = new TapGestureRecognizer({name: 'tap'});
    const states: string[] = [];
    tap.addTransitionListener((_r, _from, to) => states.push(to));
    detachers.push(host.attach(box, tap));
    pointer('pointerdown', box, {
      pointerType: 'pen',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    window.dispatchEvent(new Event('blur'));
    // The browser kept the pen down: its lift's click would act.
    pointer('pointerup', box, {pointerType: 'pen', x: 10, y: 10, time: 80});
    // The pen's own click (a pointer's, detail 1).
    const click = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      detail: 1,
    });
    box.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    expect(states).not.toContain('ended');
  });

  it('refuses its click to a pen the window blur cancelled under a fine primary pointer too: the host keeps listening until that pen lifts (spec:AST-094 FR44)', async () => {
    const {box} = mount('<div id="box"></div>');
    const subject = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => false,
    });
    const isInstalled = () =>
      (subject as unknown as {isInstalled: boolean}).isInstalled;
    const tap = new TapGestureRecognizer({name: 'tap'});
    const states: string[] = [];
    tap.addTransitionListener((_r, _from, to) => states.push(to));
    detachers.push(subject.attach(box, tap));
    pointer('pointerdown', box, {
      pointerType: 'pen',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    window.dispatchEvent(new Event('blur'));
    // The microtask after the blur, where an armed press's listeners go.
    await Promise.resolve();
    expect(isInstalled()).toBe(true);
    pointer('pointerup', box, {pointerType: 'pen', x: 10, y: 10, time: 80});
    const click = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      detail: 1,
    });
    box.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    expect(states).not.toContain('ended');
    // The lift settled the pen: the listeners go.
    await Promise.resolve();
    expect(isInstalled()).toBe(false);
  });

  it("ends a blur-cancelled pen's wait at the next press when its lift never reaches the page: the listeners go after that press (spec:AST-094 FR44)", async () => {
    const {box} = mount('<div id="box"></div>');
    const subject = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => false,
    });
    const isInstalled = () =>
      (subject as unknown as {isInstalled: boolean}).isInstalled;
    detachers.push(
      subject.attach(box, new TapGestureRecognizer({name: 'tap'})),
    );
    pointer('pointerdown', box, {
      id: 3,
      pointerType: 'pen',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    window.dispatchEvent(new Event('blur'));
    await Promise.resolve();
    expect(isInstalled()).toBe(true);
    // The pen lifts outside the window, so its lift never reaches the page.
    // A mouse press comes next.
    pointer('pointerdown', box, {
      id: 1,
      pointerType: 'mouse',
      x: 10,
      y: 10,
      buttons: 1,
      time: 500,
    });
    pointer('pointerup', box, {
      id: 1,
      pointerType: 'mouse',
      x: 10,
      y: 10,
      time: 560,
    });
    await Promise.resolve();
    expect(isInstalled()).toBe(false);
  });

  it("keeps a blur-refused pointer-read finger's late mousedown and mouseup from the page, as a claimed lift's (spec:AST-094 FR44)", () => {
    const {box} = mount('<div id="box"></div>');
    const pointerHost = new GestureHost(document, {
      clock,
      inputMode: 'pointer-events',
      isPrimaryPointerCoarse: () => true,
    });
    detachers.push(
      pointerHost.attach(box, new TapGestureRecognizer({name: 'tap'})),
    );
    pointer('pointerdown', box, {
      pointerType: 'touch',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    window.dispatchEvent(new Event('blur'));
    pointer('pointerup', box, {pointerType: 'touch', x: 10, y: 10, time: 80});
    // WebKit's late compatibility mouse events for that finger.
    const late = (['mousedown', 'mouseup'] as const).map(type => {
      const event = new MouseEvent(type, {
        bubbles: true,
        cancelable: true,
        detail: 1,
      });
      box.dispatchEvent(event);
      return event.defaultPrevented;
    });
    expect(late).toEqual([true, true]);
  });

  it("lets the page listeners go after a finger's press under a fine pointer with Touch Events, once a blur-cancelled pen's lift was lost (spec:AST-094 FR44, FR24)", async () => {
    const {box} = mount('<div id="box"></div>');
    const subject = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => false,
    });
    const isInstalled = () =>
      (subject as unknown as {isInstalled: boolean}).isInstalled;
    detachers.push(
      subject.attach(box, new TapGestureRecognizer({name: 'tap'})),
    );
    pointer('pointerdown', box, {
      id: 3,
      pointerType: 'pen',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    window.dispatchEvent(new Event('blur'));
    await Promise.resolve();
    expect(isInstalled()).toBe(true);
    // The pen's lift never reaches the page. A finger presses next, read
    // from Touch Events in this window.
    const finger = {id: 5, x: 10, y: 10};
    pointer('pointerdown', box, {
      id: 5,
      pointerType: 'touch',
      x: 10,
      y: 10,
      buttons: 1,
      time: 500,
    });
    touch('touchstart', box, [finger], [finger], 500);
    pointer('pointerup', box, {
      id: 5,
      pointerType: 'touch',
      x: 10,
      y: 10,
      time: 560,
    });
    touch('touchend', box, [finger], [], 560);
    await Promise.resolve();
    expect(isInstalled()).toBe(false);
  });

  it('leaves its click to a mouse press the window blur cancelled: only a pen or a pointer-read finger is refused its lift (spec:AST-094 FR44)', () => {
    const {box} = mount('<div id="box"></div>');
    detachers.push(host.attach(box, new TapGestureRecognizer({name: 'tap'})));
    pointer('pointerdown', box, {
      pointerType: 'mouse',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    window.dispatchEvent(new Event('blur'));
    pointer('pointerup', box, {pointerType: 'mouse', x: 10, y: 10, time: 80});
    expect(isClickGuardArmed(document)).toBe(false);
    const click = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      detail: 1,
    });
    box.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(false);
  });

  it('forgets a blur-cancelled pen whose contact ends in pointercancel: a later pen with its id keeps its click (spec:AST-094 FR44)', () => {
    const {box, page} = mount('<div id="box"></div><p id="page">text</p>');
    detachers.push(host.attach(box, new TapGestureRecognizer({name: 'tap'})));
    pointer('pointerdown', box, {
      pointerType: 'pen',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    window.dispatchEvent(new Event('blur'));
    pointer('pointercancel', box, {pointerType: 'pen', x: 10, y: 10, time: 80});
    // A lift right after the cancel: the cancel already settled the pen.
    pointer('pointerup', box, {pointerType: 'pen', x: 10, y: 10, time: 90});
    expect(isClickGuardArmed(document)).toBe(false);
    // A later pen press with the same pointer id, where nothing takes part.
    pointer('pointerdown', page, {
      pointerType: 'pen',
      x: 10,
      y: 200,
      buttons: 1,
      time: 200,
    });
    pointer('pointerup', page, {pointerType: 'pen', x: 10, y: 200, time: 260});
    expect(isClickGuardArmed(document)).toBe(false);
  });

  it("lets a blur-refused finger's lift go after its time, as a claimed lift's does (spec:AST-094 FR24)", () => {
    const timers: (() => void)[] = [];
    const timerClock = {
      now: () => clock.time,
      setTimeout: (run: () => void) => timers.push(run),
      clearTimeout: () => {},
    };
    const {box} = mount('<div id="box"></div>');
    const pointerHost = new GestureHost(document, {
      clock: timerClock,
      inputMode: 'pointer-events',
      isPrimaryPointerCoarse: () => true,
    });
    detachers.push(
      pointerHost.attach(box, new TapGestureRecognizer({name: 'tap'})),
    );
    pointer('pointerdown', box, {
      pointerType: 'touch',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    window.dispatchEvent(new Event('blur'));
    // The browser kept the finger down: its lift is refused, and the
    // touchend that follows it is noted.
    pointer('pointerup', box, {pointerType: 'touch', x: 10, y: 10, time: 80});
    const lifts = (
      pointerHost as unknown as {claimedLifts: ReadonlyArray<unknown>}
    ).claimedLifts;
    expect(lifts).toHaveLength(1);
    // No touchend comes: once its time has passed, nothing holds its node.
    clock.time = 700;
    for (const run of timers.splice(0)) {
      run();
    }
    expect(lifts).toEqual([]);
  });

  it('finishes a gesture whose target left the document mid-gesture', () => {
    const {box, child} = mount('<div id="box"><span id="child">x</span></div>');
    const pan = new PanGestureRecognizer({name: 'pan'});
    const states: string[] = [];
    pan.addListener(r => states.push(r.state));
    detachers.push(host.attach(box, pan));
    const finger = {id: 1, x: 10, y: 10};
    touch('touchstart', child, [finger], [finger], 0);
    touch('touchmove', child, [{...finger, x: 40}], [{...finger, x: 40}], 16);
    // A re-render replaces the span: its events no longer reach the document.
    child.remove();
    const move = touch(
      'touchmove',
      child,
      [{...finger, x: 60}],
      [{...finger, x: 60}],
      32,
    );
    expect(move.defaultPrevented).toBe(true);
    touch('touchend', child, [{...finger, x: 60}], [], 48);
    // The move and the lift after the removal still reached the pan.
    expect(states).toEqual(['began', 'changed', 'ended']);
    expect(host.arena.touches).toEqual([]);
  });

  it('cancels a finger the events say is no longer down', () => {
    const {box} = mount('<div id="box"></div>');
    const pan = new PanGestureRecognizer({name: 'pan'});
    const states: string[] = [];
    pan.addListener(r => states.push(r.state));
    detachers.push(host.attach(box, pan));
    const first = {id: 1, x: 10, y: 10};
    touch('touchstart', box, [first], [first], 0);
    touch('touchmove', box, [{...first, x: 40}], [{...first, x: 40}], 16);
    // Its touchend went to a node outside the document; the next event for
    // another finger no longer lists it.
    const other = {id: 2, x: 300, y: 300};
    touch('touchmove', document.body, [other], [other], 32);
    expect(states).toEqual(['began', 'cancelled']);
  });

  it('treats a reused finger number as a new touch', () => {
    const {box} = mount('<div id="box"></div>');
    const tap = new TapGestureRecognizer({name: 'tap'});
    const states: string[] = [];
    tap.addListener(r => states.push(r.state));
    detachers.push(host.attach(box, tap));
    const finger = {id: 4, x: 10, y: 10};
    touch('touchstart', box, [finger], [finger], 0);
    // No touchend reached us; the same identifier lands again.
    touch('touchstart', box, [finger], [finger], 500);
    touch('touchend', box, [finger], [], 560);
    expect(states).toEqual(['ended']);
  });

  it('cancels every finger on a touchcancel that names none', () => {
    const {box} = mount('<div id="box"></div>');
    const pan = new PanGestureRecognizer({name: 'pan'});
    const states: string[] = [];
    pan.addListener(r => states.push(r.state));
    detachers.push(host.attach(box, pan));
    const finger = {id: 1, x: 10, y: 10};
    touch('touchstart', box, [finger], [finger], 0);
    touch('touchmove', box, [{...finger, x: 40}], [{...finger, x: 40}], 16);
    box.dispatchEvent(new Event('touchcancel', {bubbles: true}));
    expect(states).toEqual(['began', 'cancelled']);
  });

  it('times a second document’s touches on that document’s own clock: a short tap starts no long press', () => {
    vi.useFakeTimers({toFake: ['setTimeout', 'clearTimeout', 'performance']});
    vi.advanceTimersByTime(6000);
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const frameDocument = frame.contentDocument as Document;
    const frameWindow = frameDocument.defaultView as Window & typeof globalThis;
    // The frame opened after the page, so its clock reads 5 s less. Its
    // events come stamped on that clock.
    const frameNow = vi
      .spyOn(frameWindow.performance, 'now')
      .mockImplementation(() => performance.now() - 5000);
    frameDocument.body.innerHTML = '<div id="box"></div>';
    const box = frameDocument.getElementById('box') as HTMLElement;
    const frameHost = new GestureHost(frameDocument, {
      isPrimaryPointerCoarse: () => true,
    });
    const press = new LongPressGestureRecognizer({minimumPressDuration: 500});
    const states: string[] = [];
    press.addListener(r => states.push(r.state));
    const detach = frameHost.attach(box, press);
    const send = (type: 'touchstart' | 'touchend') => {
      const event = new frameWindow.Event(type, {
        bubbles: true,
        cancelable: true,
      });
      const contact = {identifier: 1, clientX: 10, clientY: 10, target: box};
      Object.defineProperty(event, 'changedTouches', {value: [contact]});
      Object.defineProperty(event, 'touches', {
        value: type === 'touchstart' ? [contact] : [],
      });
      Object.defineProperty(event, 'timeStamp', {
        value: frameWindow.performance.now(),
      });
      box.dispatchEvent(event);
    };
    try {
      send('touchstart');
      vi.advanceTimersByTime(120);
      send('touchend');
      vi.advanceTimersByTime(1000);
      expect(states).not.toContain('began');
    } finally {
      detach();
      frameNow.mockRestore();
      frame.remove();
      vi.useRealTimers();
    }
  });

  it('reads the page’s clock as it is at each touch: a hold that starts after fake timers replace it begins at its deadline', () => {
    const pageHost = new GestureHost(document, {
      isPrimaryPointerCoarse: () => true,
    });
    const {box} = mount('<div id="box"></div>');
    const press = new LongPressGestureRecognizer({minimumPressDuration: 500});
    const states: string[] = [];
    press.addListener(r => states.push(r.state));
    const detach = pageHost.attach(box, press);
    // The page replaces its clock after the host exists, as fake timers do.
    // jsdom stamps the touch with Date.now(), on the new clock's origin.
    vi.useFakeTimers();
    try {
      const event = new Event('touchstart', {bubbles: true, cancelable: true});
      const contact = {identifier: 1, clientX: 10, clientY: 10, target: box};
      Object.defineProperty(event, 'changedTouches', {value: [contact]});
      Object.defineProperty(event, 'touches', {value: [contact]});
      box.dispatchEvent(event);
      vi.advanceTimersByTime(499);
      expect(states).not.toContain('began');
      vi.advanceTimersByTime(1);
      expect(states).toContain('began');
    } finally {
      detach();
      vi.useRealTimers();
    }
  });

  it('reads the page’s own clock object for the page’s document', () => {
    const now = vi.spyOn(browserClock, 'now');
    const pageHost = new GestureHost(document, {
      isPrimaryPointerCoarse: () => true,
    });
    const {box} = mount('<div id="box"></div>');
    const detach = pageHost.attach(
      box,
      new LongPressGestureRecognizer({minimumPressDuration: 500}),
    );
    const finger = {id: 1, x: 10, y: 10};
    try {
      touch('touchstart', box, [finger], [finger], performance.now());
      expect(now).toHaveBeenCalled();
      touch('touchend', box, [finger], [], performance.now());
    } finally {
      detach();
      now.mockRestore();
    }
  });

  it('reads epoch-stamped events on the arena clock', () => {
    const {box} = mount('<div id="box"></div>');
    const pan = new PanGestureRecognizer({name: 'pan'});
    let released = {x: 0, y: 0};
    pan.addListener(r => {
      if (r.state === 'ended') {
        released = r.velocity();
      }
    });
    detachers.push(host.attach(box, pan));
    const epoch = performance.timeOrigin + 5000;
    const finger = {id: 1, x: 0, y: 10};
    touch('touchstart', box, [finger], [finger], epoch);
    for (let t = 8; t <= 96; t += 8) {
      const at = {...finger, x: t};
      touch('touchmove', box, [at], [at], epoch + t);
    }
    touch('touchend', box, [{...finger, x: 96}], [], epoch + 100);
    expect(released.x).toBeCloseTo(1000, 0);
    expect(host.arena.now()).toBeLessThan(1e9);
  });

  it('locks only for a recognizer that would take the contact: enabled, and accepting its pointer kind', () => {
    detachers.push(coarsePrimaryPointer());
    const {slider, stylus} = mount(
      '<div><div id="slider"></div><div id="stylus"></div></div>',
    );
    const release = vi.fn();
    const lock = vi.fn(() => release);
    const drag = new PanGestureRecognizer({
      name: 'drag',
      direction: 'horizontal',
      selectionLock: lock,
    });
    detachers.push(host.attach(slider, drag));
    const finger = {id: 1, x: 10, y: 10};
    touch('touchstart', slider, [finger], [finger], 0);
    expect(lock).toHaveBeenCalledTimes(1);
    touch('touchend', slider, [finger], [], 40);
    expect(release).toHaveBeenCalledTimes(1);
    drag.setEnabled(false);
    touch('touchstart', slider, [finger], [finger], 100);
    touch('touchend', slider, [finger], [], 140);
    expect(lock).toHaveBeenCalledTimes(1);
    // A pen-only drag locks for a pen: pen acceptance decides, not touch.
    const penLock = vi.fn(() => () => {});
    detachers.push(
      host.attach(
        stylus,
        new PanGestureRecognizer({
          name: 'pen',
          direction: 'horizontal',
          allowedPointerTypes: ['pen'],
          selectionLock: penLock,
        }),
      ),
    );
    pointer('pointerdown', stylus, {
      id: 7,
      pointerType: 'pen',
      x: 10,
      y: 10,
      time: 200,
    });
    expect(penLock).toHaveBeenCalledTimes(1);
    pointer('pointerup', stylus, {
      id: 7,
      pointerType: 'pen',
      x: 10,
      y: 10,
      time: 240,
    });
  });

  it('shares one blocking touchmove handler among the elements that claim while moving: 200 pans, one handler, none for a tap (spec:AST-094 FR19)', () => {
    const added = vi.spyOn(Element.prototype, 'addEventListener');
    try {
      const pans = Array.from({length: 200}, () => {
        const element = document.createElement('div');
        document.body.appendChild(element);
        detachers.push(
          host.attach(
            element,
            new PanGestureRecognizer({direction: 'horizontal'}),
          ),
          () => element.remove(),
        );
        return element;
      });
      const tapTarget = document.createElement('div');
      document.body.appendChild(tapTarget);
      detachers.push(host.attach(tapTarget, new TapGestureRecognizer()), () =>
        tapTarget.remove(),
      );
      const blocking = added.mock.calls
        .map((call, index) => ({
          call,
          element: added.mock.contexts[index] as Element,
        }))
        .filter(
          ({call: [type, , options]}) =>
            type === 'touchmove' &&
            typeof options === 'object' &&
            options.passive === false,
        );
      // Each claiming element carries the listener itself, so a scroll that
      // starts outside the rows never waits on it...
      expect(blocking.map(({element}) => element)).toEqual(pans);
      // ...and all of them share the host's one handler.
      expect(new Set(blocking.map(({call}) => call[1])).size).toBe(1);
    } finally {
      added.mockRestore();
    }
  });

  it('keeps native long-press selection on a press-tracked element whose hold does nothing (spec:AST-094 FR41)', () => {
    detachers.push(coarsePrimaryPointer());
    const {row, text} = mount(
      '<div id="row" style="user-select: text"><span id="text">Row</span></div>',
    );
    detachers.push(host.attachConsumer(row, new RecordingConsumer()));
    const finger = {id: 1, x: 5, y: 5};
    touch('touchstart', text, [finger], [finger], 0);
    expect(row.style.getPropertyValue('user-select')).toBe('text');
    touch('touchend', text, [finger], [], 600);
    expect(row.style.getPropertyValue('user-select')).toBe('text');
  });

  it('turns text selection and the callout off while a finger holds an element whose hold opens a menu (spec:AST-094 FR41)', () => {
    detachers.push(coarsePrimaryPointer());
    const {trigger} = mount(
      '<div id="trigger" style="user-select: text">Hold for the menu</div>',
    );
    const release = vi.fn();
    const lock = vi.fn(() => release);
    detachers.push(
      host.attach(
        trigger,
        new LongPressGestureRecognizer({name: 'menu', selectionLock: lock}),
      ),
    );
    const finger = {id: 1, x: 5, y: 5};
    touch('touchstart', trigger, [finger], [finger], 0);
    // The host calls the long press's lock for this contact alone.
    expect(lock).toHaveBeenCalledTimes(1);
    expect([
      ...(lock.mock.calls[0] as unknown as [Iterable<Element>])[0],
    ]).toEqual([trigger]);
    expect(release).not.toHaveBeenCalled();
    touch('touchend', trigger, [finger], [], 600);
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('brings no selection lock to an element attached with manageStyle: false, whose styles the caller keeps (spec:AST-094 FR41)', () => {
    detachers.push(coarsePrimaryPointer());
    const {trigger} = mount('<div id="trigger">Hold for the menu</div>');
    const lock = vi.fn(() => () => {});
    detachers.push(
      host.attach(
        trigger,
        new LongPressGestureRecognizer({name: 'menu', selectionLock: lock}),
        {manageStyle: false},
      ),
    );
    const finger = {id: 1, x: 5, y: 5};
    touch('touchstart', trigger, [finger], [finger], 0);
    touch('touchend', trigger, [finger], [], 600);
    expect(lock).not.toHaveBeenCalled();
  });

  for (const holdFirst of [false, true]) {
    it(`styles an element for its other recognizers when one attaches with manageStyle: false ${holdFirst ? 'before' : 'after'} them, and restores it when both leave`, () => {
      detachers.push(coarsePrimaryPointer());
      const {row} = mount('<div id="row">A row a pan and a catch share</div>');
      const lock = vi.fn(() => () => {});
      const attachHold = () =>
        host.attach(
          row,
          new LongPressGestureRecognizer({name: 'hold', selectionLock: lock}),
          {manageStyle: false},
        );
      const detachEarly = holdFirst ? attachHold() : null;
      const detachPan = host.attach(
        row,
        new PanGestureRecognizer({name: 'pan', direction: 'horizontal'}),
      );
      const detachHold = detachEarly ?? attachHold();
      // The pan's touch-action, and none of the hold's styles or its lock.
      expect(row.getAttribute('data-astryx-touch-action')).toBe(
        'pan-y pinch-zoom',
      );
      const finger = {id: 1, x: 5, y: 5};
      touch('touchstart', row, [finger], [finger], 0);
      touch('touchend', row, [finger], [], 600);
      expect(lock).not.toHaveBeenCalled();
      detachHold();
      detachPan();
      expect(row.hasAttribute('data-astryx-touch-action')).toBe(false);
    });
  }

  it('a long press brings lockSelection by default', () => {
    expect(new LongPressGestureRecognizer().selectionLock).toBe(lockSelection);
    expect(new TapGestureRecognizer().selectionLock).toBeNull();
  });

  it('keeps native long-press selection under a 0 ms long press, a touch-down detector whose hold does nothing (spec:AST-094 FR41)', () => {
    detachers.push(coarsePrimaryPointer());
    const {photo} = mount(
      '<div id="photo" style="user-select: text">Photo</div>',
    );
    detachers.push(
      host.attach(
        photo,
        new LongPressGestureRecognizer({minimumPressDuration: 0}),
      ),
    );
    const set = vi.spyOn(photo.style, 'setProperty');
    const finger = {id: 1, x: 5, y: 5};
    touch('touchstart', photo, [finger], [finger], 0);
    expect(set).not.toHaveBeenCalledWith('user-select', 'none');
    expect(set).not.toHaveBeenCalledWith('-webkit-touch-callout', 'none');
    expect(photo.style.getPropertyValue('user-select')).toBe('text');
    touch('touchend', photo, [finger], [], 1200);
  });

  it('keeps only the finger a kept-press control tracks: a second finger on the held control still scrolls (spec:AST-094 FR19)', () => {
    detachers.push(coarsePrimaryPointer());
    const {stepper} = mount('<div id="stepper">+</div>');
    detachers.push(
      host.attachConsumer(
        stepper,
        createPressTracker({getBounds: () => null, keepsTouch: true}),
      ),
    );
    const held = {id: 1, x: 5, y: 5};
    const heldMoved = {id: 1, x: 5, y: 40};
    const second = {id: 2, x: 8, y: 8};
    const secondMoved = {id: 2, x: 8, y: 60};
    touch('touchstart', stepper, [held], [held], 0);
    // The held finger's press is delivered: its moves are kept.
    expect(
      touch('touchmove', stepper, [heldMoved], [heldMoved], 16)
        .defaultPrevented,
    ).toBe(true);
    // A second finger the tracker is not tracking keeps its own moves.
    touch('touchstart', stepper, [second], [heldMoved, second], 32);
    expect(
      touch('touchmove', stepper, [secondMoved], [heldMoved, secondMoved], 48)
        .defaultPrevented,
    ).toBe(false);
    touch('touchend', stepper, [heldMoved, secondMoved], [], 64);
  });

  it('writes touch-action: manipulation for a kept-press control, so rapid taps never zoom, for every pointer (spec:AST-094 FR18, FR43)', () => {
    const pointer = pointerQuery(true);
    detachers.push(pointer.restore);
    const {stepper, row} = mount(
      '<div><div id="stepper">+</div><div id="row">Row</div></div>',
    );
    detachers.push(
      host.attachConsumer(
        stepper,
        createPressTracker({getBounds: () => null, keepsTouch: true}),
      ),
    );
    detachers.push(
      host.attachConsumer(row, createPressTracker({getBounds: () => null})),
    );
    expect(stepper.getAttribute('data-astryx-touch-action')).toBe(
      'manipulation',
    );
    // A press tracker that keeps no touch gets no mark.
    expect(row.hasAttribute('data-astryx-touch-action')).toBe(false);
    // Where the pointer turns fine, a touchscreen laptop's finger keeps it.
    pointer.set(false);
    expect(stepper.getAttribute('data-astryx-touch-action')).toBe(
      'manipulation',
    );
  });

  it("calls a press tracker's own selection lock for each finger's press, a stepper's hold-repeat, and nowhere else (spec:AST-094 FR41)", () => {
    detachers.push(coarsePrimaryPointer());
    const {stepper, row} = mount(
      '<div id="stepper">+</div><div id="row">Row</div>',
    );
    const release = vi.fn();
    const lock = vi.fn(
      (_elements: Iterable<Element>, _target: EventTarget | null) => release,
    );
    detachers.push(
      host.attachConsumer(stepper, new LockingConsumer(lock)),
      host.attachConsumer(row, new RecordingConsumer()),
    );
    const finger = {id: 1, x: 5, y: 5};
    touch('touchstart', stepper, [finger], [finger], 0);
    expect(lock).toHaveBeenCalledTimes(1);
    expect([...lock.mock.calls[0][0]]).toEqual([stepper]);
    expect(release).not.toHaveBeenCalled();
    touch('touchend', stepper, [finger], [], 600);
    expect(release).toHaveBeenCalledTimes(1);
    // A mouse press keeps desktop selection.
    pointer('pointerdown', stepper, {
      pointerType: 'mouse',
      x: 5,
      y: 5,
      buttons: 1,
      time: 700,
    });
    pointer('pointerup', stepper, {
      pointerType: 'mouse',
      x: 5,
      y: 5,
      time: 750,
    });
    // A tracker whose hold does nothing brings no lock.
    touch('touchstart', row, [finger], [finger], 800);
    touch('touchend', row, [finger], [], 900);
    expect(lock).toHaveBeenCalledTimes(1);
  });
  it('locks for a hold that takes the touch, and nothing where it declines one: a zero-delay hold opts in with its own lock (spec:AST-094 FR41)', () => {
    detachers.push(asIosWebKit());
    detachers.push(coarsePrimaryPointer());
    const {bar, lens, search} = mount(
      '<div id="bar"><div id="lens">Lens</div><button id="search">Search</button></div>',
    );
    // A tab bar's lens: a hold at 0 ms that brings the lock itself, and
    // takes only touches on the lens, not on the search tab beside it.
    detachers.push(
      host.attach(
        bar,
        new LongPressGestureRecognizer({
          minimumPressDuration: 0,
          selectionLock: lockSelection,
          shouldReceiveTouch: (_recognizer, contact) =>
            contact.target instanceof Node && lens.contains(contact.target),
        }),
      ),
    );
    const finger = {id: 1, x: 5, y: 5};
    touch('touchstart', search, [finger], [finger], 0);
    expect(bar.style.getPropertyValue('user-select')).toBe('');
    touch('touchend', search, [finger], [], 100);
    touch('touchstart', lens, [finger], [finger], 200);
    expect(bar.style.getPropertyValue('user-select')).toBe('none');
    touch('touchend', lens, [finger], [], 300);
    expect(bar.style.getPropertyValue('user-select')).toBe('');
  });

  it('on a coarse primary pointer, keeps selection for a mouse, a press-tracked row and a pan that does not ask, and locks a pan that asks', () => {
    detachers.push(asIosWebKit());
    detachers.push(coarsePrimaryPointer());
    const {row, sheet, slider} = mount(
      '<div id="row"></div><div id="sheet"></div><div id="slider"></div>',
    );
    detachers.push(
      host.attachConsumer(row, new RecordingConsumer()),
      host.attach(sheet, new PanGestureRecognizer()),
      host.attach(
        slider,
        new PanGestureRecognizer({
          direction: 'horizontal',
          selectionLock: lockSelection,
        }),
      ),
    );
    const at = {x: 5, y: 5};
    pointer('pointerdown', row, {
      pointerType: 'mouse',
      ...at,
      buttons: 1,
      time: 0,
    });
    expect(row.style.getPropertyValue('user-select')).toBe('');
    pointer('pointerup', row, {pointerType: 'mouse', ...at, time: 50});
    // A pen on a touch device (an iPad's pencil) on a row whose hold does
    // nothing keeps native selection too (spec:AST-094 FR41).
    pointer('pointerdown', row, {
      pointerType: 'pen',
      ...at,
      buttons: 1,
      time: 100,
    });
    expect(row.style.getPropertyValue('user-select')).toBe('');
    pointer('pointerup', row, {pointerType: 'pen', ...at, time: 150});
    expect(row.style.getPropertyValue('user-select')).toBe('');

    const finger = {id: 1, ...at};
    touch('touchstart', sheet, [finger], [finger], 200);
    expect(sheet.style.getPropertyValue('user-select')).toBe('');
    touch('touchend', sheet, [finger], [], 250);
    touch('touchstart', slider, [finger], [finger], 300);
    expect(slider.style.getPropertyValue('user-select')).toBe('none');
    touch('touchcancel', slider, [finger], [], 350);
    expect(slider.style.getPropertyValue('user-select')).toBe('');
  });

  it("locks for a finger and a pen where the primary pointer is fine, a touchscreen laptop's finger and a desktop pen, and never for a mouse (spec:AST-094 FR41, FR43; spec:AST-017 FR59)", () => {
    detachers.push(asIosWebKit());
    detachers.push(pointerQuery(false).restore);
    const {slider} = mount('<div id="slider"></div>');
    const laptop = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => false,
    });
    detachers.push(
      laptop.attach(
        slider,
        new PanGestureRecognizer({
          direction: 'horizontal',
          selectionLock: lockSelection,
        }),
      ),
    );
    const at = {x: 5, y: 5};
    // A mouse keeps its released behavior: no lock.
    pointer('pointerdown', slider, {
      pointerType: 'mouse',
      ...at,
      buttons: 1,
      time: 0,
    });
    expect(slider.style.getPropertyValue('user-select')).toBe('');
    pointer('pointerup', slider, {pointerType: 'mouse', ...at, time: 50});
    // A pen's hold acts as a finger's.
    pointer('pointerdown', slider, {
      pointerType: 'pen',
      ...at,
      buttons: 1,
      time: 100,
    });
    expect(slider.style.getPropertyValue('user-select')).toBe('none');
    pointer('pointerup', slider, {pointerType: 'pen', ...at, time: 150});
    expect(slider.style.getPropertyValue('user-select')).toBe('');
    // A touchscreen laptop's finger: its pointerdown arms the press, then
    // its touchstart takes the lock.
    pointer('pointerdown', slider, {
      id: 7,
      pointerType: 'touch',
      ...at,
      buttons: 1,
      time: 200,
    });
    const finger = {id: 1, ...at};
    touch('touchstart', slider, [finger], [finger], 200);
    expect(slider.style.getPropertyValue('user-select')).toBe('none');
    pointer('pointerup', slider, {
      id: 7,
      pointerType: 'touch',
      ...at,
      time: 250,
    });
    touch('touchend', slider, [finger], [], 250);
    expect(slider.style.getPropertyValue('user-select')).toBe('');
  });

  it('locks a checkbox under the finger inside a locked element, which WebKit makes selectable, but never a text field', () => {
    detachers.push(asIosWebKit());
    detachers.push(coarsePrimaryPointer());
    const {row, check, field} = mount(
      '<div id="row"><input id="check" type="checkbox"><input id="field"></div>',
    );
    // A switch's drag: a hold that does something.
    detachers.push(
      host.attach(
        row,
        new PanGestureRecognizer({
          direction: 'horizontal',
          selectionLock: lockSelection,
        }),
      ),
    );
    const finger = {id: 1, x: 5, y: 5};
    touch('touchstart', check, [finger], [finger], 0);
    expect(check.style.getPropertyValue('user-select')).toBe('none');
    touch('touchend', check, [finger], [], 100);
    expect(check.style.getPropertyValue('user-select')).toBe('');
    touch('touchstart', field, [finger], [finger], 200);
    expect(row.style.getPropertyValue('user-select')).toBe('none');
    expect(field.style.getPropertyValue('user-select')).toBe('');
    touch('touchend', field, [finger], [], 300);
    // An input outside every locked element is not ours to lock.
    const {alone} = mount('<input id="alone" type="checkbox">');
    detachers.push(host.attach(alone, new TapGestureRecognizer()));
    touch('touchstart', alone, [finger], [finger], 400);
    expect(alone.style.getPropertyValue('user-select')).toBe('');
    touch('touchend', alone, [finger], [], 450);
  });

  it('ignores touches that land outside every attached element', () => {
    const {box, elsewhere} = mount(
      '<div id="box"></div><div id="elsewhere"></div>',
    );
    const pan = new PanGestureRecognizer({name: 'pan'});
    detachers.push(host.attach(box, pan));
    const finger = {id: 1, x: 10, y: 10};
    touch('touchstart', elsewhere, [finger], [finger], 0);
    const move = touch(
      'touchmove',
      elsewhere,
      [{...finger, x: 60}],
      [{...finger, x: 60}],
      16,
    );
    expect(move.defaultPrevented).toBe(false);
    expect(host.arena.touches).toEqual([]);
  });
});

describe('holdPageScroll', () => {
  const at = (id: number, x: number, y: number) => [{id, x, y}];
  /** A contact's pointerdown, which reads the primary pointer for a hold. */
  const contact = (pointerType = 'touch', x = 100, y = 300) =>
    pointer('pointerdown', document.body, {pointerType, x, y, time: 0});
  /** Hold the page, then touch it once, as a finger does. */
  const hold = (decide: PageScrollDecision) => {
    const release = holdPageScroll(document, decide);
    contact();
    return release;
  };

  /** The touch listeners a spy on the window saw added, with their options. */
  const touchListenersAdded = (added: {mock: {calls: unknown[][]}}) =>
    added.mock.calls.filter(([type]) => String(type).startsWith('touch')) as [
      string,
      unknown,
      AddEventListenerOptions | boolean | undefined,
    ][];

  it('registers its blocking touchmove as it starts where the primary pointer is coarse, before any contact, as Safari honours a blocking listener only when it was registered before the touch (spec:AST-094 FR19)', () => {
    const {scrim} = mount('<div id="scrim"></div>');
    const ask = vi.spyOn(window, 'matchMedia');
    detachers.push(() => ask.mockRestore());
    const added = vi.spyOn(window, 'addEventListener');
    detachers.push(() => added.mockRestore());
    detachers.push(holdPageScroll(document, () => true));
    expect(ask).toHaveBeenCalledWith(TOUCH_QUERY);
    expect(
      touchListenersAdded(added).some(
        ([type, , options]) =>
          type === 'touchmove' &&
          typeof options === 'object' &&
          options.passive === false,
      ),
    ).toBe(true);
    // The first drag after the hold starts is held even where its
    // pointerdown has not been heard.
    touch('touchstart', scrim, at(1, 100, 300), at(1, 100, 300), 0);
    expect(
      touch('touchmove', scrim, at(1, 100, 250), at(1, 100, 250), 16)
        .defaultPrevented,
    ).toBe(true);
  });

  it('registers no touch listener as it starts where the primary pointer is fine: a mouse contact adds none, and a touch or pen contact follows the pointer from then on (spec:AST-094 FR24, FR43)', () => {
    const primary = pointerQuery(false);
    detachers.push(primary.restore);
    const added = vi.spyOn(window, 'addEventListener');
    detachers.push(() => added.mockRestore());
    detachers.push(holdPageScroll(document, () => true));
    expect(touchListenersAdded(added)).toEqual([]);
    contact('mouse');
    expect(touchListenersAdded(added)).toEqual([]);
    contact('touch');
    expect(touchListenersAdded(added)).toEqual([]);
    // A tablet undocking its mouse: the hold now listens.
    primary.set(true);
    expect(touchListenersAdded(added).length).toBeGreaterThan(0);
  });

  it('holds a touch whose pointerdown comes after its touchstart: the finger is named at its first move', () => {
    const {scrim} = mount('<div id="scrim"></div>');
    detachers.push(holdPageScroll(document, () => true));
    touch('touchstart', scrim, at(1, 100, 300), at(1, 100, 300), 0);
    contact('touch', 100, 300);
    expect(
      touch('touchmove', scrim, at(1, 100, 250), at(1, 100, 250), 16)
        .defaultPrevented,
    ).toBe(true);
  });

  it('cancels a one-finger pan the decision says would scroll the page, for the rest of its touch', () => {
    const {scrim} = mount('<div id="scrim"></div>');
    const decide = vi.fn(() => true);
    detachers.push(hold(decide));

    touch('touchstart', scrim, at(1, 100, 300), at(1, 100, 300), 0);
    const first = touch(
      'touchmove',
      scrim,
      at(1, 100, 250),
      at(1, 100, 250),
      16,
    );
    const second = touch(
      'touchmove',
      scrim,
      at(1, 100, 200),
      at(1, 100, 200),
      32,
    );

    expect(first.defaultPrevented).toBe(true);
    expect(second.defaultPrevented).toBe(true);
    expect(decide).toHaveBeenCalledTimes(1);
    expect(decide).toHaveBeenCalledWith(scrim, 0, -50);
  });

  it("judges a new touch afresh when it reuses the last touch's identifier", () => {
    const {scrim} = mount('<div id="scrim"></div>');
    // The backdrop pan would scroll the page; the list pan scrolls the list.
    const decide = vi.fn(
      (_origin: EventTarget | null, _dx: number, dy: number) => dy < 0,
    );
    detachers.push(hold(decide));
    touch('touchstart', scrim, at(1, 100, 300), at(1, 100, 300), 0);
    expect(
      touch('touchmove', scrim, at(1, 100, 250), at(1, 100, 250), 16)
        .defaultPrevented,
    ).toBe(true);
    touch('touchend', scrim, at(1, 100, 250), [], 32);
    // The next touch reuses identifier 1 and pans the other way.
    touch('touchstart', scrim, at(1, 100, 300), at(1, 100, 300), 48);
    expect(
      touch('touchmove', scrim, at(1, 100, 350), at(1, 100, 350), 64)
        .defaultPrevented,
    ).toBe(false);
    expect(decide).toHaveBeenCalledTimes(2);
  });

  it('keeps holding the first finger after a second finger touches and lifts', () => {
    const {scrim} = mount('<div id="scrim"></div>');
    detachers.push(hold(() => true));
    touch('touchstart', scrim, at(1, 100, 300), at(1, 100, 300), 0);
    expect(
      touch('touchmove', scrim, at(1, 100, 250), at(1, 100, 250), 16)
        .defaultPrevented,
    ).toBe(true);
    // A second finger lands and lifts: while two are down, nothing is
    // cancelled, so the page can zoom.
    const both = [...at(1, 100, 250), ...at(2, 200, 300)];
    touch('touchstart', scrim, at(2, 200, 300), both, 32);
    expect(
      touch('touchmove', scrim, at(2, 200, 260), both, 48).defaultPrevented,
    ).toBe(false);
    touch('touchend', scrim, at(2, 200, 260), at(1, 100, 250), 64);
    // Alone again, the first finger is held for the rest of its touch.
    expect(
      touch('touchmove', scrim, at(1, 100, 200), at(1, 100, 200), 80)
        .defaultPrevented,
    ).toBe(true);
  });

  it('judges a pan once it clears the slop, so a first wobble does not fix its axis', () => {
    const {strip} = mount('<div id="strip"></div>');
    const decide = vi.fn((_origin: EventTarget | null, dx: number) => dx === 0);
    detachers.push(hold(decide));

    touch('touchstart', strip, at(1, 100, 300), at(1, 100, 300), 0);
    const wobble = touch(
      'touchmove',
      strip,
      at(1, 102, 302),
      at(1, 102, 302),
      16,
    );
    const swipe = touch(
      'touchmove',
      strip,
      at(1, 110, 303),
      at(1, 110, 303),
      32,
    );

    expect(wobble.defaultPrevented).toBe(false);
    expect(decide).toHaveBeenCalledTimes(1);
    expect(decide).toHaveBeenCalledWith(strip, 10, 3);
    expect(swipe.defaultPrevented).toBe(false);
  });

  it('lets a pan through when the decision says something under the finger takes it', () => {
    const {list} = mount('<div id="list"></div>');
    detachers.push(hold(() => false));

    touch('touchstart', list, at(1, 100, 300), at(1, 100, 300), 0);
    expect(
      touch('touchmove', list, at(1, 100, 250), at(1, 100, 250), 16)
        .defaultPrevented,
    ).toBe(false);
  });

  it('never cancels a two-finger gesture, so pinch-zoom keeps working', () => {
    const {scrim} = mount('<div id="scrim"></div>');
    const decide = vi.fn(() => true);
    detachers.push(hold(decide));
    const both = [
      {id: 1, x: 100, y: 300},
      {id: 2, x: 200, y: 300},
    ];

    touch('touchstart', scrim, both, both, 0);
    const moved = [
      {id: 1, x: 90, y: 300},
      {id: 2, x: 210, y: 300},
    ];
    expect(touch('touchmove', scrim, moved, moved, 16).defaultPrevented).toBe(
      false,
    );
    expect(decide).not.toHaveBeenCalled();
  });

  it('hands the decision the innermost node of a touch inside a shadow root', () => {
    const {outer} = mount('<div id="outer"></div>');
    const inner = document.createElement('div');
    outer.attachShadow({mode: 'open'}).append(inner);
    const decide = vi.fn(() => false);
    detachers.push(hold(decide));

    touch('touchstart', inner, at(1, 100, 300), at(1, 100, 300), 0);
    touch('touchmove', inner, at(1, 100, 250), at(1, 100, 250), 16);

    expect(decide).toHaveBeenCalledWith(inner, 0, -50);
  });

  it('holds the page of a document that has no gesture host, and creates none', () => {
    const {scrim} = mount('<div id="scrim"></div>');
    gestureHosts.delete(document);
    detachers.push(hold(() => true));

    touch('touchstart', scrim, at(1, 100, 300), at(1, 100, 300), 0);
    expect(
      touch('touchmove', scrim, at(1, 100, 250), at(1, 100, 250), 16)
        .defaultPrevented,
    ).toBe(true);
    expect(gestureHosts.get(document)).toBeUndefined();
  });

  it("leaves a touch that a recognizer of the document's host owns to that recognizer", () => {
    const {box} = mount('<div id="box"></div>');
    gestureHosts.set(document, host);
    detachers.push(() => gestureHosts.delete(document));
    const pan = new PanGestureRecognizer({name: 'pan'});
    detachers.push(host.attach(box, pan));
    const decide = vi.fn(() => true);
    detachers.push(hold(decide));

    touch('touchstart', box, at(1, 100, 300), at(1, 100, 300), 0);
    touch('touchmove', box, at(1, 100, 250), at(1, 100, 250), 16);

    expect(pan.state).toBe('began');
    expect(decide).not.toHaveBeenCalled();
  });

  it('stacks holds and stops judging pans once the last one is released', () => {
    const {scrim} = mount('<div id="scrim"></div>');
    const releaseFirst = hold(() => true);
    const releaseSecond = holdPageScroll(document, () => true);
    const pan = (time: number) => {
      touch('touchstart', scrim, at(1, 100, 300), at(1, 100, 300), time);
      return touch(
        'touchmove',
        scrim,
        at(1, 100, 250),
        at(1, 100, 250),
        time + 16,
      ).defaultPrevented;
    };

    releaseFirst();
    expect(pan(0)).toBe(true);
    releaseSecond();
    releaseSecond();
    expect(pan(100)).toBe(false);
  });
});

describe('touch gates and a second finger', () => {
  it('holds a gated target away from every participant until the gate is released', () => {
    const {layer, button} = mount(
      '<div id="layer"><div id="button"></div></div>',
    );
    const tap = new TapGestureRecognizer({name: 'tap'});
    detachers.push(host.attach(button, tap));
    const release = host.addTouchGate(target => layer.contains(target));
    const finger = {id: 1, x: 5, y: 5};
    touch('touchstart', button, [finger], [finger], 0);
    expect(tap.numberOfTouches).toBe(0);
    touch('touchend', button, [finger], [], 40);
    release();
    touch('touchstart', button, [finger], [finger], 100);
    expect(tap.numberOfTouches).toBe(1);
    touch('touchend', button, [finger], [], 140);
  });

  it("holds a held layer's targets away from every participant with no gate: the host asks the input hold", () => {
    const {layer, button} = mount(
      '<div id="layer"><div id="button"></div></div>',
    );
    const tap = new TapGestureRecognizer({name: 'tap'});
    detachers.push(host.attach(button, tap));
    const release = holdInput(layer, {
      until: new Promise(() => {}),
      scope: 'viewport',
    });
    const finger = {id: 1, x: 5, y: 5};
    touch('touchstart', button, [finger], [finger], 0);
    expect(tap.numberOfTouches).toBe(0);
    touch('touchend', button, [finger], [], 40);
    release();
    touch('touchstart', button, [finger], [finger], 100);
    expect(tap.numberOfTouches).toBe(1);
    touch('touchend', button, [finger], [], 140);
  });

  it('fails a one-finger pan that has not claimed when a second finger lands anywhere, so the browser can pinch', () => {
    const {row, text} = mount('<div id="row"></div><p id="text">plain</p>');
    const swipe = new PanGestureRecognizer({
      name: 'swipe',
      direction: 'horizontal',
      maximumNumberOfTouches: 1,
    });
    const states: string[] = [];
    swipe.addListener(r => states.push(r.state));
    detachers.push(host.attach(row, swipe));
    const first = {id: 1, x: 10, y: 10};
    touch('touchstart', row, [first], [first], 0);
    // Under the hysteresis: still possible, nothing claimed.
    touch('touchmove', row, [{...first, x: 15}], [{...first, x: 15}], 16);
    const second = {id: 2, x: 200, y: 300};
    touch('touchstart', text, [second], [{...first, x: 15}, second], 32);
    // The pan can no longer claim the pair midway: the pinch is the browser's.
    const pinch = touch(
      'touchmove',
      row,
      [{...first, x: 60}],
      [{...first, x: 60}, second],
      48,
    );
    expect(pinch.defaultPrevented).toBe(false);
    expect(states).toEqual([]);
  });

  it('keeps a claimed one-finger drag when a second finger lands anywhere (AST-094 FR10)', () => {
    const {row, text} = mount('<div id="row"></div><p id="text">plain</p>');
    const swipe = new PanGestureRecognizer({
      name: 'swipe',
      direction: 'horizontal',
      maximumNumberOfTouches: 1,
    });
    detachers.push(host.attach(row, swipe));
    const first = {id: 1, x: 10, y: 10};
    touch('touchstart', row, [first], [first], 0);
    touch('touchmove', row, [{...first, x: 40}], [{...first, x: 40}], 16);
    expect(swipe.state).toBe('began');
    const second = {id: 2, x: 200, y: 300};
    touch('touchstart', text, [second], [{...first, x: 40}, second], 32);
    const drag = touch(
      'touchmove',
      row,
      [{...first, x: 80}],
      [{...first, x: 80}, second],
      48,
    );
    expect(swipe.state).toBe('changed');
    expect(drag.defaultPrevented).toBe(true);
  });
});

describe('a delivered press keeps its touch', () => {
  it('cancels the browser pan once the consumer keeps the touch, and not before', () => {
    const {row} = mount('<div id="row"></div>');
    class Keeper extends RecordingConsumer {
      kept = false;
      keepsTouch(): boolean {
        return this.kept;
      }
    }
    const control = new Keeper();
    detachers.push(host.attachConsumer(row, control));
    const finger = {id: 1, x: 10, y: 10};
    touch('touchstart', row, [finger], [finger], 0);
    // Before the press is delivered, a move still scrolls.
    const early = touch(
      'touchmove',
      row,
      [{...finger, y: 14}],
      [{...finger, y: 14}],
      40,
    );
    expect(early.defaultPrevented).toBe(false);
    // Delivered (highlighted past the content delay): the touch is the control's.
    control.kept = true;
    const late = touch(
      'touchmove',
      row,
      [{...finger, y: 54}],
      [{...finger, y: 54}],
      200,
    );
    expect(late.defaultPrevented).toBe(true);
    expect(control.events.some(event => event.startsWith('cancelled'))).toBe(
      false,
    );
    touch('touchend', row, [{...finger, y: 54}], [], 260);
  });
});

describe('detaching a keepsTouch press tracker', () => {
  it('removes its blocking touchmove listener while the element keeps its recognizers', () => {
    const {row} = mount('<div id="row"></div>');
    const active = new Set<EventListenerOrEventListenerObject>();
    const add = row.addEventListener.bind(row);
    const remove = row.removeEventListener.bind(row);
    vi.spyOn(row, 'addEventListener').mockImplementation(
      (type, listener, options) => {
        if (
          type === 'touchmove' &&
          listener != null &&
          typeof options === 'object' &&
          options.passive === false
        ) {
          active.add(listener);
        }
        add(type, listener, options);
      },
    );
    vi.spyOn(row, 'removeEventListener').mockImplementation(
      (type, listener, options) => {
        if (type === 'touchmove' && listener != null) {
          active.delete(listener);
        }
        remove(type, listener, options);
      },
    );
    // A tap decides at the lift: on its own it needs no blocking listener.
    detachers.push(host.attach(row, new TapGestureRecognizer({name: 'tap'})));
    expect(active.size).toBe(0);
    class Keeper extends RecordingConsumer {
      keepsTouch(): boolean {
        return true;
      }
    }
    const detach = host.attachConsumer(row, new Keeper());
    expect(active.size).toBe(1);
    detach();
    expect(active.size).toBe(0);
  });
});

describe('GestureHost.fingersDown', () => {
  it('counts every finger on the screen, one on a plain element too', () => {
    const {handle, row} = mount(
      '<div id="handle"></div><div id="row">plain</div>',
    );
    expect(host.fingersDown()).toBe(0);
    detachers.push(
      host.attach(handle, new LongPressGestureRecognizer({name: 'hold'})),
    );
    const first = {id: 1, x: 10, y: 10, target: handle};
    const second = {id: 2, x: 200, y: 10, target: row};
    touch('touchstart', handle, [first], [first], 0);
    expect(host.fingersDown()).toBe(1);
    // The second finger lands on an element no recognizer is attached to.
    touch('touchstart', row, [second], [first, second], 16);
    expect(host.fingersDown()).toBe(2);
    // A lift lowers it.
    touch('touchend', row, [second], [first], 32);
    expect(host.fingersDown()).toBe(1);
    touch('touchend', handle, [first], [], 48);
    expect(host.fingersDown()).toBe(0);
  });

  it('drops to what a touchcancel lists', () => {
    const {handle, row} = mount(
      '<div id="handle"></div><div id="row">plain</div>',
    );
    detachers.push(
      host.attach(handle, new LongPressGestureRecognizer({name: 'hold'})),
    );
    const first = {id: 1, x: 10, y: 10, target: handle};
    const second = {id: 2, x: 200, y: 10, target: row};
    touch('touchstart', handle, [first], [first], 0);
    touch('touchstart', row, [second], [first, second], 16);
    expect(host.fingersDown()).toBe(2);
    // The system takes every finger.
    touch('touchcancel', handle, [first, second], [], 32);
    expect(host.fingersDown()).toBe(0);
  });

  it('reads 0 once the host stops listening', () => {
    const {handle} = mount('<div id="handle"></div>');
    const detach = host.attach(
      handle,
      new LongPressGestureRecognizer({name: 'hold'}),
    );
    const finger = {id: 1, x: 10, y: 10, target: handle};
    touch('touchstart', handle, [finger], [finger], 0);
    expect(host.fingersDown()).toBe(1);
    detach();
    expect(host.fingersDown()).toBe(0);
  });
});

describe('a late begin: a finger that landed before its recognizer attached', () => {
  it('begins the finger at its own touchstart’s time, so a hold counts from that touch', () => {
    const {handle} = mount('<div id="handle"></div>');
    const press = new LongPressGestureRecognizer({minimumPressDuration: 500});
    const states: string[] = [];
    press.addListener(recognizer => states.push(recognizer.state));
    const finger = {id: 1, x: 10, y: 10, target: handle};
    // Nothing on the page listens as the finger lands.
    const landed = touch('touchstart', handle, [finger], [finger], 0);
    clock.time = 300;
    detachers.push(host.attach(handle, press));
    host.beginLateTouches(landed as TouchEvent);
    expect(press.numberOfTouches).toBe(1);
    clock.runDue(499);
    expect(states).not.toContain('began');
    clock.runDue(500);
    expect(states).toContain('began');
    touch('touchend', handle, [finger], [], 900);
    expect(press.numberOfTouches).toBe(0);
  });

  it('follows the late finger’s moves: a drift past the press’s limit fails it', () => {
    const {handle} = mount('<div id="handle"></div>');
    const press = new LongPressGestureRecognizer({minimumPressDuration: 500});
    const states: string[] = [];
    press.addListener(recognizer => states.push(recognizer.state));
    const finger = {id: 1, x: 10, y: 10, target: handle};
    const landed = touch('touchstart', handle, [finger], [finger], 0);
    clock.time = 300;
    detachers.push(host.attach(handle, press));
    host.beginLateTouches(landed as TouchEvent);
    const moved = {...finger, x: 60};
    touch('touchmove', handle, [moved], [moved], 350);
    clock.runDue(1000);
    expect(states).not.toContain('began');
    touch('touchend', handle, [moved], [], 1000);
  });

  it('begins nothing again from a touchstart it already heard', () => {
    const {handle} = mount('<div id="handle"></div>');
    const press = new LongPressGestureRecognizer({minimumPressDuration: 500});
    const states: string[] = [];
    press.addListener(recognizer => states.push(recognizer.state));
    detachers.push(host.attach(handle, press));
    const finger = {id: 1, x: 10, y: 10, target: handle};
    const landed = touch('touchstart', handle, [finger], [finger], 0);
    clock.time = 300;
    host.beginLateTouches(landed as TouchEvent);
    expect(press.numberOfTouches).toBe(1);
    // The hold still counts from the touchstart the host heard.
    clock.runDue(500);
    expect(states).toContain('began');
    touch('touchend', handle, [finger], [], 600);
  });

  it('begins a finger it heard but left untracked, as when another gesture keeps it listening', () => {
    const {handle, other} = mount(
      '<div id="handle"></div><div id="other"></div>',
    );
    // A gesture elsewhere keeps the host listening on the page.
    detachers.push(
      host.attach(other, new LongPressGestureRecognizer({name: 'other'})),
    );
    const press = new LongPressGestureRecognizer({minimumPressDuration: 500});
    const states: string[] = [];
    press.addListener(recognizer => states.push(recognizer.state));
    const finger = {id: 1, x: 10, y: 10, target: handle};
    // The host hears this touchstart, but nothing on the handle takes it.
    const landed = touch('touchstart', handle, [finger], [finger], 0);
    clock.time = 300;
    detachers.push(host.attach(handle, press));
    host.beginLateTouches(landed as TouchEvent);
    expect(press.numberOfTouches).toBe(1);
    clock.runDue(499);
    expect(states).not.toContain('began');
    clock.runDue(500);
    expect(states).toContain('began');
    touch('touchend', handle, [finger], [], 900);
  });

  it('pairs a late finger with the pointer its caller hands over', () => {
    const {handle} = mount('<div id="handle"></div>');
    const press = new LongPressGestureRecognizer({minimumPressDuration: 500});
    const finger = {id: 1, x: 10, y: 10, target: handle};
    // The finger's pointerdown and touchstart came before any listener.
    const landed = touch('touchstart', handle, [finger], [finger], 0);
    clock.time = 300;
    detachers.push(host.attach(handle, press));
    host.beginLateTouches(landed as TouchEvent, 31);
    const [held] = press.trackedTouches;
    expect(host.pointerIdOf(held)).toBe(31);
    touch('touchend', handle, [finger], [], 900);
  });

  it('begins a late finger inside an open shadow root on what it landed on, which its touchstart named as it was dispatched', () => {
    const {outer} = mount('<div id="outer"></div>');
    const shadow = outer.attachShadow({mode: 'open'});
    shadow.innerHTML = '<span id="inner">x</span>';
    const inner = shadow.getElementById('inner') as HTMLElement;
    const press = new LongPressGestureRecognizer({minimumPressDuration: 500});
    const states: string[] = [];
    press.addListener(recognizer => states.push(recognizer.state));
    // At the document, a touch's target is the shadow host, as the event's.
    // Once dispatched, the touchstart's composed path is empty.
    const finger = {id: 1, x: 5, y: 5, target: outer};
    const landed = touch('touchstart', inner, [finger], [finger], 0);
    clock.time = 300;
    detachers.push(host.attach(inner, press));
    host.beginLateTouches(landed as TouchEvent, null, inner);
    expect(press.numberOfTouches).toBe(1);
    clock.runDue(500);
    expect(states).toContain('began');
    touch('touchend', inner, [finger], [], 900);
  });

  it('begins a late pen at its own pointerdown’s time, on what it landed on, and follows it to its lift', () => {
    const {handle} = mount('<div id="handle"></div>');
    const press = new LongPressGestureRecognizer({minimumPressDuration: 500});
    const states: string[] = [];
    press.addListener(recognizer => states.push(recognizer.state));
    // Nothing on the page listens as the pen lands.
    const landed = pointer('pointerdown', handle, {
      id: 7,
      pointerType: 'pen',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    clock.time = 300;
    detachers.push(host.attach(handle, press));
    host.beginLatePointer(landed as PointerEvent, handle);
    expect(press.numberOfTouches).toBe(1);
    clock.runDue(499);
    expect(states).not.toContain('began');
    clock.runDue(500);
    expect(states).toContain('began');
    pointer('pointerup', handle, {
      id: 7,
      pointerType: 'pen',
      x: 10,
      y: 10,
      time: 900,
    });
    expect(press.numberOfTouches).toBe(0);
  });

  it('begins no pen it already follows, and no mouse or finger, from a late pointerdown', () => {
    const {handle} = mount('<div id="handle"></div>');
    const press = new LongPressGestureRecognizer({minimumPressDuration: 500});
    // Landed while nothing listened: a mouse's press, and a finger's pointer.
    const mouse = pointer('pointerdown', handle, {
      id: 2,
      pointerType: 'mouse',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    const fingerPointer = pointer('pointerdown', handle, {
      id: 3,
      pointerType: 'touch',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    detachers.push(host.attach(handle, press));
    host.beginLatePointer(mouse as PointerEvent, handle);
    host.beginLatePointer(fingerPointer as PointerEvent, handle);
    expect(press.numberOfTouches).toBe(0);
    // A pen the host heard as it landed begins once.
    const heard = pointer('pointerdown', handle, {
      id: 7,
      pointerType: 'pen',
      x: 10,
      y: 10,
      buttons: 1,
      time: 10,
    });
    expect(press.numberOfTouches).toBe(1);
    host.beginLatePointer(heard as PointerEvent, handle);
    expect(press.numberOfTouches).toBe(1);
    pointer('pointerup', handle, {
      id: 7,
      pointerType: 'pen',
      x: 10,
      y: 10,
      time: 50,
    });
  });
});

describe('where the primary pointer is fine (spec:AST-094 FR43, FR24)', () => {
  /** Quiets the development warning, and returns its spy. */
  function quietWarning() {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    detachers.push(() => warn.mockRestore());
    return warn;
  }

  it('follows the pointer: turning coarse installs it, turning fine cancels the touch in flight and keeps only what a press needs', () => {
    const pointer = pointerQuery(false);
    detachers.push(pointer.restore);
    const {box} = mount('<div id="box"></div>');
    const pan = new PanGestureRecognizer({name: 'pan'});
    const states: string[] = [];
    pan.addTransitionListener((_current, _from, to) => states.push(to));
    detachers.push(
      host.attach(box, pan),
      host.attach(box, new LongPressGestureRecognizer({name: 'press'})),
    );
    // Its touch-action is there for every pointer (FR43).
    expect(box.hasAttribute('data-astryx-touch-action')).toBe(true);
    // A tablet undocks its mouse.
    pointer.set(true);
    expect(box.hasAttribute('data-astryx-touch-action')).toBe(true);
    const finger = {id: 1, x: 5, y: 5};
    const moved = {id: 1, x: 40, y: 5};
    touch('touchstart', box, [finger], [finger], 0);
    touch('touchmove', box, [moved], [moved], 16);
    expect(pan.state).toBe('began');
    // It docks one again mid-drag: the drag ends without acting.
    pointer.set(false);
    expect(states).toContain('cancelled');
    expect(box.style.getPropertyValue('user-select')).toBe('');
    const count = states.length;
    const later = {id: 1, x: 80, y: 5};
    touch('touchmove', box, [later], [later], 32);
    touch('touchend', box, [later], [], 48);
    expect(states).toHaveLength(count);
  });

  it('an idle press tracker leaves no document or window listener: they last only a press (spec:AST-094 FR24, FR43)', async () => {
    const primary = pointerQuery(false);
    detachers.push(primary.restore);
    const {stepper} = mount('<div id="stepper"></div>');
    const listening = new Set<string>();
    const watch = (scope: Document | Window, name: string) => {
      const addOriginal = scope.addEventListener.bind(scope);
      const removeOriginal = scope.removeEventListener.bind(scope);
      const add = vi
        .spyOn(scope, 'addEventListener')
        .mockImplementation(
          (
            type: string,
            listener: EventListenerOrEventListenerObject,
            options?: boolean | AddEventListenerOptions,
          ) => {
            listening.add(`${name}:${type}`);
            addOriginal(type, listener, options);
          },
        );
      const remove = vi
        .spyOn(scope, 'removeEventListener')
        .mockImplementation(
          (
            type: string,
            listener: EventListenerOrEventListenerObject,
            options?: boolean | EventListenerOptions,
          ) => {
            listening.delete(`${name}:${type}`);
            removeOriginal(type, listener, options);
          },
        );
      detachers.push(() => {
        add.mockRestore();
        remove.mockRestore();
      });
    };
    watch(document, 'document');
    watch(window, 'window');
    const highlights: boolean[] = [];
    detachers.push(
      host.attachConsumer(
        stepper,
        createPressTracker({
          getBounds: () => ({left: 0, top: 0, right: 100, bottom: 100}),
          onHighlightChange: value => highlights.push(value),
        }),
      ),
    );
    const pageListeners = () =>
      [...listening].filter(key => /:(touch|pointer|click)/.test(key));
    // Attached and idle: nothing on the document or the window, even beside
    // a finger-scroll watch.
    expect(pageListeners()).toEqual([]);
    detachers.push(watchFingerScrolls(host, document));
    expect(pageListeners()).toEqual([]);
    const finger = {id: 1, x: 5, y: 5};
    // A finger's pointerdown comes before its touchstart.
    pointer('pointerdown', stepper, {
      id: 7,
      pointerType: 'touch',
      x: 5,
      y: 5,
      buttons: 1,
      time: 0,
    });
    touch('touchstart', stepper, [finger], [finger], 0);
    // The press is painted, and the host listens for this press only.
    expect(highlights).toContain(true);
    expect(pageListeners().length).toBeGreaterThan(0);
    touch('touchend', stepper, [finger], [], 40);
    await Promise.resolve();
    expect(pageListeners()).toEqual([]);
  });

  it('keeps everything working when the pointer turns fine (spec:AST-094 FR43)', () => {
    const primary = pointerQuery(true);
    detachers.push(primary.restore);
    const {box, row} = mount('<div id="box"></div><div id="row"></div>');
    const swipe = new PanGestureRecognizer({
      name: 'swipe',
      direction: 'horizontal',
    });
    const states: string[] = [];
    swipe.addTransitionListener((_current, _from, to) => states.push(to));
    detachers.push(
      host.attach(box, swipe),
      host.attach(row, new LongPressGestureRecognizer({name: 'press'})),
    );
    expect(row.getAttribute('data-astryx-touch-action')).toBe('manipulation');
    primary.set(false);
    // Every touch-action stays.
    expect(row.getAttribute('data-astryx-touch-action')).toBe('manipulation');
    expect(box.getAttribute('data-astryx-touch-action')).toBe(
      'pan-y pinch-zoom',
    );
    const finger = {id: 3, x: 5, y: 5};
    const moved = {id: 3, x: 60, y: 5};
    // A finger's pointerdown comes before its touchstart.
    pointer('pointerdown', box, {
      id: 9,
      pointerType: 'touch',
      x: 5,
      y: 5,
      buttons: 1,
      time: 0,
    });
    touch('touchstart', box, [finger], [finger], 0);
    // Its moves come from its pointer once paired, as in a browser.
    pointer('pointermove', box, {
      id: 9,
      pointerType: 'touch',
      x: 60,
      y: 5,
      buttons: 1,
      time: 16,
    });
    touch('touchmove', box, [moved], [moved], 16);
    pointer('pointerup', box, {
      id: 9,
      pointerType: 'touch',
      x: 60,
      y: 5,
      time: 32,
    });
    touch('touchend', box, [moved], [], 32);
    expect(states).toEqual(expect.arrayContaining(['began', 'ended']));
  });

  it('a page hold and a finger-scroll watch register no touch or scroll listener where it is fine, and follow it while they run', () => {
    quietWarning();
    const pointer = pointerQuery(false);
    detachers.push(pointer.restore);
    // On the document or the window, as each listens (jsdom's window carries
    // its own listener methods).
    const added = [
      vi.spyOn(EventTarget.prototype, 'addEventListener'),
      vi.spyOn(window, 'addEventListener'),
    ];
    const removed = [
      vi.spyOn(EventTarget.prototype, 'removeEventListener'),
      vi.spyOn(window, 'removeEventListener'),
    ];
    detachers.push(() => {
      for (const spy of [...added, ...removed]) {
        spy.mockRestore();
      }
    });
    const {list} = mount('<div id="list"></div>');
    detachers.push(
      holdPageScroll(document, () => true),
      watchFingerScrolls(host, list),
    );
    const types = (spies: typeof added) =>
      spies
        .flatMap(spy => spy.mock.calls.map(([type]) => type))
        .filter(type => /^(touch|scroll)/.test(type));
    expect(types(added)).toEqual([]);
    // The hold reads the pointer at its first touch contact: still fine.
    document.body.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        composed: true,
        pointerType: 'touch',
      }),
    );
    expect(types(added)).toEqual([]);
    pointer.set(true);
    expect(types(added)).toEqual(
      expect.arrayContaining([
        'touchstart',
        'touchmove',
        'scroll',
        'scrollend',
      ]),
    );
    pointer.set(false);
    expect(types(removed)).toEqual(
      expect.arrayContaining([
        'touchstart',
        'touchmove',
        'scroll',
        'scrollend',
      ]),
    );
    expect(isFingerScroll(host, list)).toBe(false);
  });
});

describe('an action group under a fine pointer (family:action-groups FR5; spec:AST-094 FR19, FR24)', () => {
  const listenerTypes = (spy: ReturnType<typeof vi.spyOn>) =>
    (spy.mock.calls as unknown[][])
      .map(call => call[0] as string)
      .filter(t => /^(touch|pointer|click|blur|scroll|contextmenu)/.test(t));

  it('keeps one passive pointerdown listener on the group while idle, as on any element that uses a gesture (spec:AST-094 FR43)', () => {
    const {group, other} = mount(
      '<div id="group"><button id="one"></button></div><div id="other"></div>',
    );
    const added = vi.spyOn(document, 'addEventListener');
    const viewAdded = vi.spyOn(window, 'addEventListener');
    const groupAdded = vi.spyOn(group, 'addEventListener');
    const otherAdded = vi.spyOn(other, 'addEventListener');
    added.mockClear();
    viewAdded.mockClear();
    const fine = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => false,
    });
    detachers.push(
      fine.attach(group, new TapGestureRecognizer(), {actionGroup: true}),
      fine.attach(other, new TapGestureRecognizer()),
    );
    expect(listenerTypes(added)).toEqual([]);
    expect(listenerTypes(viewAdded)).toEqual([]);
    expect(groupAdded.mock.calls).toEqual([
      ['pointerdown', expect.any(Function), {capture: true, passive: true}],
    ]);
    expect(otherAdded.mock.calls).toEqual([
      ['pointerdown', expect.any(Function), {capture: true, passive: true}],
    ]);
  });

  it('adds page listeners only during a press, removes them at the release, and serves the press to the group', async () => {
    const {group, one} = mount(
      '<div id="group"><button id="one"></button></div>',
    );
    // The press's listeners come through the shared input stream, on the
    // window's capture phase.
    const added = vi.spyOn(window, 'addEventListener');
    const removed = vi.spyOn(window, 'removeEventListener');
    const fine = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => false,
    });
    const tap = new TapGestureRecognizer();
    const states: string[] = [];
    tap.addListener(r => states.push(r.state));
    detachers.push(fine.attach(group, tap, {actionGroup: true}));
    added.mockClear();
    removed.mockClear();
    pointer('pointerdown', one, {
      pointerType: 'mouse',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    expect(listenerTypes(added)).toEqual(
      expect.arrayContaining(['pointermove', 'pointerup', 'pointercancel']),
    );
    expect(listenerTypes(removed)).toEqual([]);
    pointer('pointerup', one, {pointerType: 'mouse', x: 10, y: 10, time: 80});
    expect(states).toContain('ended');
    // The press's contacts end; its listeners go after this task's events.
    await Promise.resolve();
    for (const type of ['pointermove', 'pointerup', 'pointercancel']) {
      expect(listenerTypes(removed)).toContain(type);
    }
  });

  it("adds no click listener of its own for a group press: only the click guard's, while it is armed, hears a claimed press's click, before and after the host installs", () => {
    // A document of its own: no other host or guard has touched its window.
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const frameDocument = frame.contentDocument as Document;
    const frameWindow = frameDocument.defaultView as Window & typeof globalThis;
    frameDocument.body.innerHTML =
      '<div id="group"><button id="one"></button></div><div id="row"></div>';
    const group = frameDocument.getElementById('group') as HTMLElement;
    const one = frameDocument.getElementById('one') as HTMLElement;
    const row = frameDocument.getElementById('row') as HTMLElement;
    const added = vi.spyOn(frameWindow, 'addEventListener');
    const removed = vi.spyOn(frameWindow, 'removeEventListener');
    const count = (spy: typeof added | typeof removed) =>
      spy.mock.calls.filter(call => call[0] === 'click').length;
    // The click listeners on the window now: the guard's goes when the next
    // press disarms it.
    const clickListeners = () => count(added) - count(removed);
    try {
      const send = (type: 'pointerdown' | 'pointerup', time: number) => {
        const event = new frameWindow.PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          composed: true,
          pointerId: 1,
          pointerType: 'mouse',
          clientX: 10,
          clientY: 10,
          button: 0,
          buttons: type === 'pointerdown' ? 1 : 0,
        });
        Object.defineProperty(event, 'timeStamp', {value: time});
        one.dispatchEvent(event);
      };
      const fine = new GestureHost(frameDocument, {
        clock,
        isPrimaryPointerCoarse: () => false,
      });
      const detachGroup = fine.attach(group, new TapGestureRecognizer(), {
        actionGroup: true,
      });
      send('pointerdown', 0);
      send('pointerup', 80);
      // The group claimed the press, so the guard is armed. Its listener is
      // the only one.
      expect(isClickGuardArmed(frameDocument)).toBe(true);
      expect(clickListeners()).toBe(1);
      // A per-event recognizer installs the host mid-press: still no click
      // listener of the press's own.
      send('pointerdown', 1000);
      const detachRow = fine.attach(row, new PanGestureRecognizer(), {
        perEventPointer: true,
      });
      send('pointerup', 1080);
      expect(isClickGuardArmed(frameDocument)).toBe(true);
      expect(clickListeners()).toBe(1);
      detachRow();
      detachGroup();
    } finally {
      added.mockRestore();
      removed.mockRestore();
      frame.remove();
    }
  });

  it('serves only the group: a recognizer that is not a group, on the press path, takes no part', () => {
    const {outer, group, one} = mount(
      '<div id="outer"><div id="group"><button id="one"></button></div></div>',
    );
    const fine = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => false,
    });
    const groupTap = new TapGestureRecognizer();
    const outerTap = new TapGestureRecognizer();
    const outerStates: string[] = [];
    outerTap.addListener(r => outerStates.push(r.state));
    detachers.push(
      fine.attach(group, groupTap, {actionGroup: true}),
      fine.attach(outer, outerTap),
    );
    pointer('pointerdown', one, {
      pointerType: 'mouse',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    pointer('pointerup', one, {pointerType: 'mouse', x: 10, y: 10, time: 80});
    expect(outerStates).toEqual([]);
  });

  it('serves a finger on the group too, and still answers a mouse afterwards', async () => {
    const {group, one} = mount(
      '<div id="group"><button id="one"></button></div>',
    );
    const fine = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => false,
    });
    const tap = new TapGestureRecognizer();
    const states: string[] = [];
    tap.addListener(r => states.push(r.state));
    detachers.push(fine.attach(group, tap, {actionGroup: true}));
    // A finger: its pointer events and, after them, its touch events.
    pointer('pointerdown', one, {
      pointerType: 'touch',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    const finger = {id: 1, x: 10, y: 10};
    touch('touchstart', one, [finger], [finger], 0);
    const moved = {id: 1, x: 11, y: 10};
    pointer('pointermove', one, {
      pointerType: 'touch',
      x: 11,
      y: 10,
      buttons: 1,
      time: 16,
    });
    touch('touchmove', one, [moved], [moved], 16);
    pointer('pointerup', one, {pointerType: 'touch', x: 11, y: 10, time: 60});
    touch('touchend', one, [moved], [], 60);
    expect(states).toEqual(['ended']);
    await Promise.resolve();
    pointer('pointerdown', one, {
      pointerType: 'mouse',
      x: 10,
      y: 10,
      buttons: 1,
      time: 400,
    });
    pointer('pointerup', one, {pointerType: 'mouse', x: 10, y: 10, time: 460});
    expect(states).toEqual(['ended', 'ended']);
  });

  it('removes the group listener on detach, and a coarse pointer keeps the usual page listeners instead', () => {
    const {group} = mount('<div id="group"></div>');
    const groupRemoved = vi.spyOn(group, 'removeEventListener');
    const fine = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => false,
    });
    const detach = fine.attach(group, new TapGestureRecognizer(), {
      actionGroup: true,
    });
    detach();
    expect(groupRemoved).toHaveBeenCalledWith(
      'pointerdown',
      expect.any(Function),
      {capture: true, passive: true},
    );
    const groupAdded = vi.spyOn(group, 'addEventListener');
    const added = vi.spyOn(window, 'addEventListener');
    added.mockClear();
    const coarse = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => true,
    });
    detachers.push(
      coarse.attach(group, new TapGestureRecognizer(), {actionGroup: true}),
    );
    expect(listenerTypes(added)).toContain('pointerdown');
    expect(
      groupAdded.mock.calls.filter(call => call[0] === 'pointerdown'),
    ).toEqual([]);
  });

  it("keeps an element's passive pointerdown while any of its gestures stays attached, whichever goes first, and drops it with the last (family:action-groups; spec:AST-094 FR24)", () => {
    const fine = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => false,
    });
    for (const order of ['group first', 'plain first'] as const) {
      document.body.innerHTML = '<div id="group"></div>';
      const element = document.getElementById('group') as HTMLElement;
      let pointerDowns = 0;
      const add = element.addEventListener.bind(element);
      const remove = element.removeEventListener.bind(element);
      element.addEventListener = ((type: string, ...rest: [never, never?]) => {
        if (type === 'pointerdown') {
          pointerDowns += 1;
        }
        add(type, ...rest);
      }) as typeof element.addEventListener;
      element.removeEventListener = ((
        type: string,
        ...rest: [never, never?]
      ) => {
        if (type === 'pointerdown') {
          pointerDowns -= 1;
        }
        remove(type, ...rest);
      }) as typeof element.removeEventListener;
      const detachGroup = fine.attach(
        element,
        new TapGestureRecognizer({name: 'group'}),
        {actionGroup: true},
      );
      const detachPlain = fine.attach(
        element,
        new TapGestureRecognizer({name: 'plain'}),
        {actionGroup: false},
      );
      expect(pointerDowns).toBe(1);
      const [first, last] =
        order === 'group first'
          ? [detachGroup, detachPlain]
          : [detachPlain, detachGroup];
      // One gesture left: the element is still a group.
      first();
      expect(pointerDowns).toBe(1);
      // The last one gone: nothing stays on it.
      last();
      expect(pointerDowns).toBe(0);
    }
  });
});

describe("inputMode 'pointer-events'", () => {
  /** A clock whose timers the test fires. */
  class TimerClock {
    time = 0;
    private readonly timers = new Map<number, () => void>();
    private next = 1;
    now(): number {
      return this.time;
    }
    setTimeout(callback: () => void): number {
      const id = this.next++;
      this.timers.set(id, callback);
      return id;
    }
    clearTimeout(id: number): void {
      this.timers.delete(id);
    }
    /** Runs every timer, and the ones they set, at `time`. */
    fireAll(time: number): void {
      this.time = time;
      while (this.timers.size > 0) {
        const due = [...this.timers.values()];
        this.timers.clear();
        for (const callback of due) {
          callback();
        }
      }
    }
  }

  it("tracks a finger once, from its pointer events, so a still finger's long press begins", () => {
    const {box} = mount('<div id="box"></div>');
    const timers = new TimerClock();
    const pointerHost = new GestureHost(document, {
      clock: timers,
      inputMode: 'pointer-events',
      isPrimaryPointerCoarse: () => true,
    });
    const press = new LongPressGestureRecognizer();
    const states: string[] = [];
    press.addListener(r => states.push(r.state));
    detachers.push(pointerHost.attach(box, press));
    // A browser with Touch Events sends both for one finger.
    pointer('pointerdown', box, {
      pointerType: 'touch',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    const finger = {id: 7, x: 10, y: 10};
    touch('touchstart', box, [finger], [finger], 0);
    expect(press.numberOfTouches).toBe(1);
    timers.fireAll(800);
    expect(states).toContain('began');
    pointer('pointerup', box, {pointerType: 'touch', x: 10, y: 10, time: 820});
    touch('touchend', box, [finger], [], 820);
    expect(states).toContain('ended');
  });

  it("cancels a claimed finger's touchmove, matching its touches to its pointer", () => {
    const {box} = mount('<div id="box"></div>');
    const pointerHost = new GestureHost(document, {
      clock,
      inputMode: 'pointer-events',
      isPrimaryPointerCoarse: () => true,
    });
    const pan = new PanGestureRecognizer({direction: 'horizontal'});
    detachers.push(pointerHost.attach(box, pan));
    pointer('pointerdown', box, {
      pointerType: 'touch',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    const finger = {id: 7, x: 10, y: 10};
    touch('touchstart', box, [finger], [finger], 0);
    // Before the pan claims, the browser keeps the move.
    const early = {...finger, x: 14};
    pointer('pointermove', box, {
      pointerType: 'touch',
      x: 14,
      y: 10,
      buttons: 1,
      time: 8,
    });
    expect(touch('touchmove', box, [early], [early], 8).defaultPrevented).toBe(
      false,
    );
    // Past its hysteresis the pan owns the finger: its touchmoves are cancelled.
    const claimed = {...finger, x: 40};
    pointer('pointermove', box, {
      pointerType: 'touch',
      x: 40,
      y: 10,
      buttons: 1,
      time: 32,
    });
    expect(pan.state).toBe('began');
    expect(
      touch('touchmove', box, [claimed], [claimed], 32).defaultPrevented,
    ).toBe(true);
  });

  it("cancels a claimed finger's touchmove over content inside an open shadow root, matching its touches to its pointer along the flat tree (spec:AST-094 FR19)", () => {
    const {outer} = mount('<div id="outer"></div>');
    const shadow = outer.attachShadow({mode: 'open'});
    shadow.innerHTML = '<div id="row">x</div>';
    const row = shadow.getElementById('row') as HTMLElement;
    const pointerHost = new GestureHost(document, {
      clock,
      inputMode: 'pointer-events',
      isPrimaryPointerCoarse: () => true,
    });
    const pan = new PanGestureRecognizer({direction: 'horizontal'});
    detachers.push(pointerHost.attach(outer, pan));
    // The finger lands on the inner node; the claiming host's listener sees
    // its touches retargeted to the shadow host.
    pointer('pointerdown', row, {
      pointerType: 'touch',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    const finger = {id: 7, x: 10, y: 10, target: outer};
    touch('touchstart', row, [finger], [finger], 0);
    pointer('pointermove', row, {
      pointerType: 'touch',
      x: 40,
      y: 10,
      buttons: 1,
      time: 32,
    });
    expect(pan.state).toBe('began');
    const claimed = {...finger, x: 40};
    expect(
      touch('touchmove', row, [claimed], [claimed], 32).defaultPrevented,
    ).toBe(true);
  });
});

describe('gestures attach for every pointer (spec:AST-094 FR43, FR19, FR24)', () => {
  const gestureListeners = (spy: ReturnType<typeof vi.spyOn>) =>
    (spy.mock.calls as unknown[][])
      .map(call => call[0] as string)
      .filter(t => /^(touch|pointer|click|blur|scroll|contextmenu)/.test(t));

  function fineHost(): GestureHost {
    return new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => false,
    });
  }

  function mouse(type: string, target: EventTarget, x: number, time: number) {
    return pointer(type, target, {
      pointerType: 'mouse',
      x,
      y: 10,
      buttons: type === 'pointerup' ? 0 : 1,
      time,
    });
  }

  it('keeps one passive pointerdown listener on each element that uses a gesture while idle, and no page listener', () => {
    const {box, row} = mount('<div id="box"></div><div id="row"></div>');
    const added = vi.spyOn(document, 'addEventListener');
    const viewAdded = vi.spyOn(window, 'addEventListener');
    const boxAdded = vi.spyOn(box, 'addEventListener');
    const rowAdded = vi.spyOn(row, 'addEventListener');
    // A spy an earlier case left keeps its calls.
    for (const spy of [added, viewAdded, boxAdded, rowAdded]) {
      spy.mockClear();
    }
    const fine = fineHost();
    detachers.push(
      fine.attach(box, new PanGestureRecognizer({direction: 'horizontal'})),
      fine.attachConsumer(row, new RecordingConsumer()),
    );
    expect(gestureListeners(added)).toEqual([]);
    expect(gestureListeners(viewAdded)).toEqual([]);
    // The pan's blocking touchmove for a finger's claim counts outside the
    // one-listener budget (FR24, FR19).
    expect(gestureListeners(boxAdded).sort()).toEqual([
      'pointerdown',
      'touchmove',
    ]);
    expect(gestureListeners(rowAdded)).toEqual(['pointerdown']);
  });

  it('pans with a mouse, its page listeners lasting only the press', async () => {
    const {box} = mount('<div id="box"></div>');
    const added = vi.spyOn(window, 'addEventListener');
    const removed = vi.spyOn(window, 'removeEventListener');
    const fine = fineHost();
    const pan = new PanGestureRecognizer({direction: 'horizontal'});
    const states: string[] = [];
    pan.addListener(r => states.push(r.state));
    detachers.push(fine.attach(box, pan));
    added.mockClear();
    mouse('pointerdown', box, 10, 0);
    expect(gestureListeners(added)).toEqual(
      expect.arrayContaining(['pointermove', 'pointerup']),
    );
    mouse('pointermove', box, 25, 16);
    mouse('pointermove', box, 40, 32);
    mouse('pointerup', box, 40, 48);
    expect(states[0]).toBe('began');
    expect(states.at(-1)).toBe('ended');
    removed.mockClear();
    await Promise.resolve();
    expect(gestureListeners(removed)).toEqual(
      expect.arrayContaining(['pointermove', 'pointerup']),
    );
  });

  it('pans with a pen', () => {
    const {box} = mount('<div id="box"></div>');
    const fine = fineHost();
    const pan = new PanGestureRecognizer({direction: 'horizontal'});
    const states: string[] = [];
    pan.addListener(r => states.push(r.state));
    detachers.push(fine.attach(box, pan));
    for (const [type, x, time] of [
      ['pointerdown', 10, 0],
      ['pointermove', 25, 16],
      ['pointermove', 40, 32],
      ['pointerup', 40, 48],
    ] as const) {
      pointer(type, box, {
        pointerType: 'pen',
        x,
        y: 10,
        buttons: type === 'pointerup' ? 0 : 1,
        time,
      });
    }
    expect(states[0]).toBe('began');
    expect(states.at(-1)).toBe('ended');
  });

  it('gives a press consumer a mouse press, with no feedback-only mode (DEC-21)', () => {
    const {row} = mount('<div id="row"></div>');
    const fine = fineHost();
    const consumer = new RecordingConsumer();
    detachers.push(fine.attachConsumer(row, consumer));
    mouse('pointerdown', row, 10, 0);
    mouse('pointerup', row, 10, 80);
    expect(consumer.events.map(event => event.split(':')[0])).toEqual([
      'began',
      'ended',
    ]);
  });

  it('starts nothing for a secondary button', () => {
    const {box} = mount('<div id="box"></div>');
    const viewAdded = vi.spyOn(window, 'addEventListener');
    const fine = fineHost();
    const pan = new PanGestureRecognizer({direction: 'horizontal'});
    const states: string[] = [];
    pan.addListener(r => states.push(r.state));
    detachers.push(fine.attach(box, pan));
    viewAdded.mockClear();
    const down = new PointerEvent('pointerdown', {
      bubbles: true,
      cancelable: true,
      composed: true,
      pointerId: 1,
      pointerType: 'mouse',
      clientX: 10,
      clientY: 10,
      button: 2,
      buttons: 2,
    });
    box.dispatchEvent(down);
    mouse('pointermove', box, 40, 32);
    expect(gestureListeners(viewAdded)).toEqual([]);
    expect(states).toEqual([]);
  });

  it("writes a pan's touch-action under a fine pointer too, for a touchscreen laptop's finger (FR18)", () => {
    const {box} = mount('<div id="box"></div>');
    const fine = fineHost();
    detachers.push(
      fine.attach(box, new PanGestureRecognizer({direction: 'horizontal'})),
    );
    expect(box.getAttribute('data-astryx-touch-action')).toBe(
      'pan-y pinch-zoom',
    );
  });

  it("keeps a claiming recognizer's blocking touchmove listener on its element under a fine pointer, outside FR24's one-listener budget, so a touchscreen laptop's finger claims as on a phone (FR19)", () => {
    const {box, tapper} = mount('<div id="box"></div><div id="tapper"></div>');
    const boxAdded = vi.spyOn(box, 'addEventListener');
    const tapperAdded = vi.spyOn(tapper, 'addEventListener');
    for (const spy of [boxAdded, tapperAdded]) {
      spy.mockClear();
    }
    const fine = fineHost();
    detachers.push(
      fine.attach(box, new PanGestureRecognizer({direction: 'horizontal'})),
      fine.attach(tapper, new TapGestureRecognizer()),
    );
    expect(
      (boxAdded.mock.calls as unknown[][]).filter(
        call => call[0] === 'touchmove',
      ),
    ).toEqual([['touchmove', expect.any(Function), {passive: false}]]);
    // A tap claims only at its lift: still only its one listener.
    expect(gestureListeners(tapperAdded)).toEqual(['pointerdown']);
  });

  it('claims a finger for a one-way pan under a fine pointer through its blocking touchmove, as the pan leaves the browser every direction (FR24, FR19)', () => {
    const {box} = mount('<div id="box"></div>');
    const boxAdded = vi.spyOn(box, 'addEventListener');
    boxAdded.mockClear();
    const fine = fineHost();
    // A one-way pan (a toast's swipe) leaves all four directions native, so
    // no touch-action stops the browser's pan: only cancelling moves does,
    // through a listener the element carries before the finger lands (the
    // browser decides at touchstart whether a move can be cancelled).
    const swipe = new PanGestureRecognizer({name: 'swipe', direction: 'right'});
    detachers.push(fine.attach(box, swipe));
    expect(box.getAttribute('data-astryx-touch-action')).toBeNull();
    expect(
      (boxAdded.mock.calls as unknown[][]).filter(
        call => call[0] === 'touchmove',
      ),
    ).toEqual([['touchmove', expect.any(Function), {passive: false}]]);
    const finger = {id: 3, x: 5, y: 5};
    pointer('pointerdown', box, {
      id: 9,
      pointerType: 'touch',
      x: 5,
      y: 5,
      buttons: 1,
      time: 0,
    });
    touch('touchstart', box, [finger], [finger], 0);
    let last: Event | null = null;
    for (const [x, time] of [
      [20, 16],
      [40, 32],
      [60, 48],
    ] as const) {
      pointer('pointermove', box, {
        id: 9,
        pointerType: 'touch',
        x,
        y: 5,
        buttons: 1,
        time,
      });
      const moved = {id: 3, x, y: 5};
      last = touch('touchmove', box, [moved], [moved], time);
    }
    expect(['began', 'changed']).toContain(swipe.state);
    expect(last?.defaultPrevented).toBe(true);
  });

  it("starts no press for a right click or a ctrl-click on macOS, that platform's context click, and starts one for a ctrl-click elsewhere (FR43)", () => {
    const {row} = mount('<div id="row"></div>');
    const fine = fineHost();
    const consumer = new RecordingConsumer();
    detachers.push(fine.attachConsumer(row, consumer));
    const platform = vi.spyOn(navigator, 'platform', 'get');
    platform.mockReturnValue('MacIntel');
    pointer('pointerdown', row, {
      pointerType: 'mouse',
      x: 5,
      y: 5,
      button: 2,
      buttons: 2,
      time: 0,
    });
    pointer('pointerup', row, {
      pointerType: 'mouse',
      x: 5,
      y: 5,
      button: 2,
      time: 80,
    });
    pointer('pointerdown', row, {
      pointerType: 'mouse',
      x: 5,
      y: 5,
      buttons: 1,
      ctrlKey: true,
      time: 500,
    });
    pointer('pointerup', row, {
      pointerType: 'mouse',
      x: 5,
      y: 5,
      ctrlKey: true,
      time: 580,
    });
    expect(consumer.events).toEqual([]);
    platform.mockReturnValue('Win32');
    pointer('pointerdown', row, {
      pointerType: 'mouse',
      x: 5,
      y: 5,
      buttons: 1,
      ctrlKey: true,
      time: 1000,
    });
    pointer('pointerup', row, {
      pointerType: 'mouse',
      x: 5,
      y: 5,
      ctrlKey: true,
      time: 1080,
    });
    expect(consumer.events.length).toBeGreaterThan(0);
  });

  it("starts no press for a pen's barrel button, as the README says, under a fine or a coarse pointer (FR43)", () => {
    for (const target of [fineHost(), host]) {
      document.body.innerHTML = '';
      const {row} = mount('<div id="row"></div>');
      const consumer = new RecordingConsumer();
      detachers.push(target.attachConsumer(row, consumer));
      pointer('pointerdown', row, {
        pointerType: 'pen',
        x: 5,
        y: 5,
        button: 2,
        buttons: 2,
        time: 0,
      });
      pointer('pointerup', row, {
        pointerType: 'pen',
        x: 5,
        y: 5,
        button: 2,
        time: 80,
      });
      expect(consumer.events).toEqual([]);
    }
  });

  it("ends a fine-pointer finger's press on an action group at its lift, and the group's next press begins and ends as well (FR43, FR19)", () => {
    vi.useFakeTimers();
    try {
      const {group, a} = mount(
        '<div id="group"><button id="a">A</button><button id="b">B</button></div>',
      );
      const laptop = new GestureHost(document, {
        isPrimaryPointerCoarse: () => false,
      });
      // The action-group adapter's recognizer: a long press with no minimum
      // duration and no movement limit, attached as an action group.
      const press = new LongPressGestureRecognizer({
        minimumPressDuration: 0,
        allowableMovement: Number.POSITIVE_INFINITY,
      });
      const states: string[] = [];
      press.addTransitionListener((_recognizer, _from, to) => states.push(to));
      detachers.push(laptop.attach(group, press, {actionGroup: true}));
      // Chromium on a touchscreen laptop: pointerdown, then touchstart; at
      // the lift, pointerup, then touchend.
      const fingerPress = (
        pointerId: number,
        touchId: number,
        time: number,
      ) => {
        const finger = {id: touchId, x: 10, y: 10};
        pointer('pointerdown', a, {
          id: pointerId,
          pointerType: 'touch',
          x: 10,
          y: 10,
          buttons: 1,
          time,
        });
        touch('touchstart', a, [finger], [finger], time);
        vi.advanceTimersByTime(20);
        pointer('pointerup', a, {
          id: pointerId,
          pointerType: 'touch',
          x: 10,
          y: 10,
          time: time + 50,
        });
        touch('touchend', a, [finger], [], time + 50);
        vi.advanceTimersByTime(20);
      };
      fingerPress(31, 0, 0);
      const first = states.splice(0);
      fingerPress(32, 1, 1000);
      expect(first).toEqual(expect.arrayContaining(['began', 'ended']));
      expect(states).toEqual(expect.arrayContaining(['began', 'ended']));
      expect(press.state).toBe('possible');
    } finally {
      vi.useRealTimers();
    }
  });

  it('takes perEventPointer as it takes any attach, and warns for nothing', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    detachers.push(() => warn.mockRestore());
    const {box, row} = mount('<div id="box"></div><div id="row"></div>');
    const boxAdded = vi.spyOn(box, 'addEventListener');
    const rowAdded = vi.spyOn(row, 'addEventListener');
    const fine = fineHost();
    detachers.push(
      fine.attach(box, new PanGestureRecognizer({direction: 'horizontal'}), {
        perEventPointer: true,
      }),
      fine.attach(row, new PanGestureRecognizer({direction: 'horizontal'})),
    );
    expect(gestureListeners(boxAdded)).toEqual(gestureListeners(rowAdded));
    expect(warn).not.toHaveBeenCalled();
  });

  it("cancels a claimed finger's touchend, a recognized tap's too, and leaves an unclaimed one's alone (spec:AST-094 FR21)", () => {
    const {box, other, tapper} = mount(
      '<div id="box"></div><div id="other"></div><div id="tapper"></div>',
    );
    const pointerHost = new GestureHost(document, {
      clock,
      inputMode: 'pointer-events',
      isPrimaryPointerCoarse: () => true,
    });
    const pan = new PanGestureRecognizer({direction: 'horizontal'});
    detachers.push(
      pointerHost.attach(box, pan),
      // A hold a short tap never reaches: the touch is tracked, unclaimed.
      pointerHost.attach(other, new LongPressGestureRecognizer()),
      pointerHost.attach(tapper, new TapGestureRecognizer()),
    );
    // A pan that claims, then lifts: its touchend is cancelled (FR21).
    pointer('pointerdown', box, {
      pointerType: 'touch',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    const finger = {id: 7, x: 10, y: 10};
    touch('touchstart', box, [finger], [finger], 0);
    pointer('pointermove', box, {
      pointerType: 'touch',
      x: 40,
      y: 10,
      buttons: 1,
      time: 32,
    });
    expect(pan.state).toBe('began');
    pointer('pointerup', box, {pointerType: 'touch', x: 40, y: 10, time: 48});
    const lifted = {...finger, x: 40};
    expect(touch('touchend', box, [lifted], [], 48).defaultPrevented).toBe(
      true,
    );
    // A tap nobody claims keeps its touchend.
    pointer('pointerdown', other, {
      id: 2,
      pointerType: 'touch',
      x: 10,
      y: 80,
      buttons: 1,
      time: 400,
    });
    const second = {id: 8, x: 10, y: 80};
    touch('touchstart', other, [second], [second], 400);
    pointer('pointerup', other, {
      id: 2,
      pointerType: 'touch',
      x: 10,
      y: 80,
      time: 460,
    });
    expect(touch('touchend', other, [second], [], 460).defaultPrevented).toBe(
      false,
    );
    // A tap recognizer replaces the click, as under Touch Events: its lift's
    // touchend is cancelled, so no compatibility mouse event follows.
    pointer('pointerdown', tapper, {
      id: 3,
      pointerType: 'touch',
      x: 10,
      y: 160,
      buttons: 1,
      time: 800,
    });
    const third = {id: 9, x: 10, y: 160};
    touch('touchstart', tapper, [third], [third], 800);
    pointer('pointerup', tapper, {
      id: 3,
      pointerType: 'touch',
      x: 10,
      y: 160,
      time: 860,
    });
    expect(touch('touchend', tapper, [third], [], 860).defaultPrevented).toBe(
      true,
    );
  });

  it("cancels a claimed finger's touchend under a fine primary pointer too, after the microtask that follows its pointerup has taken the armed press's listeners: a touchscreen laptop whose fingers come from pointer events (spec:AST-094 FR21, FR24, FR43)", async () => {
    const {box} = mount('<div id="box"></div>');
    const pointerHost = new GestureHost(document, {
      clock,
      inputMode: 'pointer-events',
      isPrimaryPointerCoarse: () => false,
    });
    const pan = new PanGestureRecognizer({direction: 'horizontal'});
    detachers.push(pointerHost.attach(box, pan));
    pointer('pointerdown', box, {
      pointerType: 'touch',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    const finger = {id: 7, x: 10, y: 10};
    touch('touchstart', box, [finger], [finger], 0);
    pointer('pointermove', box, {
      pointerType: 'touch',
      x: 40,
      y: 10,
      buttons: 1,
      time: 32,
    });
    expect(pan.state).toBe('began');
    pointer('pointerup', box, {pointerType: 'touch', x: 40, y: 10, time: 48});
    // iOS and WebKit send the touchend in the pointerup's own task, after its
    // microtasks. The armed press's page listeners go in that microtask
    // (FR24); the lift's note stays.
    await Promise.resolve();
    expect((pointerHost as unknown as {isInstalled: boolean}).isInstalled).toBe(
      false,
    );
    const lifted = {...finger, x: 40};
    expect(touch('touchend', box, [lifted], [], 48).defaultPrevented).toBe(
      true,
    );
  });

  it('lets a mouse press go once the tap that waited on a double tap is decided, under a fine primary pointer: its page listeners go then (spec:AST-094 FR24)', async () => {
    const timers: (() => void)[] = [];
    const timerClock = {
      now: () => clock.time,
      setTimeout: (run: () => void) => timers.push(run),
      clearTimeout: () => {},
    };
    const {box} = mount('<div id="box"></div>');
    const fine = new GestureHost(document, {
      clock: timerClock,
      isPrimaryPointerCoarse: () => false,
    });
    const double = new TapGestureRecognizer({
      name: 'double',
      numberOfTapsRequired: 2,
    });
    const single = new TapGestureRecognizer({name: 'single'}).requireToFail(
      double,
    );
    const states: string[] = [];
    single.addTransitionListener((_r, _from, to) => states.push(to));
    detachers.push(fine.attach(box, double), fine.attach(box, single));
    const isInstalled = () =>
      (fine as unknown as {isInstalled: boolean}).isInstalled;
    pointer('pointerdown', box, {
      pointerType: 'mouse',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    pointer('pointerup', box, {pointerType: 'mouse', x: 10, y: 10, time: 40});
    await Promise.resolve();
    // The single tap waits on the double tap: the press is not over yet.
    expect(isInstalled()).toBe(true);
    clock.time = 2000;
    while (timers.length > 0) {
      timers.shift()?.();
    }
    expect(states).toContain('ended');
    await Promise.resolve();
    expect(isInstalled()).toBe(false);
  });

  it('keeps no touchend listener under a fine primary pointer where the browser sends no Touch Events: no touchend ever comes (spec:AST-094 FR24)', () => {
    let owner: object | null = window;
    while (
      owner != null &&
      !Object.prototype.hasOwnProperty.call(owner, 'ontouchstart')
    ) {
      owner = Object.getPrototypeOf(owner) as object | null;
    }
    if (owner == null) {
      throw new Error('no ontouchstart to take away');
    }
    const descriptor = Object.getOwnPropertyDescriptor(owner, 'ontouchstart');
    Reflect.deleteProperty(owner, 'ontouchstart');
    try {
      expect('ontouchstart' in window).toBe(false);
      const {box} = mount('<div id="box"></div>');
      const added = vi.spyOn(box, 'addEventListener');
      const fine = new GestureHost(document, {
        clock,
        isPrimaryPointerCoarse: () => false,
      });
      detachers.push(
        fine.attach(box, new PanGestureRecognizer({direction: 'horizontal'})),
      );
      expect(added.mock.calls.map(call => call[0])).not.toContain('touchend');
    } finally {
      if (descriptor != null) {
        Object.defineProperty(owner, 'ontouchstart', descriptor);
      }
    }
  });

  it("cancels a claimed finger's touchend inside an open shadow root below the element, comparing the place its pointer landed with its touch's (spec:AST-094 FR21)", () => {
    const {outer} = mount('<div id="outer"></div>');
    const shadow = outer.attachShadow({mode: 'open'});
    shadow.innerHTML = '<div id="row">x</div>';
    const row = shadow.getElementById('row') as HTMLElement;
    const pointerHost = new GestureHost(document, {
      clock,
      inputMode: 'pointer-events',
      isPrimaryPointerCoarse: () => true,
    });
    const pan = new PanGestureRecognizer({direction: 'horizontal'});
    detachers.push(pointerHost.attach(outer, pan));
    pointer('pointerdown', row, {
      pointerType: 'touch',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    // The element's own listener sees the finger's touch retargeted to the
    // shadow host; its pointer landed on the inner node.
    const finger = {id: 7, x: 10, y: 10, target: outer};
    touch('touchstart', row, [finger], [finger], 0);
    pointer('pointermove', row, {
      pointerType: 'touch',
      x: 40,
      y: 10,
      buttons: 1,
      time: 32,
    });
    expect(pan.state).toBe('began');
    pointer('pointerup', row, {pointerType: 'touch', x: 40, y: 10, time: 48});
    const lifted = {...finger, x: 40};
    expect(touch('touchend', row, [lifted], [], 48).defaultPrevented).toBe(
      true,
    );
  });

  it('forgets a claimed lift whose touchend never came: a later tap at that place keeps its touchend (spec:AST-094 FR21)', () => {
    const {box} = mount('<div id="box"></div>');
    const pointerHost = new GestureHost(document, {
      clock,
      inputMode: 'pointer-events',
      isPrimaryPointerCoarse: () => true,
    });
    const pan = new PanGestureRecognizer({direction: 'horizontal'});
    detachers.push(pointerHost.attach(box, pan));
    pointer('pointerdown', box, {
      pointerType: 'touch',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    pointer('pointermove', box, {
      pointerType: 'touch',
      x: 40,
      y: 10,
      buttons: 1,
      time: 32,
    });
    expect(pan.state).toBe('began');
    // The claimed finger lifts, and no touchend follows (a browser that
    // sends pointer events alone for it).
    pointer('pointerup', box, {pointerType: 'touch', x: 40, y: 10, time: 48});
    // Two seconds later, an unclaimed tap at the same place.
    pointer('pointerdown', box, {
      id: 2,
      pointerType: 'touch',
      x: 40,
      y: 10,
      buttons: 1,
      time: 2048,
    });
    const tap = {id: 9, x: 40, y: 10};
    touch('touchstart', box, [tap], [tap], 2048);
    pointer('pointerup', box, {
      id: 2,
      pointerType: 'touch',
      x: 40,
      y: 10,
      time: 2100,
    });
    expect(touch('touchend', box, [tap], [], 2100).defaultPrevented).toBe(
      false,
    );
  });

  /** The claimed lifts a host holds, each with the node its finger lifted on. */
  const claimedLiftsOf = (host: GestureHost) =>
    (host as unknown as {claimedLifts: ReadonlyArray<unknown>}).claimedLifts;

  /** A horizontal pan claims a finger from its pointer events, then it lifts. */
  const claimAndLift = (
    box: HTMLElement,
    id: number,
    y: number,
    time: number,
  ) => {
    pointer('pointerdown', box, {
      id,
      pointerType: 'touch',
      x: 10,
      y,
      buttons: 1,
      time,
    });
    pointer('pointermove', box, {
      id,
      pointerType: 'touch',
      x: 40,
      y,
      buttons: 1,
      time: time + 4,
    });
    pointer('pointerup', box, {
      id,
      pointerType: 'touch',
      x: 40,
      y,
      time: time + 8,
    });
  };

  it('keeps at most 8 claimed lifts waiting for their touchend, dropping the oldest first (spec:AST-094 FR24)', () => {
    const {box} = mount('<div id="box"></div>');
    const pointerHost = new GestureHost(document, {
      clock,
      inputMode: 'pointer-events',
      isPrimaryPointerCoarse: () => true,
    });
    detachers.push(
      pointerHost.attach(
        box,
        new PanGestureRecognizer({direction: 'horizontal'}),
      ),
    );
    // Nine claimed lifts at nine places within 90 ms, no touchend after any.
    for (let i = 0; i < 9; i++) {
      claimAndLift(box, i + 1, 10 + i * 10, i * 10);
    }
    expect(claimedLiftsOf(pointerHost)).toHaveLength(8);
    // The oldest went: its late touchend is the page's; the newest still waits.
    const first = {id: 1, x: 40, y: 10};
    expect(touch('touchend', box, [first], [], 100).defaultPrevented).toBe(
      false,
    );
    const last = {id: 9, x: 40, y: 90};
    expect(touch('touchend', box, [last], [], 100).defaultPrevented).toBe(true);
  });

  it('holds no claimed lift once its time passes with no touchend, and none where no touchend can come (spec:AST-094 FR24)', () => {
    const timers: (() => void)[] = [];
    const timerClock = {
      now: () => clock.time,
      setTimeout: (run: () => void) => timers.push(run),
      clearTimeout: () => {},
    };
    const {box} = mount('<div id="box"></div>');
    const pointerHost = new GestureHost(document, {
      clock: timerClock,
      inputMode: 'pointer-events',
      isPrimaryPointerCoarse: () => true,
    });
    detachers.push(
      pointerHost.attach(
        box,
        new PanGestureRecognizer({direction: 'horizontal'}),
      ),
    );
    claimAndLift(box, 1, 10, 0);
    expect(claimedLiftsOf(pointerHost)).toHaveLength(1);
    // No touchend comes: once its time has passed, nothing holds the node.
    clock.time = 600;
    for (const run of timers.splice(0)) {
      run();
    }
    expect(claimedLiftsOf(pointerHost)).toEqual([]);

    // Where no touchend can come at all (a fine primary pointer, no Touch
    // Events), a claimed lift is never held.
    let owner: object | null = window;
    while (
      owner != null &&
      !Object.prototype.hasOwnProperty.call(owner, 'ontouchstart')
    ) {
      owner = Object.getPrototypeOf(owner) as object | null;
    }
    if (owner == null) {
      throw new Error('no ontouchstart to take away');
    }
    const descriptor = Object.getOwnPropertyDescriptor(owner, 'ontouchstart');
    Reflect.deleteProperty(owner, 'ontouchstart');
    try {
      const {other} = mount('<div id="other"></div>');
      const fine = new GestureHost(document, {
        clock,
        isPrimaryPointerCoarse: () => false,
      });
      detachers.push(
        fine.attach(other, new PanGestureRecognizer({direction: 'horizontal'})),
      );
      for (let i = 0; i < 3; i++) {
        claimAndLift(other, 20 + i, 10 + i * 10, 1000 + i * 10);
      }
      expect(claimedLiftsOf(fine)).toEqual([]);
    } finally {
      if (descriptor != null) {
        Object.defineProperty(owner, 'ontouchstart', descriptor);
      }
    }
  });
});

describe('Touch Events from a browser that exposes no ontouchstart', () => {
  it('takes a finger once, from its pointer events, so a one-finger long press recognizes (touch emulation turned on after load)', () => {
    // Chromium fixes `ontouchstart` when the page is created; turning touch
    // emulation on later sends Touch Events without it.
    let owner: object | null = window;
    let descriptor: PropertyDescriptor | undefined;
    while (owner != null) {
      descriptor = Object.getOwnPropertyDescriptor(owner, 'ontouchstart');
      if (descriptor != null) {
        break;
      }
      owner = Object.getPrototypeOf(owner) as object | null;
    }
    if (owner != null && descriptor != null) {
      const from = owner;
      const saved = descriptor;
      delete (from as {ontouchstart?: unknown}).ontouchstart;
      detachers.push(() => Object.defineProperty(from, 'ontouchstart', saved));
    }
    expect('ontouchstart' in window).toBe(false);
    const {box} = mount('<div id="box"></div>');
    const press = new LongPressGestureRecognizer({name: 'press'});
    detachers.push(host.attach(box, press));
    const finger = {id: 1, x: 10, y: 10};
    pointer('pointerdown', box, {
      id: 7,
      pointerType: 'touch',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    touch('touchstart', box, [finger], [finger], 0);
    host.arena.advanceTime(600);
    expect(press.state).toBe('began');
  });

  it('fails an unclaimed one-finger pan when a second finger lands there too, so the two fingers stay the page’s pinch (spec:AST-094 FR10)', () => {
    let owner: object | null = window;
    let descriptor: PropertyDescriptor | undefined;
    while (owner != null) {
      descriptor = Object.getOwnPropertyDescriptor(owner, 'ontouchstart');
      if (descriptor != null) {
        break;
      }
      owner = Object.getPrototypeOf(owner) as object | null;
    }
    if (owner != null && descriptor != null) {
      const from = owner;
      const saved = descriptor;
      delete (from as {ontouchstart?: unknown}).ontouchstart;
      detachers.push(() => Object.defineProperty(from, 'ontouchstart', saved));
    }
    expect('ontouchstart' in window).toBe(false);
    const {box, page} = mount('<div id="box"></div><div id="page"></div>');
    const pan = new PanGestureRecognizer({
      direction: 'horizontal',
      maximumNumberOfTouches: 1,
    });
    const states: string[] = [];
    pan.addTransitionListener((_recognizer, _from, to) => states.push(to));
    detachers.push(host.attach(box, pan));
    pointer('pointerdown', box, {
      id: 7,
      pointerType: 'touch',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    // A second finger lands elsewhere before the first has moved: a pinch.
    pointer('pointerdown', page, {
      id: 8,
      pointerType: 'touch',
      isPrimary: false,
      x: 200,
      y: 10,
      buttons: 1,
      time: 16,
    });
    for (const [x, time] of [
      [30, 32],
      [60, 48],
    ] as const) {
      pointer('pointermove', box, {
        id: 7,
        pointerType: 'touch',
        x,
        y: 10,
        buttons: 1,
        time,
      });
    }
    expect(states).not.toContain('began');
  });

  it('fails an unclaimed one-finger pan that a second finger lands on while the first rests on plain page: the second finger is not the primary one (spec:AST-094 FR10)', () => {
    let owner: object | null = window;
    let descriptor: PropertyDescriptor | undefined;
    while (owner != null) {
      descriptor = Object.getOwnPropertyDescriptor(owner, 'ontouchstart');
      if (descriptor != null) {
        break;
      }
      owner = Object.getPrototypeOf(owner) as object | null;
    }
    if (owner != null && descriptor != null) {
      const from = owner;
      const saved = descriptor;
      delete (from as {ontouchstart?: unknown}).ontouchstart;
      detachers.push(() => Object.defineProperty(from, 'ontouchstart', saved));
    }
    expect('ontouchstart' in window).toBe(false);
    const {box, page} = mount('<div id="box"></div><div id="page"></div>');
    const pan = new PanGestureRecognizer({
      direction: 'horizontal',
      maximumNumberOfTouches: 1,
    });
    const states: string[] = [];
    pan.addTransitionListener((_recognizer, _from, to) => states.push(to));
    detachers.push(host.attach(box, pan));
    // The first finger rests on plain page, where nothing takes part.
    pointer('pointerdown', page, {
      id: 7,
      pointerType: 'touch',
      x: 200,
      y: 10,
      buttons: 1,
      time: 0,
    });
    // The second lands on the pan: a pinch.
    pointer('pointerdown', box, {
      id: 8,
      pointerType: 'touch',
      isPrimary: false,
      x: 10,
      y: 10,
      buttons: 1,
      time: 16,
    });
    for (const [x, time] of [
      [30, 32],
      [60, 48],
    ] as const) {
      pointer('pointermove', box, {
        id: 8,
        pointerType: 'touch',
        isPrimary: false,
        x,
        y: 10,
        buttons: 1,
        time,
      });
    }
    expect(states).not.toContain('began');
  });

  it('fails an unclaimed one-finger pan under a fine primary pointer when the finger on it is not the primary one: the first finger rests where the host does not listen (spec:AST-094 FR10)', () => {
    const {box, page} = mount('<div id="box"></div><div id="page"></div>');
    const subject = new GestureHost(document, {
      clock,
      inputMode: 'pointer-events',
      isPrimaryPointerCoarse: () => false,
    });
    const pan = new PanGestureRecognizer({
      direction: 'horizontal',
      maximumNumberOfTouches: 1,
    });
    const states: string[] = [];
    pan.addTransitionListener((_recognizer, _from, to) => states.push(to));
    detachers.push(subject.attach(box, pan));
    // The first finger rests on plain page, where no listener hears it.
    pointer('pointerdown', page, {
      id: 7,
      pointerType: 'touch',
      x: 200,
      y: 10,
      buttons: 1,
      time: 0,
    });
    // The second lands on the pan: a pinch.
    pointer('pointerdown', box, {
      id: 8,
      pointerType: 'touch',
      isPrimary: false,
      x: 10,
      y: 10,
      buttons: 1,
      time: 16,
    });
    for (const [x, time] of [
      [30, 32],
      [60, 48],
    ] as const) {
      pointer('pointermove', box, {
        id: 8,
        pointerType: 'touch',
        isPrimary: false,
        x,
        y: 10,
        buttons: 1,
        time,
      });
    }
    expect(states).not.toContain('began');
  });

  it("leaves a second finger its own one-finger pan while the first finger's drag is claimed: two fingers make a pinch only when no drag is claimed (spec:AST-094 FR10)", () => {
    const {first, second} = mount(
      '<div id="first"></div><div id="second"></div>',
    );
    const one = new PanGestureRecognizer({
      direction: 'horizontal',
      maximumNumberOfTouches: 1,
    });
    const two = new PanGestureRecognizer({
      direction: 'horizontal',
      maximumNumberOfTouches: 1,
    });
    const states: string[] = [];
    two.addTransitionListener((_recognizer, _from, to) => states.push(to));
    detachers.push(host.attach(first, one), host.attach(second, two));
    const a = {id: 1, x: 10, y: 10, target: first};
    touch('touchstart', first, [a], [a], 0);
    const dragged = {id: 1, x: 50, y: 10, target: first};
    touch('touchmove', first, [dragged], [dragged], 16);
    expect(one.state).toBe('began');
    const b = {id: 2, x: 10, y: 100, target: second};
    touch('touchstart', second, [b], [dragged, b], 32);
    const moved = {id: 2, x: 50, y: 100, target: second};
    touch('touchmove', second, [moved], [dragged, moved], 48);
    expect(states).toContain('began');
  });

  it("leaves a second pointer-read finger its own one-finger pan while the first finger's drag is claimed (spec:AST-094 FR10)", () => {
    let owner: object | null = window;
    let descriptor: PropertyDescriptor | undefined;
    while (owner != null) {
      descriptor = Object.getOwnPropertyDescriptor(owner, 'ontouchstart');
      if (descriptor != null) {
        break;
      }
      owner = Object.getPrototypeOf(owner) as object | null;
    }
    if (owner != null && descriptor != null) {
      const from = owner;
      const saved = descriptor;
      delete (from as {ontouchstart?: unknown}).ontouchstart;
      detachers.push(() => Object.defineProperty(from, 'ontouchstart', saved));
    }
    expect('ontouchstart' in window).toBe(false);
    const {first, second} = mount(
      '<div id="first"></div><div id="second"></div>',
    );
    const one = new PanGestureRecognizer({
      direction: 'horizontal',
      maximumNumberOfTouches: 1,
    });
    const two = new PanGestureRecognizer({
      direction: 'horizontal',
      maximumNumberOfTouches: 1,
    });
    const states: string[] = [];
    two.addTransitionListener((_recognizer, _from, to) => states.push(to));
    detachers.push(host.attach(first, one), host.attach(second, two));
    pointer('pointerdown', first, {
      id: 1,
      pointerType: 'touch',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    pointer('pointermove', first, {
      id: 1,
      pointerType: 'touch',
      x: 50,
      y: 10,
      buttons: 1,
      time: 16,
    });
    expect(one.state).toBe('began');
    pointer('pointerdown', second, {
      id: 2,
      pointerType: 'touch',
      isPrimary: false,
      x: 10,
      y: 100,
      buttons: 1,
      time: 32,
    });
    pointer('pointermove', second, {
      id: 2,
      pointerType: 'touch',
      isPrimary: false,
      x: 50,
      y: 100,
      buttons: 1,
      time: 48,
    });
    expect(states).toContain('began');
  });

  it('leaves a second pointer-read finger its own one-finger pan beside a claimed drag when Touch Events still arrive, as after touch emulation turns on (spec:AST-094 FR10)', () => {
    let owner: object | null = window;
    let descriptor: PropertyDescriptor | undefined;
    while (owner != null) {
      descriptor = Object.getOwnPropertyDescriptor(owner, 'ontouchstart');
      if (descriptor != null) {
        break;
      }
      owner = Object.getPrototypeOf(owner) as object | null;
    }
    if (owner != null && descriptor != null) {
      const from = owner;
      const saved = descriptor;
      delete (from as {ontouchstart?: unknown}).ontouchstart;
      detachers.push(() => Object.defineProperty(from, 'ontouchstart', saved));
    }
    expect('ontouchstart' in window).toBe(false);
    const {first, second} = mount(
      '<div id="first"></div><div id="second"></div>',
    );
    const one = new PanGestureRecognizer({
      direction: 'horizontal',
      maximumNumberOfTouches: 1,
    });
    const two = new PanGestureRecognizer({
      direction: 'horizontal',
      maximumNumberOfTouches: 1,
    });
    const states: string[] = [];
    two.addTransitionListener((_recognizer, _from, to) => states.push(to));
    detachers.push(host.attach(first, one), host.attach(second, two));
    pointer('pointerdown', first, {
      id: 1,
      pointerType: 'touch',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    const a = {id: 1, x: 10, y: 10, target: first};
    touch('touchstart', first, [a], [a], 0);
    pointer('pointermove', first, {
      id: 1,
      pointerType: 'touch',
      x: 50,
      y: 10,
      buttons: 1,
      time: 16,
    });
    expect(one.state).toBe('began');
    pointer('pointerdown', second, {
      id: 2,
      pointerType: 'touch',
      isPrimary: false,
      x: 10,
      y: 100,
      buttons: 1,
      time: 32,
    });
    const b = {id: 2, x: 10, y: 100, target: second};
    touch('touchstart', second, [b], [{...a, x: 50}, b], 32);
    pointer('pointermove', second, {
      id: 2,
      pointerType: 'touch',
      isPrimary: false,
      x: 50,
      y: 100,
      buttons: 1,
      time: 48,
    });
    expect(states).toContain('began');
  });

  it("leaves a lone finger its one-finger pan after an earlier finger's lift never reached the page (spec:AST-094 FR10)", () => {
    let owner: object | null = window;
    let descriptor: PropertyDescriptor | undefined;
    while (owner != null) {
      descriptor = Object.getOwnPropertyDescriptor(owner, 'ontouchstart');
      if (descriptor != null) {
        break;
      }
      owner = Object.getPrototypeOf(owner) as object | null;
    }
    if (owner != null && descriptor != null) {
      const from = owner;
      const saved = descriptor;
      delete (from as {ontouchstart?: unknown}).ontouchstart;
      detachers.push(() => Object.defineProperty(from, 'ontouchstart', saved));
    }
    expect('ontouchstart' in window).toBe(false);
    const {box, page} = mount('<div id="box"></div><div id="page"></div>');
    const pan = new PanGestureRecognizer({
      direction: 'horizontal',
      maximumNumberOfTouches: 1,
    });
    const states: string[] = [];
    pan.addTransitionListener((_recognizer, _from, to) => states.push(to));
    detachers.push(host.attach(box, pan));
    // A finger on plain page whose lift the page never hears.
    pointer('pointerdown', page, {
      id: 7,
      pointerType: 'touch',
      x: 200,
      y: 10,
      buttons: 1,
      time: 0,
    });
    // Later, a lone finger on the pan.
    pointer('pointerdown', box, {
      id: 8,
      pointerType: 'touch',
      x: 10,
      y: 10,
      buttons: 1,
      time: 1000,
    });
    for (const [x, time] of [
      [30, 1016],
      [60, 1032],
    ] as const) {
      pointer('pointermove', box, {
        id: 8,
        pointerType: 'touch',
        x,
        y: 10,
        buttons: 1,
        time,
      });
    }
    expect(states).toContain('began');
  });

  it("cancels a claimed pan's touchmove there too: the finger read from its pointer events is the one the move reports", () => {
    let owner: object | null = window;
    let descriptor: PropertyDescriptor | undefined;
    while (owner != null) {
      descriptor = Object.getOwnPropertyDescriptor(owner, 'ontouchstart');
      if (descriptor != null) {
        break;
      }
      owner = Object.getPrototypeOf(owner) as object | null;
    }
    if (owner != null && descriptor != null) {
      const from = owner;
      const saved = descriptor;
      delete (from as {ontouchstart?: unknown}).ontouchstart;
      detachers.push(() => Object.defineProperty(from, 'ontouchstart', saved));
    }
    expect('ontouchstart' in window).toBe(false);
    const {box} = mount('<div id="box"></div>');
    const pan = new PanGestureRecognizer({direction: 'horizontal'});
    detachers.push(host.attach(box, pan));
    const finger = {id: 1, x: 10, y: 10};
    pointer('pointerdown', box, {
      id: 7,
      pointerType: 'touch',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    touch('touchstart', box, [finger], [finger], 0);
    for (const [x, time] of [
      [30, 16],
      [50, 32],
    ] as const) {
      pointer('pointermove', box, {
        id: 7,
        pointerType: 'touch',
        x,
        y: 10,
        buttons: 1,
        time,
      });
    }
    expect(['began', 'changed']).toContain(pan.state);
    const moved = {...finger, x: 50};
    const move = touch('touchmove', box, [moved], [moved], 32);
    expect(move.defaultPrevented).toBe(true);
  });

  it("cancels a claimed finger's touchend there too: the lift of a pan that claimed from the finger's pointer events (spec:AST-094 FR21)", () => {
    let owner: object | null = window;
    let descriptor: PropertyDescriptor | undefined;
    while (owner != null) {
      descriptor = Object.getOwnPropertyDescriptor(owner, 'ontouchstart');
      if (descriptor != null) {
        break;
      }
      owner = Object.getPrototypeOf(owner) as object | null;
    }
    if (owner != null && descriptor != null) {
      const from = owner;
      const saved = descriptor;
      delete (from as {ontouchstart?: unknown}).ontouchstart;
      detachers.push(() => Object.defineProperty(from, 'ontouchstart', saved));
    }
    expect('ontouchstart' in window).toBe(false);
    const {box} = mount('<div id="box"></div>');
    const auto = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => true,
    });
    const pan = new PanGestureRecognizer({direction: 'horizontal'});
    detachers.push(auto.attach(box, pan));
    const finger = {id: 1, x: 10, y: 10};
    pointer('pointerdown', box, {
      id: 7,
      pointerType: 'touch',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    touch('touchstart', box, [finger], [finger], 0);
    pointer('pointermove', box, {
      id: 7,
      pointerType: 'touch',
      x: 40,
      y: 10,
      buttons: 1,
      time: 32,
    });
    expect(pan.state).toBe('began');
    pointer('pointerup', box, {
      id: 7,
      pointerType: 'touch',
      x: 40,
      y: 10,
      time: 48,
    });
    const lifted = {...finger, x: 40};
    expect(touch('touchend', box, [lifted], [], 48).defaultPrevented).toBe(
      true,
    );
  });
});
describe('every pointer where the primary pointer is fine (spec:AST-094 FR19, FR24, FR43)', () => {
  /** The page listeners live now, by type: what was added and not removed. */
  function pageListeners(): () => string[] {
    const counts = new Map<string, number>();
    for (const target of [document, window] as EventTarget[]) {
      const add = target.addEventListener.bind(target);
      const remove = target.removeEventListener.bind(target);
      vi.spyOn(target, 'addEventListener').mockImplementation(
        (type, listener, options) => {
          counts.set(type, (counts.get(type) ?? 0) + 1);
          add(type, listener, options);
        },
      );
      vi.spyOn(target, 'removeEventListener').mockImplementation(
        (type, listener, options) => {
          counts.set(type, (counts.get(type) ?? 0) - 1);
          remove(type, listener, options);
        },
      );
    }
    return () =>
      [...counts]
        .filter(
          ([type, count]) =>
            count > 0 &&
            /^(touch|pointer|click|blur|scroll|contextmenu|visibilitychange)/.test(
              type,
            ),
        )
        .map(([type]) => type)
        .sort();
  }

  function fineHost(): GestureHost {
    return new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => false,
    });
  }

  /** A button press with the button and modifier given. */
  function press(
    target: EventTarget,
    init: {pointerType: string; button: number; ctrlKey?: boolean},
  ): void {
    const event = new PointerEvent('pointerdown', {
      bubbles: true,
      cancelable: true,
      composed: true,
      pointerId: 9,
      pointerType: init.pointerType,
      clientX: 10,
      clientY: 10,
      button: init.button,
      buttons: init.button === 0 ? 1 : 2,
      ctrlKey: init.ctrlKey ?? false,
    });
    Object.defineProperty(event, 'timeStamp', {value: 0});
    target.dispatchEvent(event);
  }

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('keeps one passive pointerdown listener on each element that uses a gesture and none on the page while idle; a disabled one keeps none', () => {
    const {box, row, off} = mount(
      '<div id="box"></div><div id="row"></div><div id="off"></div>',
    );
    const live = pageListeners();
    const downs = (element: HTMLElement) => {
      const spy = vi.spyOn(element, 'addEventListener');
      return () => spy.mock.calls.filter(call => call[0] === 'pointerdown');
    };
    const boxDowns = downs(box);
    const rowDowns = downs(row);
    const offAdded = vi.spyOn(off, 'addEventListener');
    const fine = fineHost();
    detachers.push(
      fine.attach(box, new PanGestureRecognizer({direction: 'horizontal'})),
      fine.attach(row, new TapGestureRecognizer()),
      fine.attach(off, new TapGestureRecognizer({isEnabled: false})),
    );
    expect(live()).toEqual([]);
    expect(boxDowns()).toEqual([
      ['pointerdown', expect.any(Function), {capture: true, passive: true}],
    ]);
    expect(rowDowns()).toHaveLength(1);
    expect(offAdded).not.toHaveBeenCalled();
  });

  it("starts no press for a right click, a pen's barrel button or a ctrl-click on macOS (spec:AST-094 FR43)", () => {
    const {box} = mount('<div id="box"></div>');
    const live = pageListeners();
    const fine = fineHost();
    const tap = new TapGestureRecognizer({name: 'tap'});
    const transitions: string[] = [];
    tap.addTransitionListener((_current, _from, to) => transitions.push(to));
    detachers.push(fine.attach(box, tap));
    press(box, {pointerType: 'mouse', button: 2});
    press(box, {pointerType: 'pen', button: 2});
    vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel');
    press(box, {pointerType: 'mouse', button: 0, ctrlKey: true});
    expect(live()).toEqual([]);
    expect(transitions).toEqual([]);
    expect(host.arena.touches).toEqual([]);
  });

  it('serves an action group like every attachment: its press reaches every recognizer on its path (family:action-groups FR5)', () => {
    const {outer, group, one} = mount(
      '<div id="outer"><div id="group"><button id="one"></button></div></div>',
    );
    const fine = fineHost();
    const outerPan = new PanGestureRecognizer({direction: 'horizontal'});
    const outerStates: string[] = [];
    outerPan.addListener(r => outerStates.push(r.state));
    detachers.push(
      fine.attach(group, new TapGestureRecognizer(), {actionGroup: true}),
      fine.attach(outer, outerPan),
    );
    pointer('pointerdown', one, {
      pointerType: 'mouse',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    pointer('pointermove', one, {
      pointerType: 'mouse',
      x: 40,
      y: 10,
      buttons: 1,
      time: 16,
    });
    pointer('pointerup', one, {pointerType: 'mouse', x: 40, y: 10, time: 32});
    expect(outerStates).toContain('began');
  });

  it("re-syncs when only some of an element's recognizers detach: one left disabled keeps no pointerdown, page listener or ResizeObserver (spec:AST-094 FR24)", () => {
    const {box} = mount('<div id="box"></div>');
    const live = pageListeners();
    // Where the primary pointer is fine: the element's one pointerdown goes
    // with its last enabled recognizer.
    const boxRemoved = vi.spyOn(box, 'removeEventListener');
    const fine = fineHost();
    const detachPan = fine.attach(box, new PanGestureRecognizer());
    detachers.push(
      fine.attach(box, new TapGestureRecognizer({isEnabled: false})),
    );
    detachPan();
    expect(
      boxRemoved.mock.calls.filter(call => call[0] === 'pointerdown'),
    ).toHaveLength(1);
    // A press consumer's detach re-syncs as a recognizer's does.
    const {pad} = mount('<div id="box"></div><div id="pad"></div>');
    const padRemoved = vi.spyOn(pad, 'removeEventListener');
    const detachConsumer = fine.attachConsumer(pad, new RecordingConsumer());
    detachers.push(
      fine.attach(pad, new TapGestureRecognizer({isEnabled: false})),
    );
    detachConsumer();
    expect(
      padRemoved.mock.calls.filter(call => call[0] === 'pointerdown'),
    ).toHaveLength(1);
    // Where it is coarse: the page's listeners go too.
    const coarse = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => true,
    });
    const {row} = mount('<div id="row"></div>');
    const detachRowPan = coarse.attach(row, new PanGestureRecognizer());
    detachers.push(
      coarse.attach(row, new TapGestureRecognizer({isEnabled: false})),
    );
    expect(live()).toContain('touchstart');
    detachRowPan();
    expect(live()).toEqual([]);
  });

  it("watches the viewport once a touch-down finds a leading pan's direction switched in place to the right edge, and stops when it switches back (spec:AST-094 FR18, FR24, DEC-22)", () => {
    const observed = new Set<Element>();
    class StandInResizeObserver {
      observe(target: Element): void {
        observed.add(target);
      }
      unobserve(target: Element): void {
        observed.delete(target);
      }
      disconnect(): void {
        observed.clear();
      }
    }
    const original = Object.getOwnPropertyDescriptor(window, 'ResizeObserver');
    Object.defineProperty(window, 'ResizeObserver', {
      configurable: true,
      value: StandInResizeObserver,
    });
    try {
      const {strip} = mount('<div id="strip" style="direction: ltr"></div>');
      detachers.push(
        host.attach(
          strip,
          new ScreenEdgePanGestureRecognizer({
            name: 'edge',
            edges: ['leading'],
          }),
        ),
      );
      // Under LTR the leading edge is the left one: its band stays put.
      expect(observed.has(document.documentElement)).toBe(false);
      // The page turns RTL in place; the next touch-down measures again, and
      // the leading edge is the right one, whose band moves with the viewport.
      strip.style.direction = 'rtl';
      const first = {id: 1, x: 4, y: 300};
      touch('touchstart', strip, [first], [first], 0);
      touch('touchend', strip, [first], [], 40);
      expect(observed.has(document.documentElement)).toBe(true);
      // Back to LTR in place: the root is watched for nothing, and goes.
      strip.style.direction = 'ltr';
      const second = {id: 2, x: 4, y: 300};
      touch('touchstart', strip, [second], [second], 200);
      touch('touchend', strip, [second], [], 240);
      expect(observed.has(document.documentElement)).toBe(false);
    } finally {
      if (original == null) {
        delete (window as {ResizeObserver?: unknown}).ResizeObserver;
      } else {
        Object.defineProperty(window, 'ResizeObserver', original);
      }
    }
  });

  it("stops watching a screen-edge pan's box when it detaches while a disabled recognizer stays on the element (spec:AST-094 FR24)", () => {
    const observed = new Set<Element>();
    class StandInResizeObserver {
      observe(target: Element): void {
        observed.add(target);
      }
      unobserve(target: Element): void {
        observed.delete(target);
      }
      disconnect(): void {
        observed.clear();
      }
    }
    const original = Object.getOwnPropertyDescriptor(window, 'ResizeObserver');
    Object.defineProperty(window, 'ResizeObserver', {
      configurable: true,
      value: StandInResizeObserver,
    });
    try {
      const {strip} = mount('<div id="strip"></div>');
      const fine = fineHost();
      const detachEdge = fine.attach(
        strip,
        new ScreenEdgePanGestureRecognizer({name: 'edge'}),
      );
      detachers.push(
        fine.attach(strip, new TapGestureRecognizer({isEnabled: false})),
      );
      expect(observed).toEqual(new Set([strip]));
      detachEdge();
      expect(observed.size).toBe(0);
    } finally {
      if (original == null) {
        delete (window as {ResizeObserver?: unknown}).ResizeObserver;
      } else {
        Object.defineProperty(window, 'ResizeObserver', original);
      }
    }
  });

  it('removes the element listener on detach and leaves nothing on the page', () => {
    const {box} = mount('<div id="box"></div>');
    const live = pageListeners();
    const boxRemoved = vi.spyOn(box, 'removeEventListener');
    const fine = fineHost();
    const detach = fine.attach(box, new TapGestureRecognizer());
    detach();
    expect(boxRemoved).toHaveBeenCalledWith(
      'pointerdown',
      expect.any(Function),
      {capture: true, passive: true},
    );
    expect(live()).toEqual([]);
  });

  it('gives a coarse primary pointer its page listeners and no element pointerdown', () => {
    const {box} = mount('<div id="box"></div>');
    const live = pageListeners();
    const boxAdded = vi.spyOn(box, 'addEventListener');
    const coarse = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => true,
    });
    detachers.push(coarse.attach(box, new TapGestureRecognizer()));
    expect(live()).toEqual(
      expect.arrayContaining(['pointerdown', 'touchstart']),
    );
    expect(
      boxAdded.mock.calls.filter(call => call[0] === 'pointerdown'),
    ).toEqual([]);
  });
});

describe('a mouse or pen drag and the page selection (spec:AST-094 FR41)', () => {
  function fineHost(): GestureHost {
    return new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => false,
    });
  }

  /** Select all of `node`, as the page or a drag would. */
  function select(node: Node): Selection {
    const selection = window.getSelection() as Selection;
    selection.removeAllRanges();
    const range = document.createRange();
    range.selectNodeContents(node);
    selection.addRange(range);
    return selection;
  }

  /**
   * Every point lands on a character of `text`, as an engine's caret query
   * over text answers (jsdom has none); the returned function undoes it.
   */
  function textUnderEveryPoint(text: Text): () => void {
    Object.defineProperty(document, 'caretRangeFromPoint', {
      configurable: true,
      value: () => {
        const range = document.createRange();
        range.setStart(text, 1);
        range.collapse(true);
        return range;
      },
    });
    const rects = Object.getOwnPropertyDescriptor(
      Range.prototype,
      'getClientRects',
    );
    Object.defineProperty(Range.prototype, 'getClientRects', {
      configurable: true,
      value: () => [{left: 0, right: 1000, top: 0, bottom: 1000}],
    });
    return () => {
      delete (document as {caretRangeFromPoint?: unknown}).caretRangeFromPoint;
      if (rects == null) {
        delete (Range.prototype as {getClientRects?: unknown}).getClientRects;
      } else {
        Object.defineProperty(Range.prototype, 'getClientRects', rects);
      }
    };
  }

  /**
   * A press at the first of `xs` and moves through the rest, 16 ms apart, or
   * only moves when `isPressed`; returns the last event's time.
   */
  function drag(
    target: EventTarget,
    pointerType: 'mouse' | 'pen',
    start: number,
    xs: ReadonlyArray<number>,
    isPressed = false,
  ): number {
    let time = start;
    for (const [index, x] of xs.entries()) {
      time += 16;
      pointer(
        index === 0 && !isPressed ? 'pointerdown' : 'pointermove',
        target,
        {
          pointerType,
          x,
          y: 10,
          buttons: 1,
          time,
        },
      );
    }
    return time;
  }

  it('takes no new selection once a mouse or a pen pan claims: a selection its drag started goes, and its element refuses one until the lift', async () => {
    const {box} = mount('<div id="box">Some text a drag would select</div>');
    const fine = fineHost();
    const pan = new PanGestureRecognizer({direction: 'horizontal'});
    detachers.push(fine.attach(box, pan));
    const selection = window.getSelection() as Selection;
    let time = 0;
    for (const pointerType of ['mouse', 'pen'] as const) {
      selection.removeAllRanges();
      time = drag(box, pointerType, time + 1000, [10]);
      // The drag selects text before the pan claims at 10 px.
      select(box);
      time = drag(box, pointerType, time, [30, 50], true);
      expect(['began', 'changed']).toContain(pan.state);
      expect(selection.rangeCount).toBe(0);
      expect(box.style.getPropertyValue('user-select')).toBe('none');
      const start = new Event('selectstart', {bubbles: true, cancelable: true});
      box.dispatchEvent(start);
      expect(start.defaultPrevented).toBe(true);
      pointer('pointerup', box, {pointerType, x: 50, y: 10, time: time + 16});
      // The document's hold ends a task after the lift: wait for it, so no
      // hold outlives the press.
      await new Promise(resolve => setTimeout(resolve, 0));
      expect(box.style.getPropertyValue('user-select')).toBe('');
    }
  });

  it('holds the selection for a swipe that claims a mouse or a pen drag: it recognizes as ended while the button is still down', async () => {
    const {box} = mount('<div id="box">Some text a drag would select</div>');
    const fine = fineHost();
    const swipe = new SwipeGestureRecognizer({direction: 'right'});
    const states: string[] = [];
    swipe.addTransitionListener((_current, _from, to) => states.push(to));
    detachers.push(fine.attach(box, swipe));
    const selection = window.getSelection() as Selection;
    let time = 0;
    for (const pointerType of ['mouse', 'pen'] as const) {
      selection.removeAllRanges();
      states.length = 0;
      time = drag(box, pointerType, time + 1000, [10]);
      // The drag selects text before the swipe recognizes at 50 px.
      select(box);
      time = drag(box, pointerType, time, [40, 70, 100], true);
      expect(states).toContain('ended');
      expect(selection.rangeCount).toBe(0);
      expect(box.style.getPropertyValue('user-select')).toBe('none');
      const start = new Event('selectstart', {bubbles: true, cancelable: true});
      box.dispatchEvent(start);
      expect(start.defaultPrevented).toBe(true);
      pointer('pointerup', box, {pointerType, x: 100, y: 10, time: time + 16});
      await new Promise(resolve => setTimeout(resolve, 0));
      expect(box.style.getPropertyValue('user-select')).toBe('');
    }
  });

  it('holds the selection from the claim of a pan that waits on another to fail, and lets it go when that claim is given back', async () => {
    const {box} = mount('<div id="box">Some text a drag would select</div>');
    const fine = fineHost();
    // The pan wants to begin at 10 px. A hold that allows 15 px of movement
    // is still possible then. So the pan waits on it and claims the drag. The
    // hold takes no selection lock of its own at the press, because its hold
    // does nothing to the selection. So only the claim can hold it.
    const hold = new LongPressGestureRecognizer({
      name: 'hold',
      allowableMovement: 15,
      selectionLock: null,
    });
    const pan = new PanGestureRecognizer({
      direction: 'horizontal',
    }).requireToFail(hold);
    detachers.push(fine.attach(box, pan), fine.attach(box, hold));
    const selection = window.getSelection() as Selection;
    let time = 0;
    for (const pointerType of ['mouse', 'pen'] as const) {
      selection.removeAllRanges();
      time = drag(box, pointerType, time + 1000, [10]);
      select(box);
      // 12 px: the pan claims while it waits, still possible.
      time = drag(box, pointerType, time, [22], true);
      expect(pan.state).toBe('possible');
      expect(selection.rangeCount).toBe(0);
      expect(box.style.getPropertyValue('user-select')).toBe('none');
      // 30 px: the hold fails and the pan begins; the hold stays.
      time = drag(box, pointerType, time, [40], true);
      expect(['began', 'changed']).toContain(pan.state);
      expect(box.style.getPropertyValue('user-select')).toBe('none');
      pointer('pointerup', box, {pointerType, x: 40, y: 10, time: time + 16});
      await new Promise(resolve => setTimeout(resolve, 0));
      expect(box.style.getPropertyValue('user-select')).toBe('');
    }
    // A waiting pan disabled mid-drag gives its claim back: the drag is the
    // browser's again, and selects.
    time = drag(box, 'mouse', time + 1000, [10]);
    time = drag(box, 'mouse', time, [22], true);
    expect(box.style.getPropertyValue('user-select')).toBe('none');
    pan.setEnabled(false);
    expect(pan.state).not.toBe('possible');
    expect(box.style.getPropertyValue('user-select')).toBe('');
    pointer('pointerup', box, {
      pointerType: 'mouse',
      x: 22,
      y: 10,
      time: time + 16,
    });
  });

  it("never clears the page's existing selection: a claimed drag puts back what its press collapsed, what it selected, and what WebKit extends, through the lift", async () => {
    const {text, box} = mount(
      '<p id="text">Text the page selected</p><div id="box">Pan</div>',
    );
    const fine = fineHost();
    const pan = new PanGestureRecognizer({direction: 'horizontal'});
    detachers.push(fine.attach(box, pan));
    let time = 0;
    for (const pointerType of ['mouse', 'pen'] as const) {
      const selection = select(text);
      time = drag(box, pointerType, time + 1000, [10]);
      // The press's own mousedown collapses the page's selection, and the
      // drag starts its own before the pan claims.
      selection.collapseToStart();
      select(box);
      time = drag(box, pointerType, time, [30, 50], true);
      expect(['began', 'changed']).toContain(pan.state);
      expect(selection.toString()).toBe('Text the page selected');
      // WebKit extends the drag's selection over the page without a
      // selectstart.
      select(box);
      document.dispatchEvent(new Event('selectionchange'));
      expect(selection.toString()).toBe('Text the page selected');
      pointer('pointerup', box, {pointerType, x: 50, y: 10, time: time + 16});
      await new Promise(resolve => setTimeout(resolve, 0));
      expect(selection.toString()).toBe('Text the page selected');
    }
  });

  it.each([
    ['in a paragraph', '<p>Card text a drag selects</p>'],
    ['directly under the root', 'Card text a drag selects'],
  ])(
    'does not claim a mouse drag that starts on text inside an open shadow root (%s): the caret query gets the press target’s open roots, so the browser selects',
    async (_where, html) => {
      const {box, card} = mount(
        '<div id="box"><x-card id="card"></x-card></div>',
      );
      const root = card.attachShadow({mode: 'open'});
      root.innerHTML = html;
      const text = (root.querySelector('p') ?? root).firstChild as Text;
      const paragraph = root.querySelector<HTMLElement>('p') ?? card;
      // As Chromium answers: inside the shadow root only when it is passed.
      Object.defineProperty(document, 'caretPositionFromPoint', {
        configurable: true,
        value: (
          _x: number,
          _y: number,
          options?: {shadowRoots?: ReadonlyArray<ShadowRoot>},
        ) =>
          options?.shadowRoots?.includes(root) === true
            ? {offsetNode: text, offset: 1}
            : {offsetNode: card, offset: 0},
      });
      const rects = Object.getOwnPropertyDescriptor(
        Range.prototype,
        'getClientRects',
      );
      Object.defineProperty(Range.prototype, 'getClientRects', {
        configurable: true,
        value: () => [{left: 0, right: 1000, top: 0, bottom: 1000}],
      });
      try {
        const fine = fineHost();
        const pan = new PanGestureRecognizer({direction: 'horizontal'});
        detachers.push(fine.attach(box, pan));
        const time = drag(paragraph, 'mouse', 1000, [10, 30, 50, 70]);
        expect(['began', 'changed']).not.toContain(pan.state);
        expect(box.style.getPropertyValue('user-select')).toBe('');
        pointer('pointerup', paragraph, {
          pointerType: 'mouse',
          x: 70,
          y: 10,
          time: time + 16,
        });
        await new Promise(resolve => setTimeout(resolve, 0));
      } finally {
        delete (document as {caretPositionFromPoint?: unknown})
          .caretPositionFromPoint;
        if (rects == null) {
          delete (Range.prototype as {getClientRects?: unknown}).getClientRects;
        } else {
          Object.defineProperty(Range.prototype, 'getClientRects', rects);
        }
      }
    },
  );

  it('holds a claimed drag’s selection through the shared window listener: the document gets no selectstart or selectionchange listener of its own (architecture:react-component-runtime INV13)', async () => {
    const {box} = mount('<div id="box"></div>');
    const fine = fineHost();
    const pan = new PanGestureRecognizer({direction: 'horizontal'});
    detachers.push(fine.attach(box, pan));
    const added = vi.spyOn(document, 'addEventListener');
    detachers.push(() => added.mockRestore());
    const time = drag(box, 'mouse', 1000, [10, 30, 50]);
    expect(['began', 'changed']).toContain(pan.state);
    expect(
      added.mock.calls
        .map(([type]) => type)
        .filter(type => type === 'selectstart' || type === 'selectionchange'),
    ).toEqual([]);
    // The hold still refuses a selection that starts anywhere on the page.
    const start = new Event('selectstart', {bubbles: true, cancelable: true});
    document.body.dispatchEvent(start);
    expect(start.defaultPrevented).toBe(true);
    pointer('pointerup', box, {
      pointerType: 'mouse',
      x: 50,
      y: 10,
      time: time + 16,
    });
    await new Promise(resolve => setTimeout(resolve, 0));
  });

  it('does not claim a mouse or a pen drag that starts on selectable text: the pan fails and the browser selects, while a tap on text still recognizes at the lift', async () => {
    const {box, label} = mount(
      '<div id="box">Card text a drag selects</div><div id="label">A label</div>',
    );
    const undo = textUnderEveryPoint(box.firstChild as Text);
    try {
      const fine = fineHost();
      const pan = new PanGestureRecognizer({direction: 'horizontal'});
      const panStates: string[] = [];
      pan.addTransitionListener((_current, _from, to) => panStates.push(to));
      const tap = new TapGestureRecognizer();
      const tapStates: string[] = [];
      tap.addTransitionListener((_current, _from, to) => tapStates.push(to));
      detachers.push(fine.attach(box, pan), fine.attach(label, tap));
      let time = 0;
      for (const pointerType of ['mouse', 'pen'] as const) {
        time = drag(box, pointerType, time + 1000, [10, 30, 50, 70]);
        expect(['began', 'changed']).not.toContain(pan.state);
        // No hold: the browser's selection runs.
        expect(box.style.getPropertyValue('user-select')).toBe('');
        const start = new Event('selectstart', {
          bubbles: true,
          cancelable: true,
        });
        box.dispatchEvent(start);
        expect(start.defaultPrevented).toBe(false);
        pointer('pointerup', box, {pointerType, x: 70, y: 10, time: time + 16});
        time += 1000;
        pointer('pointerdown', label, {
          pointerType,
          x: 10,
          y: 10,
          buttons: 1,
          time,
        });
        pointer('pointerup', label, {
          pointerType,
          x: 10,
          y: 10,
          time: time + 80,
        });
      }
      expect(panStates).not.toContain('began');
      expect(tapStates.filter(state => state === 'ended')).toHaveLength(2);
    } finally {
      undo();
    }
  });

  it("claims a mouse or a pen drag that starts on a native button's label: the engine starts no selection there, so the pan takes it", async () => {
    const {box, label} = mount(
      '<div id="box"><button id="label">Next page</button></div>',
    );
    const undo = textUnderEveryPoint(label.firstChild as Text);
    try {
      const fine = fineHost();
      const pan = new PanGestureRecognizer({direction: 'horizontal'});
      detachers.push(fine.attach(box, pan));
      let time = 0;
      for (const pointerType of ['mouse', 'pen'] as const) {
        time = drag(label, pointerType, time + 1000, [10, 30, 50]);
        expect(['began', 'changed']).toContain(pan.state);
        pointer('pointerup', label, {
          pointerType,
          x: 50,
          y: 10,
          time: time + 16,
        });
        await new Promise(resolve => setTimeout(resolve, 0));
      }
    } finally {
      undo();
    }
  });

  it('claims a mouse drag that starts on a slotted label inside a native button in a shadow tree', async () => {
    const {box, next} = mount(
      '<div id="box"><x-next id="next">Next page</x-next></div>',
    );
    next.attachShadow({mode: 'open'}).innerHTML =
      '<button><slot></slot></button>';
    const undo = textUnderEveryPoint(next.firstChild as Text);
    try {
      const fine = fineHost();
      const pan = new PanGestureRecognizer({direction: 'horizontal'});
      detachers.push(fine.attach(box, pan));
      const time = drag(next, 'mouse', 1000, [10, 30, 50]);
      expect(['began', 'changed']).toContain(pan.state);
      pointer('pointerup', next, {
        pointerType: 'mouse',
        x: 50,
        y: 10,
        time: time + 16,
      });
      await new Promise(resolve => setTimeout(resolve, 0));
    } finally {
      undo();
    }
  });

  it("still claims a press a group claims at its own pointerdown on selectable text: it has not moved, so it is no drag, and the page's selection stays; a pen's hold ends a task after its lift, though the row's long press locks too", async () => {
    const {text, row, group, copy} = mount(
      '<p id="text">Text the page selected</p><div id="row"><div id="group"><button id="copy">Copy</button></div></div>',
    );
    const undo = textUnderEveryPoint(copy.firstChild as Text);
    try {
      const fine = fineHost();
      // The row's context-menu long press brings a selection lock (its hold
      // opens a menu), which a pen's press takes as well.
      detachers.push(
        fine.attach(row, new LongPressGestureRecognizer({name: 'menu'})),
      );
      // The action-group adapter's recognizer: a long press with no minimum
      // duration and no movement limit, which claims at the pointerdown.
      const press = new LongPressGestureRecognizer({
        minimumPressDuration: 0,
        allowableMovement: Number.POSITIVE_INFINITY,
      });
      detachers.push(fine.attach(group, press, {actionGroup: true}));
      let time = 0;
      for (const pointerType of ['mouse', 'pen'] as const) {
        const selection = select(text);
        time += 1000;
        pointer('pointerdown', copy, {
          pointerType,
          x: 10,
          y: 10,
          buttons: 1,
          time,
        });
        expect(press.state).toBe('began');
        expect(selection.toString()).toBe('Text the page selected');
        pointer('pointerup', copy, {
          pointerType,
          x: 10,
          y: 10,
          time: time + 80,
        });
        await new Promise(resolve => setTimeout(resolve, 0));
        expect(selection.toString()).toBe('Text the page selected');
        // The hold kept the press's own task, then ended: the page selects
        // again.
        const later = new Event('selectstart', {
          bubbles: true,
          cancelable: true,
        });
        text.dispatchEvent(later);
        expect(later.defaultPrevented).toBe(false);
        expect(group.style.getPropertyValue('user-select')).toBe('');
      }
    } finally {
      undo();
    }
  });

  it("keeps the page's selection for a pen drag a pan claims after the press took the row's press lock: the drag hold sits beside the lock (spec:AST-094 FR41)", async () => {
    const {text, row, box} = mount(
      '<p id="text">Text the page selected</p><div id="row"><div id="box"></div></div>',
    );
    const fine = fineHost();
    // The row's context-menu long press brings a selection lock, which a
    // pen's press takes at its pointerdown.
    detachers.push(
      fine.attach(row, new LongPressGestureRecognizer({name: 'menu'})),
    );
    const pan = new PanGestureRecognizer({direction: 'horizontal'});
    detachers.push(fine.attach(box, pan));
    let time = 0;
    for (const pointerType of ['pen', 'mouse'] as const) {
      const selection = select(text);
      time += 1000;
      pointer('pointerdown', box, {
        pointerType,
        x: 10,
        y: 10,
        buttons: 1,
        time,
      });
      // The engine collapses the selection at the press.
      selection.removeAllRanges();
      document.dispatchEvent(new Event('selectionchange'));
      time = drag(box, pointerType, time + 16, [30, 50], true);
      expect(['began', 'changed']).toContain(pan.state);
      expect(selection.toString()).toBe('Text the page selected');
      pointer('pointerup', box, {pointerType, x: 50, y: 10, time: time + 16});
      await new Promise(resolve => setTimeout(resolve, 0));
      expect(selection.toString()).toBe('Text the page selected');
      expect(row.style.getPropertyValue('user-select')).toBe('');
      expect(box.style.getPropertyValue('user-select')).toBe('');
    }
  });

  it("keeps the page's selection for a pen press a group claims at its own pointerdown before the row's press lock, and ends both at the lift (spec:AST-094 FR41)", async () => {
    const {text, row, group, copy} = mount(
      '<p id="text">Text the page selected</p><div id="row"><div id="group"><button id="copy">Copy</button></div></div>',
    );
    const fine = fineHost();
    detachers.push(
      fine.attach(row, new LongPressGestureRecognizer({name: 'menu'})),
    );
    // The action-group adapter's press claims at the pointerdown, before the
    // row's lock is taken.
    const press = new LongPressGestureRecognizer({
      minimumPressDuration: 0,
      allowableMovement: Number.POSITIVE_INFINITY,
    });
    detachers.push(fine.attach(group, press, {actionGroup: true}));
    const selection = select(text);
    pointer('pointerdown', copy, {
      pointerType: 'pen',
      x: 10,
      y: 10,
      buttons: 1,
      time: 1000,
    });
    expect(press.state).toBe('began');
    // The engine collapses the selection at the press.
    selection.removeAllRanges();
    document.dispatchEvent(new Event('selectionchange'));
    expect(selection.toString()).toBe('Text the page selected');
    pointer('pointerup', copy, {pointerType: 'pen', x: 10, y: 10, time: 1080});
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(selection.toString()).toBe('Text the page selected');
    expect(row.style.getPropertyValue('user-select')).toBe('');
    expect(group.style.getPropertyValue('user-select')).toBe('');
    const later = new Event('selectstart', {bubbles: true, cancelable: true});
    text.dispatchEvent(later);
    expect(later.defaultPrevented).toBe(false);
  });

  for (const ending of ['pointercancel', 'blur', 'detach'] as const) {
    it(`ends a claimed drag's document-wide hold at once when it ends in a ${ending}: no mouseup or click follows a cancel`, () => {
      const {box, outside} = mount(
        '<p id="outside">Text outside the pan</p><div id="box">Pan</div>',
      );
      const fine = fineHost();
      const pan = new PanGestureRecognizer({direction: 'horizontal'});
      const detach = fine.attach(box, pan);
      detachers.push(detach);
      const time = drag(box, 'mouse', 0, [10, 30, 50]);
      expect(['began', 'changed']).toContain(pan.state);
      if (ending === 'pointercancel') {
        pointer('pointercancel', document.body, {
          pointerType: 'mouse',
          x: 50,
          y: 10,
          time: time + 16,
        });
      } else if (ending === 'blur') {
        window.dispatchEvent(new Event('blur'));
      } else {
        detach();
      }
      const later = new Event('selectstart', {bubbles: true, cancelable: true});
      outside.dispatchEvent(later);
      expect(later.defaultPrevented).toBe(false);
    });
  }

  it("leaves a mouse click's selection alone: a tap claims only at its lift", () => {
    const {box} = mount('<div id="box">Some selected text</div>');
    const fine = fineHost();
    detachers.push(fine.attach(box, new TapGestureRecognizer()));
    const selection = select(box);
    pointer('pointerdown', box, {
      pointerType: 'mouse',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    pointer('pointerup', box, {pointerType: 'mouse', x: 10, y: 10, time: 80});
    expect(selection.rangeCount).toBe(1);
    expect(box.style.getPropertyValue('user-select')).toBe('');
  });
});

describe('nothing left after the last detach (spec:AST-094 FR21, FR24)', () => {
  /** Listeners added and not removed since the case began: target and type. */
  let open: Map<string, string>;
  /** Frames and timeouts scheduled, neither run nor cancelled. */
  let pendingFrames: Set<number>;
  let pendingTimeouts: Set<number>;
  let restore: (() => void)[];

  beforeEach(() => {
    open = new Map();
    pendingFrames = new Set();
    pendingTimeouts = new Set();
    restore = [];
    const ids = new WeakMap<object, number>();
    let next = 0;
    const idOf = (value: object) => {
      let id = ids.get(value);
      if (id == null) {
        next += 1;
        id = next;
        ids.set(value, id);
      }
      return id;
    };
    const nameOf = (target: EventTarget) =>
      target === window
        ? 'window'
        : target === document
          ? 'document'
          : target instanceof Element
            ? `#${target.id || target.tagName}`
            : 'other';
    const keyOf = (
      target: EventTarget,
      type: string,
      listener: object,
      options: unknown,
    ) => {
      const capture =
        typeof options === 'boolean'
          ? options
          : Boolean((options as AddEventListenerOptions | undefined)?.capture);
      return `${idOf(target)}|${type}|${capture}|${idOf(listener)}`;
    };
    const add = EventTarget.prototype.addEventListener;
    const remove = EventTarget.prototype.removeEventListener;
    EventTarget.prototype.addEventListener = function (
      this: EventTarget,
      type: string,
      listener: EventListenerOrEventListenerObject | null,
      options?: boolean | AddEventListenerOptions,
    ) {
      if (listener != null) {
        open.set(
          keyOf(this, type, listener, options),
          `${nameOf(this)} ${type}`,
        );
      }
      add.call(this, type, listener, options);
    };
    EventTarget.prototype.removeEventListener = function (
      this: EventTarget,
      type: string,
      listener: EventListenerOrEventListenerObject | null,
      options?: boolean | EventListenerOptions,
    ) {
      if (listener != null) {
        open.delete(keyOf(this, type, listener, options));
      }
      remove.call(this, type, listener, options);
    };
    restore.push(() => {
      EventTarget.prototype.addEventListener = add;
      EventTarget.prototype.removeEventListener = remove;
    });
    const raf = window.requestAnimationFrame;
    const caf = window.cancelAnimationFrame;
    window.requestAnimationFrame = callback => {
      const id: number = raf.call(window, time => {
        pendingFrames.delete(id);
        callback(time);
      });
      pendingFrames.add(id);
      return id;
    };
    window.cancelAnimationFrame = id => {
      pendingFrames.delete(id);
      caf.call(window, id);
    };
    const timeout = window.setTimeout;
    const clear = window.clearTimeout;
    (window as {setTimeout: unknown}).setTimeout = (
      handler: () => void,
      ms?: number,
    ): number => {
      const handle = Number(
        timeout.call(
          window,
          () => {
            pendingTimeouts.delete(handle);
            handler();
          },
          ms,
        ),
      );
      pendingTimeouts.add(handle);
      return handle;
    };
    (window as {clearTimeout: unknown}).clearTimeout = (handle: number) => {
      pendingTimeouts.delete(handle);
      clear.call(window, handle);
    };
    restore.push(() => {
      window.requestAnimationFrame = raf;
      window.cancelAnimationFrame = caf;
      window.setTimeout = timeout;
      window.clearTimeout = clear;
    });
  });

  afterEach(() => {
    for (const undo of restore.reverse()) {
      undo();
    }
  });

  const COLLECTIONS = [
    'registry',
    'pendingCallerReads',
    'lockedBy',
    'pressSelections',
    'selectingContacts',
    'dragHolds',
    'retargeted',
    'touchIds',
    'cancelledFingers',
    'touchTargets',
    'watched',
    'blockingFingers',
    'claimingFingers',
    'pointerIds',
    'layoutWatched',
    'judgedUncancelable',
    'fingerPointers',
    'pendingPointers',
    'claimedLifts',
    'unpairedTouches',
    'lastFed',
    'pointerFed',
    'liftStamps',
    'ownedScrolls',
    'touchGates',
    'fingerListeners',
    'armedElements',
    'fingerTargets',
    'unsubscribers',
    'claimingUnsubscribers',
    'ownScrollFrames',
    'cancelledPointers',
    'pointerKinds',
  ];
  const EMPTY_FIELDS = [
    'layoutObserver',
    'claimedLiftTimer',
    'stopWatchingMovers',
    'stopWatchingPointer',
    'lastTouch',
    'lastScroll',
    'cancelCallerRead',
  ];
  const FLAGS = [
    'isInstalled',
    'isArmedPress',
    'isClaimingInstalled',
    'isBlockingForMovers',
    'isCallerReadScheduled',
  ];

  /** The page holds no host listener, the host no note, and nothing waits. */
  function expectNothingLeft(subject: GestureHost) {
    const state = subject as unknown as Record<string, unknown>;
    const left: Record<string, unknown> = {};
    for (const name of COLLECTIONS) {
      const value = state[name] as {size?: number; length?: number};
      const size = value.size ?? value.length;
      if (size !== 0) {
        left[name] = size;
      }
    }
    for (const name of EMPTY_FIELDS) {
      if (state[name] != null) {
        left[name] = 'set';
      }
    }
    for (const name of FLAGS) {
      if (state[name] !== false) {
        left[name] = state[name];
      }
    }
    if (state.retainers !== 0) {
      left.retainers = state.retainers;
    }
    const arena = subject.arena as unknown as {
      timers: Map<unknown, unknown>;
      realTimerDeadline: number;
      records: Map<unknown, unknown>;
      active: unknown[];
    };
    if (arena.timers.size > 0) {
      left.arenaTimers = arena.timers.size;
    }
    if (arena.realTimerDeadline !== Number.POSITIVE_INFINITY) {
      left.arenaDeadline = arena.realTimerDeadline;
    }
    if (arena.records.size > 0) {
      left.arenaRecords = arena.records.size;
    }
    if (arena.active.length > 0) {
      left.arenaActive = arena.active.length;
    }
    if (open.size > 0) {
      left.listeners = [...open.values()];
    }
    if (pendingFrames.size > 0) {
      left.frames = pendingFrames.size;
    }
    if (pendingTimeouts.size > 0) {
      left.timeouts = pendingTimeouts.size;
    }
    expect(left).toEqual({});
  }

  const settle = async () => {
    await Promise.resolve();
    await Promise.resolve();
  };

  /** A finger lands, then moves `dx` to the right, from Touch Events. */
  const fingerDrag = (box: HTMLElement, dx: number, lift: boolean) => {
    const finger = {id: 1, x: 10, y: 10};
    pointer('pointerdown', box, {
      pointerType: 'touch',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    touch('touchstart', box, [finger], [finger], 0);
    for (let step = 1; step <= 3 && dx > 0; step++) {
      const moved = {...finger, x: 10 + (dx * step) / 3};
      pointer('pointermove', box, {
        pointerType: 'touch',
        x: moved.x,
        y: 10,
        buttons: 1,
        time: step * 16,
      });
      touch('touchmove', box, [moved], [moved], step * 16);
    }
    if (lift) {
      const lifted = {...finger, x: 10 + dx};
      pointer('pointerup', box, {
        pointerType: 'touch',
        x: lifted.x,
        y: 10,
        time: 80,
      });
      touch('touchend', box, [lifted], [], 80);
    }
  };

  it('after a tap from Touch Events under a coarse pointer', async () => {
    const {box} = mount('<div id="box"></div>');
    const subject = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => true,
    });
    const detach = subject.attach(box, new TapGestureRecognizer({name: 'tap'}));
    fingerDrag(box, 0, true);
    detach();
    await settle();
    __resetClickGuardForTest();
    expectNothingLeft(subject);
  });

  it('after a finger’s pointerup whose touchend never comes', async () => {
    const {box} = mount('<div id="box"></div>');
    const subject = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => true,
    });
    const detach = subject.attach(
      box,
      new PanGestureRecognizer({direction: 'horizontal'}),
    );
    fingerDrag(box, 60, false);
    pointer('pointerup', box, {pointerType: 'touch', x: 70, y: 10, time: 80});
    touch('touchcancel', box, [{id: 1, x: 70, y: 10}], [], 90);
    detach();
    await settle();
    __resetClickGuardForTest();
    expectNothingLeft(subject);
  });

  it('after a claimed pan from Touch Events under a coarse pointer', async () => {
    const {box} = mount('<div id="box"></div>');
    const subject = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => true,
    });
    const detach = subject.attach(
      box,
      new PanGestureRecognizer({direction: 'horizontal'}),
    );
    fingerDrag(box, 60, true);
    detach();
    await settle();
    // The click guard outlives the host by design: its window still swallows
    // the click a lift may send (FR21); its own tests cover it.
    __resetClickGuardForTest();
    expectNothingLeft(subject);
  });

  it('after a detach while a claimed finger is still down', async () => {
    const {box} = mount('<div id="box"></div>');
    const subject = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => true,
    });
    const detach = subject.attach(
      box,
      new PanGestureRecognizer({direction: 'horizontal'}),
    );
    fingerDrag(box, 60, false);
    detach();
    await settle();
    __resetClickGuardForTest();
    expectNothingLeft(subject);
  });

  it('after a window blur during a press, under a coarse pointer', async () => {
    const {box} = mount('<div id="box"></div>');
    const subject = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => true,
    });
    const detach = subject.attach(box, new TapGestureRecognizer({name: 'tap'}));
    fingerDrag(box, 0, false);
    window.dispatchEvent(new Event('blur'));
    detach();
    await settle();
    __resetClickGuardForTest();
    expectNothingLeft(subject);
  });

  it('after a mouse drag on a pan under a fine pointer', async () => {
    const {box} = mount('<div id="box"></div>');
    const subject = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => false,
    });
    const detach = subject.attach(
      box,
      new PanGestureRecognizer({direction: 'horizontal'}),
    );
    pointer('pointerdown', box, {
      pointerType: 'mouse',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    for (let step = 1; step <= 3; step++) {
      pointer('pointermove', box, {
        pointerType: 'mouse',
        x: 10 + step * 20,
        y: 10,
        buttons: 1,
        time: step * 16,
      });
    }
    pointer('pointerup', box, {pointerType: 'mouse', x: 70, y: 10, time: 80});
    detach();
    await settle();
    __resetClickGuardForTest();
    expectNothingLeft(subject);
  });

  it('after a mouse tap whose single tap waits on a double tap, detached during the wait', async () => {
    const {box} = mount('<div id="box"></div>');
    const subject = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => false,
    });
    const double = new TapGestureRecognizer({
      name: 'double',
      numberOfTapsRequired: 2,
    });
    const single = new TapGestureRecognizer({name: 'single'}).requireToFail(
      double,
    );
    const detachDouble = subject.attach(box, double);
    const detachSingle = subject.attach(box, single);
    pointer('pointerdown', box, {
      pointerType: 'mouse',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    pointer('pointerup', box, {pointerType: 'mouse', x: 10, y: 10, time: 40});
    detachSingle();
    detachDouble();
    await settle();
    __resetClickGuardForTest();
    expectNothingLeft(subject);
  });

  it('after a claimed lift from pointer events, detached before its touchend', async () => {
    const {box} = mount('<div id="box"></div>');
    const subject = new GestureHost(document, {
      clock,
      inputMode: 'pointer-events',
      isPrimaryPointerCoarse: () => true,
    });
    const detach = subject.attach(
      box,
      new PanGestureRecognizer({direction: 'horizontal'}),
    );
    pointer('pointerdown', box, {
      pointerType: 'touch',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    pointer('pointermove', box, {
      pointerType: 'touch',
      x: 40,
      y: 10,
      buttons: 1,
      time: 32,
    });
    pointer('pointerup', box, {pointerType: 'touch', x: 40, y: 10, time: 48});
    detach();
    await settle();
    __resetClickGuardForTest();
    expectNothingLeft(subject);
  });

  it('after a long press detached before its time', async () => {
    const {box} = mount('<div id="box"></div>');
    const subject = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => true,
    });
    const detach = subject.attach(
      box,
      new LongPressGestureRecognizer({name: 'press'}),
    );
    fingerDrag(box, 0, false);
    detach();
    await settle();
    __resetClickGuardForTest();
    expectNothingLeft(subject);
  });

  it('after a screen-edge pan comes and goes', async () => {
    const {box} = mount('<div id="box"></div>');
    const subject = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => true,
    });
    const detach = subject.attach(
      box,
      new ScreenEdgePanGestureRecognizer({name: 'edge', edges: ['leading']}),
    );
    detach();
    await settle();
    expectNothingLeft(subject);
  });

  it("after a recognizer detached before its element's author touch-action is read in the next frame", async () => {
    const {box} = mount('<div id="box" class="author"></div>');
    const subject = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => true,
    });
    const detach = subject.attach(
      box,
      new PanGestureRecognizer({direction: 'horizontal'}),
    );
    detach();
    await settle();
    expectNothingLeft(subject);
  });

  it('after a press tracker that keeps its touch, under a coarse pointer', async () => {
    const {box} = mount('<div id="box"></div>');
    const subject = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => true,
    });
    const detach = subject.attachConsumer(
      box,
      createPressTracker({
        getBounds: () => ({left: 0, top: 0, right: 100, bottom: 100}),
        keepsTouch: true,
        onHighlightChange: () => {},
      }),
    );
    fingerDrag(box, 0, true);
    detach();
    await settle();
    __resetClickGuardForTest();
    expectNothingLeft(subject);
  });

  it('after a window blur during a press, under a fine pointer', async () => {
    const {box} = mount('<div id="box"></div>');
    const subject = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => false,
    });
    const detach = subject.attach(box, new TapGestureRecognizer({name: 'tap'}));
    fingerDrag(box, 0, false);
    window.dispatchEvent(new Event('blur'));
    await settle();
    detach();
    await settle();
    __resetClickGuardForTest();
    expectNothingLeft(subject);
  });

  it('after a finger lifts on a touchscreen under a fine pointer', async () => {
    const {box} = mount('<div id="box"></div>');
    const subject = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => false,
    });
    const detach = subject.attach(
      box,
      new PanGestureRecognizer({direction: 'horizontal'}),
    );
    fingerDrag(box, 60, true);
    await settle();
    detach();
    await settle();
    __resetClickGuardForTest();
    expectNothingLeft(subject);
  });

  it('after a recognized tap from pointer events, detached before its touchend', async () => {
    const {box} = mount('<div id="box"></div>');
    const subject = new GestureHost(document, {
      clock,
      inputMode: 'pointer-events',
      isPrimaryPointerCoarse: () => true,
    });
    const detach = subject.attach(box, new TapGestureRecognizer({name: 'tap'}));
    pointer('pointerdown', box, {
      pointerType: 'touch',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    pointer('pointerup', box, {pointerType: 'touch', x: 10, y: 10, time: 40});
    detach();
    await settle();
    __resetClickGuardForTest();
    expectNothingLeft(subject);
  });

  it('after a finger-scroll watch is released', async () => {
    const {box, list} = mount(
      '<div id="list" style="overflow-y: auto"><div id="box"></div></div>',
    );
    const subject = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => true,
    });
    const detach = subject.attach(box, new TapGestureRecognizer({name: 'tap'}));
    const stopWatching = watchFingerScrolls(subject, list);
    fingerDrag(box, 0, true);
    stopWatching();
    detach();
    await settle();
    __resetClickGuardForTest();
    expectNothingLeft(subject);
  });

  it('after moving content a claiming recognizer lives in stops moving and detaches', async () => {
    const {sheet, box} = mount('<div id="sheet"><div id="box"></div></div>');
    const subject = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => true,
      presentedHitTesting: 'always',
    });
    const detach = subject.attach(
      box,
      new PanGestureRecognizer({direction: 'horizontal'}),
    );
    const stopMoving = registerPresentedOffset(sheet, {
      offset: () => ({x: 0, y: 100}),
      resolve: () => {},
    });
    stopMoving();
    detach();
    await settle();
    expectNothingLeft(subject);
  });

  it('after a window blur during a pen press, detached before the pen lifts', async () => {
    const {box} = mount('<div id="box"></div>');
    const subject = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => true,
    });
    const detach = subject.attach(box, new TapGestureRecognizer({name: 'tap'}));
    pointer('pointerdown', box, {
      pointerType: 'pen',
      x: 10,
      y: 10,
      buttons: 1,
      time: 0,
    });
    window.dispatchEvent(new Event('blur'));
    detach();
    await settle();
    __resetClickGuardForTest();
    expectNothingLeft(subject);
  });

  it('after a scroller a recognizer scrolled itself, detached within its frames', async () => {
    const {box} = mount('<div id="box"></div>');
    const subject = new GestureHost(document, {
      clock,
      isPrimaryPointerCoarse: () => true,
    });
    const detach = subject.attach(
      box,
      new PanGestureRecognizer({direction: 'horizontal'}),
    );
    subject.ownScroll(box);
    detach();
    await settle();
    expectNothingLeft(subject);
  });
});

describe("an element in another window's document", () => {
  /**
   * A same-origin iframe's document, as a component rendered into another
   * window's document has: its nodes and events belong to that window.
   */
  function frame(html: string) {
    const element = document.createElement('iframe');
    document.body.append(element);
    const doc = element.contentDocument as Document;
    const view = doc.defaultView as Window & typeof globalThis;
    doc.body.innerHTML = html;
    const subject = new GestureHost(doc, {
      clock,
      isPrimaryPointerCoarse: () => true,
    });
    // The finger-scroll watch reads the iframe's own window: a phone there.
    detachers.push(pointerQuery(true, view).restore);
    /** A touch event made by the iframe's own window. */
    const send = (
      type: 'touchstart' | 'touchmove' | 'touchend',
      target: EventTarget,
      changed: Contact[],
      all: Contact[],
      time: number,
    ) => {
      const event = new view.Event(type, {
        bubbles: true,
        cancelable: true,
        composed: true,
      });
      const toTouch = (contact: Contact) => ({
        identifier: contact.id,
        clientX: contact.x,
        clientY: contact.y,
        target: contact.target ?? target,
      });
      Object.defineProperty(event, 'changedTouches', {
        value: changed.map(toTouch),
      });
      Object.defineProperty(event, 'touches', {value: all.map(toTouch)});
      Object.defineProperty(event, 'timeStamp', {value: time});
      target.dispatchEvent(event);
    };
    detachers.push(() => element.remove());
    return {doc, view, subject, send};
  }

  it('recognizes a finger on an element in a same-origin iframe', () => {
    const {doc, subject, send} = frame('<div id="pad"></div>');
    const pad = doc.getElementById('pad') as HTMLElement;
    // Another realm: this window's classes do not match the iframe's nodes.
    expect(pad instanceof Element).toBe(false);
    const pan = new PanGestureRecognizer({name: 'pan'});
    const states: string[] = [];
    pan.addTransitionListener((_current, _from, to) => states.push(to));
    detachers.push(subject.attach(pad, pan));
    const down = {id: 1, x: 20, y: 20};
    send('touchstart', pad, [down], [down], 0);
    for (let step = 1; step <= 6; step++) {
      const at = {...down, x: 20 + step * 10};
      send('touchmove', pad, [at], [at], step * 16);
    }
    const up = {...down, x: 80};
    send('touchend', pad, [up], [], 112);
    expect(states[0]).toBe('began');
    expect(states).toContain('changed');
    expect(states.slice(-2)).toEqual(['ended', 'possible']);
  });

  it('reads a scroll in a same-origin iframe while a finger that landed inside is down as the finger’s', () => {
    const {doc, view, subject, send} = frame(
      '<div id="list"><div id="row"></div></div>',
    );
    const list = doc.getElementById('list') as HTMLElement;
    const row = doc.getElementById('row') as HTMLElement;
    detachers.push(watchFingerScrolls(subject, list));
    const finger = {id: 1, x: 10, y: 10};
    send('touchstart', row, [finger], [finger], 0);
    list.dispatchEvent(new view.Event('scroll'));
    expect(isFingerScroll(subject, list)).toBe(true);
    send('touchend', row, [finger], [], 120);
    list.dispatchEvent(new view.Event('scrollend'));
    expect(isFingerScroll(subject, list)).toBe(false);
  });

  it('compares a finger inside an open shadow root in a same-origin iframe along the flat tree', () => {
    const {doc, view, subject, send} = frame(
      '<div id="list"><div id="outer"></div></div>',
    );
    const list = doc.getElementById('list') as HTMLElement;
    const outer = doc.getElementById('outer') as HTMLElement;
    const shadow = outer.attachShadow({mode: 'open'});
    shadow.innerHTML = '<div id="row">x</div>';
    const row = shadow.getElementById('row') as HTMLElement;
    detachers.push(watchFingerScrolls(subject, list));
    const finger = {id: 1, x: 10, y: 10, target: outer};
    send('touchstart', row, [finger], [finger], 0);
    list.dispatchEvent(new view.Event('scroll'));
    expect(isFingerScroll(subject, list)).toBe(true);
  });
});
