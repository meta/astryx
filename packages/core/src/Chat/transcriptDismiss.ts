// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file transcriptDismiss.ts
 * @input The drags dragWatcher follows, the gesture system's page hold and
 *   scroll test, the keyboard module's height, bringsUpKeyboard, the composer
 *   and the dismiss line
 * @output keyboardDismissFollower: a drag down a transcript dismisses the
 *   software keyboard as it reaches the composer. composerDismissFollower: a
 *   drag down that starts on the composer dismisses it.
 *   holdPageUnderComposer: a drag on the composer never scrolls the page
 *   under the keyboard.
 * @position Internal to Chat. ChatLayout watches its root's drags with both
 *   followers, with its composer's top as the line, and holds the page under
 *   its composer.
 *
 * SYNC: When modified, update /packages/core/src/Chat/ChatLayout.tsx
 */

import {canElementScroll, dragAxes} from '../gestures/nativeScroll';
import {holdPageScroll} from '../gestures/pageHold';
import {isPageZoomedIn} from '../hooks/scrollLockTouchGuard';
import {bringsUpKeyboard} from '../keyboard/keyboardLayoutGuide';
import {
  getKeyboardHeight,
  subscribeKeyboardHeight,
} from '../keyboard/keyboardHeight';
import {
  containsAlongFlatTree,
  deepActiveElement,
  parentAcrossShadow,
} from '../utils/flatTree';
import {isElement, isNode} from '../utils/nodeType';
import {UIKIT_LONG_PRESS} from '../motion/uikit/gestures';
import type {DragContact, DragFollower} from './dragWatcher';

/** What a transcript drag decides against, read as it starts. */
interface DismissDrag {
  readonly doc: Document;
  /** The line, as a `clientY`. */
  readonly line: number;
}

/** What a drag that starts on the composer decides against. */
interface ComposerDrag {
  readonly doc: Document;
  readonly composer: Element;
  /** The node the contact began on. */
  readonly origin: Node;
}

function focusedEditable(doc: Document): HTMLElement | null {
  const active = deepActiveElement(doc);
  return bringsUpKeyboard(active) ? (active as HTMLElement) : null;
}

/** The node that a contact began on, from any window. */
function nodeOf(target: unknown): Node | null {
  return isNode(target) ? target : null;
}

/**
 * The document of a contact on `node` while a software keyboard is up: a
 * field that brings up the keyboard has focus. A hardware keyboard on a touch
 * screen shows none. Null otherwise.
 */
function keyboardDocOf(node: Node | null): Document | null {
  const doc = node?.ownerDocument;
  const win = doc?.defaultView;
  if (doc == null || win == null || focusedEditable(doc) == null) {
    return null;
  }
  // 0 with no software keyboard up, and wherever nothing is measured.
  return getKeyboardHeight(win) > 0 ? doc : null;
}

/**
 * The drag to follow for a contact, or null. A software keyboard is up, and
 * the contact starts outside the focused field, above the line.
 */
function startsDismissDrag(
  touch: DragContact,
  dismissLine: () => number,
): DismissDrag | null {
  const node = nodeOf(touch.target);
  const doc = keyboardDocOf(node);
  if (node == null || doc == null || focusedEditable(doc)?.contains(node)) {
    return null;
  }
  const line = dismissLine();
  return touch.startY < line ? {doc, line} : null;
}

/**
 * Follows the drags on a transcript: a drag down it dismisses the software
 * keyboard as it reaches the composer. The moment the finger reaches the
 * line, or lifts there, it calls `onDismiss` with the finger's downward speed
 * (px/s), then blurs the focused field, once. Only where the finger is
 * decides: a flick that lifts above the line keeps the keyboard, however
 * fast. It moves focus nowhere itself, and the drag scrolls the transcript as
 * before.
 *
 * A mouse never reaches it, so a mouse drag keeps the browser's text
 * selection and focus.
 */
