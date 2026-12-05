// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file contactTracker.ts
 * @input One document's touch and pointer contacts as a gesture user hands
 *   them over, the listeners a finger's target carries for it, and a reader
 *   of the live contacts
 * @output createContactRecords and the steps that track contacts on them,
 *   and the event helpers landedOn, touchesOf, isSamePlace, hasStylusTouch,
 *   eventTime and coalescedHistory
 * @position The contact tracking of GestureHost.ts: which contact each finger
 *   and pointer is, which channel samples it, and the listeners on its
 *   target. In its own module, so a gesture user with no arena tracks
 *   contacts the same way, and keeps only the steps it calls.
 */

import {containsAlongFlatTree} from '../utils/flatTree';
import type {EventClock} from '../utils/inputAge';
import {isNode} from '../utils/nodeType';
import type {GestureTouch, PointerKind, TouchInput, TouchSample} from './types';

/** Where a contact landed: its place and the node it landed on. */
export interface PlacedContact {
  readonly x: number;
  readonly y: number;
  readonly target: unknown;
}

/** A touchstart and a pointerdown describe one finger: same target, same spot. */
export function isSamePlace(a: PlacedContact, b: PlacedContact): boolean {
  return (
    a.target === b.target &&
    Math.abs(a.x - b.x) <= 1 &&
    Math.abs(a.y - b.y) <= 1
  );
}

export type StylusTouch = Touch & {touchType?: string};

export function hasStylusTouch(event: TouchEvent): boolean {
  return touchesOf(event.changedTouches).some(
    touch => (touch as StylusTouch).touchType === 'stylus',
  );
}

/**
 * What an event, or one of its touches, landed on. Inside an open shadow root
 * the document's listeners see the shadow host, in `event.target` and in a
 * touch's `target` alike, while the composed path starts at the element
 * itself. A touch whose target is not the event's (another finger) keeps its
 * own.
 */
export function landedOn(
  event: Event,
  retargeted: EventTarget | null = event.target,
): EventTarget | null {
  if (retargeted !== event.target) {
    return retargeted;
  }
  return event.composedPath()[0] ?? retargeted;
}

/**
 * An event's time on the arena's clock: `timing.now()`, with `timing` the
 * clock of the event's own window. Some engines and DOM emulators stamp
 * events in epoch milliseconds instead.
 */
export function eventTime(event: Event, timing: EventClock | null): number {
  const time = event.timeStamp;
  if (time > 1e12 && timing != null && timing.timeOrigin > 0) {
    return time - timing.timeOrigin;
  }
  return time;
}

/** A touch list as an array; a synthetic event may carry none. */
export function touchesOf(list: TouchList | null | undefined): Touch[] {
  return list == null ? [] : Array.from(list);
}

export function coalescedHistory(
  event: PointerEvent,
  timing: EventClock | null,
): TouchSample[] {
  if (typeof event.getCoalescedEvents !== 'function') {
    return [];
  }
  const coalesced = event.getCoalescedEvents();
  return coalesced.slice(0, -1).map(sample => ({
    x: sample.clientX,
    y: sample.clientY,
    time: eventTime(sample, timing),
  }));
}

/**
 * The listeners a finger's target carries for its fingers. A finger's events
 * go to the element it landed on even after that element leaves the
 * document, and then never reach the document, so the target's own listeners
 * hear them. Each is one stable function, so it can be removed again.
 */
export interface TargetTouchListeners {
  /** A non-passive `touchmove`, which may cancel the move. */
  readonly move: (event: Event) => void;
  /** A passive `touchmove`, which a scroll never waits on. */
  readonly movePassive: (event: Event) => void;
  /** A non-passive `touchend`, which may cancel the lift's click. */
  readonly end: (event: Event) => void;
  /** A passive `touchend`. */
  readonly endPassive: (event: Event) => void;
  readonly cancel: (event: Event) => void;
}

/**
 * How a finger's target listens for that finger. A listener is non-passive
 * only where its user may cancel the event for the finger.
 */
