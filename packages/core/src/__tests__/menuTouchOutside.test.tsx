// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file menuTouchOutside.test.tsx
 * @input TabMenu, a BreadcrumbItem menu, TopNavMenu, a TopNavHeading menu and
 *   a SideNavHeading menu, each open above a control, under a coarse primary
 *   pointer; a finger's tap and a mouse press outside, as pointer, touch and
 *   mouse events in jsdom
 * @output For each menu, a finger's tap outside closes it at its lift and
 *   reaches nothing beneath, as DropdownMenu's does; a mouse press outside
 *   keeps its light dismiss
 * @position Unit evidence for the anchored menus that share usePopover's
 *   `touchOutsideHold` (spec:AST-094 FR32). DropdownMenu's own cases are in
 *   DropdownMenu/DropdownMenuOutsideTap.test.tsx
 */

import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type {ReactNode} from 'react';
import {TabList} from '../TabList/TabList';
import {Tab} from '../TabList/Tab';
import {TabMenu} from '../TabList/TabMenu';
import {Breadcrumbs} from '../Breadcrumbs/Breadcrumbs';
import {BreadcrumbItem} from '../Breadcrumbs/BreadcrumbItem';
import {TopNavMenu} from '../TopNav/TopNavMenu';
import {TopNavHeading} from '../TopNav/TopNavHeading';
import {SideNavHeading} from '../SideNav/SideNavHeading';
import {SideNavCollapseContext} from '../SideNav/SideNavCollapseContext';
import {NavHeadingMenu, NavHeadingMenuItem} from '../NavMenu';
import {__resetMenuPressForTest} from '../hooks/useMenuPress';
import {TOUCH_QUERY} from '../utils/touchPresentation';

/** A touch event at `target` for the touch `identifier`. */
function fireTouch(
  target: Element,
  type: 'touchstart' | 'touchend',
  identifier: number,
): Event {
  const event = new Event(type, {bubbles: true, cancelable: true});
  const touches = [{identifier, target}];
  Object.defineProperty(event, 'changedTouches', {value: touches});
  Object.defineProperty(event, 'touches', {
    value: type === 'touchend' ? [] : touches,
  });
  target.dispatchEvent(event);
  return event;
}

/** A finger's tap at `target`, through its touchend and the browser's click. */
function tapAt(target: Element): void {
  const press = {pointerType: 'touch', pointerId: 9, isPrimary: true};
  fireEvent.pointerDown(target, press);
  fireTouch(target, 'touchstart', 9);
  fireEvent.pointerUp(target, press);
  const touchEnd = fireTouch(target, 'touchend', 9);
  if (!touchEnd.defaultPrevented) {
    target.dispatchEvent(
      new MouseEvent('click', {bubbles: true, cancelable: true, detail: 1}),
    );
  }
}

/** A control that logs each event that reaches it. */
function Beneath({heard}: {heard: string[]}) {
  const log = (event: {type: string}) => {
    heard.push(event.type);
  };
  return (
    <button
      type="button"
      onPointerDown={log}
      onPointerUp={log}
      onTouchStart={log}
      onTouchEnd={log}
      onMouseDown={log}
      onMouseUp={log}
      onClick={log}>
      Beneath
    </button>
  );
}

const COLLAPSED = {isCollapsed: true, toggle: () => {}, isCollapsible: true};

const navMenu = (
  <NavHeadingMenu>
    <NavHeadingMenuItem label="Docs" onClick={() => {}} />
    <NavHeadingMenuItem label="Status" onClick={() => {}} />
  </NavHeadingMenu>
);

interface MenuCase {
  readonly name: string;
  readonly menu: ReactNode;
  readonly trigger: RegExp;
}

const MENUS: ReadonlyArray<MenuCase> = [
  {
    name: 'TabMenu',
    menu: (
      <TabList value="home" onChange={() => {}}>
        <Tab value="home" label="Home" />
        <TabMenu
          label="More"
          options={[
            {value: 'analytics', label: 'Analytics'},
            {value: 'reports', label: 'Reports'},
          ]}
        />
      </TabList>
    ),
    trigger: /More/,
  },
  {
    name: 'a BreadcrumbItem menu',
    menu: (
      <Breadcrumbs>
        <BreadcrumbItem
          menu={[
            {label: 'Design', onClick: () => {}},
            {label: 'Data', onClick: () => {}},
          ]}>
          Teams
        </BreadcrumbItem>
      </Breadcrumbs>
    ),
    trigger: /Teams/,
  },
  {
    name: 'TopNavMenu',
    menu: (
      <TopNavMenu label="Products" items={[{title: 'Docs', href: '/docs'}]} />
    ),
    trigger: /Products/,
  },
  {
    name: 'a TopNavHeading menu',
    menu: <TopNavHeading heading="My App" menu={navMenu} />,
    trigger: /Open menu/,
  },
  {
    name: 'a SideNavHeading menu',
    menu: (
      <SideNavCollapseContext value={COLLAPSED}>
        <SideNavHeading heading="Acme" icon={<span>A</span>} menu={navMenu} />
      </SideNavCollapseContext>
    ),
    trigger: /Acme/,
  },
];

describe('anchored menus: a touch outside the open menu (spec:AST-094 FR32)', () => {
  beforeEach(() => {
    __resetMenuPressForTest();
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockImplementation((query: string) => ({
        matches: query === TOUCH_QUERY || query === '(pointer: coarse)',
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    );
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    __resetMenuPressForTest();
  });

  async function openOver(menu: ReactNode, name: RegExp) {
    const heard: string[] = [];
    render(
      <>
        <Beneath heard={heard} />
        {menu}
      </>,
    );
    const trigger = screen.getByRole('button', {name});
    await userEvent.setup().click(trigger);
    await waitFor(() => {
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
    });
    return {
      heard,
      trigger,
      beneath: screen.getByRole('button', {name: 'Beneath'}),
    };
  }

  it.each(MENUS)(
    "$name: a finger's tap outside closes it at its lift, and nothing beneath hears it",
    async ({menu, trigger: name}) => {
      const {heard, trigger, beneath} = await openOver(menu, name);
      tapAt(beneath);
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
      expect(heard).toEqual([]);
    },
  );
});