export function keyboardDismissFollower(
  dismissLine: () => number,
  onDismiss: (fingerSpeed: number) => void,
): DragFollower {
  // The drag it follows, until it reaches the line or ends.
  let drag: DismissDrag | null = null;
  return {
    accepts: contact => {
      const next = startsDismissDrag(contact, dismissLine);
      if (next != null) {
        drag = next;
      }
      return next != null;
    },
    onDrag: pan => {
      const current = drag;
      if (current == null) {
        return;
      }
      // The lift counts too: the finger can reach the line between its last
      // move and the lift.
      const reachesLine =
        pan.state !== 'cancelled' && pan.location().y >= current.line;
      if (pan.state === 'ended' || pan.state === 'cancelled' || reachesLine) {
        drag = null;
      }
      if (!reachesLine) {
        return;
      }
      const win = current.doc.defaultView;
      const editable = focusedEditable(current.doc);
      if (win == null || editable == null || getKeyboardHeight(win) <= 0) {
        return;
      }
      // A bounce that onDismiss starts is on screen first, so a ride the blur
      // starts adds to it.
      onDismiss(Math.max(0, pan.velocity().y));
      editable.blur();
    },
  };
}

/**
 * Whether a part of `composer` between it and `node` scrolls natively for a
 * pan of (`dx`, `dy`). Such a part is a long draft or a strip of attachments.
 */
function scrollsInComposer(
  node: Node,
  composer: Node,
  dx: number,
  dy: number,
): boolean {
  const axes = dragAxes(dx, dy);
  const x = axes.x ? dx : 0;
  const y = axes.y ? dy : 0;
  for (
    let at: Node | null = node;
    at != null && at !== composer;
    at = parentAcrossShadow(at)
  ) {
    if (isElement(at) && canElementScroll(at, x, y)) {
      return true;
    }
  }
  return false;
}

/**
 * Follows the drags that start on the composer: a drag down dismisses the
 * software keyboard, as a swipe down on Messages' input bar does. Once the
 * drag moves down, more down than across, it blurs the focused field, once.
 * It moves focus nowhere itself. A part of the composer that scrolls for the
 * drag keeps it. A contact that held still for a long press keeps the
 * keyboard. On iOS that press opens the text loupe, and its drag moves the
 * caret. Keep the page still under the drag with `holdPageUnderComposer`.
 */
export function composerDismissFollower(
  composer: () => Element | null,
): DragFollower {
  // The drag it follows, until it dismisses the keyboard, gives way to a
  // scroller in the composer, or ends.
  let drag: ComposerDrag | null = null;
  return {
    accepts: contact => {
      const origin = nodeOf(contact.target);
      const box = composer();
      const doc = keyboardDocOf(origin);
      if (
        origin == null ||
        box == null ||
        doc == null ||
        !containsAlongFlatTree(box, origin)
      ) {
        return false;
      }
      drag = {doc, composer: box, origin};
      return true;
    },
    onDrag: pan => {
      const current = drag;
      if (current == null) {
        return;
      }
      const {contact} = pan;
      if (
        pan.state === 'ended' ||
        pan.state === 'cancelled' ||
        (pan.state === 'began' &&
          contact.time - contact.startTime >=
            UIKIT_LONG_PRESS.minimumPressDuration.value)
      ) {
        drag = null;
        return;
      }
      const {x, y} = pan.translation();
      if (y <= 0 || y < Math.abs(x)) {
        return;
      }
      drag = null;
      if (!scrollsInComposer(current.origin, current.composer, x, y)) {
        focusedEditable(current.doc)?.blur();
      }
    },
  };
}

/**
 * Holds the page still under a one-finger drag that starts on `composer`
 * while a software keyboard is up, so content never scrolls under the
 * keyboard. It uses the gesture system's page hold, which leaves a second
 * finger and a touch a recognizer owns alone. A part of the composer that
 * scrolls for the drag, and a pinch-zoomed page, keep the drag. Returns a
 * function that releases the composer.
 */
export function holdPageUnderComposer(composer: HTMLElement): () => void {
  const doc = composer.ownerDocument;
  const win = doc.defaultView;
  if (win == null) {
    return () => {};
  }
  let release: (() => void) | null = null;
  const decide = (origin: EventTarget | null, dx: number, dy: number) =>
    isNode(origin) &&
    containsAlongFlatTree(composer, origin) &&
    !isPageZoomedIn(doc) &&
    !scrollsInComposer(origin, composer, dx, dy);
  const follow = () => {
    const isUp = getKeyboardHeight(win) > 0;
    if (isUp && release == null) {
      release = holdPageScroll(doc, decide);
    } else if (!isUp && release != null) {
      release();
      release = null;
    }
  };
  const stopFollowing = subscribeKeyboardHeight(win, follow);
  follow();
  return () => {
    stopFollowing();
    release?.();
    release = null;
  };
}
