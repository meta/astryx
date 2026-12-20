// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file inputHold.ts
 * @input A layer root, what ends its hold (a promise or an animator handle),
 *   the hold's scope, and when the entrance ends on screen (its own
 *   animations, with the curve ends the motion animator shares)
 * @output holdInput, holdMenuTouchOutside, holdsTouch, isInHeldLayer,
 *   isInputShield, LATE_PRESS_MS and LATE_RELEASE_FRAMES: input held away
 *   from a layer while it presents
 *   or dismisses, or while it dismisses with focus kept inside, and a press
 *   held outside an open menu
 * @position The Layer module's one input hold, for components whose layer
 *   presents under a finger; the popover menus take its outside scope
 *   through holdMenuTouchOutside
 *
 * SYNC: When modified, update inputHold.test.tsx,
 * __tests__/inputHold.interaction.browser.spec.ts and the holdInput callers.
 */

import {
  containsAlongFlatTree,
  deepActiveElement,
  parentAcrossShadow,
  shadowRootsOutward,
} from '../utils/flatTree';
import {
  getDownPresses,
  getLastMousePoint,
  getLastPointerType,
  subscribeInput,
  type MousePoint,
} from '../utils/inputStream';
import {timeOn} from '../utils/inputAge';
import {isDocument, isElement, isHTMLElement, isNode} from '../utils/nodeType';
import {observeMutations} from '../utils/sharedMutationObserver';
import {realmValue, sharedKey, sharedWeakMap} from '../utils/sharedRealm';
import {FOCUSABLE_SELECTOR} from '../hooks/focusableSelector';
import {
  hasLayerRootWithin,
  isLayerRoot,
} from '../privateAttributes/layerRoot.stylex';
import {notifyTopLayerEntry} from './modalOutlet';
import {hasPanBegun, noteOutsideDismissal} from './outsidePress';

/**
 * When each animator animation's curves end, and each handle's once its start
 * is known, on the motion clock. The motion animator (motion/animator.ts)
 * writes this map by the same name. A read by name keeps the animator out of
 * a page that only holds input.
 */
const curveEnds = sharedWeakMap<object, number>(
  'motion/curve-ends/curve-ends',
  1,
);

/**
 * What a hold does. `'viewport'` and `'layer'` add one shield over the whole
 * viewport. `'layer'` also makes the layer's content inert and moves focus
 * out of it. Another layer inside it, such as the toast viewport that an open
 * modal hosts, stays live under `'layer'`: it takes input, and it goes back
 * above the shield. `'surface'` shields only the layer's own box, and the
 * page around it stays live.
 */
export type InputHoldScope = 'viewport' | 'layer' | 'surface';

/** What ends a hold: a promise, or an animator handle (its `finished`). */
export type InputHoldEnd =
  PromiseLike<unknown> | {readonly finished: PromiseLike<unknown>};

export interface InputHoldOptions {
  /** The hold ends when this settles. */
  until: InputHoldEnd;
  /**
   * `'viewport'` while presenting, `'layer'` while dismissing, `'surface'`
   * while a non-modal layer presents.
   */
  scope: InputHoldScope;
  /**
   * While presenting: the entrance, when it is not the layer's own animations.
   * Name its animations or the element that runs them (a menu's surface in its
   * layer). Named animations still give their end after they finish and leave
   * the element's list. The animations of its content are not the entrance.
   * @default the layer
   */
  entrance?: Element | ReadonlyArray<Animation> | null;
  /**
   * What a `'layer'` hold does with focus inside the layer. `'blur'` (the
   * default) makes the content inert at once and moves focus out.
   * `'kept-inside'` keeps the page live: no shield and no press hold, and
   * the layer lets every pointer through. While focus stays inside, the
   * content stays exposed, and no click and no key but Tab reaches it. When
   * focus leaves, or when it was not inside, the layer itself becomes
   * `inert` and `aria-hidden` until the hold ends.
   */
  focus?: 'blur' | 'kept-inside';
}

/**
 * The hold's `'outside'` scope, which the anchored popover menus take while
 * they are open, through holdMenuTouchOutside. A finger's or a pen's press
 * that starts
 * outside the layer, its owner, any live shield and any closed shadow root
 * that holds the layer is held to its end. None of its events reaches the rest
 * of the layer's document. Its moves are never canceled, so a pan still
 * scrolls the page and a pinch still zooms it. Its `touchstart` is not
 * canceled either, so a native control whose default action runs on the touch
 * itself, such as a range input, can still act on it. The layer closes, through
 * `onOutside`, as the press begins to pan or at its lift. The scope ends when
 * its release runs.
 */
export interface OutsideInputHoldOptions {
  scope: 'outside';
  /** The control that opens the layer. A press on it stays the control's. */
  owner?: Element | null;
  /** Closes the layer. */
  onOutside: () => void;
  /**
   * Whether an outside press that went down at `start` has begun to pan at
   * `point`. The caller passes the pan test, so this module carries no
   * gesture constants into pages that never open a menu.
   */
  hasPanBegun: (
    start: {readonly x: number; readonly y: number},
    point: PointerEvent,
  ) => boolean;
}

/** An `'outside'` scope while it holds. */
interface OutsideScope {
  /** Whether a press with this composed path is the layer's own. */
  readonly isInside: (path: ReadonlyArray<EventTarget>) => boolean;
  readonly onOutside: () => void;
  readonly hasPanBegun: OutsideInputHoldOptions['hasPanBegun'];
}

interface HeldLayer {
  viewport: number;
  layer: number;
  surface: number;
  shield: HTMLElement | null;
  /** Whether the shield covers the viewport, or only the layer's box. */
  isShieldFull: boolean;
  /** The content a dismissal made inert, and whether each was already. */
  inertContent: Map<Element, boolean> | null;
  /**
   * The pointer ids of the finger and pen presses that were down when the
   * full shield came up. The shield leaves each one open where the stream
   * last heard it, until its press ends.
   */
  pressOpenings: Set<number>;
  /**
   * The layer's presenting holds (`'viewport'` and `'surface'`): each
   * one's end, which takes the time its presentation ended, and what it
   * waits on. A copy of Core without them leaves this unset.
   */
  presentations?: Map<(endedAt?: number) => void, InputHoldEnd>;
}

/** A document while any of its layers is held. */
interface HeldDocument {
  /** Its held layers, oldest first. */
  readonly layers: Set<Element>;
}

/** A document's press hold, while its window listeners are on. */
interface PressHold {
  /** New presses are held again (a layer is held). */
  hold: () => void;
  /** No new press is held; held ones are followed to their end. */
  release: () => void;
  /** Whether the press with this pointer id is held to its end. */
  holds: (pointerId: number) => boolean;
  /** Brings its `touchmove` subscription in line with the held scopes. */
  sync: () => void;
  /** Notes a hold that has ended, for a press that went down during it. */
  ended: (hold: EndedHold) => void;
}

/** A hold that has ended: what it held, and when it began and ended. */
interface EndedHold {
  readonly layer: Element;
  readonly scope: InputHoldScope;
  readonly from: number;
  readonly to: number;
}

/** An ended hold, and until when a press that went down during it can come. */
interface LateWindow extends EndedHold {
  readonly until: number;
}

/** A held finger's or pen's start: the time it gives, and its target. */
interface HeldStart {
  readonly time: number;
  readonly target: EventTarget | null;
}

// Registered, so the gesture host sees the layer holds of a swizzled copy as
// it does the package's.
const {held, heldDocuments, pressHolds, liveShields} = realmValue(
  sharedKey('layer/input-hold', 1),
  () => ({
    held: new WeakMap<Element, HeldLayer>(),
    heldDocuments: new WeakMap<Document, HeldDocument>(),
    pressHolds: new WeakMap<Document, PressHold>(),
    liveShields: new WeakSet<Node>(),
  }),
);

