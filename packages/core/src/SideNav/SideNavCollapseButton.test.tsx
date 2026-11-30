// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file SideNavCollapseButton.test.tsx
 * @input SideNavCollapseButton, SideNav, AppShellMobileContext
 * @output Tests for the collapse button's state source, visibility, name,
 *   props, click order and icon
 * @position Colocated tests for SideNavCollapseButton
 */

import React, {createRef, useState} from 'react';
import {describe, it, expect, vi} from 'vitest';
import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {SideNav} from './SideNav';
import {SideNavCollapseButton} from './SideNavCollapseButton';
import {SideNavItem} from './SideNavItem';
import type {SideNavImperativeCollapseHandle} from './SideNavCollapseContext';
import {
  AppShellMobileContext,
  type AppShellMobileContextValue,
} from '../AppShell/AppShellMobileContext';

const mobileLayout: AppShellMobileContextValue = {
  isMobile: true,
  isMobileNavOpen: false,
  toggleMobileNav: () => {},
  openMobileNav: () => {},
  closeMobileNav: () => {},
  isMobileNavEnabled: true,
  hasAutoToggle: true,
};

function StubIcon() {
  return <svg aria-hidden="true" />;
}

function ControlledOutside({
  onCollapsedChange,
  ...props
}: Omit<React.ComponentProps<typeof SideNavCollapseButton>, 'collapsible'> & {
  onCollapsedChange?: (isCollapsed: boolean) => void;
}) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const collapsible = {
    isCollapsed,
    onCollapsedChange: (next: boolean) => {
      onCollapsedChange?.(next);
      setIsCollapsed(next);
    },
  };
  return (
    <>
      <SideNavCollapseButton collapsible={collapsible} {...props} />
      <SideNav collapsible={{...collapsible, hasButton: false}}>
        <SideNavItem label="Home" icon={StubIcon} href="/home" />
      </SideNav>
    </>
  );
}

