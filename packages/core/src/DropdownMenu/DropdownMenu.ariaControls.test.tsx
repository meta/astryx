// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file DropdownMenu.ariaControls.test.tsx
 * @input Uses DropdownMenu and Testing Library
 * @output Checks that the Button trigger names its popup in `aria-controls`
 *   only while the popup is open
 * @position Test for DropdownMenu's trigger ARIA
 */

import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {describe, expect, it} from 'vitest';
import {DropdownMenu} from './DropdownMenu';

const ITEMS = [{label: 'Edit'}, {label: 'Delete'}];

function renderMenu(withHeader: boolean) {
  render(
    <DropdownMenu
      button={{label: 'Actions'}}
      header={withHeader ? <span>Recent</span> : undefined}
      items={ITEMS}
    />,
  );
  return screen.getByRole('button', {name: 'Actions'});
}

/** The element the trigger names, which holds the open menu. */
function controlledElement(trigger: HTMLElement): HTMLElement | null {
  const id = trigger.getAttribute('aria-controls');
  return id == null ? null : document.getElementById(id);
}

describe('the Button trigger names its popup only while it is open', () => {
  for (const withHeader of [false, true]) {
    const shape = withHeader ? 'with a header' : 'without a header or footer';

    it(`${shape}: closed, open by a click, closed by Escape, open again`, async () => {
      const user = userEvent.setup();
      const trigger = renderMenu(withHeader);

      expect(trigger).toHaveAttribute('aria-expanded', 'false');
      expect(trigger).not.toHaveAttribute('aria-controls');

      await user.click(trigger);
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
      expect(controlledElement(trigger)).toContainElement(
        screen.getByRole('menu', {hidden: true}),
      );

      await user.keyboard('{Escape}');
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
      expect(trigger).not.toHaveAttribute('aria-controls');

      await user.click(trigger);
      expect(controlledElement(trigger)).toContainElement(
        screen.getByRole('menu', {hidden: true}),
      );
    });

    it(`${shape}: a keyboard open names the popup, and a pick that closes it removes the name`, async () => {
      const user = userEvent.setup();
      const trigger = renderMenu(withHeader);
      trigger.focus();

      await user.keyboard('{ArrowDown}');
      expect(controlledElement(trigger)).toContainElement(
        screen.getByRole('menu', {hidden: true}),
      );

      await user.click(
        await screen.findByRole('menuitem', {name: 'Edit', hidden: true}),
      );
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
      expect(trigger).not.toHaveAttribute('aria-controls');
    });
  }
});