export interface ListenerMode {
  /** A non-passive `touchmove`: the user may cancel the finger's moves. */
  readonly isBlocking: boolean;
  /** A non-passive `touchend`: the user may cancel the lift's click. */
  readonly isClaiming: boolean;
}

/** What the tracker reads of a live contact. */
export type LiveContact = Pick<
  GestureTouch,
  'id' | 'pointerType' | 'phase' | 'target' | 'x' | 'y'
>;

export interface ContactRecordsOptions {
  readonly listeners: TargetTouchListeners;
  /** The live contacts, as the tracker's user holds them. */
  readonly liveContacts: () => ReadonlyArray<LiveContact>;
  /** Whether fingers come from their Touch Events, not their pointer events. */
  readonly usesTouchEvents: () => boolean;
  /** Told first when the tracker forgets a finger's contact. */
  readonly onForget?: (id: number) => void;
}

/**
 * Which contact each finger and pointer is, by contact id, and how each
 * finger is followed: the channel its samples come from, and the listeners
 * on the element it landed on. The steps below decide nothing about a
 * contact. Their user (the gesture host) says which contacts to track and in
 * which listener mode. The records are its user's to read; a leak check
 * counts them.
 */
export interface ContactRecords extends ContactRecordsOptions {
  /** Touch.identifier → arena id, for live fingers. */
  readonly touchIds: Map<number, number>;
  /**
   * Fingers cancelled because the app lost focus, kept until the browser
   * ends them: a browser that keeps such a touch alive must not let its
   * lift click: nothing acts. Its user takes each one at that lift.
   */
  readonly cancelledFingers: Set<number>;
  /**
   * The pens and pointer-read fingers that the app's lost focus cancelled,
   * by pointer id. Each is kept until its lift, which must not click either,
   * or until a new press.
   */
  readonly cancelledPointers: Map<number, PointerKind>;
  /** Touch.identifier → the element the finger landed on. */
  readonly touchTargets: Map<number, EventTarget>;
  /**
   * Finger targets with listeners of their own: how many fingers each, and
   * how many of those take each listener in its non-passive mode.
   */
  readonly watched: Map<
    EventTarget,
    {count: number; blocking: number; claiming: number}
  >;
  /**
   * Fingers whose target's `touchmove` listener is non-passive: their user
   * may cancel a move (a recognizer that claims a finger while it moves).
   * Any other finger's moves get a passive listener, so a scroll starting
   * there never waits on the main thread.
   */
  readonly blockingFingers: Set<number>;
  /**
   * Fingers whose target's `touchend` listener is non-passive: their user
   * may cancel a lift's click (a participant that could claim: a recognizer
   * that claims touches, or a press consumer). A touch only watchers follow
   * gets a passive one.
   */
  readonly claimingFingers: Set<number>;
  /** Touch events already handled (the document's and the target's listeners both see one). */
  readonly processed: WeakSet<Event>;
  /** pointerId → arena id, for live mouse and pen contacts. */
  readonly pointerIds: Map<number, number>;
  /** Each contact's kind: a blur refuses a pen's or a pointer-read finger's lift, never a mouse's. */
  readonly pointerKinds: Map<number, PointerKind>;
  /**
   * A finger's pointerId → its arena id, once its pointerdown and its
   * touchstart are paired. Chromium sends no `touchmove` until a finger has
   * travelled its slop (about 16 px), but sends every `pointermove`, so a
   * paired finger is sampled from its pointer events (`pointerFed`); and its
   * `pointercancel` is the browser's claim of exactly that finger.
   */
  readonly fingerPointers: Map<number, number>;
  /** Finger pointerdowns still waiting for their touchstart. */
  readonly pendingPointers: Map<number, PlacedContact>;
  /**
   * A paired finger's lift, at its `pointerup`: the place and clock its moves
   * came on. Linux WebKit stamps the `touchend` that follows only after the
   * page's pointerup listeners finish. A busy listener would then make a flick
   * read as a resting finger. Read at the touchend, dropped with the finger.
   */
  readonly liftStamps: Map<number, {x: number; y: number; time: number}>;
  /** Fingers still waiting for their pointerdown, by arena id. */
  readonly unpairedTouches: Map<number, PlacedContact>;
  /** The last sample fed per contact: a contact's time never runs back. */
  readonly lastFed: Map<number, TouchSample>;
  /**
   * Fingers whose samples come from their pointer events. A finger the
   * browser reports on both channels is sampled from ONE: the pointer
   * channel, where its pointerdown paired with its touchstart; touch events
   * sample only a finger no pointer event reported (no Pointer Events). The
   * other channel keeps its control duties (cancelling, claiming, the
   * browser's takeover) but never feeds a sample, so the two copies of one
   * move cannot both reach a velocity, however far apart they arrive.
   */
  readonly pointerFed: Set<number>;
  nextId: number;
}

