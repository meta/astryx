// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file dragWatcher.ts
 * @input One element's finger and pen contacts, read from the window's Touch
 *   and Pointer Events through the shared contact tracker
 * @output watchDrags: follows a one-contact drag that lands on the element,
 *   as a pan that never claims, and reports it began, moved, ended or was
 *   cancelled. It cancels and claims nothing: the page scrolls as before.
 * @position Internal to Chat: the keyboard dismissal's drags. It needs no
 *   gesture host, arena or recognizer.
 *
 * SYNC: When modified, update /packages/core/src/Chat/transcriptDismiss.ts
 */

import {
  coalescedHistory,
  type ContactRecords,
  createContactRecords,
  eventTime,
  landedOn,
  type StylusTouch,
  touchesOf,
  cancelFingers,
  cancelPointers,
  dropFingersNotDown,
  fingerMoves,
  fingerPointerCancel,
  fingerPointerDown,
  fingerPointerMove,
  fingerPointerUp,
  fingersCancelled,
  forgetCancelled,
  forgetFinger,
  forgetPointer,
  forgetPointers,
  isSamePlace,
  liftOf,
  restartFinger,
  samplesToFeed,
  takeEvent,
  touchSampled,
  trackFinger,
  trackPointer,
} from '../gestures/contactTracker';
import {hysteresisTravel, reachesHysteresis} from '../gestures/geometry';
import {VelocityTracker} from '../gestures/VelocityTracker';
import type {Point, TouchInput} from '../gestures/types';
import {UIKIT_PAN} from '../motion/uikit/gestures';
import {isCoarsePointer, watchCoarsePointer} from '../utils/coarsePointer';
import {containsAlongFlatTree} from '../utils/flatTree';
import {clockOf} from '../utils/inputAge';
import {subscribeInput} from '../utils/inputStream';
import {isNode} from '../utils/nodeType';
import {isPrimaryClick} from '../utils/primaryClick';

/** A contact a drag follows. */
export interface DragContact {
  readonly id: number;
  readonly pointerType: 'touch' | 'pen';
  /** What the contact landed on: the composed target. */
  readonly target: EventTarget | null;
  readonly startX: number;
  readonly startY: number;
  /** When it landed, on the event clock (ms). */
  readonly startTime: number;
  x: number;
  y: number;
  /** Its latest sample's time. */
  time: number;
  phase: 'began' | 'moved' | 'ended' | 'cancelled';
}

export type DragState = 'began' | 'changed' | 'ended' | 'cancelled';

/** A drag as its follower reads it at each state. */
export interface Drag {
  readonly state: DragState;
  readonly contact: DragContact;
  /** Where the contact is, or where it lifted. */
  location(): Point;
  /**
   * Movement since the drag began, client px. The travel that began it is
   * left out, up to the threshold per axis, as UIKit's pan does.
   */
  translation(): Point;
  /** UIKit's velocity in px/s; at the lift, 0 for a finger that rested. */
  velocity(): Point;
}

/** One drag a watcher follows, decided by its own `accepts`. */
export interface DragFollower {
  /** Whether to follow a contact that lands on the element. */
  readonly accepts: (contact: DragContact) => boolean;
  /** Called as the followed drag begins, moves, ends or is cancelled. */
  readonly onDrag: (drag: Drag) => void;
}

interface Follow {
  readonly follower: DragFollower;
  contact: DragContact | null;
  /** `failed`: a second finger came first; it waits for its contact to end. */
  state: 'possible' | 'began' | 'changed' | 'failed';
  origin: Point;
  raw: Point;
  offset: Point;
  releaseTime: number | undefined;
  readonly tracker: VelocityTracker;
}

/** A pen's `stylus` touch (WebKit), and what it landed on. */
interface PenTouch {
  readonly touch: Touch;
  readonly native: EventTarget | null;
}

const ZERO: Point = {x: 0, y: 0};

