// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file SideNavItem.test.tsx
 * @input SideNavItem, SideNavCollapseContext, InternationalizationProvider
 * @output Tests for the item's primary element, icon swap and chevron, the
 *   ref, DOM props and `xstyle` in each row shape, the row wrapper order, the
 *   toggle's translated names, the theme states, the collapsed flyout's
 *   inner-click close, and the collapsed parent's caller mouse handlers
 * @position Colocated tests for SideNavItem
 */

import React, {createRef, type ReactNode} from 'react';
import {describe, it, expect, vi, afterEach} from 'vitest';
import {act, fireEvent, render, screen, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as stylex from '@stylexjs/stylex';
import {SideNavItem} from './SideNavItem';
import {SideNavCollapseContext} from './SideNavCollapseContext';
import {InternationalizationProvider} from '../i18n/InternationalizationProvider';
import koreanCatalog from '../../locales/ko-KR.json';

const TARGET = 'astryx-side-nav-item';

const outer = stylex.create({box: {marginBlockStart: 7}});
const outerClass = stylex.props(outer.box).className!;

const Outline = () => <svg data-testid="outline-icon" />;
const Solid = () => <svg data-testid="solid-icon" />;

const EXPANDED_RAIL = {
  isCollapsed: false,
  toggle: () => {},
  isCollapsible: true,
};
const COLLAPSED_RAIL = {
  isCollapsed: true,
  toggle: () => {},
  isCollapsible: true,
};

function Rail({
  isCollapsed,
  children,
}: {
  isCollapsed: boolean;
  children: ReactNode;
}) {
  return (
    <SideNavCollapseContext
      value={isCollapsed ? COLLAPSED_RAIL : EXPANDED_RAIL}>
      {children}
    </SideNavCollapseContext>
  );
}

const children = (
  <>
    <SideNavItem label="General" href="/settings/general" />
    <SideNavItem label="Security" href="/settings/security" />
  </>
);

type Shape = {
  name: string;
  isCollapsed: boolean;
  render: (props: {
    ref: React.Ref<HTMLElement>;
    className: string;
    style: React.CSSProperties;
  }) => React.ReactElement;
  primary: () => HTMLElement;
};

const SHAPES: Shape[] = [
  {
    name: 'a plain link row',
    isCollapsed: false,
    render: props => (
      <SideNavItem label="Home" href="/home" xstyle={outer.box} {...props} />
    ),
    primary: () => screen.getByRole('link', {name: 'Home'}),
  },
  {
    name: 'a split row',
    isCollapsed: false,
    render: props => (
      <SideNavItem
        label="Settings"
        href="/settings"
        collapsible
        xstyle={outer.box}
        {...props}>
        {children}
      </SideNavItem>
    ),
    primary: () => screen.getByRole('link', {name: 'Settings'}),
  },
  {
    name: 'a row with actions',
    isCollapsed: false,
    render: props => (
      <SideNavItem
        label="Notes"
        href="/notes"
        actions={<button type="button">New note</button>}
        xstyle={outer.box}
        {...props}
      />
    ),
    primary: () => screen.getByRole('link', {name: 'Notes'}),
  },
  {
    name: 'a collapsed leaf',
    isCollapsed: true,
    render: props => (
      <SideNavItem
        label="Home"
        href="/home"
        icon={Outline}
        xstyle={outer.box}
        {...props}
      />
    ),
    primary: () => screen.getByRole('link', {name: 'Home'}),
  },
  {
    name: 'a collapsed parent',
    isCollapsed: true,
    render: props => (
      <SideNavItem
        label="Settings"
        icon={Outline}
        xstyle={outer.box}
        {...props}>
        {children}
      </SideNavItem>
    ),
    primary: () => screen.getByRole('button', {name: 'Settings'}),
  },
];

describe('SideNavItem primary element', () => {
  it('renders a button that does not submit a form when there is no href', () => {
    render(<SideNavItem label="Reports" />);
    expect(screen.getByRole('button', {name: 'Reports'})).toHaveAttribute(
      'type',
      'button',
    );
  });

  it('shows the selected icon only while selected', () => {
    const {rerender} = render(
      <SideNavItem label="Home" icon={Outline} selectedIcon={Solid} />,
    );
    expect(screen.getByTestId('outline-icon')).toBeInTheDocument();
    expect(screen.queryByTestId('solid-icon')).toBeNull();

    rerender(
      <SideNavItem
        label="Home"
        icon={Outline}
        selectedIcon={Solid}
        isSelected
      />,
    );
    expect(screen.getByTestId('solid-icon')).toBeInTheDocument();
    expect(screen.queryByTestId('outline-icon')).toBeNull();
  });

  it('keeps the icon when a selected item has no selected icon', () => {
    render(<SideNavItem label="Home" icon={Outline} isSelected />);
    expect(screen.getByTestId('outline-icon')).toBeInTheDocument();
  });

  it('puts the chevron inside a whole-row toggle and in the separate toggle of a split row', () => {
    const {container} = render(
      <>
        <SideNavItem label="Settings" collapsible>
          {children}
        </SideNavItem>
        <SideNavItem label="Docs" href="/docs" collapsible>
          <SideNavItem label="Guide" href="/docs/guide" />
        </SideNavItem>
      </>,
    );
    const wholeRow = screen.getByRole('button', {name: 'Settings'});
    expect(wholeRow.querySelector('svg')).not.toBeNull();
    const link = screen.getByRole('link', {name: 'Docs'});
    expect(link.querySelector('svg')).toBeNull();
    const toggle = screen.getByRole('button', {name: 'Collapse Docs'});
    expect(toggle.querySelector('svg')).not.toBeNull();
    expect(container.querySelectorAll('svg')).toHaveLength(2);
  });
});

describe('SideNavItem ref, DOM props and xstyle', () => {
  for (const shape of SHAPES) {
    it(`gives the ref, className and style to the primary element and xstyle to the outer box in ${shape.name}`, () => {
      const ref = createRef<HTMLElement>();
      const {container} = render(
        <Rail isCollapsed={shape.isCollapsed}>
          {shape.render({
            ref,
            className: 'caller-class',
            style: {scrollMarginTop: '3px'},
          })}
        </Rail>,
      );
      const primary = shape.primary();
      expect(ref.current).toBe(primary);
      expect(primary).toHaveClass('caller-class');
      expect(primary.style.scrollMarginTop).toBe('3px');
      const outerBox = container.firstElementChild as HTMLElement;
      for (const name of outerClass.split(' ')) {
        expect(outerBox).toHaveClass(name);
      }
      expect(primary).not.toBe(outerBox);
    });
  }
});

describe('SideNavItem row wrapper', () => {
  it('wraps a split row without actions, with the toggle after the primary link', () => {
    render(
      <SideNavItem
        label="Settings"
        href="/settings"
        collapsible
        data-testid="row">
        {children}
      </SideNavItem>,
    );
    const row = screen.getByTestId('row');
    const link = within(row).getByRole('link', {name: 'Settings'});
    const toggle = within(row).getByRole('button', {name: 'Collapse Settings'});
    expect(link.parentElement).toBe(row);
    expect(toggle.parentElement).toBe(row);
    expect(
      link.compareDocumentPosition(toggle) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('places actions after the toggle, at the end of the row', () => {
    render(
      <SideNavItem
        label="Settings"
        href="/settings"
        collapsible
        data-testid="row"
        actions={<button type="button">Row menu</button>}>
        {children}
      </SideNavItem>,
    );
    const row = screen.getByTestId('row');
    const toggle = within(row).getByRole('button', {name: 'Collapse Settings'});
    const action = within(row).getByRole('button', {name: 'Row menu'});
    expect(
      toggle.compareDocumentPosition(action) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(row.lastElementChild).toContainElement(action);
  });
});

describe('SideNavItem toggle names', () => {
  it('names the toggle from the catalog, and the name follows the group state', async () => {
    const user = userEvent.setup();
    render(
      <InternationalizationProvider
        locale="ko-KR"
        messages={{'ko-KR': koreanCatalog}}>
        <SideNavItem label="설정" href="/settings" collapsible>
          {children}
        </SideNavItem>
      </InternationalizationProvider>,
    );
    const toggle = screen.getByRole('button', {name: '설정 접기'});
    await user.click(toggle);
    expect(toggle).toHaveAccessibleName('설정 펼치기');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('SideNavItem theme states', () => {
  it('reports size, selected and disabled on the target in an expanded row', () => {
    render(
      <>
        <SideNavItem label="Small" size="sm" isSelected />
        <SideNavItem label="Large" size="lg" isDisabled />
      </>,
    );
    const small = screen.getByRole('button', {name: 'Small'});
    expect(small).toHaveClass(TARGET);
    expect(small).toHaveAttribute('data-size', 'sm');
    expect(small).toHaveAttribute('data-selected', 'selected');
    expect(small).not.toHaveAttribute('data-disabled');
    const large = screen.getByRole('button', {name: 'Large'});
    expect(large).toHaveAttribute('data-size', 'lg');
    expect(large).toHaveAttribute('data-disabled', 'disabled');
    expect(large).not.toHaveAttribute('data-selected');
  });

  it('reports the same states on a collapsed parent', () => {
    render(
      <Rail isCollapsed>
        <SideNavItem label="Settings" icon={Outline} size="lg" isSelected>
          {children}
        </SideNavItem>
      </Rail>,
    );
    const trigger = screen.getByRole('button', {name: 'Settings'});
    expect(trigger).toHaveClass(TARGET);
    expect(trigger).toHaveAttribute('data-size', 'lg');
    expect(trigger).toHaveAttribute('data-selected', 'selected');
  });
});

/** A hover-capable fine pointer, so the flyout's hover intent runs. */
function stubFinePointer() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('hover: hover'),
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }));
}

describe('SideNavItem collapsed flyout', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('closes when a row inside it is clicked', async () => {
    const user = userEvent.setup();
    render(
      <Rail isCollapsed>
        <SideNavItem label="Settings" icon={Outline}>
          <SideNavItem label="General" onClick={() => {}} />
        </SideNavItem>
      </Rail>,
    );
    const trigger = screen.getByRole('button', {name: 'Settings'});
    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await user.click(
      screen.getByRole('button', {name: 'General', hidden: true}),
    );
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('runs the caller’s mouse enter and leave handlers on the trigger', () => {
    const onMouseEnter = vi.fn();
    const onMouseLeave = vi.fn();
    render(
      <Rail isCollapsed>
        <SideNavItem
          label="Settings"
          icon={Outline}
          onMouseEnter={onMouseEnter}
          onMouseLeave={onMouseLeave}>
          {children}
        </SideNavItem>
      </Rail>,
    );
    const trigger = screen.getByRole('button', {name: 'Settings'});
    fireEvent.mouseEnter(trigger);
    fireEvent.mouseLeave(trigger);
    expect(onMouseEnter).toHaveBeenCalledTimes(1);
    expect(onMouseLeave).toHaveBeenCalledTimes(1);
  });

  it('opens on hover even when the caller’s mouse enter handler cancels the event', () => {
    stubFinePointer();
    vi.useFakeTimers();
    render(
      <Rail isCollapsed>
        <SideNavItem
          label="Settings"
          icon={Outline}
          onMouseEnter={event => event.preventDefault()}>
          {children}
        </SideNavItem>
      </Rail>,
    );
    const trigger = screen.getByRole('button', {name: 'Settings'});
    fireEvent.mouseEnter(trigger);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
  });
});

describe('SideNavItem — a held Enter', () => {
  // fireEvent returns false when the keydown's default was prevented, which is
  // what stops the browser from clicking a native button again.
  it.each([
    [
      'an action item',
      false,
      'Settings',
      () => <SideNavItem label="Settings" onClick={() => {}} />,
    ],
    [
      'an action item in the collapsed rail',
      true,
      'Settings',
      () => <SideNavItem label="Settings" icon={Outline} onClick={() => {}} />,
    ],
    [
      'a row that expands its children',
      false,
      'Settings',
      () => (
        <SideNavItem label="Settings" collapsible>
          {children}
        </SideNavItem>
      ),
    ],
    [
      'the separate expand toggle',
      false,
      'Collapse Settings',
      () => (
        <SideNavItem label="Settings" href="/settings" collapsible>
          {children}
        </SideNavItem>
      ),
    ],
    [
      'the collapsed rail’s group trigger',
      true,
      'Settings',
      () => (
        <SideNavItem label="Settings" icon={Outline}>
          {children}
        </SideNavItem>
      ),
    ],
  ])(
    'cancels the repeated keydowns on %s and leaves the first one alone',
    (_, isCollapsed, name, renderItem) => {
      render(<Rail isCollapsed={isCollapsed}>{renderItem()}</Rail>);
      const button = screen.getByRole('button', {name});
      expect(fireEvent.keyDown(button, {key: 'Enter'})).toBe(true);
      expect(fireEvent.keyDown(button, {key: 'Enter', repeat: true})).toBe(
        false,
      );
    },
  );

  it.each([
    ['an action item', false, undefined],
    ['the collapsed rail’s group trigger', true, children],
  ])(
    'still lets a caller onKeyDown see the repeats on %s',
    (_, isCollapsed, nested) => {
      const onKeyDown = vi.fn();
      render(
        <Rail isCollapsed={isCollapsed}>
          <SideNavItem
            label="Settings"
            icon={Outline}
            onClick={() => {}}
            onKeyDown={onKeyDown}>
            {nested}
          </SideNavItem>
        </Rail>,
      );
      const button = screen.getByRole('button', {name: 'Settings'});
      fireEvent.keyDown(button, {key: 'Enter'});
      fireEvent.keyDown(button, {key: 'Enter', repeat: true});
      expect(onKeyDown).toHaveBeenCalledTimes(2);
    },
  );
});
