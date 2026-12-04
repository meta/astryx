// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file ContextMenuTouchLayer.tsx
 * @input ContextMenu's press recognizer (contextMenuPress.ts), the gesture
 *   foundation and the UIKit context-menu constants
 * @output ContextMenuTouchLayer: renders nothing; runs the trigger's press
 *   recognizer while ContextMenu is under the touch model
 * @position Loaded at the first press of a finger or a pen on a trigger
 *   (contextMenuTouchLoader.ts);
 *   rendered by ContextMenu while the touch model applies
 *
 * SYNC: When modified, update /packages/core/src/ContextMenu/ContextMenu.tsx
 */

import {
  useEffect,
  useImperativeHandle,
  useRef,
  type Ref,
  type RefObject,
} from 'react';
import {flushSync} from 'react-dom';
import {getGestureHost} from '../gestures/GestureHost';
import {playHaptic} from '../gestures/haptics';
import {useGestureRecognizer} from '../gestures/useGestureRecognizer';
import {useCommittedRef} from '../hooks/useCommittedRef';
import {contextMenu} from '../motion/uikit/contextMenu';
import {ContextMenuPressRecognizer} from './contextMenuPress';

/** What ContextMenu reaches of a mounted touch layer. */
export interface ContextMenuTouchHandle {
  /** Whether the recognizer is timing a finger on the trigger. */
  isTracking(): boolean;
}

/**
 * A finger or a pen that landed before the touch layer loaded and is still
 * down. Its `target` is what it landed on, read as its event was dispatched.
 * Once dispatched, an event inside a shadow root names only the shadow host.
 */
export type LateTouch =
  | {
      readonly kind: 'finger';
      readonly touchStart: TouchEvent;
      /** The finger's own pointer, when its `pointerdown` reached the trigger. */
      readonly pointerId: number | null;
      readonly target: EventTarget | null;
    }
  | {
      readonly kind: 'pen';
      readonly pointerDown: PointerEvent;
      readonly target: EventTarget | null;
    };

export interface ContextMenuTouchLayerProps {
  triggerRef: RefObject<HTMLElement | null>;
  /** Receives the layer's handle as it mounts, and null as it unmounts. */
  ref?: Ref<ContextMenuTouchHandle>;
  /** Open the menu at a client point (where the finger landed). */
  onOpen: (point: {x: number; y: number}) => void;
  /**
   * The hold committed: the menu shows at its moment or at the lift, so its
   * content can mount now, hidden.
   */
  onCommit?: () => void;
  /** The press ended with no menu: what mounted at the commit can go. */
  onCancel?: () => void;
  /**
   * A finger that landed before this layer loaded and is still down, else
   * null. Read once, as the layer mounts.
   */
  takeLateTouch?: () => LateTouch | null;
}

/**
 * UIContextMenuInteraction's long press. iOS Safari never fires `contextmenu`
 * for a held finger. So the trigger runs its own recognizer on UIKit's
 * timeline, `contextMenu.press`. At the commit, the haptic plays and the
 * recognizer claims the finger. The page stops scrolling under it, and its
 * lift sends no click and no compatibility mouse events. The menu opens where
 * the finger landed: at `menuDisplayMs` if it is still down, or at the lift.
 * Before the commit, a lift, a second finger or a scroll gets no menu. So
 * does a drift past the tolerance before the menu shows. A finger that landed
 * before the layer loaded starts its hold as the layer mounts, counted from
 * its own touch.
 */
export function ContextMenuTouchLayer({
  triggerRef,
  ref,
  onOpen,
  onCommit,
  onCancel,
  takeLateTouch,
}: ContextMenuTouchLayerProps): null {
  const onCancelRef = useCommittedRef(onCancel);
  const hasPressOpenedRef = useRef(false);

  // The gesture hook follows the element behind the ref, so a `triggerAs`
  // swap moves the recognizer to the new node.
  const recognizer = useGestureRecognizer(
    triggerRef,
    () => {
      const recognizer = new ContextMenuPressRecognizer();
      // Its target-action listeners never hear `failed`, so a press that ends
      // with no menu releases what the commit mounted from here.
      recognizer.addTransitionListener((_press, _from, to) => {
        if (to === 'failed' || to === 'cancelled') {
          onCancelRef.current?.();
        }
      });
      return recognizer;
    },
    press => {
      const open = () => {
        hasPressOpenedRef.current = true;
        // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- the menu shows in the task that decides it, as UIKit shows it at its moment, not a scheduled task later
        flushSync(() => {
          onOpen(press.press ?? press.location());
        });
      };
      switch (press.state) {
        case 'began':
          hasPressOpenedRef.current = false;
          // The click haptic, where a vibration motor is the only haptic.
          // iOS Safari can play none here: no tap lands at the commit.
          playHaptic(contextMenu.commitHaptic);
          // The menu shows at its moment or at the lift. Mounted now, its
          // content costs that show nothing.
          onCommit?.();
          break;
        case 'changed':
          if (press.isMenuDue && !hasPressOpenedRef.current) {
            open();
          }
          break;
        case 'ended':
          if (!hasPressOpenedRef.current) {
            open();
          }
          break;
        case 'possible':
        case 'failed':
        case 'cancelled':
          break;
      }
    },
  );

  useImperativeHandle(
    ref,
    () => ({
      isTracking: () => recognizer.numberOfTouches > 0,
    }),
    [recognizer],
  );

  // Syncs a finger or a pen that landed before this layer loaded with the
  // gesture host. It runs after the recognizer attaches, which the gesture
  // hook reports to no callback. The host begins that press now, and its hold
  // counts from its own touch.
  useEffect(() => {
    const late = takeLateTouch?.() ?? null;
    const trigger = triggerRef.current;
    if (late == null || trigger == null) {
      return;
    }
    const host = getGestureHost(trigger.ownerDocument);
    if (late.kind === 'pen') {
      host.beginLatePointer(late.pointerDown, late.target);
    } else {
      host.beginLateTouches(late.touchStart, late.pointerId, late.target);
    }
  }, [takeLateTouch, triggerRef]);

  return null;
}