/** Empty records for one document's contacts. */
export function createContactRecords(
  options: ContactRecordsOptions,
): ContactRecords {
  return {
    ...options,
    touchIds: new Map(),
    cancelledFingers: new Set(),
    cancelledPointers: new Map(),
    touchTargets: new Map(),
    watched: new Map(),
    blockingFingers: new Set(),
    claimingFingers: new Set(),
    processed: new WeakSet(),
    pointerIds: new Map(),
    pointerKinds: new Map(),
    fingerPointers: new Map(),
    pendingPointers: new Map(),
    liftStamps: new Map(),
    unpairedTouches: new Map(),
    lastFed: new Map(),
    pointerFed: new Set(),
    nextId: 1,
  };
}

/** A new contact id. */
export function newContactId(records: ContactRecords): number {
  return records.nextId++;
}

/** Whether this event is new to the records (and mark it handled). */
export function takeEvent(records: ContactRecords, event: Event): boolean {
  if (records.processed.has(event)) {
    return false;
  }
  records.processed.add(event);
  return true;
}

/**
 * Keeps one `touchmove` listener on a watched target: the blocking one while
 * a finger on it could be claimed as it moves, a passive one otherwise, so a
 * scroll starting there never waits on the main thread.
 */
function swapTargetTouchMove(
  {listeners}: ContactRecords,
  target: EventTarget,
  wasBlocking: boolean,
  isBlocking: boolean,
): void {
  if (wasBlocking === isBlocking) {
    return;
  }
  target.removeEventListener(
    'touchmove',
    wasBlocking ? listeners.move : listeners.movePassive,
  );
  target.addEventListener(
    'touchmove',
    isBlocking ? listeners.move : listeners.movePassive,
    {passive: !isBlocking},
  );
}

/**
 * Keeps one `touchend` listener on a watched target: the cancelable one while
 * a finger on it has a participant that could claim (a lift whose click must
 * not happen cancels its `touchend`), a passive one while only watchers
 * follow its fingers.
 */
function swapTargetTouchEnd(
  {listeners}: ContactRecords,
  target: EventTarget,
  wasClaiming: boolean,
  isClaiming: boolean,
): void {
  if (wasClaiming === isClaiming) {
    return;
  }
  target.removeEventListener(
    'touchend',
    wasClaiming ? listeners.end : listeners.endPassive,
  );
  target.addEventListener(
    'touchend',
    isClaiming ? listeners.end : listeners.endPassive,
    {passive: !isClaiming},
  );
}

/**
 * Gives a tracked finger's target its listeners, in the non-passive mode of
 * each where the user may cancel that event for this finger.
 */
