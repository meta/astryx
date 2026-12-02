// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file DropdownMenuLeadingColumn.test.tsx
 * @input vitest, @testing-library/react, DropdownMenu, Item, and injected StyleX CSS
 * @output Unit tests verifying leading-column custom-property wiring, coarse-pointer
 *   reset, submenu isolation selectors, and Item root variable reset
 * @position Colocated unit tests for DropdownMenu leading-column alignment
 */

import {describe, it, expect, vi, beforeEach} from 'vitest';
import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {DropdownMenu} from './DropdownMenu';
import {DropdownMenuItem} from './DropdownMenuItem';
import {DropdownMenuCheckboxItem} from './DropdownMenuCheckboxItem';
import {DropdownMenuRadioGroup} from './DropdownMenuRadioGroup';
import {DropdownMenuRadioItem} from './DropdownMenuRadioItem';
import {DropdownMenuSubMenu} from './DropdownMenuSubMenu';
import {Item} from '../Item';
import {getAllInjectedCss} from '../__tests__/forcedColors';

function rulesForElement(el: HTMLElement): string[] {
  const css = getAllInjectedCss();
  const matches: string[] = [];
  for (const className of Array.from(el.classList)) {
    const escaped = className.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(`\\.${escaped}[^\\{]*\\{[^}]*\\}`, 'g');
    for (const match of css.matchAll(pattern)) {
      matches.push(match[0]);
    }
  }
  return matches;
}

beforeEach(() => {
  HTMLElement.prototype.showPopover = vi.fn(function (this: HTMLElement) {
    this.setAttribute('popover-open', '');
    const event = new Event('toggle', {bubbles: false});
    Object.defineProperty(event, 'newState', {value: 'open'});
    this.dispatchEvent(event);
  });
  HTMLElement.prototype.hidePopover = vi.fn(function (this: HTMLElement) {
    this.removeAttribute('popover-open');
    const event = new Event('toggle', {bubbles: false});
    Object.defineProperty(event, 'newState', {value: 'closed'});
    this.dispatchEvent(event);
  });
  const originalMatches = HTMLElement.prototype.matches;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (HTMLElement.prototype as any).matches = function (
    selector: string,
  ): boolean {
    if (selector === ':popover-open') {
      return this.hasAttribute('popover-open');
    }
    return originalMatches.call(this, selector);
  };
});

describe('DropdownMenu leading column alignment styles', () => {
  it('wires menu leading-size rules on the menu container and start-slot rules on action/submenu rows only', async () => {
    const user = userEvent.setup();
    render(
      <DropdownMenu button={{label: 'View'}}>
        <DropdownMenuItem label="Export CSV" icon={<span>icon</span>} />
        <DropdownMenuItem label="Print" />
        <DropdownMenuCheckboxItem label="Show archived" value={true} />
        <DropdownMenuRadioGroup value="number" onChange={() => {}} label="Sort">
          <DropdownMenuRadioItem value="number" label="Number" />
        </DropdownMenuRadioGroup>
        <DropdownMenuSubMenu label="More" icon={<span>sub</span>}>
          <DropdownMenuItem label="Rename" icon={<span>r</span>} />
        </DropdownMenuSubMenu>
      </DropdownMenu>,
    );

    await user.click(screen.getByRole('button', {name: /View/}));

    const menu = screen.getByRole('menu', {name: /View/, hidden: true});
    const menuRules = rulesForElement(menu).join('\n');
    expect(menuRules).toMatch(/--_menu-leading-size:\s*auto/);
    expect(menuRules).toMatch(/--_menu-leading-size:\s*20px/);
    expect(menuRules).toMatch(/--_menu-leading-size:\s*24px/);
    expect(menuRules).toContain(
      ':not([role="menu"], [role="dialog"], [popover])',
    );

    const iconRow = screen.getByRole('menuitem', {
      name: /Export CSV/,
      hidden: true,
    });
    const submenuRow = screen.getByRole('menuitem', {
      name: /More/,
      hidden: true,
    });
    const checkboxRow = screen.getByRole('menuitemcheckbox', {
      name: /Show archived/,
      hidden: true,
    });
    const radioRow = screen.getByRole('menuitemradio', {
      name: /Number/,
      hidden: true,
    });

    const iconRowRules = rulesForElement(iconRow).join('\n');
    const submenuRowRules = rulesForElement(submenuRow).join('\n');
    const checkboxRowRules = rulesForElement(checkboxRow).join('\n');
    const radioRowRules = rulesForElement(radioRow).join('\n');

    expect(iconRowRules).toMatch(
      /--_item-start-min-inline-size:\s*var\(--_menu-leading-size,\s*auto\)/,
    );
    expect(iconRowRules).toMatch(/--_item-start-justify:\s*center/);
    expect(submenuRowRules).toMatch(
      /--_item-start-min-inline-size:\s*var\(--_menu-leading-size,\s*auto\)/,
    );
    expect(submenuRowRules).toMatch(/--_item-start-justify:\s*center/);

    // Choice rows own their marker column and must not widen their optional icon slot.
    expect(checkboxRowRules).not.toMatch(
      /--_item-start-min-inline-size:\s*var\(--_menu-leading-size/,
    );
    expect(radioRowRules).not.toMatch(
      /--_item-start-min-inline-size:\s*var\(--_menu-leading-size/,
    );

    // Coarse-pointer media rules reset the leading column back to auto/normal.
    const css = getAllInjectedCss();
    expect(css).toContain('@media (pointer: coarse)');
  });

  it('resets start-slot column variables on standalone Item roots so nested items never inherit them', () => {
    render(<Item data-testid="plain-item" label="Plain" />);
    const item = screen.getByTestId('plain-item');
    const itemRules = rulesForElement(item).join('\n');
    expect(itemRules).toMatch(/--_item-start-min-inline-size:\s*auto/);
    expect(itemRules).toMatch(/--_item-start-justify:\s*normal/);
  });
});
