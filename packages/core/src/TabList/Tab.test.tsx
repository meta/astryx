// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Tab.test.tsx
 * @input Uses vitest, @testing-library/react, TabList and Tab
 * @output Unit tests for the Tab contract that TabList.test.tsx does not cover
 * @position Testing; validates Tab's element, tab stop, activation order,
 *   theming targets, and prop forwarding
 */

import {createRef} from 'react';
import {describe, it, expect, vi} from 'vitest';
import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {TabList} from './TabList';
import {Tab} from './Tab';

function tab(name: string) {
  return screen.getByRole('button', {name});
}

describe('Tab', () => {
  it('renders a navigation tab as a button that submits no form', () => {
    const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
    const {container} = render(
      <form>
        <TabList value="home" onChange={() => {}}>
          <Tab value="home" label="Home" />
          <Tab value="settings" label="Settings" />
        </TabList>
      </form>,
    );
    container.querySelector('form')?.addEventListener('submit', onSubmit);
    expect(tab('Settings')).toHaveAttribute('type', 'button');
    tab('Settings').click();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('moves the tab stop with the arrow keys, Home and End, and does not select', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <TabList value="home" onChange={onChange}>
        <Tab value="home" label="Home" />
        <Tab value="projects" label="Projects" />
        <Tab value="settings" label="Settings" />
      </TabList>,
    );
    const stops = () =>
      ['Home', 'Projects', 'Settings'].filter(name => tab(name).tabIndex === 0);
    await user.tab();
    expect(stops()).toEqual(['Home']);
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(tab('Projects'));
    expect(stops()).toEqual(['Projects']);
    await user.keyboard('{End}');
    expect(stops()).toEqual(['Settings']);
    await user.keyboard('{Home}');
    expect(stops()).toEqual(['Home']);
    expect(onChange).not.toHaveBeenCalled();
    expect(tab('Home')).toHaveAttribute('aria-current', 'true');
  });

  it('runs the caller onClick before it selects, and a cancelled click selects nothing', async () => {
    const user = userEvent.setup();
    const calls: string[] = [];
    const onChange = vi.fn((value: string) => calls.push(`select ${value}`));
    render(
      <TabList value="home" onChange={onChange}>
        <Tab value="home" label="Home" />
        <Tab
          value="projects"
          label="Projects"
          onClick={() => calls.push('caller onClick')}
        />
        <Tab
          value="settings"
          label="Settings"
          onClick={event => event.preventDefault()}
        />
      </TabList>,
    );
    await user.click(tab('Projects'));
    expect(calls).toEqual(['caller onClick', 'select projects']);
    await user.click(tab('Settings'));
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('reflects selection on the tab and tab-indicator targets', () => {
    render(
      <TabList value="home" onChange={() => {}}>
        <Tab value="home" label="Home" />
        <Tab value="settings" label="Settings" />
      </TabList>,
    );
    const indicator = (element: HTMLElement) =>
      element.querySelector('.astryx-tab-indicator');
    expect(tab('Home')).toHaveClass('astryx-tab');
    expect(tab('Home')).toHaveAttribute('data-selected', 'selected');
    expect(indicator(tab('Home'))).toHaveAttribute('data-selected', 'selected');
    expect(tab('Settings')).toHaveClass('astryx-tab');
    expect(tab('Settings')).not.toHaveAttribute('data-selected');
    expect(indicator(tab('Settings'))).not.toBeNull();
    expect(indicator(tab('Settings'))).not.toHaveAttribute('data-selected');
  });

  it('reflects a disabled tab on the tab target', () => {
    const {container} = render(
      <TabList value="home" onChange={() => {}}>
        <Tab value="home" label="Home" />
        <Tab value="settings" label="Settings" aria-disabled="true" />
        <Tab
          value="billing"
          label="Billing"
          href="/billing"
          aria-disabled="true"
        />
      </TabList>,
    );
    expect(tab('Home')).not.toHaveAttribute('data-disabled');
    expect(tab('Settings')).toHaveAttribute('data-disabled', 'disabled');
    expect(
      container.querySelector('[data-tab-value="billing"]'),
    ).toHaveAttribute('data-disabled', 'disabled');
  });

  it('forwards its ref and other DOM props, and merges className and style', () => {
    const ref = createRef<HTMLButtonElement>();
    render(
      <TabList value="home" onChange={() => {}}>
        <Tab
          ref={ref}
          value="home"
          label="Home"
          data-testid="home-tab"
          id="home-tab-id"
          className="caller-class"
          style={{marginInlineStart: 4}}
        />
      </TabList>,
    );
    const home = tab('Home');
    expect(ref.current).toBe(home);
    expect(home).toHaveAttribute('data-testid', 'home-tab');
    expect(home).toHaveAttribute('id', 'home-tab-id');
    expect(home).toHaveClass('caller-class');
    expect(home).toHaveClass('astryx-tab');
    expect(home.style.marginInlineStart).toBe('4px');
  });
});