function watchTarget(
  records: ContactRecords,
  identifier: number,
  target: EventTarget | null,
  isBlocking: boolean,
  isClaiming: boolean,
): void {
  if (target == null || typeof target.addEventListener !== 'function') {
    return;
  }
  const {listeners} = records;
  records.touchTargets.set(identifier, target);
  const state = records.watched.get(target);
  if (state == null) {
    records.watched.set(target, {
      count: 1,
      blocking: isBlocking ? 1 : 0,
      claiming: isClaiming ? 1 : 0,
    });
    if (isBlocking) {
      records.blockingFingers.add(identifier);
    }
    if (isClaiming) {
      records.claimingFingers.add(identifier);
    }
    target.addEventListener(
      'touchmove',
      isBlocking ? listeners.move : listeners.movePassive,
      {passive: !isBlocking},
    );
    target.addEventListener(
      'touchend',
      isClaiming ? listeners.end : listeners.endPassive,
      {passive: !isClaiming},
    );
    target.addEventListener('touchcancel', listeners.cancel, {
      passive: true,
    });
    return;
  }
  const wasBlocking = state.blocking > 0;
  const wasClaiming = state.claiming > 0;
  state.count += 1;
  if (isBlocking) {
    state.blocking += 1;
    records.blockingFingers.add(identifier);
  }
  if (isClaiming) {
    state.claiming += 1;
    records.claimingFingers.add(identifier);
  }
  swapTargetTouchMove(records, target, wasBlocking, state.blocking > 0);
  swapTargetTouchEnd(records, target, wasClaiming, state.claiming > 0);
}

function unwatchTarget(records: ContactRecords, identifier: number): void {
  const target = records.touchTargets.get(identifier);
  if (target == null) {
    return;
  }
  const {listeners} = records;
  records.touchTargets.delete(identifier);
  const state = records.watched.get(target);
  if (state == null) {
    return;
  }
  const wasBlocking = state.blocking > 0;
  const wasClaiming = state.claiming > 0;
  state.count -= 1;
  if (records.blockingFingers.delete(identifier)) {
    state.blocking -= 1;
  }
  if (records.claimingFingers.delete(identifier)) {
    state.claiming -= 1;
  }
  if (state.count > 0) {
    swapTargetTouchMove(records, target, wasBlocking, state.blocking > 0);
    swapTargetTouchEnd(records, target, wasClaiming, state.claiming > 0);
    return;
  }
  records.watched.delete(target);
  target.removeEventListener(
    'touchmove',
    wasBlocking ? listeners.move : listeners.movePassive,
  );
  target.removeEventListener(
    'touchend',
    wasClaiming ? listeners.end : listeners.endPassive,
  );
  target.removeEventListener('touchcancel', listeners.cancel);
}

function pairTouch(
  records: ContactRecords,
  id: number,
  place: PlacedContact,
): void {
  for (const [pointerId, pending] of records.pendingPointers) {
    if (isSamePlace(pending, place)) {
      records.pendingPointers.delete(pointerId);
      records.fingerPointers.set(pointerId, id);
      records.pointerFed.add(id);
      return;
    }
  }
  records.unpairedTouches.set(id, place);
}

function pairPointer(
  records: ContactRecords,
  pointerId: number,
  place: PlacedContact,
): void {
  for (const [id, unpaired] of records.unpairedTouches) {
    if (isSamePlace(unpaired, place)) {
      records.unpairedTouches.delete(id);
      records.fingerPointers.set(pointerId, id);
      records.pointerFed.add(id);
      return;
    }
  }
  records.pendingPointers.set(pointerId, place);
}

/** Forget a contact's pairing and echo state. */
function forgetContact(records: ContactRecords, id: number): void {
  records.lastFed.delete(id);
  records.pointerFed.delete(id);
  records.liftStamps.delete(id);
  records.unpairedTouches.delete(id);
  for (const [pointerId, paired] of records.fingerPointers) {
    if (paired === id) {
      records.fingerPointers.delete(pointerId);
    }
  }
}

/**
 * Stop tracking a finger by its Touch.identifier, its target's listeners and
 * its pairing; returns its contact.
 */
export function forgetFinger(
  records: ContactRecords,
  identifier: number,
): number | undefined {
  const id = records.touchIds.get(identifier);
  records.touchIds.delete(identifier);
  unwatchTarget(records, identifier);
  if (id != null) {
    records.onForget?.(id);
    forgetContact(records, id);
  }
  return id;
}

/** Forgets each finger by Touch.identifier; returns the contacts it tracked. */
function forgetFingers(
  records: ContactRecords,
  identifiers: ReadonlyArray<number>,
): number[] {
  const ids: number[] = [];
  for (const identifier of identifiers) {
    const id = forgetFinger(records, identifier);
    if (id != null) {
      ids.push(id);
    }
  }
  return ids;
}