/**
 * Follows the drags of `followers` on `element`, each a one-contact pan that
 * never claims: it begins once the contact has travelled UIKit's 10 px on an
 * axis, and leaves that travel out of its translation. Before it begins, a
 * second finger anywhere fails it; once it moves, a second contact is
 * ignored. A mouse never reaches it. Each finger's own element keeps passive
 * listeners for it, so a finger whose element leaves the page still ends.
 * A pen the browser takes for a scroll is followed from its touch, as a
 * finger is. Returns a function that stops following.
 */
export function watchDrags(
  element: Element,
  followers: ReadonlyArray<DragFollower>,
): () => void {
  const doc = element.ownerDocument;
  const view = doc.defaultView;
  if (view == null) {
    return () => {};
  }
  const usesTouchEvents = 'ontouchstart' in view;
  const live = new Map<number, DragContact>();
  const follows: Follow[] = followers.map(follower => ({
    follower,
    contact: null,
    state: 'possible',
    origin: ZERO,
    raw: ZERO,
    offset: ZERO,
    releaseTime: undefined,
    tracker: new VelocityTracker(),
  }));
  const timeOf = (event: Event): number => eventTime(event, clockOf(doc));
  // Set once the listeners exist: an armed press stops listening once its
  // contacts end.
  let releaseArmed = (): void => {};

  const report = (follow: Follow, state: DragState): void => {
    const contact = follow.contact;
    if (contact == null) {
      return;
    }
    follow.follower.onDrag({
      state,
      contact,
      location: () => ({x: contact.x, y: contact.y}),
      translation: () => ({
        x: follow.raw.x + follow.offset.x,
        y: follow.raw.y + follow.offset.y,
      }),
      velocity: () => follow.tracker.velocity(follow.releaseTime),
    });
  };

  const stop = (follow: Follow): void => {
    follow.contact = null;
    follow.state = 'possible';
    follow.origin = ZERO;
    follow.raw = ZERO;
    follow.offset = ZERO;
    follow.releaseTime = undefined;
    follow.tracker.reset();
  };

  const began = (contact: DragContact): void => {
    for (const follow of follows) {
      if (follow.contact != null) {
        // A moving drag keeps its contact; a second one before it begins
        // fails it.
        if (follow.state === 'possible' && follow.follower.accepts(contact)) {
          follow.state = 'failed';
        }
        continue;
      }
      if (!follow.follower.accepts(contact)) {
        continue;
      }
      follow.contact = contact;
      follow.origin = {x: contact.x, y: contact.y};
      follow.tracker.add(contact.x, contact.y, contact.time);
    }
  };

  const moved = (inputs: ReadonlyArray<TouchInput>): void => {
    for (const input of samplesToFeed(contacts, inputs)) {
      const contact = live.get(input.id);
      if (contact == null) {
        continue;
      }
      contact.x = input.x;
      contact.y = input.y;
      contact.time = input.time;
      contact.phase = 'moved';
      for (const follow of follows) {
        if (follow.contact !== contact) {
          continue;
        }
        follow.tracker.add(contact.x, contact.y, contact.time);
        follow.raw = {
          x: contact.x - follow.origin.x,
          y: contact.y - follow.origin.y,
        };
        if (follow.state === 'failed') {
          continue;
        }
        if (follow.state !== 'possible') {
          follow.state = 'changed';
          report(follow, 'changed');
          continue;
        }
        const limit = UIKIT_PAN.hysteresis.value;
        if (!reachesHysteresis(follow.raw, limit)) {
          continue;
        }
        // UIKit's start at .began, as PanGestureRecognizer's.
        const swallowed = hysteresisTravel(follow.raw, limit);
        follow.offset = {x: -swallowed.x, y: -swallowed.y};
        follow.state = 'began';
        report(follow, 'began');
      }
    }
  };

  /** Ends or cancels the drag that follows `contact`, once it has begun. */
  const finish = (contact: DragContact, state: 'ended' | 'cancelled'): void => {
    for (const follow of follows) {
      if (follow.contact !== contact) {
        continue;
      }
      if (follow.state === 'began' || follow.state === 'changed') {
        if (state === 'ended') {
          follow.releaseTime = contact.time;
        }
        report(follow, state);
      }
      stop(follow);
    }
  };

  const ended = (lifts: ReadonlyArray<TouchInput>): void => {
    releaseArmed();
    for (const lift of [...lifts].sort((a, b) => a.time - b.time)) {
      const contact = live.get(lift.id);
      if (contact == null) {
        continue;
      }
      live.delete(lift.id);
      contact.x = lift.x;
      contact.y = lift.y;
      contact.time = lift.time;
      contact.phase = 'ended';
      finish(contact, 'ended');
    }
  };

  const cancelled = (ids: ReadonlyArray<number>): void => {
    releaseArmed();
    for (const id of ids) {
      const contact = live.get(id);
      if (contact == null) {
        continue;
      }
      live.delete(id);
      contact.phase = 'cancelled';
      finish(contact, 'cancelled');
    }
  };

  /** Before a drag begins, a second finger anywhere leaves both to the page. */
  const failLoneFingerDrags = (): void => {
    for (const follow of follows) {
      if (
        follow.state === 'possible' &&
        follow.contact?.pointerType === 'touch'
      ) {
        follow.state = 'failed';
      }
    }
  };

  /** Whether a contact landed on the watched element. */
  const isOnElement = (target: EventTarget | null): boolean =>
    isNode(target) && containsAlongFlatTree(element, target);

  const contactAt = (
    id: number,
    pointerType: 'touch' | 'pen',
    target: EventTarget | null,
    x: number,
    y: number,
    time: number,
  ): DragContact => {
    const contact: DragContact = {
      id,
      pointerType,
      target,
      startX: x,
      startY: y,
      startTime: time,
      x,
      y,
      time,
      phase: 'began',
    };
    live.set(id, contact);
    return contact;
  };

  // A browser reports a pen twice: as pen pointer events, which sample it,
  // and as a touch, which WebKit marks `stylus` and Chrome on Android does
  // not. When the browser takes the pen for a scroll, its pointer events end
  // at `pointercancel`, and its touch goes on to the lift, as a finger's
  // does. So the watcher keeps the pen's touch until it ends: a marked touch,
  // or one where the live pen came down, as the tracker pairs a finger's.
  let penTouch: PenTouch | null = null;
  // Where the live pen came down, while its touch is not kept yet.
  let penDown: {x: number; y: number; target: EventTarget | null} | null = null;

  const forgetPenTouch = (event: TouchEvent): void => {
    for (const touch of touchesOf(event.changedTouches)) {
      if (touch.identifier === penTouch?.touch.identifier) {
        penTouch = null;
      }
    }
  };

  const onTouchStart = (event: TouchEvent): void => {
    if (!takeEvent(contacts, event)) {
      return;
    }
    if (touchesOf(event.touches).length > 1) {
      failLoneFingerDrags();
    }
    const time = timeOf(event);
    const stale: number[] = [];
    const landed: DragContact[] = [];
    for (const touch of touchesOf(event.changedTouches)) {
      const native = isNode(touch.target)
        ? landedOn(event, touch.target)
        : landedOn(event);
      if (
        (touch as StylusTouch).touchType === 'stylus' ||
        (penDown != null &&
          isSamePlace(penDown, {
            x: touch.clientX,
            y: touch.clientY,
            target: native,
          }))
      ) {
        penTouch = {touch, native};
        penDown = null;
        continue;
      }
      const previous = restartFinger(contacts, touch.identifier);
      if (previous != null) {
        stale.push(previous);
      }
      if (!isOnElement(native)) {
        continue;
      }
      const id = trackFinger(
        contacts,
        touch,
        native,
        {isBlocking: false, isClaiming: false},
        time,
      );
      landed.push(
        contactAt(id, 'touch', native, touch.clientX, touch.clientY, time),
      );
    }
    cancelled(stale);
    for (const contact of landed) {
      began(contact);
    }
    if (touchesOf(event.touches).length > 1) {
      failLoneFingerDrags();
    }
  };

  const onTouchMove = (event: Event): void => {
    const move = event as TouchEvent;
    if (!takeEvent(contacts, move)) {
      return;
    }
    // Under a fine primary pointer the listeners come with the pen's press,
    // after a stylus touch that started first: it is kept at its first move.
    if (penDown != null) {
      const stylus = touchesOf(move.changedTouches).find(
        touch => (touch as StylusTouch).touchType === 'stylus',
      );
      if (stylus != null) {
        penTouch = {touch: stylus, native: penDown.target};
        penDown = null;
      }
    }
    cancelled(dropFingersNotDown(contacts, move));
    moved(touchSampled(contacts, fingerMoves(contacts, move, timeOf(move))));
  };

  const onTouchEnd = (event: Event): void => {
    const end = event as TouchEvent;
    if (!takeEvent(contacts, end)) {
      return;
    }
    cancelled(dropFingersNotDown(contacts, end));
    const time = timeOf(end);
    const lifts: TouchInput[] = [];
    for (const touch of touchesOf(end.changedTouches)) {
      if (contacts.cancelledFingers.delete(touch.identifier)) {
        continue;
      }
      const lift = liftOf(contacts, touch, time);
      if (lift == null) {
        continue;
      }
      forgetFinger(contacts, touch.identifier);
      lifts.push(lift);
    }
    forgetPenTouch(end);
    ended(lifts);
  };

  const onTouchCancel = (event: Event): void => {
    const cancel = event as TouchEvent;
    if (!takeEvent(contacts, cancel)) {
      return;
    }
    cancelled(fingersCancelled(contacts, cancel));
    forgetPenTouch(cancel);
  };

  const contacts: ContactRecords = createContactRecords({
    listeners: {
      move: onTouchMove,
      movePassive: onTouchMove,
      end: onTouchEnd,
      endPassive: onTouchEnd,
      cancel: onTouchCancel,
    },
    liveContacts: () => [...live.values()],
    usesTouchEvents: () => usesTouchEvents,
  });

  const isFollowedType = (type: string): type is 'touch' | 'pen' =>
    type === 'pen' || (type === 'touch' && !usesTouchEvents);

  const onPointerDown = (event: PointerEvent): void => {
    if (event.pointerType === 'touch' && usesTouchEvents) {
      fingerPointerDown(contacts, event);
      return;
    }
    const type = event.pointerType;
    if (!isFollowedType(type)) {
      return;
    }
    if (type === 'touch' && event.isPrimary === false) {
      failLoneFingerDrags();
    }
    if (type === 'pen' && !isPrimaryClick(event)) {
      return;
    }
    const landed = landedOn(event);
    if (!isOnElement(landed)) {
      return;
    }
    const time = timeOf(event);
    const id = trackPointer(contacts, event.pointerId, type);
    if (type === 'pen' && penTouch == null) {
      penDown = {x: event.clientX, y: event.clientY, target: landed};
    }
    began(contactAt(id, type, landed, event.clientX, event.clientY, time));
    if (type === 'touch' && event.isPrimary === false) {
      failLoneFingerDrags();
    }
  };

  const onPointerMove = (event: PointerEvent): void => {
    if (event.pointerType === 'touch' && usesTouchEvents) {
      const input = fingerPointerMove(contacts, event, clockOf(doc));
      if (input != null) {
        moved([input]);
      }
      return;
    }
    const id = contacts.pointerIds.get(event.pointerId);
    if (id != null) {
      moved([
        {
          id,
          x: event.clientX,
          y: event.clientY,
          time: timeOf(event),
          history: coalescedHistory(event, clockOf(doc)),
        },
      ]);
    }
  };

  const onPointerUp = (event: PointerEvent): void => {
    if (event.pointerType === 'touch' && usesTouchEvents) {
      fingerPointerUp(contacts, event, clockOf(doc));
      return;
    }
    const id = contacts.pointerIds.get(event.pointerId);
    if (id == null) {
      return;
    }
    forgetPointer(contacts, event.pointerId);
    penDown = null;
    ended([{id, x: event.clientX, y: event.clientY, time: timeOf(event)}]);
  };

  const onPointerCancel = (event: PointerEvent): void => {
    if (event.pointerType === 'touch' && usesTouchEvents) {
      // The browser took the finger: its touch events follow it to the lift.
      fingerPointerCancel(contacts, event);
      return;
    }
    const id = contacts.pointerIds.get(event.pointerId);
    if (id == null) {
      return;
    }
    forgetPointer(contacts, event.pointerId);
    penDown = null;
    const contact = live.get(id);
    if (penTouch == null || contact == null) {
      cancelled([id]);
      return;
    }
    // The browser took the pen: its touch, now the only channel, follows it
    // to the lift, as a finger's touch does.
    live.delete(id);
    live.set(
      trackFinger(
        contacts,
        penTouch.touch,
        penTouch.native,
        {isBlocking: false, isClaiming: false},
        timeOf(event),
      ),
      contact,
    );
    penTouch = null;
  };

  /** The app lost focus, or the primary pointer turned fine: no drag goes on. */
  const cancelAll = (): void => {
    const ids = cancelPointers(contacts);
    ids.push(...cancelFingers(contacts));
    forgetPointers(contacts);
    forgetCancelled(contacts);
    penTouch = null;
    penDown = null;
    cancelled(ids);
  };

  // While the primary pointer is coarse, the window's input reaches the
  // watcher. Where it is fine, the element keeps one passive `pointerdown`
  // listener, and a finger's or a pen's press on it (a finger's pointerdown
  // comes before its touchstart) brings the window's listeners until its
  // contacts end, as the gesture host does.
  let page: (() => void)[] | null = null;
  let isArmed = false;
  const listenToPage = (): void => {
    if (page != null) {
      return;
    }
    page = [
      subscribeInput(view, 'touchstart', onTouchStart),
      subscribeInput(view, 'touchmove', onTouchMove),
      subscribeInput(view, 'touchend', onTouchEnd),
      subscribeInput(view, 'touchcancel', onTouchCancel),
      subscribeInput(view, 'pointerdown', onPointerDown),
      subscribeInput(view, 'pointermove', onPointerMove),
      subscribeInput(view, 'pointerup', onPointerUp),
      subscribeInput(view, 'pointercancel', onPointerCancel),
      // The window's own blur; an element's blur reaches the window's
      // capture phase too and means nothing here.
      subscribeInput(view, 'blur', event => {
        if (!isNode(event.target)) {
          cancelAll();
        }
      }),
      subscribeInput(view, 'visibilitychange', () => {
        if (doc.visibilityState === 'hidden') {
          cancelAll();
        }
      }),
    ];
  };
  const stopListeningToPage = (): void => {
    for (const unsubscribe of page ?? []) {
      unsubscribe();
    }
    page = null;
  };
  releaseArmed = () => {
    if (!isArmed) {
      return;
    }
    queueMicrotask(() => {
      if (isArmed && live.size === 0) {
        isArmed = false;
        stopListeningToPage();
      }
    });
  };
  const onArm = (event: Event): void => {
    const press = event as PointerEvent;
    if (
      page != null ||
      (press.pointerType !== 'touch' && press.pointerType !== 'pen')
    ) {
      return;
    }
    isArmed = true;
    listenToPage();
    // The window's capture phase is past for this event.
    onPointerDown(press);
  };
  const followPointer = (isCoarse: boolean): void => {
    if (isCoarse) {
      element.removeEventListener('pointerdown', onArm);
      isArmed = false;
      listenToPage();
      return;
    }
    cancelAll();
    stopListeningToPage();
    isArmed = false;
    element.addEventListener('pointerdown', onArm, {passive: true});
  };
  followPointer(isCoarsePointer(view));
  const stopFollowingPointer = watchCoarsePointer(view, followPointer);
  return () => {
    stopFollowingPointer();
    cancelAll();
    stopListeningToPage();
    isArmed = false;
    element.removeEventListener('pointerdown', onArm);
  };
}