// The layers that hold an `'outside'` scope, registered for the same reason.
const outsideScopes = realmValue(
  sharedKey('layer/input-hold-outside', 1),
  () => new WeakMap<Element, OutsideScope>(),
);

/** Whether the shared input stream last delivered a mouse's pointer event. */
function isMouseLast(doc: Document | null): boolean {
  const view = doc?.defaultView;
  return view != null && getLastPointerType(view) === 'mouse';
}

/**
 * Whether `node` is the shield of a live hold. A hit test that must see past
 * held input takes the first element of `elementsFromPoint` that is not one.
 */
export function isInputShield(node: Node | null): boolean {
  return node != null && liveShields.has(node);
}

/**
 * Whether `target` is inside a held layer. It walks the flat tree as the
 * gesture host does: a slotted node goes to its slot, and a shadow root to
 * its host.
 */
export function isInHeldLayer(target: Node | null): boolean {
  for (
    let node: Node | null = target;
    node != null;
    node = parentAcrossShadow(node)
  ) {
    if (isElement(node) && held.has(node)) {
      return true;
    }
  }
  return false;
}

/**
 * Whether `target` is inside another layer that sits inside `layer`, such as
 * the toast viewport an open modal hosts. A dismissal holds only its own
 * layer's content.
 */
function isInNestedLayer(target: Node, layer: Node): boolean {
  for (
    let node: Node | null = target;
    node != null && node !== layer;
    node = parentAcrossShadow(node)
  ) {
    if (isElement(node) && isLayerRoot(node)) {
      return true;
    }
  }
  return false;
}

/**
 * Whether the gesture host holds `target` away for the current pointer. A
 * dismissing layer holds every pointer, except in another layer inside it. A
 * presenting layer holds every pointer but a mouse, which keeps today's
 * behavior. The host asks this for every touch. So this module imports
 * nothing from gestures/, and a root-entry component can hold its layer
 * without gesture code. With nothing held, this answers false.
 */
export function holdsTouch(target: Node): boolean {
  const doc = isDocument(target) ? target : target.ownerDocument;
  // The gesture host asks for every touch: with nothing held, answer at once.
  if (doc == null || !heldDocuments.has(doc)) {
    return false;
  }
  // What lands on a shield is held, a mouse's press included.
  if (isInputShield(target)) {
    return true;
  }
  let isHeld = false;
  for (
    let node: Node | null = target;
    node != null;
    node = parentAcrossShadow(node)
  ) {
    const state = isElement(node) ? held.get(node) : undefined;
    if (state != null) {
      const isNested = state.layer > 0 && isInNestedLayer(target, node);
      if (state.layer > 0 && !isNested) {
        return true;
      }
      if (!isNested || state.viewport > 0 || state.surface > 0) {
        isHeld = true;
      }
    }
  }
  return isHeld && !isMouseLast(doc);
}

/**
 * Starts holding `layer`. A document's first held layer turns its press hold
 * on, with one stream subscription per event type, however many layers are
 * held. The hold subscribes to nothing while nothing is held.
 */
function startHolding(layer: Element): void {
  const doc = layer.ownerDocument;
  let state = heldDocuments.get(doc);
  if (state == null) {
    state = {layers: new Set()};
    heldDocuments.set(doc, state);
  }
  state.layers.add(layer);
  pressHoldFor(doc)?.hold();
}

/** Stops holding `layer`; after the document's last one, ends its holding. */
function stopHolding(layer: Element): void {
  heldDocuments.get(layer.ownerDocument)?.layers.delete(layer);
  liveLayers(layer.ownerDocument);
}

/**
 * The document's held layers still in it, oldest first. A layer that has
 * left the document holds nothing more. When none is left, `holdsTouch`
 * answers false and the press hold takes no new press. Its subscriptions end
 * once the presses it holds have ended.
 */
function liveLayers(doc: Document): Element[] {
  const state = heldDocuments.get(doc);
  if (state == null) {
    return [];
  }
  for (const layer of state.layers) {
    if (!layer.isConnected) {
      state.layers.delete(layer);
    }
  }
  if (state.layers.size > 0) {
    return [...state.layers];
  }
  heldDocuments.delete(doc);
  pressHolds.get(doc)?.release();
  return [];
}

const SWALLOWED = [
  'pointerdown',
  'pointerup',
  'touchstart',
  'touchend',
  'mousedown',
  'mouseup',
  'click',
  'contextmenu',
] as const;

const swallow = (event: Event) => {
  // A touch's start stays uncancelled: cancelling it would cancel the page's
  // pinch-zoom too. The shield's `touch-action: pinch-zoom` keeps a finger
  // from panning. A tap's mouse events and click land on the shield, which
  // swallows them.
  if (event.cancelable && event.type !== 'touchstart') {
    event.preventDefault();
  }
  event.stopPropagation();
};

/**
 * A transparent cover inside `layer`: of the viewport from the top layer
 * (`isFull`), or of the layer's own box alone. Because the cover is inside
 * the layer, a tap on it lands in the layer, and a light-dismissing layer
 * stays open.
 */
function addShield(layer: Element, isFull: boolean): HTMLElement {
  const shield = layer.ownerDocument.createElement('div');
  if (isFull) {
    shield.setAttribute('popover', 'manual');
  }
  shield.setAttribute('aria-hidden', 'true');
  Object.assign(shield.style, {
    position: isFull ? 'fixed' : 'absolute',
    inset: '0',
    width: isFull ? '100vw' : '100%',
    height: isFull ? '100vh' : '100%',
    // Above the layer's own content.
    zIndex: isFull ? 'auto' : '2147483647',
    maxWidth: 'none',
    maxHeight: 'none',
    margin: '0',
    padding: '0',
    border: '0',
    background: 'transparent',
    overflow: 'hidden',
    touchAction: 'pinch-zoom',
    // These two inherited properties decide hit-testing. A layer root can opt
    // out of hits, as a full-viewport layer does when a backdrop child takes
    // them. Inherited from such a root, they would let a held tap fall through
    // to the page.
    pointerEvents: 'auto',
    visibility: 'visible',
  });
  for (const type of SWALLOWED) {
    shield.addEventListener(type, swallow, {capture: true, passive: false});
  }
  layer.append(shield);
  liveShields.add(shield);
  if (isFull && typeof shield.showPopover === 'function') {
    try {
      shield.showPopover();
    } catch {
      // Not connected, or popovers unsupported: the shield still covers
      // what it can as a fixed element.
    }
  }
  return shield;
}

const MOUSE_OPENING_HALF_SIDE_PX = 2;

