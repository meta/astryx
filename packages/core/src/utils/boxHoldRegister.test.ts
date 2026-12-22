// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file boxHoldRegister.test.ts
 * @input registerBoxHold, called once per box component, with the press
 *   controller's install replaced by a recorder
 * @output Checks that every call installs the same box hold, so the
 *   controller's set of holds keeps one box hold on a page with both
 *   CheckboxInput and RadioListItem
 * @position Unit test of utils/boxHold.ts's registration
 */

import {expect, it, vi} from 'vitest';
import type * as PressFeedback from './pressFeedback';

const installed: unknown[] = [];

vi.mock('./pressFeedback', async importOriginal => ({
  ...(await importOriginal<typeof PressFeedback>()),
  installBoxHold: (hold: unknown) => {
    installed.push(hold);
  },
}));

const {registerBoxHold} = await import('./boxHold');

it('installs one box hold however many box components register it', () => {
  registerBoxHold();
  registerBoxHold();
  expect(installed).toHaveLength(2);
  expect(installed[1]).toBe(installed[0]);
});
