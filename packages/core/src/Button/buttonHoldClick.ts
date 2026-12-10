// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Button/buttonHoldClick.ts
 * @input A Button whose long-press menu it prevented, and that press's
 *   pointer id
 * @output followHold, which clicks the Button once on that press's lift when
 *   the browser sends no click
 * @position Loaded by Button on a finger's or a pen's held contextmenu only,
 *   so a page of Buttons carries none of it until a long press.
 */

import {awaitBrowserClick} from '../utils/browserClickWait';
import {subscribeInput} from '../utils/inputStream';
import {swallowNextLiftClick} from '../utils/lateClick';
import {watchPressClaims} from '../utils/pressClaim';

/**
 * Clicks `button` once on the lift of press `pointerId` over it, when the
 * browser sends no click and no long press around the Button claimed the
 * press.
 */
export function followHold(button: HTMLElement, pointerId: number): void {
  const view = button.ownerDocument.defaultView;
  if (view == null) {
    return;
  }
  let isClaimed = false;
  const stops = [
    watchPressClaims(() => {
      isClaimed = true;
    }),
    subscribeInput(view, 'pointerup', lift => {
      if (lift.pointerId !== pointerId) {
        return;
      }
      end();
      const box = button.getBoundingClientRect();
      const isOnButton =
        lift.clientX >= box.left &&
        lift.clientX <= box.right &&
        lift.clientY >= box.top &&
        lift.clientY <= box.bottom;
      if (!isClaimed && isOnButton && button.isConnected) {
        awaitBrowserClick(button, {
          onClicked: () => {},
          onNoClick: () => {
            if (button.isConnected) {
              swallowNextLiftClick(view);
              button.click();
            }
          },
        });
      }
    }),
    subscribeInput(view, 'pointercancel', cancel => {
      if (cancel.pointerId === pointerId) {
        end();
      }
    }),
  ];
  const end = () => {
    for (const stop of stops) {
      stop();
    }
  };
}