interface Opening {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/**
 * The square opening around each point. Two openings that overlap become one
 * box that covers both: under the nonzero rule, the overlap of two openings
 * drawn the same way round would count twice and close again.
 */
function openings(points: ReadonlyArray<MousePoint>): Opening[] {
  const boxes: Opening[] = [];
  for (const {x, y} of points) {
    let box: Opening = {
      left: x - MOUSE_OPENING_HALF_SIDE_PX,
      right: x + MOUSE_OPENING_HALF_SIDE_PX,
      top: y - MOUSE_OPENING_HALF_SIDE_PX,
      bottom: y + MOUSE_OPENING_HALF_SIDE_PX,
    };
    for (let index = boxes.length - 1; index >= 0; index--) {
      const other = boxes[index];
      if (
        box.left < other.right &&
        other.left < box.right &&
        box.top < other.bottom &&
        other.top < box.bottom
      ) {
        box = {
          left: Math.min(box.left, other.left),
          right: Math.max(box.right, other.right),
          top: Math.min(box.top, other.top),
          bottom: Math.max(box.bottom, other.bottom),
        };
        boxes.splice(index, 1);
        index = boxes.length;
      }
    }
    boxes.push(box);
  }
  return boxes;
}

/**
 * Leaves the mouse a way through a presentation's shield that takes hits.
 * The browser hit-tests a press before any script reads its pointer. So a
 * mouse that has not moved since a finger raised the shield would press the
 * shield. A full shield leaves open the point where the stream last heard
 * the mouse. A shield over the layer's box alone stops taking hits, because
 * the box moves with the layer's entrance. A finger's press there is still
 * held, because the press hold judges each press by its own pointer. A
 * full shield also leaves open each finger or pen press that was down before
 * it came up (see `openToEarlierPresses`). A dismissal's shield keeps every
 * hit.
 */
function openToMouse(state: HeldLayer, doc: Document): void {
  const {shield} = state;
  if (shield == null) {
    return;
  }
  const view = doc.defaultView;
  const mouse = view == null ? null : getLastMousePoint(view);
  const downPresses = view == null ? null : getDownPresses(view);
  const presses: MousePoint[] = [];
  if (state.isShieldFull && downPresses != null) {
    for (const pointerId of state.pressOpenings) {
      const point = downPresses.get(pointerId);
      if (point != null) {
        presses.push(point);
      }
    }
  }
  if (
    (mouse == null && presses.length === 0) ||
    state.layer > 0 ||
    shield.style.pointerEvents === 'none'
  ) {
    shield.style.removeProperty('clip-path');
    return;
  }
  if (!state.isShieldFull) {
    shield.style.pointerEvents = 'none';
    return;
  }
  // The viewport, then each opening drawn the other way round. The nonzero
  // rule leaves the openings out, and a clipped-out area takes no hits.
  const outline = ['0 0', '100% 0', '100% 100%', '0 100%'];
  for (const {left, right, top, bottom} of openings(
    mouse == null ? presses : [mouse, ...presses],
  )) {
    outline.push(
      `0 ${top}px`,
      `${left}px ${top}px`,
      `${left}px ${bottom}px`,
      `${right}px ${bottom}px`,
      `${right}px ${top}px`,
      `0 ${top}px`,
    );
  }
  shield.style.clipPath = `polygon(${outline.join(', ')})`;
}

/**
 * Leaves an opening in a presentation's full shield at each finger or pen
 * press that went down before the shield came up. WebKit hit-tests the lift
 * of such a press again, even with pointer capture, and the lift would land
 * on the shield, inside the layer: a light-dismissing popover would stay
 * open. Through the opening, the lift reaches what is under it, so light
 * dismiss runs as with no hold. A press the press hold holds started during
 * an earlier hold, and gets no opening.
 */
function openToEarlierPresses(state: HeldLayer, doc: Document): void {
  const view = doc.defaultView;
  if (view == null) {
    return;
  }
  const pressHold = pressHolds.get(doc);
  for (const pointerId of getDownPresses(view).keys()) {
    if (pressHold?.holds(pointerId) !== true) {
      state.pressOpenings.add(pointerId);
    }
  }
}

/**
 * What each presenting hold's entrance is: its animations, or the element
 * whose own animations it is. Every copy of Core shares this map by its
 * name. A press that one copy judges finds the entrance of a hold that
 * another copy made. A hold from a copy of Core without the map has no entry
 * here, and its layer stands in.
 */
const presentationEntrances = sharedWeakMap<
  (endedAt?: number) => void,
  Element | ReadonlyArray<Animation>
>('layer/input-hold/presentation-entrances', 1);

/**
 * Holds input away from `layer` until `until` settles. Returns the release
 * (idempotent), for a hold that ends early. Holds on one layer stack, and
 * the layer comes back when the last one ends. Each event is judged by its
 * own pointer, never by the primary pointer. So a mouse on a touch screen
 * keeps its clicks during a presentation.
 */
export function holdInput(
  layer: Element,
  options: InputHoldOptions | OutsideInputHoldOptions,
): () => void {
  if (options.scope === 'outside') {
    return holdOutside(layer, options);
  }
  const {until, scope, focus = 'blur', entrance} = options;
  if (scope === 'layer' && focus === 'kept-inside') {
    return holdKeptInside(layer, until);
  }
  let state = held.get(layer);
  if (state == null) {
    state = {
      viewport: 0,
      layer: 0,
      surface: 0,
      shield: null,
      isShieldFull: false,
      inertContent: null,
      pressOpenings: new Set(),
    };
    held.set(layer, state);
  }
  startHolding(layer);
  const isFull = scope !== 'surface';
  const raisesFullShield =
    isFull && (state.shield == null || !state.isShieldFull);
  if (state.shield != null && isFull && !state.isShieldFull) {
    // A surface hold's shield gives way to one over the viewport.
    liveShields.delete(state.shield);
    state.shield.remove();
    state.shield = null;
  }
  if (state.shield == null) {
    state.isShieldFull = isFull || state.viewport + state.layer > 0;
    state.shield = addShield(layer, state.isShieldFull);
    // A presentation lets a mouse through from the start when the stream's
    // last pointer was a mouse. A press where the mouse rests then acts.
    if (scope !== 'layer' && isMouseLast(layer.ownerDocument)) {
      state.shield.style.pointerEvents = 'none';
    }
  }
  if (scope === 'viewport') {
    state.viewport += 1;
  } else if (scope === 'surface') {
    state.surface += 1;
  } else {
    state.layer += 1;
    // A dismissal's shield takes every hit, a mouse's included.
    state.shield.style.pointerEvents = 'auto';
    if (state.layer === 1) {
      state.inertContent = makeContentInert(layer, state.shield);
      // A layer inside this one goes back into the top layer, above the
      // shield.
      notifyTopLayerEntry();
    }
  }
  if (raisesFullShield) {
    openToEarlierPresses(state, layer.ownerDocument);
  }
  openToMouse(state, layer.ownerDocument);
  pressHolds.get(layer.ownerDocument)?.sync();
  const clock = layer.ownerDocument.defaultView?.performance;
  const from = clock?.now() ?? 0;
  let isReleased = false;
  const endHold = (endedAt?: number) => {
    if (isReleased) {
      return;
    }
    isReleased = true;
    const current = held.get(layer);
    if (current == null) {
      return;
    }
    current.presentations?.delete(endHold);
    pressHolds
      .get(layer.ownerDocument)
      ?.ended({layer, scope, from, to: endedAt ?? clock?.now() ?? from});
    if (scope === 'viewport') {
      current.viewport -= 1;
    } else if (scope === 'surface') {
      current.surface -= 1;
    } else {
      current.layer -= 1;
      if (current.layer === 0 && current.inertContent != null) {
        restoreInert(current.inertContent);
        current.inertContent = null;
      }
    }
    if (
      current.viewport === 0 &&
      current.layer === 0 &&
      current.surface === 0
    ) {
      if (current.shield != null) {
        liveShields.delete(current.shield);
        current.shield.remove();
      }
      held.delete(layer);
      if (!outsideScopes.has(layer)) {
        stopHolding(layer);
      }
    }
    pressHolds.get(layer.ownerDocument)?.sync();
  };
  if (scope !== 'layer') {
    const entering = entrance ?? layer;
    presentationEntrances.set(endHold, entering);
    (state.presentations ??= new Map()).set(endHold, until);
    armEntranceEnd(layer, endHold, until, entering);
  }
  const release = () => {
    endHold();
  };
  const end = 'finished' in until ? until.finished : until;
  void Promise.resolve(end).then(release, release);
  return release;
}

/**
 * When the entrance ends on screen: the latest end of its own animations
 * that end on their own, on the page's timeline. They are the animations a
 * hold names, or those on the entering element itself. A named animation
 * still gives its end after it finishes. A CSS entrance with a backwards
 * fill leaves its element's list when it finishes. The animations of the
 * content, such as a spinner or a longer animation in an alert, are not the
 * entrance. Nor is a paused animation, or a scroll-driven one, which ends
 * only where a scroll ends. An animator run ends where its curve ends, not
 * at the end of the held tail after it. Null while no such animation runs.
 * Null also while one has not started: then the hold waits for its own
 * release.
 */
function entranceEndOf(
  entrance: Element | ReadonlyArray<Animation>,
  doc: Document,
): number | null {
  let latest: number | null = null;
  for (const animation of entranceAnimationsOf(entrance, doc)) {
    // An animation the browser has not started yet has not begun to enter.
    const end =
      animation.startTime == null
        ? null
        : (curveEnds.get(animation) ?? scheduledEndOf(animation));
    if (end == null) {
      return null;
    }
    latest = latest == null ? end : Math.max(latest, end);
  }
  return latest;
}

/**
 * The entrance's own animations that end on their own on the page's
 * timeline: the animations a hold names, or those on the entering element
 * itself.
 */
function entranceAnimationsOf(
  entrance: Element | ReadonlyArray<Animation>,
  doc: Document,
): Animation[] {
  const animations = isAnimationList(entrance)
    ? entrance
    : typeof entrance.getAnimations === 'function'
      ? entrance.getAnimations()
      : [];
  return animations.filter(
    animation => animation.timeline === doc.timeline && endsOnItsOwn(animation),
  );
}

/** Whether a hold names its entrance's animations, not an element. */
function isAnimationList(
  entrance: Element | ReadonlyArray<Animation>,
): entrance is ReadonlyArray<Animation> {
  return Array.isArray(entrance);
}

/**
 * Whether an animation ends on its own. A paused or idle animation does not
 * move, and neither does one at rate 0. One with an infinite end time repeats
 * for good. A finished one counts: the hold reads its end in the frame where
 * it ends.
 */
function endsOnItsOwn(animation: Animation): boolean {
  if (
    animation.playState === 'paused' ||
    animation.playState === 'idle' ||
    animation.playbackRate === 0
  ) {
    return false;
  }
  return animation.effect?.getComputedTiming().endTime !== Infinity;
}

/**
 * Where an animation's effect ends on its timeline, at its playback rate:
 * forward at the effect's end, backward at its start.
 */
function scheduledEndOf(animation: Animation): number | null {
  const start = animation.startTime;
  const end = animation.effect?.getComputedTiming().endTime;
  const rate = animation.playbackRate;
  if (start == null || end == null || rate === 0) {
    return null;
  }
  const at = Number(start) + (rate > 0 ? Number(end) : 0) / rate;
  return Number.isFinite(at) ? at : null;
}

/**
 * Ends each presenting hold in `doc` whose entrance ended on screen before
 * `time`. A press then is not the entrance's, though the hold's own release
 * has not run: a busy main thread runs a release late.
 */
function endEnteredPresentations(doc: Document, time: number): void {
  for (const layer of liveLayers(doc)) {
    const presentations = held.get(layer)?.presentations;
    if (presentations == null || presentations.size === 0) {
      continue;
    }
    for (const [endHold, until] of [...presentations]) {
      // A hold on an animator handle ends with its curves, whether or not an
      // animation is still on the layer.
      const end =
        (typeof until === 'object' ? curveEnds.get(until) : undefined) ??
        entranceEndOf(presentationEntrances.get(endHold) ?? layer, doc);
      if (end != null && time >= end) {
        endHold(end);
      }
    }
  }
}

/**
 * Ends a presenting hold in the first frame past its entrance's end, though
 * the page's timers run late and the hold's release with them. A marker
 * animation with no target waits out the entrance in its delay, so it asks
 * for no frame before that end. Each look reads the end again: a retargeted
 * entrance moves it. A marker ends only the hold it was armed for.
 */
function armEntranceEnd(
  layer: Element,
  endHold: (endedAt?: number) => void,
  until: InputHoldEnd,
  entrance: Element | ReadonlyArray<Animation>,
): void {
  const timeline = layer.ownerDocument.timeline;
  if (
    timeline == null ||
    typeof layer.getAnimations !== 'function' ||
    typeof Animation !== 'function' ||
    typeof KeyframeEffect !== 'function'
  ) {
    return;
  }
  const look = () => {
    if (held.get(layer)?.presentations?.has(endHold) !== true) {
      return;
    }
    const end =
      (typeof until === 'object' ? curveEnds.get(until) : undefined) ??
      entranceEndOf(entrance, layer.ownerDocument);
    const now = timeline.currentTime;
    if (end == null || typeof now !== 'number') {
      return;
    }
    if (now >= end) {
      endHold(end);
      return;
    }
    try {
      const marker = new Animation(
        new KeyframeEffect(null, null, {delay: end - now, duration: 0}),
        timeline,
      );
      marker.onfinish = look;
      marker.play();
      // Started now, not at the next commit, so it ends on the entrance's
      // clock.
      marker.startTime = now;
    } catch {
      // An engine without a full Web Animations API: a press ends the hold.
    }
  };
  // The end is known once what decides it has started: an animator handle's
  // start, or the entrance's own animations. Only these are awaited, so a
  // content animation that never starts does not block the marker. A cancel
  // settles too. Then the hold's own release ends the hold.
  const decides =
    typeof until === 'object' && 'started' in until
      ? [until.started]
      : entranceAnimationsOf(entrance, layer.ownerDocument).map(
          async animation => animation.ready,
        );
  void Promise.allSettled(decides).then(look);
}

/** The `'outside'` scope (see {@link OutsideInputHoldOptions}). */
function holdOutside(
  layer: Element,
  {owner = null, onOutside, hasPanBegun}: OutsideInputHoldOptions,
): () => void {
  const doc = layer.ownerDocument;
  // The window sees a press anywhere inside a closed shadow root as a press on
  // its host, and on the outermost one when roots nest. So a press there
  // counts as the layer's.
  const closedHost =
    shadowRootsOutward(layer.getRootNode())
      .filter(({root}) => root.mode === 'closed')
      .at(-1)?.host ?? null;
  const scope: OutsideScope = {
    isInside: path =>
      path.some(
        target =>
          target === layer ||
          (owner != null && target === owner) ||
          (closedHost != null && target === closedHost) ||
          (isNode(target) && liveShields.has(target)),
      ),
    onOutside,
    hasPanBegun,
  };
  outsideScopes.set(layer, scope);
  startHolding(layer);
  pressHolds.get(doc)?.sync();
  let isReleased = false;
  return () => {
    if (isReleased) {
      return;
    }
    isReleased = true;
    if (outsideScopes.get(layer) === scope) {
      outsideScopes.delete(layer);
    }
    if (!held.has(layer) && !outsideScopes.has(layer)) {
      stopHolding(layer);
    }
    pressHolds.get(doc)?.sync();
  };
}

/** The keys a dismissing layer that keeps focus lets through. */
const KEPT_INSIDE_KEYS: ReadonlySet<string> = new Set(['Tab']);

/** The `'kept-inside'` dismissal hold (see `InputHoldOptions.focus`). */
function holdKeptInside(layer: Element, until: InputHoldEnd): () => void {
  const doc = layer.ownerDocument;
  const style = isHTMLElement(layer) ? layer.style : null;
  const previousPointerEvents = style?.pointerEvents ?? '';
  if (style != null) {
    style.pointerEvents = 'none';
  }
  const wasInert = layer.hasAttribute('inert');
  const previousAriaHidden = layer.getAttribute('aria-hidden');
  let isInert = false;
  // A focus check queued before the release can run after it. A released hold
  // changes the layer no more.
  let isReleased = false;
  const stops: (() => void)[] = [];

  const hasFocusInside = () => {
    const focused = deepActiveElement(doc);
    return focused != null && containsAlongFlatTree(layer, focused);
  };
  const stopWatching = () => {
    for (const stop of stops.splice(0)) {
      stop();
    }
  };
  const makeInert = () => {
    if (isInert || isReleased) {
      return;
    }
    isInert = true;
    stopWatching();
    layer.setAttribute('inert', '');
    layer.setAttribute('aria-hidden', 'true');
  };

  if (!hasFocusInside()) {
    makeInert();
  } else {
    // Stopped on the document's capture phase. The interaction-modality
    // tracker listens there from the first consumer's mount, before any hold,
    // so it still hears the key. React's root and everything inside the layer
    // do not, capture handlers included.
    const isInLayer = (event: Event) => {
      const target =
        typeof event.composedPath === 'function'
          ? event.composedPath()[0]
          : event.target;
      return isNode(target) && containsAlongFlatTree(layer, target);
    };
    const stopActivation = (event: Event) => {
      if (isInLayer(event)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    const stopKey = (event: Event) => {
      if (!KEPT_INSIDE_KEYS.has((event as KeyboardEvent).key)) {
        stopActivation(event);
      }
    };
    const captures: [string, (event: Event) => void][] = [
      ['click', stopActivation],
      ['keydown', stopKey],
      ['keyup', stopKey],
    ];
    for (const [type, listener] of captures) {
      doc.addEventListener(type, listener, {capture: true});
      stops.push(() =>
        doc.removeEventListener(type, listener, {capture: true}),
      );
    }
    const makeInertIfFocusLeft = () => {
      if (!hasFocusInside()) {
        makeInert();
      }
    };
    // Read after the event, when focus has landed. Firefox and WebKit send no
    // `focusout` for a removed element, so a subtree change is read too.
    const onFocusOut = () => queueMicrotask(makeInertIfFocusLeft);
    layer.addEventListener('focusout', onFocusOut);
    stops.push(() => layer.removeEventListener('focusout', onFocusOut));
    stops.push(
      observeMutations(
        layer,
        {
          childList: true,
          subtree: true,
          attributeFilter: ['disabled', 'hidden', 'inert'],
        },
        makeInertIfFocusLeft,
      ),
    );
  }

  const release = () => {
    if (isReleased) {
      return;
    }
    isReleased = true;
    stopWatching();
    if (style != null) {
      style.pointerEvents = previousPointerEvents;
    }
    if (isInert) {
      if (!wasInert) {
        layer.removeAttribute('inert');
      }
      if (previousAriaHidden == null) {
        layer.removeAttribute('aria-hidden');
      } else {
        layer.setAttribute('aria-hidden', previousAriaHidden);
      }
    }
  };
  const end = 'finished' in until ? until.finished : until;
  void Promise.resolve(end).then(release, release);
  return release;
}

const HELD_POINTERS: ReadonlySet<string> = new Set(['touch', 'pen']);

/**
 * How long after a held press ends its click and compatibility mouse events
 * still count as its own (WebKit sends them after `touchend`).
 */
const CLICK_WINDOW_MS = 800;

/** How long a held press is followed past the hold's end, at most. */
const STRAY_PRESS_MS = 10_000;

/**
 * How long after a release in a long task a press that went down during the
 * hold can still arrive, at most. A busy main thread dispatches a press late,
 * after the task that ended the hold.
 */
export const LATE_PRESS_MS = 500;

/**
 * How many of the hold's frame intervals a release waits for a press that
 * went down during the hold. The engine dispatches a press some milliseconds
 * after its finger lands, so the press can arrive after a release in time.
 * A release after no frame for longer than this is in a long task, and waits
 * LATE_PRESS_MS.
 */
export const LATE_RELEASE_FRAMES = 2;

/** The frame interval of a hold that sees fewer than two frames. */
const DEFAULT_FRAME_MS = 1000 / 60;

const POINTER_EVENTS = [
  'pointerdown',
  'pointermove',
  'pointerup',
  'pointercancel',
] as const;
const TOUCH_EVENTS = [
  'touchstart',
  'touchmove',
  'touchend',
  'touchcancel',
] as const;
const PRESS_EVENTS = [
  'mousedown',
  'mouseup',
  'click',
  'auxclick',
  'dblclick',
  'contextmenu',
] as const;

/** The document's press hold, turned on if it is off. */
function pressHoldFor(doc: Document): PressHold | null {
  let hold = pressHolds.get(doc) ?? null;
  if (hold == null) {
    hold = createPressHold(doc);
    if (hold != null) {
      pressHolds.set(doc, hold);
    }
  }
  return hold;
}

/**
 * Whether a hold of `scope` on `layer` holds a new press on `target`. Over
 * the viewport, a press anywhere is held, and so is one during a dismissal,
 * except one in another layer inside the dismissing layer. A `'surface'`
 * hold holds only a press on the layer.
 */
function isPressHeldBy(
  scope: InputHoldScope,
  layer: Element,
  target: EventTarget | null,
): boolean {
  if (scope === 'viewport') {
    return true;
  }
  if (scope === 'layer') {
    return !(isNode(target) && isInNestedLayer(target, layer));
  }
  return isNode(target) && containsAlongFlatTree(layer, target);
}

/**
 * Holds each finger or pen press that lands in `doc`'s window while any of
 * its layers is held. Each press is held to its own end, even past the
 * hold's end. A press is judged by the time its event gives, when the finger
 * went down. So a press that went down during a hold is held, though the
 * engine dispatches it after the hold's end. After a release in time, it
 * waits LATE_RELEASE_FRAMES of the hold's frame intervals. After a release in
 * a long task, which the hold reads from the frames that the page draws while
 * a presentation holds, it waits LATE_PRESS_MS. A finger's or a pen's press is
 * judged once: its pointerdown and its touchstart give the same time and
 * target, and the second follows the first, even after the wait. A moving
 * mouse passes through a presentation's shield. The hold hears input through
 * the shared input stream, before its other subscribers, and stops each held
 * event there. So no document or element listener hears it, and neither does
 * press feedback or the gesture host. Under an `'outside'` scope, a press
 * that starts outside the layer is held with every finger that joins it. The
 * layer closes as the press begins to pan or at its lift. There is one per
 * document. Its subscriptions end once nothing is held, the held presses and
 * their clicks have ended, and no late press can still arrive.
 */
function createPressHold(doc: Document): PressHold | null {
  const view = doc.defaultView;
  if (view == null) {
    return null;
  }
  /** Whether a new press is held: until the release. */
  let isHolding = true;
  let isListening = true;
  /** The held presses still down, by pointer id and by touch identifier. */
  const pointers = new Set<number>();
  const touches = new Set<number>();
  /** The held touches a presentation holds: their one-finger moves pan nothing. */
  const presentationTouches = new Set<number>();
  /**
   * The held press that started outside an `'outside'` scope's layer: its
   * fingers, where its first finger went down, and whether it closed the layer.
   */
  let outside: {
    readonly scope: OutsideScope;
    readonly id: number;
    readonly x: number;
    readonly y: number;
    readonly pointers: Set<number>;
    readonly touches: Set<number>;
    isClosed: boolean;
  } | null = null;
  /** Whether the `touchmove` subscription cancels, and its end. */
  let movesCancel: boolean | null = null;
  let stopMoves: (() => void) | null = null;
  /**
   * The held finger and pen starts whose other start has not come yet. Such
   * a press starts twice, with a pointerdown and a touchstart that give the
   * same time and target. The engine can dispatch the second start after
   * the wait for a late press ends. The second start gets the first's
   * verdict. Two fingers that land together give the same time, so the
   * target tells them apart.
   */
  const heldPointerStarts: HeldStart[] = [];
  const heldTouchStarts: HeldStart[] = [];
  /** Whose press the next click is: a held one's, or any other's. */
  let lastPress: 'held' | 'free' | null = null;
  /** Whether the last held press started outside an `'outside'` scope's layer. */
  let wasLastOutside = false;
  /** Until when a click with no pointer type is a held press's. */
  let clickUntil = -Infinity;
  /** Ended holds whose late presses can still arrive. */
  const endedHolds: LateWindow[] = [];
  /** Ends the watch for those holds' layers leaving the document. */
  let stopWatchingLayers: (() => void) | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** When the last frame began while a layer was held, or the hold began. */
  let lastFrameAt = view.performance.now();
  /** When the frame before the last one began. */
  let frameBeforeAt: number | null = null;
  /** The gaps between the latest frames, eight at most. */
  const frameGaps: number[] = [];
  let frameRequest: number | null = null;

  const now = () => view.performance.now();
  const isPressDown = () => pointers.size > 0 || touches.size > 0;

  /** Whether a presentation holds a layer of the document. */
  const holdsPresentation = () => {
    for (const layer of heldDocuments.get(doc)?.layers ?? []) {
      const state = held.get(layer);
      if (state != null && state.viewport + state.layer + state.surface > 0) {
        return true;
      }
    }
    return false;
  };

  /** Takes the held start at `time` on `target`, if one is waiting. */
  const takeHeldStart = (
    starts: HeldStart[],
    time: number,
    target: EventTarget | null,
  ): boolean => {
    const index = starts.findIndex(
      start => start.time === time && start.target === target,
    );
    if (index === -1) {
      return false;
    }
    starts.splice(index, 1);
    return true;
  };

  /**
   * Notes each frame the page draws while a presentation holds a layer. An
   * `'outside'` scope alone draws on no frame: its release ends no
   * presentation.
   */
  const watchFrames = () => {
    if (
      frameRequest != null ||
      typeof view.requestAnimationFrame !== 'function' ||
      !holdsPresentation()
    ) {
      return;
    }
    frameRequest = view.requestAnimationFrame(frameTime => {
      frameRequest = null;
      // A layer that left the document ends its hold here.
      if (!isListening || !holdsNewPress()) {
        return;
      }
      const at = Math.min(frameTime, now());
      if (frameBeforeAt != null) {
        frameGaps.push(at - lastFrameAt);
        if (frameGaps.length > 8) {
          frameGaps.shift();
        }
      }
      frameBeforeAt = lastFrameAt;
      lastFrameAt = at;
      watchFrames();
    });
  };

  const stopWatchingFrames = () => {
    if (frameRequest != null) {
      view.cancelAnimationFrame?.(frameRequest);
      frameRequest = null;
    }
  };

  /** The median gap between the hold's latest frames. */
  const frameInterval = () => {
    const gaps = [...frameGaps].sort((a, b) => a - b);
    return gaps.length > 0
      ? gaps[Math.floor(gaps.length / 2)]
      : DEFAULT_FRAME_MS;
  };

  /**
   * Whether a long task runs now, or ended with the frame that runs now. In
   * it, the page draws no frame for more than LATE_RELEASE_FRAMES of the
   * hold's frame intervals.
   */
  const isAfterLongTask = () => {
    const interval = frameInterval();
    const longest = LATE_RELEASE_FRAMES * interval;
    const sinceFrame = now() - lastFrameAt;
    const endsLongGap =
      frameBeforeAt != null &&
      sinceFrame <= interval &&
      lastFrameAt - frameBeforeAt > longest;
    return sinceFrame > longest || endsLongGap;
  };

  const swallow = (event: Event) => {
    if (event.cancelable) {
      event.preventDefault();
    }
    event.stopImmediatePropagation();
  };

  /** After the release: stops once the last held press and its click end. */
  const settle = () => {
    if (isHolding || !isListening) {
      return;
    }
    if (timer !== undefined) {
      clearTimeout(timer);
    }
    if (isPressDown()) {
      timer = setTimeout(stop, STRAY_PRESS_MS);
      return;
    }
    const lateUntil = Math.max(
      -Infinity,
      ...endedHolds.map(hold => hold.until),
    );
    const wait = Math.max(clickUntil, lateUntil) - now();
    if (wait > 0) {
      timer = setTimeout(stop, wait);
    } else {
      stop();
    }
  };

  /**
   * When an input happened, on the page's clock. A wall-clock stamp keeps its
   * age (`timeOn`). An input with no time, or a time ahead of now, counts as
   * now.
   */
  const timeOfInput = (event: Event) =>
    Math.min(timeOn(view.performance, event.timeStamp) ?? now(), now());

  /**
   * Input from at or after a hold's end comes after every press that went
   * down during that hold. So no late press of that hold is left.
   */
  const noteInputAt = (time: number) => {
    if (forgetEndedHolds(hold => time >= hold.to)) {
      settle();
    }
  };

  /**
   * Forgets each ended hold that `isDone` names, and each one past its late
   * window. Returns whether it forgot one.
   */
  const forgetEndedHolds = (isDone: (hold: EndedHold) => boolean) => {
    const count = endedHolds.length;
    for (let index = count - 1; index >= 0; index--) {
      const hold = endedHolds[index];
      if (isDone(hold) || now() > hold.until || !hold.layer.isConnected) {
        endedHolds.splice(index, 1);
      }
    }
    if (endedHolds.length === 0) {
      stopWatchingLayers?.();
      stopWatchingLayers = null;
    }
    return endedHolds.length < count;
  };

  /**
   * A late press belongs to a layer still on the page. Once the layers of the
   * ended holds have all left it, nothing waits for one.
   */
  const watchLayers = () => {
    stopWatchingLayers ??= observeMutations(
      doc,
      {childList: true, subtree: true},
      () => {
        if (forgetEndedHolds(() => false)) {
          settle();
        }
      },
    );
  };

  /**
   * Whether a press that went down at `time` landed during a hold that has
   * since ended, where that hold held a press on `target`. The press arrives
   * within that hold's late window.
   */
  const wasHeldAt = (target: EventTarget | null, time: number) =>
    endedHolds.some(
      hold =>
        hold.from <= time &&
        time < hold.to &&
        now() <= hold.until &&
        isPressHeldBy(hold.scope, hold.layer, target),
    );

  /** Whether a layer is still held (one that left the document is not). */
  const holdsNewPress = () => {
    if (isHolding) {
      liveLayers(doc);
    }
    return isHolding;
  };

  /**
   * Whether a new press that lands on `target` is held. While a layer is held
   * over the viewport, a press anywhere is held, except one in another layer
   * inside a dismissing layer. While a layer is held only to its box (a
   * `'surface'` hold), only a press on the layer is held. The page around it
   * stays live.
   */
  const holdsPressAt = (target: EventTarget | null) => {
    if (!holdsNewPress()) {
      return false;
    }
    for (const layer of liveLayers(doc)) {
      const state = held.get(layer);
      if (state == null) {
        continue;
      }
      if (
        (state.viewport > 0 && isPressHeldBy('viewport', layer, target)) ||
        (state.layer > 0 && isPressHeldBy('layer', layer, target)) ||
        (state.surface > 0 && isPressHeldBy('surface', layer, target))
      ) {
        return true;
      }
    }
    return false;
  };

  /**
   * The newest held layer's `'outside'` scope, when a press with this
   * composed path starts outside that layer.
   */
  const outsideScopeAt = (path: ReadonlyArray<EventTarget>) => {
    if (!holdsNewPress()) {
      return null;
    }
    const layers = liveLayers(doc);
    for (let index = layers.length - 1; index >= 0; index -= 1) {
      const scope = outsideScopes.get(layers[index]);
      if (scope != null) {
        return scope.isInside(path) ? null : scope;
      }
    }
    return null;
  };

  /** The outside press closes its layer, once. */
  const closeOutside = () => {
    if (outside != null && !outside.isClosed) {
      outside.isClosed = true;
      outside.scope.onOutside();
    }
  };

  /** The outside press ends with its last finger. */
  const endOutsideIfDone = () => {
    if (
      outside != null &&
      outside.pointers.size === 0 &&
      outside.touches.size === 0
    ) {
      outside = null;
    }
  };

  const pressEnded = () => {
    clickUntil = now() + CLICK_WINDOW_MS;
    settle();
  };

  /** A shield takes hits for a finger or a pen, not for a moving mouse. */
  const followPointer = (pointerType: string) => {
    for (const layer of liveLayers(doc)) {
      const state = held.get(layer);
      if (state?.shield == null) {
        continue;
      }
      const value =
        pointerType === 'mouse' && state.layer === 0 ? 'none' : 'auto';
      if (state.shield.style.pointerEvents !== value) {
        state.shield.style.pointerEvents = value;
      }
      openToMouse(state, doc);
    }
  };

  /**
   * A held press that landed past the shield, which had let a mouse through,
   * is captured to the shield. Its release then stays the hold's, and a
   * light-dismissing layer stays open. A synthetic press has no active
   * pointer to capture, so `setPointerCapture` throws NotFoundError. Its
   * events are swallowed all the same.
   */
  const captureToShield = (event: PointerEvent) => {
    if (!event.isTrusted) {
      return;
    }
    const top = liveLayers(doc).at(-1);
    const shield = top == null ? null : held.get(top)?.shield;
    if (shield == null || isInputShield(event.target as Node | null)) {
      return;
    }
    shield.setPointerCapture(event.pointerId);
  };

  /**
   * An earlier press's opening follows it, and closes when it ends. The
   * stream has already recorded the event's point when the hold hears it.
   */
  const followEarlierPress = (event: PointerEvent) => {
    const {pointerId, type} = event;
    for (const layer of liveLayers(doc)) {
      const state = held.get(layer);
      if (state == null || !state.pressOpenings.has(pointerId)) {
        continue;
      }
      if (type === 'pointerup' || type === 'pointercancel') {
        state.pressOpenings.delete(pointerId);
      }
      openToMouse(state, doc);
    }
  };

  const onPointer = (event: Event): boolean => {
    const {pointerId, pointerType, type} = event as PointerEvent;
    const time = timeOfInput(event);
    if (type === 'pointerdown') {
      endEnteredPresentations(doc, time);
    }
    noteInputAt(time);
    if (
      HELD_POINTERS.has(pointerType) &&
      type !== 'pointerdown' &&
      !pointers.has(pointerId)
    ) {
      followEarlierPress(event as PointerEvent);
    }
    // A finger or a pen raises the shields. Only a mouse that moves with no
    // button down lowers them. So a mouse press that began on a shield stays
    // the shield's to its end. Otherwise its click would go to the two
    // targets' common ancestor, a dialog that reads it as a backdrop click.
    const isFollowed = HELD_POINTERS.has(pointerType)
      ? type === 'pointerdown' || type === 'pointermove'
      : pointerType === 'mouse' &&
        type === 'pointermove' &&
        (event as PointerEvent).buttons === 0;
    if (isFollowed && holdsNewPress()) {
      followPointer(pointerType);
    }
    if (type === 'pointerdown') {
      const isHeldType = HELD_POINTERS.has(pointerType);
      // Another finger of an outside press, such as a pinch's second one,
      // joins it while one of the press's pointers is still down.
      const joinsOutside =
        isHeldType && outside != null && outside.pointers.size > 0;
      // A pointerdown that gives a held touchstart's time and target is the
      // same press: it takes that start's verdict.
      const followsHeldTouch =
        isHeldType &&
        !joinsOutside &&
        takeHeldStart(heldTouchStarts, time, event.target);
      // A late press is the ended hold's, not the outside scope's: it closes
      // nothing.
      const isPresented =
        isHeldType &&
        !joinsOutside &&
        (followsHeldTouch ||
          holdsPressAt(event.target) ||
          wasHeldAt(event.target, time));
      const scope =
        isHeldType && !joinsOutside && !isPresented
          ? outsideScopeAt(event.composedPath())
          : null;
      if (!joinsOutside && !isPresented && scope == null) {
        // A mouse's press, or one after the hold: its click is its own, and a
        // held press with its id ended unheard.
        pointers.delete(pointerId);
        lastPress = 'free';
        clickUntil = -Infinity;
        settle();
        return false;
      }
      if (scope != null) {
        const {clientX, clientY} = event as PointerEvent;
        outside = {
          scope,
          id: pointerId,
          x: clientX,
          y: clientY,
          pointers: new Set(),
          touches: new Set(),
          isClosed: false,
        };
      }
      outside?.pointers.add(pointerId);
      pointers.add(pointerId);
      if (isPresented && !followsHeldTouch) {
        heldPointerStarts.push({time, target: event.target});
      }
      lastPress = 'held';
      wasLastOutside = outside != null;
      // A late press is held to its end: no stop runs while it is down.
      settle();
      if (isPresented) {
        captureToShield(event as PointerEvent);
      }
      // Canceling the press keeps the browser from sending its compatibility
      // mouse events, and with them a focus move.
      swallow(event);
      return true;
    }
    if (!pointers.has(pointerId)) {
      return false;
    }
    event.stopImmediatePropagation();
    if (
      type === 'pointermove' &&
      outside?.id === pointerId &&
      outside.scope.hasPanBegun(outside, event as PointerEvent)
    ) {
      closeOutside();
    }
    if (type === 'pointerup' || type === 'pointercancel') {
      pointers.delete(pointerId);
      const isOutsideLift = outside?.id === pointerId;
      // The click window opens first: the close can end the hold, and a
      // pen's mouse events and click follow its lift.
      pressEnded();
      // The lift of a tap or a hold, or a pan the browser took.
      if (isOutsideLift) {
        closeOutside();
      }
      outside?.pointers.delete(pointerId);
      endOutsideIfDone();
    }
    return true;
  };

  const onTouch = (event: Event): boolean => {
    // A script's touch event may leave out its touch lists.
    const {changedTouches, touches: down, type} = event as Partial<TouchEvent>;
    const time = timeOfInput(event);
    if (type === 'touchstart') {
      endEnteredPresentations(doc, time);
    }
    noteInputAt(time);
    const changed = Array.from(changedTouches ?? []);
    if (type === 'touchstart') {
      // A held touch that the screen no longer has ended unheard. Its target,
      // the shield, left the document at the release, so its end reached no
      // listener here.
      const live = new Set(Array.from(down ?? [], touch => touch.identifier));
      for (const identifier of touches) {
        if (!live.has(identifier)) {
          touches.delete(identifier);
          presentationTouches.delete(identifier);
          outside?.touches.delete(identifier);
        }
      }
      // An outside press whose target left the page with its layer ends here:
      // its touchend reached no listener on the window.
      endOutsideIfDone();
      // A touch joins an outside press on the same terms as its pointer. Once
      // the browser takes the press's pan, a later finger is a new touch.
      if (outside != null && outside.pointers.size > 0) {
        for (const touch of changed) {
          touches.add(touch.identifier);
          outside.touches.add(touch.identifier);
        }
        lastPress = 'held';
        // Never canceled: canceling a touch's start would cancel the page's
        // pinch-zoom with it.
        event.stopImmediatePropagation();
        return true;
      }
      const followers = changed.filter(touch =>
        takeHeldStart(heldPointerStarts, time, touch.target),
      );
      const heldTouches = changed.filter(
        touch =>
          followers.includes(touch) ||
          holdsPressAt(touch.target) ||
          wasHeldAt(touch.target, time),
      );
      if (heldTouches.length === 0) {
        // A touch after the hold, or one beside a layer held only to its
        // box, is a new one, whatever its identifier.
        for (const touch of changed) {
          touches.delete(touch.identifier);
        }
        lastPress = 'free';
        clickUntil = -Infinity;
        settle();
        return false;
      }
      for (const touch of heldTouches) {
        touches.add(touch.identifier);
        presentationTouches.add(touch.identifier);
        if (!followers.includes(touch)) {
          heldTouchStarts.push({time, target: touch.target});
        }
      }
      sync();
      lastPress = 'held';
      settle();
      // Never canceled: canceling a touch's start would cancel the page's
      // pinch-zoom with it.
      event.stopImmediatePropagation();
      return true;
    }
    if (!changed.some(touch => touches.has(touch.identifier))) {
      return false;
    }
    if (type === 'touchmove') {
      event.stopImmediatePropagation();
      // One finger of a presentation's press pans nothing; two still zoom the
      // page. An outside press's moves are never canceled.
      if (
        down?.length === 1 &&
        event.cancelable &&
        changed.some(touch => presentationTouches.has(touch.identifier))
      ) {
        event.preventDefault();
      }
      return true;
    }
    // A canceled end sends no click and no compatibility mouse events.
    swallow(event);
    for (const touch of changed) {
      touches.delete(touch.identifier);
      presentationTouches.delete(touch.identifier);
      outside?.touches.delete(touch.identifier);
    }
    endOutsideIfDone();
    sync();
    pressEnded();
    return true;
  };

  const onPress = (event: Event): boolean => {
    noteInputAt(timeOfInput(event));
    // A click a key or assistive technology sends counts no press.
    if ((event as MouseEvent).detail === 0) {
      return false;
    }
    // A click that names its pointer is judged by that pointer. A
    // compatibility mouse event, or a click sent as a plain mouse event,
    // belongs to the last press. So does every click after an outside press:
    // in a Home Screen web app, WebKit's late click after a tap names the
    // mouse. A mouse's own press marks the next click free.
    const {pointerType} = event as Partial<PointerEvent>;
    const isHeldPress =
      lastPress === 'held' &&
      (wasLastOutside ||
        pointerType == null ||
        pointerType === '' ||
        HELD_POINTERS.has(pointerType));
    if (isHeldPress && (isPressDown() || now() <= clickUntil)) {
      swallow(event);
      return true;
    }
    return false;
  };

  function stop(): void {
    if (!isListening) {
      return;
    }
    isListening = false;
    if (pressHolds.get(doc) === pressHold) {
      pressHolds.delete(doc);
    }
    if (timer !== undefined) {
      clearTimeout(timer);
    }
    stopWatchingFrames();
    stopWatchingLayers?.();
    stopWatchingLayers = null;
    endedHolds.length = 0;
    heldPointerStarts.length = 0;
    heldTouchStarts.length = 0;
    for (const unsubscribe of unsubscribers.splice(0)) {
      unsubscribe();
    }
    stopMoves?.();
    stopMoves = null;
    movesCancel = null;
  }

  /**
   * Whether a held one-finger move is canceled: a presentation holds a layer
   * of the document, or a touch it held is still down.
   */
  const cancelsMoves = () =>
    presentationTouches.size > 0 || holdsPresentation();

  /** Subscribes `touchmove` to cancel only while a move may be canceled. */
  const sync = (): void => {
    if (!isListening) {
      return;
    }
    if (!holdsPresentation()) {
      stopWatchingFrames();
    } else if (frameRequest == null) {
      // A presentation's frames begin at its hold.
      lastFrameAt = now();
      frameBeforeAt = null;
      watchFrames();
    }
    const wanted = cancelsMoves();
    if (wanted === movesCancel) {
      return;
    }
    stopMoves?.();
    movesCancel = wanted;
    stopMoves = subscribeInput(view, 'touchmove', onTouch, {
      cancels: wanted,
      first: true,
    });
  };

  // Of the pointer and touch events, only a held press's `pointerdown`, a
  // tap's `touchend` and a presentation's one-finger `touchmove` are
  // canceled. Their other subscriptions stay passive. `touchmove` subscribes
  // through `sync`. It cancels while a presentation holds or one of its held
  // touches is still down. The hold
  // hears each event first, so a held one reaches no other subscriber: press
  // feedback and the gesture host never hear it.
  const unsubscribers = [
    ...POINTER_EVENTS.map(type =>
      subscribeInput(view, type, onPointer, {
        cancels: type === 'pointerdown',
        first: true,
      }),
    ),
    ...TOUCH_EVENTS.filter(type => type !== 'touchmove').map(type =>
      subscribeInput(view, type, onTouch, {
        cancels: type === 'touchend',
        first: true,
      }),
    ),
    ...PRESS_EVENTS.map(type =>
      subscribeInput(view, type, onPress, {cancels: true, first: true}),
    ),
  ];

  const pressHold: PressHold = {
    hold() {
      isHolding = true;
      if (timer !== undefined) {
        clearTimeout(timer);
        timer = undefined;
      }
    },
    release() {
      if (!isHolding) {
        return;
      }
      isHolding = false;
      stopWatchingFrames();
      settle();
    },
    holds: pointerId => pointers.has(pointerId),
    sync,
    ended(hold) {
      forgetEndedHolds(() => false);
      if (!hold.layer.isConnected) {
        return;
      }
      const wait = isAfterLongTask()
        ? LATE_PRESS_MS
        : LATE_RELEASE_FRAMES * frameInterval();
      endedHolds.push({...hold, until: hold.to + wait});
      watchLayers();
    },
  };
  return pressHold;
}

/**
 * Whether `element` is a live region with nothing focusable in it. It takes
 * no input, and inert would drop the words written to it, so a hold leaves it
 * live.
 */
function isTextLiveRegion(element: Element): boolean {
  const live = element.getAttribute('aria-live');
  const isLive =
    live != null
      ? live !== 'off'
      : ['status', 'alert', 'log'].includes(element.getAttribute('role') ?? '');
  return (
    isLive &&
    !element.matches(FOCUSABLE_SELECTOR) &&
    element.querySelector(FOCUSABLE_SELECTOR) == null
  );
}

/**
 * Makes the layer's content inert and moves focus out of it. The shield, a
 * child live region with nothing focusable, and another layer inside this one
 * stay live. An element that holds another layer stays live, and its other
 * children go inert, because inert content has no live descendant. An element
 * that turns inert while focused keeps its focus and its key activation.
 * Enter and Space still click such a button until the engine's focus fixup
 * runs, if it runs. Blurring it leaves focus on the document, as that fixup
 * does. The layer element itself stays live. An inert subtree is no hit
 * target, so the shield inside the layer still catches every hit.
 */
function makeContentInert(
  layer: Element,
  shield: Element,
): Map<Element, boolean> {
  const content = new Map<Element, boolean>();
  const makeInertAround = (parent: Element, isLayer: boolean) => {
    for (const child of parent.children) {
      if (
        child === shield ||
        isLayerRoot(child) ||
        (isLayer && isTextLiveRegion(child))
      ) {
        continue;
      }
      if (hasLayerRootWithin(child)) {
        makeInertAround(child, false);
        continue;
      }
      content.set(child, child.hasAttribute('inert'));
      child.setAttribute('inert', '');
    }
  };
  makeInertAround(layer, true);
  const focused = deepActiveElement(layer.ownerDocument);
  if (
    isHTMLElement(focused) &&
    [...content.keys()].some(child => containsAlongFlatTree(child, focused))
  ) {
    focused.blur();
  }
  return content;
}

function restoreInert(content: Map<Element, boolean>): void {
  for (const [element, wasInert] of content) {
    if (!wasInert) {
      element.removeAttribute('inert');
    }
  }
}

/**
 * Holds input outside `layer` while it is shown, and returns the release.
 * `owner` is the control that opens it; `onOutside` closes it.
 */
export type TouchOutsideHold = (
  layer: Element,
  owner: Element | null,
  onOutside: () => void,
) => () => void;

/**
 * A finger's or a pen's tap outside the menu closes it at its lift, as a
 * native menu's does, and no control beneath it that acts on a click gets the
 * tap. A pan still scrolls the page. A native control that acts on the touch
 * itself, such as a range input, still can. A press inside a closed shadow
 * root that holds the menu counts as inside. An anchored menu passes it to
 * usePopoverInternal's `touchOutsideHold`, so usePopover itself, and every
 * popover that is not a menu, does not import the input hold.
 */
export const holdMenuTouchOutside: TouchOutsideHold = (
  layer,
  owner,
  onOutside,
) =>
  holdInput(layer, {
    scope: 'outside',
    owner,
    hasPanBegun,
    onOutside: () => {
      noteOutsideDismissal(layer.ownerDocument);
      onOutside();
    },
  });