/**
 * Under `inputMode: 'pointer-events'` a finger comes from its pointer events,
 * so its touches carry no id of ours: the live finger it is, the nearest
 * pointer-fed finger on the same target. Its touchmoves can then be cancelled
 * once a recognizer claims it.
 */
function pointerFingerAt(
  records: ContactRecords,
  touch: Touch,
): number | undefined {
  let best: LiveContact | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const finger of records.liveContacts()) {
    if (
      finger.pointerType !== 'touch' ||
      finger.phase === 'ended' ||
      finger.phase === 'cancelled' ||
      !isNode(finger.target) ||
      !isNode(touch.target) ||
      // Along the flat tree, both ways: the finger's target can be inside
      // an open shadow root while its touches reach the host retargeted.
      !(
        containsAlongFlatTree(finger.target, touch.target) ||
        containsAlongFlatTree(touch.target, finger.target)
      )
    ) {
      continue;
    }
    const d = Math.hypot(finger.x - touch.clientX, finger.y - touch.clientY);
    if (d < bestDistance) {
      best = finger;
      bestDistance = d;
    }
  }
  return best?.id;
}

/**
 * Which live finger a touch `pointercancel` is about. The pointer keeps the
 * target the finger landed on (implicit capture), as the Touch does; among
 * fingers on that target, the nearest. WebKit also numbers the pointer like
 * the Touch, which settles what position cannot.
 */
function touchForCancelledPointer(
  records: ContactRecords,
  event: PointerEvent,
): number | null {
  let best: LiveContact | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const touch of records.liveContacts()) {
    if (
      touch.pointerType !== 'touch' ||
      touch.phase === 'ended' ||
      touch.phase === 'cancelled' ||
      touch.target !== landedOn(event)
    ) {
      continue;
    }
    const d = Math.hypot(touch.x - event.clientX, touch.y - event.clientY);
    if (d < bestDistance) {
      best = touch;
      bestDistance = d;
    }
  }
  if (best != null) {
    return best.id;
  }
  return records.touchIds.get(event.pointerId) ?? null;
}

// --- Fingers from Touch Events ----------------------------------------------

/**
 * A finger number still tracked began again: the touch it named ended where
 * no listener could hear it. Forgets that contact and returns it.
 */
export function restartFinger(
  records: ContactRecords,
  identifier: number,
): number | undefined {
  records.cancelledFingers.delete(identifier);
  return forgetFinger(records, identifier);
}

/**
 * Tracks a finger from its `touchstart`: a new contact id, the listeners on
 * the element the engine hit in `mode`, its first sample, and its pairing
 * with its pointer events. The finger's events keep going to that element.
 */
export function trackFinger(
  records: ContactRecords,
  touch: Touch,
  native: EventTarget | null,
  mode: ListenerMode,
  time: number,
): number {
  const id = newContactId(records);
  records.touchIds.set(touch.identifier, id);
  watchTarget(
    records,
    touch.identifier,
    native,
    mode.isBlocking,
    mode.isClaiming,
  );
  records.lastFed.set(id, {x: touch.clientX, y: touch.clientY, time});
  pairTouch(records, id, {x: touch.clientX, y: touch.clientY, target: native});
  return id;
}

/** A `touchmove`'s tracked fingers, each where it moved to. */
export function fingerMoves(
  records: ContactRecords,
  event: TouchEvent,
  time: number,
): TouchInput[] {
  const inputs: TouchInput[] = [];
  for (const touch of touchesOf(event.changedTouches)) {
    const id = records.touchIds.get(touch.identifier);
    if (id == null) {
      continue;
    }
    inputs.push({id, x: touch.clientX, y: touch.clientY, time});
  }
  return inputs;
}

/** The moves touch events sample: a finger its pointer events sample is fed from there. */
export function touchSampled(
  records: ContactRecords,
  inputs: ReadonlyArray<TouchInput>,
): TouchInput[] {
  return inputs.filter(input => !records.pointerFed.has(input.id));
}

