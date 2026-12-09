// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file tooltipIntentRecorder.ts
 * @input The trigger's mouse moves, leaves, presses and focus, and the tap
 *   recognizer
 * @output Exports `createTooltipIntentRecorder`, the rules that turn those
 *   events into a held hover, tap or focus before a tooltip's layer mounts
 * @position Loads with tooltip triggers. Text's truncation tooltip and the
 *   tooltip trigger part (`tooltipTrigger`) both record the first interaction
 *   with it, and the layer answers that interaction once it mounts.
 */

import type {TapRecognizer} from '../Layer/gestureCounter';
import {isMouseMove} from '../utils/inputStream';

/** An interaction that wants a tooltip. */
export type TooltipIntent = 'hover' | 'tap' | 'focus';

/** The event calls a trigger makes on its recorder. */
export interface TooltipIntentRecorder {
  /** A `pointermove` or `mousemove` over the trigger. */
  move: (event: MouseEvent) => void;
  /** The pointer leaves the trigger. */
  leave: () => void;
  /** A press on the trigger. */
  press: (event: PointerEvent, trigger: Element | null) => void;
  /** Focus reaches the trigger or an element in it. */
  focus: (target: EventTarget | null) => void;
  /** Focus leaves the trigger. */
  blur: () => void;
}

/** What a trigger decides for its recorder. */
export interface TooltipIntentOptions {
  /** Whether a press can record a tap now. */
  canPress: () => boolean;
  /** Whether focus on `target` counts as an interaction. */
  isFocusIntent: (target: EventTarget | null) => boolean;
  /** Holds an interaction. A tap comes with its `click`. */
  want: (interest: TooltipIntent, tapEvent: Event | null) => void;
  /** Drops a held hover or focus that ended. */
  forget: (interest: 'hover' | 'focus') => void;
  tapRecognizer: TapRecognizer;
}

/**
 * Records the interactions that want a tooltip, by the rules its layer uses
 * once it mounts. A hover starts at the first mouse or pen move over the
 * trigger: a browser also sends an arrival when the trigger appears or moves
 * under a still pointer, and after a scroll WebKit sends a move at the still
 * point (`isMouseMove`). A mouse press ends the hover until the pointer
 * leaves. A finger records only a press that the tap recognizer takes for a
 * tap. Focus counts when the trigger says so, but not the focus a tap gives.
 */
export function createTooltipIntentRecorder(
  options: TooltipIntentOptions,
): TooltipIntentRecorder {
  // Set by the first move of a hover until the pointer leaves, so a hover is
  // recorded once, not on every move.
  let isHoverStarted = false;
  // Set by a mouse press until the pointer leaves.
  let isHoverEnded = false;
  return {
    move(event) {
      if (
        (event as Partial<PointerEvent>).pointerType === 'touch' ||
        isHoverEnded ||
        isHoverStarted ||
        !isMouseMove(event)
      ) {
        return;
      }
      isHoverStarted = true;
      options.want('hover', null);
    },
    leave() {
      isHoverEnded = false;
      isHoverStarted = false;
      options.forget('hover');
    },
    press(event, trigger) {
      if (!options.canPress()) {
        options.tapRecognizer.forget();
        return;
      }
      const isTouch = options.tapRecognizer.press(event, trigger, tapEvent =>
        options.want('tap', tapEvent),
      );
      // A mouse press cancels a hover show, as a mounted tooltip does. A pen
      // press waits for its tap.
      if (!isTouch) {
        isHoverEnded = true;
        options.forget('hover');
      }
    },
    focus(target) {
      // Chrome on Android focuses a tapped element before the tap's click.
      // That focus belongs to the tap.
      if (
        options.isFocusIntent(target) &&
        !options.tapRecognizer.isTouchPressCurrent()
      ) {
        options.want('focus', null);
      }
    },
    blur() {
      options.forget('focus');
    },
  };
}