describe('SideNavCollapseButton', () => {
  describe('visibility', () => {
    it('renders nothing outside a SideNav when no collapsible config is given', () => {
      render(<SideNavCollapseButton />);
      expect(screen.queryByRole('button')).toBeNull();
    });

    it('renders nothing inside a SideNav that cannot collapse', () => {
      render(
        <SideNav footerIcons={<SideNavCollapseButton />}>
          <SideNavItem label="Home" icon={StubIcon} href="/home" />
        </SideNav>,
      );
      expect(screen.queryByRole('button', {name: /sidebar/})).toBeNull();
    });

    it('renders nothing in the AppShell mobile layout, even with its own collapsible config', () => {
      render(
        <AppShellMobileContext value={mobileLayout}>
          <SideNavCollapseButton
            collapsible={{isCollapsed: false, onCollapsedChange: () => {}}}
          />
        </AppShellMobileContext>,
      );
      expect(screen.queryByRole('button')).toBeNull();
    });
  });

  describe('state source', () => {
    it('toggles the enclosing SideNav and renames itself for the new state', async () => {
      const user = userEvent.setup();
      render(
        <SideNav
          collapsible={{hasButton: false}}
          footerIcons={<SideNavCollapseButton />}>
          <SideNavItem label="Home" icon={StubIcon} href="/home" />
        </SideNav>,
      );
      await user.click(screen.getByRole('button', {name: 'Collapse sidebar'}));
      expect(
        screen.getByRole('button', {name: 'Expand sidebar'}),
      ).toBeInTheDocument();
    });

    it.each([
      [true, 'Expand sidebar', false],
      [false, 'Collapse sidebar', true],
    ])(
      'calls onCollapsedChange with the opposite of isCollapsed=%s',
      async (isCollapsed, name, expected) => {
        const user = userEvent.setup();
        const onCollapsedChange = vi.fn();
        render(
          <SideNavCollapseButton
            collapsible={{isCollapsed, onCollapsedChange}}
          />,
        );
        await user.click(screen.getByRole('button', {name}));
        expect(onCollapsedChange).toHaveBeenCalledExactlyOnceWith(expected);
      },
    );

    it('takes its own collapsible config over the SideNav it sits in', async () => {
      const user = userEvent.setup();
      const onOwnChange = vi.fn();
      render(
        <SideNav
          collapsible={{hasButton: false}}
          footerIcons={
            <SideNavCollapseButton
              collapsible={{isCollapsed: true, onCollapsedChange: onOwnChange}}
            />
          }>
          <SideNavItem label="Home" icon={StubIcon} href="/home" />
        </SideNav>,
      );
      await user.click(screen.getByRole('button', {name: 'Expand sidebar'}));
      expect(onOwnChange).toHaveBeenCalledExactlyOnceWith(false);
    });

    it('takes its own collapsible config over a handleRef', async () => {
      const user = userEvent.setup();
      const onOwnChange = vi.fn();
      const handleRef = {
        current: {
          getCollapseState: () => ({
            isCollapsed: false,
            toggle: () => {},
            isCollapsible: false,
          }),
        },
      } satisfies React.RefObject<SideNavImperativeCollapseHandle | null>;
      render(
        <SideNavCollapseButton
          handleRef={handleRef}
          collapsible={{isCollapsed: true, onCollapsedChange: onOwnChange}}
        />,
      );
      await user.click(screen.getByRole('button', {name: 'Expand sidebar'}));
      expect(onOwnChange).toHaveBeenCalledExactlyOnceWith(false);
    });
  });

  describe('name and props', () => {
    it('is named by label in both states, and stays icon-only', async () => {
      const user = userEvent.setup();
      render(<ControlledOutside label="Toggle sidebar" />);
      const button = screen.getByRole('button', {name: 'Toggle sidebar'});
      expect(button).not.toHaveTextContent('Toggle sidebar');
      await user.click(button);
      expect(
        screen.getByRole('button', {name: 'Toggle sidebar'}),
      ).toBeInTheDocument();
    });

    it('forwards its ref and other props to the button', () => {
      const ref = createRef<HTMLButtonElement>();
      render(
        <SideNavCollapseButton
          ref={ref}
          data-testid="toggle"
          collapsible={{isCollapsed: false, onCollapsedChange: () => {}}}
        />,
      );
      const button = screen.getByRole('button', {name: 'Collapse sidebar'});
      expect(ref.current).toBe(button);
      expect(screen.getByTestId('toggle')).toBe(button);
    });
  });

  describe('click order', () => {
    it('runs a caller onClick before the toggle', async () => {
      const user = userEvent.setup();
      const calls: string[] = [];
      render(
        <ControlledOutside
          onClick={() => calls.push('onClick')}
          onCollapsedChange={() => calls.push('toggle')}
        />,
      );
      await user.click(screen.getByRole('button', {name: 'Collapse sidebar'}));
      expect(calls).toEqual(['onClick', 'toggle']);
    });

    it('does not toggle when the caller onClick prevents the default', async () => {
      const user = userEvent.setup();
      const onCollapsedChange = vi.fn();
      render(
        <ControlledOutside
          onClick={event => event.preventDefault()}
          onCollapsedChange={onCollapsedChange}
        />,
      );
      await user.click(screen.getByRole('button', {name: 'Collapse sidebar'}));
      expect(onCollapsedChange).not.toHaveBeenCalled();
      expect(
        screen.getByRole('button', {name: 'Collapse sidebar'}),
      ).toBeInTheDocument();
    });
  });

  describe('icon', () => {
    it('draws a decorative default icon', () => {
      render(
        <SideNavCollapseButton
          collapsible={{isCollapsed: false, onCollapsedChange: () => {}}}
        />,
      );
      const button = screen.getByRole('button', {name: 'Collapse sidebar'});
      const icon = button.querySelector('.astryx-icon');
      expect(icon).not.toBeNull();
      expect(icon?.closest('[aria-hidden="true"]')).not.toBeNull();
    });

    it('draws children in place of the chevron and keeps the default name', () => {
      render(
        <SideNavCollapseButton
          collapsible={{isCollapsed: false, onCollapsedChange: () => {}}}>
          <span data-testid="custom-icon" />
        </SideNavCollapseButton>,
      );
      const button = screen.getByRole('button', {name: 'Collapse sidebar'});
      expect(button).toContainElement(screen.getByTestId('custom-icon'));
      expect(button.querySelector('.astryx-icon')).toBeNull();
    });
  });
});