/** The contact a touch is, or undefined for a touch the records do not know. */
export function fingerOf(
  records: ContactRecords,
  touch: Touch,
): number | undefined {
  return (
    records.touchIds.get(touch.identifier) ??
    // Where fingers come from pointer events (inputMode 'pointer-events', or
    // 'auto' with no ontouchstart), the touch is matched to its pointer.
    (records.usesTouchEvents() ? undefined : pointerFingerAt(records, touch))
  );
}

/**
 * A lifting finger's last sample, or null for a finger the records do not
 * know. A paired finger lifts where and when its `pointerup` came.
 */
export function liftOf(
  records: ContactRecords,
  touch: Touch,
  time: number,
): TouchInput | null {
  const id = records.touchIds.get(touch.identifier);
  if (id == null) {
    return null;
  }
  const lift = records.liftStamps.get(id);
  return {
    id,
    x: lift?.x ?? touch.clientX,
    y: lift?.y ?? touch.clientY,
    time: lift?.time ?? time,
  };
}

/**
 * The fingers a `touchcancel` ends, forgotten. A cancel that names no finger
 * is the system taking them all.
 */
export function fingersCancelled(
  records: ContactRecords,
  event: TouchEvent,
): number[] {
  const listed = touchesOf(event.changedTouches);
  const identifiers =
    listed.length > 0
      ? listed.map(touch => touch.identifier)
      : [...records.touchIds.keys()];
  if (listed.length === 0) {
    records.cancelledFingers.clear();
  }
  for (const identifier of identifiers) {
    records.cancelledFingers.delete(identifier);
  }
  return forgetFingers(records, identifiers);
}

/**
 * The tracked fingers the event says are no longer down, forgotten. `touches`
 * lists every finger on the screen; one missing from it (and not lifting in
 * this very event) ended where we could not see it. A cancelled finger no
 * longer down is dropped.
 */
export function dropFingersNotDown(
  records: ContactRecords,
  event: TouchEvent,
): number[] {
  if (
    event.touches == null ||
    (records.touchIds.size === 0 && records.cancelledFingers.size === 0)
  ) {
    return [];
  }
  const down = new Set<number>();
  for (const touch of touchesOf(event.touches)) {
    down.add(touch.identifier);
  }
  for (const touch of touchesOf(event.changedTouches)) {
    down.add(touch.identifier);
  }
  for (const identifier of [...records.cancelledFingers]) {
    if (!down.has(identifier)) {
      records.cancelledFingers.delete(identifier);
    }
  }
  return forgetFingers(
    records,
    [...records.touchIds.keys()].filter(identifier => !down.has(identifier)),
  );
}

// --- Pointers -----------------------------------------------------------------

/** A finger's `pointerdown`: paired with its `touchstart`, whichever comes first. */
export function fingerPointerDown(
  records: ContactRecords,
  event: PointerEvent,
): void {
  pairPointer(records, event.pointerId, {
    x: event.clientX,
    y: event.clientY,
    target: landedOn(event),
  });
}

/** A paired finger's `pointermove`: its sample, with the coalesced ones before it. */
export function fingerPointerMove(
  records: ContactRecords,
  event: PointerEvent,
  timing: EventClock | null,
): TouchInput | null {
  const id = records.fingerPointers.get(event.pointerId);
  if (id == null) {
    return null;
  }
  return {
    id,
    x: event.clientX,
    y: event.clientY,
    time: eventTime(event, timing),
    history: coalescedHistory(event, timing),
  };
}

/**
 * A finger's `pointerup`. The lift itself is the `touchend`'s: it alone can
 * cancel the click. Its place and time are this event's, where the finger's
 * moves were read.
 */
export function fingerPointerUp(
  records: ContactRecords,
  event: PointerEvent,
  timing: EventClock | null,
): void {
  const id = records.fingerPointers.get(event.pointerId);
  if (id != null && records.pointerFed.has(id)) {
    records.liftStamps.set(id, {
      x: event.clientX,
      y: event.clientY,
      time: eventTime(event, timing),
    });
  }
  records.fingerPointers.delete(event.pointerId);
  records.pendingPointers.delete(event.pointerId);
}

