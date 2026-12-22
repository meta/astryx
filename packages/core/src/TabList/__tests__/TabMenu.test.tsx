// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TabMenu.test.tsx
 * @input Uses TabList, Tab, TabMenu and a jsdom stand-in for the Popover API
 * @output Tests for TabMenu's trigger target and ref, its place in the strip's
 *   tab stop, the toggle order with a caller onClick, the menu and option
 *   targets, option icons and check mark, and selection by Space
 * @position Focused TabMenu tests beside TabList.test.tsx
 */

import {createRef} from 'react';
import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';
import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {TabList} from '../TabList';
import {Tab} from '../Tab';
import {TabMenu} from '../TabMenu';

const originalMatches = HTMLElement.prototype.matches;
const popoverOpenState = new WeakMap<HTMLElement, boolean>();

beforeAll(() => {
  HTMLElement.prototype.showPopover = vi.fn(function (this: HTMLElement) {
    popoverOpenState.set(this, true);
  });
  HTMLElement.prototype.hidePopover = vi.fn(function (this: HTMLElement) {
    popoverOpenState.set(this, false);
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (HTMLElement.prototype as any).matches = function (
    selector: string,
  ): boolean {
    if (selector === ':popover-open') {
      return popoverOpenState.get(this) ?? false;
    }
    return originalMatches.call(this, selector);
  };
});

afterAll(() => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (HTMLElement.prototype as any).matches = originalMatches;
});

const options = [
  {value: 'analytics', label: 'Analytics', icon: <span data-testid="chart" />},
  {value: 'reports', label: 'Reports'},
];

describe('TabMenu trigger', () => {
  it('carries the tab-menu target and connects the ref', () => {
    const ref = createRef<HTMLButtonElement>();
    render(
      <TabList value="home" onChange={() => {}}>
        <Tab value="home" label="Home" />
        <TabMenu ref={ref} label="More" options={options} />
      </TabList>,
    );

    const trigger = screen.getByRole('button', {name: 'More'});
    expect(trigger).toHaveClass('astryx-tab-menu');
    expect(ref.current).toBe(trigger);
  });

  it('is the strip’s tab stop when one of its options is selected', () => {
    render(
      <TabList value="reports" onChange={() => {}}>
        <Tab value="home" label="Home" />
        <TabMenu label="More" options={options} />
      </TabList>,
    );

    expect(screen.getByRole('button', {name: 'Reports'})).toHaveAttribute(
      'tabindex',
      '0',
    );
    expect(screen.getByRole('button', {name: 'Home'})).toHaveAttribute(
      'tabindex',
      '-1',
    );
  });

  it('is not the tab stop while another entry is selected', () => {
    render(
      <TabList value="home" onChange={() => {}}>
        <Tab value="home" label="Home" />
        <TabMenu label="More" options={options} />
      </TabList>,
    );

    expect(screen.getByRole('button', {name: 'More'})).toHaveAttribute(
      'tabindex',
      '-1',
    );
  });

  it('opens the menu before a caller onClick runs, and a second click closes it', async () => {
    const user = userEvent.setup();
    const showPopover = vi.mocked(HTMLElement.prototype.showPopover);
    const hidePopover = vi.mocked(HTMLElement.prototype.hidePopover);
    const order: string[] = [];
    showPopover.mockClear();
    hidePopover.mockClear();
    showPopover.mockImplementationOnce(function (this: HTMLElement) {
      order.push('open');
      popoverOpenState.set(this, true);
    });
    const onClick = vi.fn(() => order.push('caller'));
    render(
      <TabList value="home" onChange={() => {}}>
        <Tab value="home" label="Home" />
        <TabMenu label="More" options={options} onClick={onClick} />
      </TabList>,
    );
    const trigger = screen.getByRole('button', {name: 'More'});

    await user.click(trigger);
    expect(order).toEqual(['open', 'caller']);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    await user.click(trigger);
    expect(hidePopover).toHaveBeenCalled();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('TabMenu menu', () => {
  it('carries the tab-menu-dropdown and tab-menu-item targets', () => {
    render(
      <TabList value="home" onChange={() => {}}>
        <Tab value="home" label="Home" />
        <TabMenu label="More" options={options} />
      </TabList>,
    );

    expect(screen.getByRole('menu', {hidden: true})).toHaveClass(
      'astryx-tab-menu-dropdown',
    );
    for (const option of screen.getAllByRole('menuitemradio', {
      hidden: true,
    })) {
      expect(option).toHaveClass('astryx-tab-menu-item');
    }
  });

  it('shows an option’s icon, and a check mark on the selected option only', () => {
    render(
      <TabList value="reports" onChange={() => {}}>
        <Tab value="home" label="Home" />
        <TabMenu label="More" options={options} />
      </TabList>,
    );

    const [analytics, reports] = screen.getAllByRole('menuitemradio', {
      hidden: true,
    });
    expect(analytics.querySelector('[data-testid="chart"]')).not.toBeNull();
    expect(analytics.querySelector('svg')).toBeNull();
    expect(reports.querySelector('svg')).not.toBeNull();
  });

  it('selects an option with Space and closes the menu', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const hidePopover = vi.mocked(HTMLElement.prototype.hidePopover);
    render(
      <TabList value="home" onChange={onChange}>
        <Tab value="home" label="Home" />
        <TabMenu label="More" options={options} />
      </TabList>,
    );
    await user.click(screen.getByRole('button', {name: 'More'}));
    hidePopover.mockClear();

    fireEvent.keyDown(
      screen.getByRole('menuitemradio', {name: 'Reports', hidden: true}),
      {key: ' '},
    );

    expect(onChange).toHaveBeenCalledWith('reports');
    expect(hidePopover).toHaveBeenCalled();
  });
});

describe('TabMenu held opening key', () => {
  it("the opening key's auto-repeat does not pick the highlighted option", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(
      <TabList value="home" onChange={onChange}>
        <Tab value="home" label="Home" />
        <TabMenu
          label="More"
          options={[
            {value: 'analytics', label: 'Analytics'},
            {value: 'reports', label: 'Reports'},
          ]}
        />
      </TabList>,
    );
    screen.getByRole('button', {name: /More/}).focus();
    await user.keyboard('{Enter>}');
    const first = screen.getByRole('menuitemradio', {
      name: 'Analytics',
      hidden: true,
    });
    await waitFor(() => expect(first).toHaveFocus());
    fireEvent.keyDown(first, {key: 'Enter', repeat: true});
    fireEvent.keyUp(first, {key: 'Enter'});
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.keyDown(first, {key: 'Enter'});
    expect(onChange).toHaveBeenCalledWith('analytics');
  });
});
