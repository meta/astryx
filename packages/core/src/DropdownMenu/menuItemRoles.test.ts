// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file menuItemRoles.test.ts
 * @input The menu-item role set, the row selectors and the activation key check
 * @output Pins the value of each selector to the roles in the set
 * @position Unit test of menuItemRoles.ts
 */

import {describe, expect, it, vi} from 'vitest';
import {
  MENU_ITEM_ROLES,
  MENU_ITEM_SELECTOR,
  MENU_ROW_SELECTOR,
  takeMenuActivationKey,
} from './menuItemRoles';

describe('menu item roles', () => {
  it('lists the three roles of a menu row', () => {
    expect([...MENU_ITEM_ROLES]).toEqual([
      'menuitem',
      'menuitemradio',
      'menuitemcheckbox',
    ]);
  });

  it('selects every row of each role', () => {
    expect(MENU_ROW_SELECTOR).toBe(
      '[role="menuitem"],[role="menuitemradio"],[role="menuitemcheckbox"]',
    );
  });

  it('selects the enabled rows of each role', () => {
    expect(MENU_ITEM_SELECTOR).toBe(
      [
        '[role="menuitem"]:not([aria-disabled="true"])',
        '[role="menuitemradio"]:not([aria-disabled="true"])',
        '[role="menuitemcheckbox"]:not([aria-disabled="true"])',
      ].join(','),
    );
  });
});

describe('takeMenuActivationKey', () => {
  it('cancels the key and activates on a fresh press, not on a repeat', () => {
    const press = {repeat: false, preventDefault: vi.fn()};
    const repeat = {repeat: true, preventDefault: vi.fn()};
    expect(takeMenuActivationKey(press)).toBe(true);
    expect(takeMenuActivationKey(repeat)).toBe(false);
    expect(press.preventDefault).toHaveBeenCalledTimes(1);
    expect(repeat.preventDefault).toHaveBeenCalledTimes(1);
  });
});