/**
 * A finger's `pointercancel`: the browser took that finger, returned here.
 * The pointer channel ends while the finger keeps moving (the browser scrolls
 * with it): its touch events, now the only channel, sample it, as a watcher
 * following the scroll to the lift needs.
 */
export function fingerPointerCancel(
  records: ContactRecords,
  event: PointerEvent,
): number | null {
  const id =
    records.fingerPointers.get(event.pointerId) ??
    touchForCancelledPointer(records, event);
  records.fingerPointers.delete(event.pointerId);
  records.pendingPointers.delete(event.pointerId);
  if (id != null) {
    records.pointerFed.delete(id);
  }
  return id;
}

/** Tracks a pen, a mouse, or a finger read from its pointer events. */
export function trackPointer(
  records: ContactRecords,
  pointerId: number,
  kind: PointerKind,
): number {
  const id = newContactId(records);
  records.pointerIds.set(pointerId, id);
  records.pointerKinds.set(pointerId, kind);
  return id;
}

export function forgetPointer(
  records: ContactRecords,
  pointerId: number,
): void {
  records.pointerIds.delete(pointerId);
  records.pointerKinds.delete(pointerId);
}

/**
 * The Pointer Events `pointerId` of a contact: a mouse's or a pen's own, and
 * for a finger driven by touch events the pointer its touch was paired with
 * (null before the pairing, or without Pointer Events).
 */
export function pointerIdOf(
  records: ContactRecords,
  id: number,
): number | null {
  for (const [pointerId, arenaId] of records.fingerPointers) {
    if (arenaId === id) {
      return pointerId;
    }
  }
  for (const [pointerId, arenaId] of records.pointerIds) {
    if (arenaId === id) {
      return pointerId;
    }
  }
  return null;
}

// --- Lost focus ---------------------------------------------------------------

/**
 * The app lost focus: notes the live pens and pointer-read fingers as
 * cancelled, since the browser may keep one down and its lift must not
 * click. A mouse button held through the blur keeps its click. Returns the
 * live pointer contacts.
 */
export function cancelPointers(records: ContactRecords): number[] {
  for (const [pointerId, kind] of records.pointerKinds) {
    if (kind !== 'mouse') {
      records.cancelledPointers.set(pointerId, kind);
    }
  }
  return [...records.pointerIds.values()];
}

/**
 * The app lost focus: forgets every finger and notes it as cancelled. The
 * browser may keep the touch alive: its lift must not click. Returns their
 * contacts.
 */
export function cancelFingers(records: ContactRecords): number[] {
  const identifiers = [...records.touchIds.keys()];
  for (const identifier of identifiers) {
    records.cancelledFingers.add(identifier);
  }
  return forgetFingers(records, identifiers);
}

/** Forgets every pointer, every pairing and every sample. */
export function forgetPointers(records: ContactRecords): void {
  records.pointerIds.clear();
  records.pointerKinds.clear();
  records.fingerPointers.clear();
  records.pendingPointers.clear();
  records.unpairedTouches.clear();
  records.lastFed.clear();
  records.pointerFed.clear();
  records.liftStamps.clear();
}

/** Forgets the cancelled fingers and pointers whose lifts were still owed. */
export function forgetCancelled(records: ContactRecords): void {
  records.cancelledFingers.clear();
  records.cancelledPointers.clear();
}

/**
 * The moves to feed from a contact's sampling channel, in time order: a move
 * older than the contact's last fed sample is dropped.
 */
export function samplesToFeed(
  records: ContactRecords,
  inputs: ReadonlyArray<TouchInput>,
): TouchInput[] {
  return inputs.filter(input => {
    const last = records.lastFed.get(input.id);
    if (last != null && input.time < last.time) {
      return false;
    }
    records.lastFed.set(input.id, {x: input.x, y: input.y, time: input.time});
    return true;
  });
}
