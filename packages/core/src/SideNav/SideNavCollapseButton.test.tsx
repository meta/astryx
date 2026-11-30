// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file SideNavCollapseButton.test.tsx
 * @input SideNavCollapseButton, SideNav, AppShellMobileContext
 * @output Tests for the collapse button's state source, visibility, name,
 *   props, click order and icon
 * @position Colocated tests for SideNavCollapseButton
 */

import React, {Profiler, createRef, memo, useRef, useState} from 'react';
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

// The deprecated handleRef path with an uncontrolled SideNav: nothing above
// the button re-renders when the rail changes.
function UncontrolledWithHandle({
  defaultIsCollapsed,
}: {
  defaultIsCollapsed?: boolean;
}) {
  const handleRef = useRef<SideNavImperativeCollapseHandle>(null);
  return (
    <>
      <SideNavCollapseButton handleRef={handleRef} />
      <SideNav
        handleRef={handleRef}
        collapsible={{defaultIsCollapsed, hasButton: false}}>
        <SideNavItem label="Home" icon={StubIcon} href="/home" />
      </SideNav>
    </>
  );
}

function chevronOf(button: HTMLElement): Element {
  const icon = button.querySelector('.astryx-icon');
  if (icon == null) {
    throw new Error('The button draws no chevron.');
  }
  return icon;
}

/** The chevron's class for a state, from a button given that state as props. */
function chevronClassName(isCollapsed: boolean): string {
  const {unmount} = render(
    <SideNavCollapseButton
      data-testid="reference"
      collapsible={{isCollapsed, onCollapsedChange: () => {}}}
    />,
  );
  const className = chevronOf(screen.getByTestId('reference')).className;
  unmount();
  return className;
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

    it('follows an uncontrolled SideNav it reaches through handleRef', async () => {
      const user = userEvent.setup();
      const collapsedChevron = chevronClassName(true);
      const expandedChevron = chevronClassName(false);
      render(<UncontrolledWithHandle />);

      const button = screen.getByRole('button', {name: 'Collapse sidebar'});
      expect(chevronOf(button).className).toBe(expandedChevron);

      await user.click(button);
      const collapsed = screen.getByRole('button', {name: 'Expand sidebar'});
      expect(chevronOf(collapsed).className).toBe(collapsedChevron);

      await user.click(collapsed);
      const expanded = screen.getByRole('button', {name: 'Collapse sidebar'});
      expect(chevronOf(expanded).className).toBe(expandedChevron);
    });

    it('does not re-render through handleRef when SideNav re-renders with the same state', async () => {
      const user = userEvent.setup();
      const onRender = vi.fn();
      // The Profiler sits inside the memo, so it reports only renders of the
      // button itself, not of the parent.
      const ProfiledButton = memo(function ProfiledButton({
        handleRef,
      }: {
        handleRef: React.RefObject<SideNavImperativeCollapseHandle | null>;
      }) {
        return (
          <Profiler id="toggle" onRender={onRender}>
            <SideNavCollapseButton handleRef={handleRef} />
          </Profiler>
        );
      });
      function Harness() {
        const handleRef = useRef<SideNavImperativeCollapseHandle>(null);
        const [count, setCount] = useState(0);
        return (
          <>
            <ProfiledButton handleRef={handleRef} />
            <button type="button" onClick={() => setCount(count + 1)}>
              Re-render
            </button>
            <SideNav handleRef={handleRef} collapsible={{hasButton: false}}>
              <SideNavItem
                label={`Home ${count}`}
                icon={StubIcon}
                href="/home"
              />
            </SideNav>
          </>
        );
      }
      render(<Harness />);
      const rendersAfterMount = onRender.mock.calls.length;

      await user.click(screen.getByRole('button', {name: 'Re-render'}));
      await user.click(screen.getByRole('button', {name: 'Re-render'}));
      expect(screen.getByRole('link', {name: 'Home 2'})).toBeInTheDocument();
      expect(onRender).toHaveBeenCalledTimes(rendersAfterMount);
    });

    it('reads a SideNav that starts collapsed through handleRef', () => {
      render(<UncontrolledWithHandle defaultIsCollapsed />);
      const button = screen.getByRole('button', {name: 'Expand sidebar'});
      expect(chevronOf(button).className).toBe(chevronClassName(true));
    });
  });

  describe('disclosure state', () => {
    it('reports the rail state with aria-expanded inside a SideNav', async () => {
      const user = userEvent.setup();
      render(
        <SideNav
          collapsible={{hasButton: false}}
          footerIcons={<SideNavCollapseButton />}>
          <SideNavItem label="Home" icon={StubIcon} href="/home" />
        </SideNav>,
      );
      const button = screen.getByRole('button', {name: 'Collapse sidebar'});
      expect(button).toHaveAttribute('aria-expanded', 'true');
      await user.click(button);
      expect(
        screen.getByRole('button', {name: 'Expand sidebar'}),
      ).toHaveAttribute('aria-expanded', 'false');
    });

    it('reports the rail state with aria-expanded through handleRef', async () => {
      const user = userEvent.setup();
      render(<UncontrolledWithHandle />);
      const button = screen.getByRole('button', {name: 'Collapse sidebar'});
      expect(button).toHaveAttribute('aria-expanded', 'true');
      await user.click(button);
      expect(
        screen.getByRole('button', {name: 'Expand sidebar'}),
      ).toHaveAttribute('aria-expanded', 'false');
    });

    it('reports the rail state with aria-expanded under its own collapsible config and a label', async () => {
      const user = userEvent.setup();
      render(<ControlledOutside label="Toggle sidebar" />);
      const button = screen.getByRole('button', {name: 'Toggle sidebar'});
      expect(button).toHaveAttribute('aria-expanded', 'true');
      await user.click(button);
      expect(
        screen.getByRole('button', {name: 'Toggle sidebar'}),
      ).toHaveAttribute('aria-expanded', 'false');
    });

    it('points aria-controls at the rail inside a SideNav', () => {
      render(
        <SideNav
          id="primary-nav"
          collapsible={{hasButton: false}}
          footerIcons={<SideNavCollapseButton />}>
          <SideNavItem label="Home" icon={StubIcon} href="/home" />
        </SideNav>,
      );
      expect(
        screen.getByRole('button', {name: 'Collapse sidebar'}),
      ).toHaveAttribute('aria-controls', 'primary-nav');
    });

    it('points aria-controls at the generated rail id through handleRef', () => {
      render(<UncontrolledWithHandle />);
      const nav = screen.getByRole('navigation');
      expect(nav.id).not.toBe('');
      expect(
        screen.getByRole('button', {name: 'Collapse sidebar'}),
      ).toHaveAttribute('aria-controls', nav.id);
    });

    it('names no controlled element under its own collapsible config', () => {
      render(<ControlledOutside />);
      expect(
        screen.getByRole('button', {name: 'Collapse sidebar'}),
      ).not.toHaveAttribute('aria-controls');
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
