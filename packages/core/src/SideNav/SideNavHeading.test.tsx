// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file SideNavHeading.test.tsx
 * @input SideNavHeading, NavHeadingMenu, SideNavCollapseContext
 * @output Tests for the heading's target and ref in each configuration, its
 *   part order, the `as` link component, the menu close action and the shared
 *   focus ring
 * @position Colocated tests for SideNavHeading
 */

import React, {createRef, type ReactNode} from 'react';
import {describe, it, expect, vi} from 'vitest';
import {act, fireEvent, render, screen, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as stylex from '@stylexjs/stylex';
import {SideNavHeading, type SideNavHeadingProps} from './SideNavHeading';
import {SideNavCollapseContext} from './SideNavCollapseContext';
import {NavHeadingMenu, NavHeadingMenuItem} from '../NavMenu';
import {focusOutlineStyles} from '../utils/focusOutline.stylex';
import {__resetMenuPressForTest} from '../hooks/useMenuPress';

/** The menu hover delay a first hover-open waits (FR5). */
const MENU_HOVER_DELAY_MS = 150;

/** Waits past the menu hover delay, so a hover that would open has opened. */
async function afterHoverDelay(): Promise<void> {
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, MENU_HOVER_DELAY_MS + 50));
  });
}

const TARGET = 'astryx-side-nav-heading';

type Render = (ref: React.Ref<HTMLDivElement>) => React.ReactElement;

const COLLAPSED = {isCollapsed: true, toggle: () => {}, isCollapsible: true};

function Collapsed({children}: {children: ReactNode}) {
  return (
    <SideNavCollapseContext value={COLLAPSED}>
      {children}
    </SideNavCollapseContext>
  );
}

function RouterLink(
  props: React.AnchorHTMLAttributes<HTMLAnchorElement> & {
    ref?: React.Ref<HTMLAnchorElement>;
  },
) {
  return <a data-router-link="" {...props} />;
}

const menu = (
  <NavHeadingMenu>
    <NavHeadingMenuItem label="Docs" onClick={() => {}} />
    <NavHeadingMenuItem label="Status" onClick={() => {}} />
  </NavHeadingMenu>
);

const icon = <span data-testid="app-icon">A</span>;

const sharedFocusRingClasses = stylex
  .props(focusOutlineStyles.focusVisible)
  .className!.split(' ');

function expectSharedFocusRing(element: Element) {
  const classes = element.className.split(' ');
  for (const name of sharedFocusRingClasses) {
    expect(classes).toContain(name);
  }
}

describe('SideNavHeading', () => {
  describe('target and ref', () => {
    const expanded: [string, Render][] = [
      [
        'plain',
        (ref: React.Ref<HTMLDivElement>) => (
          <SideNavHeading ref={ref} heading="Acme" icon={icon} />
        ),
      ],
      [
        'whole link',
        (ref: React.Ref<HTMLDivElement>) => (
          <SideNavHeading
            ref={ref}
            heading="Acme"
            icon={icon}
            headingHref="/"
          />
        ),
      ],
      [
        'whole link with end content',
        (ref: React.Ref<HTMLDivElement>) => (
          <SideNavHeading
            ref={ref}
            heading="Acme"
            icon={icon}
            headingHref="/"
            headerEndContent={<button type="button">Settings</button>}
          />
        ),
      ],
      [
        'independent links',
        (ref: React.Ref<HTMLDivElement>) => (
          <SideNavHeading
            ref={ref}
            heading="Acme"
            icon={icon}
            headingHref="/"
            superheading="Suite"
            superheadingHref="/suite"
          />
        ),
      ],
      [
        'whole trigger',
        (ref: React.Ref<HTMLDivElement>) => (
          <SideNavHeading ref={ref} heading="Acme" icon={icon} menu={menu} />
        ),
      ],
      [
        'links plus trigger',
        (ref: React.Ref<HTMLDivElement>) => (
          <SideNavHeading
            ref={ref}
            heading="Acme"
            icon={icon}
            headingHref="/"
            menu={menu}
          />
        ),
      ],
    ];

    it.each(expanded)(
      'puts the side-nav-heading target on the element the ref receives: %s',
      (_name, element) => {
        const ref = createRef<HTMLDivElement>();
        render(element(ref));
        expect(ref.current).not.toBeNull();
        expect(ref.current).toHaveClass(TARGET);
        expect(document.querySelectorAll(`.${TARGET}`)).toHaveLength(1);
      },
    );

    const collapsed: [string, Render][] = [
      [
        'link',
        (ref: React.Ref<HTMLDivElement>) => (
          <SideNavHeading
            ref={ref}
            heading="Acme"
            icon={icon}
            headingHref="/"
          />
        ),
      ],
      [
        'menu',
        (ref: React.Ref<HTMLDivElement>) => (
          <SideNavHeading ref={ref} heading="Acme" icon={icon} menu={menu} />
        ),
      ],
      [
        'icon only',
        (ref: React.Ref<HTMLDivElement>) => (
          <SideNavHeading ref={ref} heading="Acme" icon={icon} />
        ),
      ],
    ];

    it.each(collapsed)(
      'puts the side-nav-heading target on the element the ref receives in a collapsed rail: %s',
      (_name, element) => {
        const ref = createRef<HTMLDivElement>();
        render(<Collapsed>{element(ref)}</Collapsed>);
        expect(ref.current).toHaveClass(TARGET);
        expect(document.querySelectorAll(`.${TARGET}`)).toHaveLength(1);
      },
    );
  });

  describe('part order', () => {
    const lines = {
      heading: 'Acme',
      superheading: 'Suite',
      subheading: 'Production',
      icon,
      headerEndContent: <span data-testid="end">E</span>,
    };
    const configurations: [string, Partial<SideNavHeadingProps>][] = [
      ['plain', {}],
      ['whole link', {headingHref: '/'}],
      ['independent links', {headingHref: '/', superheadingHref: '/suite'}],
      ['whole trigger', {menu}],
      ['links plus trigger', {headingHref: '/', menu}],
    ];

    it.each(configurations)(
      'shows the icon, then the text, then the end content: %s',
      (_name, props) => {
        render(<SideNavHeading {...lines} {...props} />);
        const block = document.querySelector<HTMLElement>(`.${TARGET}`)!;
        const order = [
          within(block).getByTestId('app-icon'),
          within(block).getByText('Suite'),
          within(block).getByText('Acme'),
          within(block).getByText('Production'),
          screen.getByTestId('end'),
        ];
        for (let index = 1; index < order.length; index++) {
          expect(
            order[index - 1].compareDocumentPosition(order[index]) &
              Node.DOCUMENT_POSITION_FOLLOWING,
          ).toBeTruthy();
        }
      },
    );

    it.each(configurations.filter(([, props]) => props.menu != null))(
      'puts the menu chevron button after the heading, before the end content: %s',
      (_name, props) => {
        render(<SideNavHeading {...lines} {...props} />);
        const block = document.querySelector<HTMLElement>(`.${TARGET}`)!;
        const chevron = within(block).getByRole('button', {name: /Open menu/});
        expect(
          within(block).getByText('Acme').compareDocumentPosition(chevron) &
            Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
        expect(
          chevron.compareDocumentPosition(screen.getByTestId('end')) &
            Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
      },
    );
  });

  describe('link component', () => {
    it('draws the icon link and the heading link with `as` in the links-plus-trigger configuration', () => {
      render(
        <SideNavHeading
          as={RouterLink}
          heading="Acme"
          icon={icon}
          headingHref="/"
          superheading="Suite"
          superheadingHref="/suite"
          menu={menu}
        />,
      );
      const headingLinks = screen.getAllByRole('link', {name: 'Acme'});
      expect(headingLinks).toHaveLength(2);
      for (const link of headingLinks) {
        expect(link).toHaveAttribute('data-router-link');
      }
      expect(screen.getByRole('link', {name: 'Suite'})).not.toHaveAttribute(
        'data-router-link',
      );
    });
  });

  describe('menu close action', () => {
    it('closes the collapsed menu when a menu item is chosen', async () => {
      __resetMenuPressForTest();
      const user = userEvent.setup();
      render(
        <Collapsed>
          <SideNavHeading heading="Acme" icon={icon} menu={menu} />
        </Collapsed>,
      );
      const trigger = screen.getByRole('button', {name: 'Acme'});
      await user.click(trigger);
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
      await user.click(
        screen.getByRole('menuitem', {name: 'Docs', hidden: true}),
      );
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
    });

    it.each([
      ['whole trigger', {}],
      ['links plus trigger', {headingHref: '/'}],
    ] as [string, Partial<SideNavHeadingProps>][])(
      'keeps the expanded menu open when a menu item is chosen: %s',
      async (_name, props) => {
        __resetMenuPressForTest();
        const user = userEvent.setup();
        render(
          <SideNavHeading heading="Acme" icon={icon} menu={menu} {...props} />,
        );
        const trigger = screen.getByRole('button', {name: /Open menu/});
        await user.click(trigger);
        expect(trigger).toHaveAttribute('aria-expanded', 'true');
        await user.click(
          screen.getByRole('menuitem', {name: 'Docs', hidden: true}),
        );
        expect(trigger).toHaveAttribute('aria-expanded', 'true');
      },
    );
  });

  describe('open menu heading button', () => {
    it('repeats the links-plus-trigger lines as text, with no link inside the button', async () => {
      __resetMenuPressForTest();
      const user = userEvent.setup();
      render(
        <SideNavHeading
          heading="Acme"
          headingHref="/home"
          superheading="Suite"
          superheadingHref="/suite"
          subheading="Account"
          subheadingHref="/account"
          icon={icon}
          menu={menu}
        />,
      );
      await user.click(screen.getByRole('button', {name: /Open menu/}));
      const menuRegion = screen.getByRole('menu', {name: 'Acme', hidden: true});
      const headingButton = menuRegion.previousElementSibling;
      expect(headingButton?.tagName).toBe('BUTTON');
      expect(headingButton?.querySelector('a, [href]')).toBeNull();
      for (const line of ['Suite', 'Acme', 'Account']) {
        expect(headingButton).toHaveTextContent(line);
      }
    });
  });

  describe('DOM props', () => {
    it.each([
      ['collapsed link', {headingHref: '/'}, 'link'],
      ['collapsed menu button', {menu}, 'button'],
    ] as [string, Partial<SideNavHeadingProps>, 'link' | 'button'][])(
      'keeps the heading as the icon-only name when the caller passes aria-labelledby: %s',
      (_name, props, role) => {
        render(
          <Collapsed>
            <span id="caller-name">Caller name</span>
            <SideNavHeading
              heading="Acme"
              icon={icon}
              {...props}
              aria-labelledby="caller-name"
            />
          </Collapsed>,
        );
        expect(screen.getByRole(role, {name: 'Acme'})).toBeInTheDocument();
      },
    );

    it.each([
      ['collapsed link', {headingHref: '/'}, 'link'],
      ['collapsed menu button', {menu}, 'button'],
    ] as [string, Partial<SideNavHeadingProps>, 'link' | 'button'][])(
      "keeps the icon-only control's own role and menu state over a caller's: %s",
      (_name, props, role) => {
        render(
          <Collapsed>
            <SideNavHeading
              heading="Acme"
              icon={icon}
              {...props}
              role="img"
              aria-expanded
              aria-haspopup="listbox"
            />
          </Collapsed>,
        );
        const control = screen.getByRole(role, {name: 'Acme'});
        expect(control).not.toHaveAttribute('role');
        if (role === 'button') {
          expect(control).toHaveAttribute('aria-expanded', 'false');
          expect(control).not.toHaveAttribute('aria-haspopup', 'listbox');
        }
      },
    );

    it.each([
      ['whole trigger', {}],
      ['links plus trigger', {headingHref: '/'}],
    ] as [string, Partial<SideNavHeadingProps>][])(
      "leaves the chevron trigger's own menu state alone when the caller passes ARIA to the root: %s",
      (_name, props) => {
        render(
          <SideNavHeading
            heading="Acme"
            icon={icon}
            menu={menu}
            {...props}
            aria-expanded
            aria-haspopup="listbox"
          />,
        );
        const chevron = screen.getByRole('button', {name: /Open menu/});
        expect(chevron).toHaveAttribute('aria-expanded', 'false');
        expect(chevron).not.toHaveAttribute('aria-haspopup', 'listbox');
      },
    );

    it('passes props to the heading link when the whole heading is a link beside end content', () => {
      const {container} = render(
        <SideNavHeading
          heading="Acme"
          headingHref="/"
          headerEndContent={<button type="button">Org</button>}
          data-probe="link"
          aria-details="hint"
        />,
      );
      const link = screen.getByRole('link', {name: 'Acme'});
      expect(link).toHaveAttribute('data-probe', 'link');
      expect(link).toHaveAttribute('aria-details', 'hint');
      expect(container.querySelector(`.${TARGET}`)).not.toHaveAttribute(
        'data-probe',
      );
    });

    it.each([
      ['whole trigger', {}],
      ['links plus trigger', {headingHref: '/'}],
    ] as [string, Partial<SideNavHeadingProps>][])(
      "gives the caller's click a press on the chevron button too, by mouse and by keyboard: %s",
      async (_name, props) => {
        __resetMenuPressForTest();
        const user = userEvent.setup();
        let clicks = 0;
        render(
          <SideNavHeading
            heading="Acme"
            icon={icon}
            menu={menu}
            {...props}
            onClick={() => {
              clicks += 1;
            }}
          />,
        );
        const chevron = screen.getByRole('button', {name: /Open menu/});
        await user.click(chevron);
        expect(clicks).toBe(1);
        expect(chevron).toHaveAttribute('aria-expanded', 'true');
        await user.keyboard('{Escape}');
        chevron.focus();
        await user.keyboard('{Enter}');
        expect(clicks).toBe(2);
        expect(chevron).toHaveAttribute('aria-expanded', 'true');
      },
    );

    const forms: [string, Partial<SideNavHeadingProps>, boolean][] = [
      ['plain', {}, false],
      ['whole link', {headingHref: '/'}, false],
      [
        'independent links',
        {superheading: 'Suite', superheadingHref: '/s'},
        false,
      ],
      ['whole trigger', {menu}, false],
      ['links plus trigger', {menu, headingHref: '/'}, false],
      ['collapsed link', {headingHref: '/'}, true],
      ['collapsed menu button', {menu}, true],
      ['collapsed icon', {}, true],
    ];

    it.each(forms)(
      'passes data, ARIA and event props to the root: %s',
      async (_name, props, isCollapsed) => {
        const user = userEvent.setup();
        let entered = 0;
        const heading = (
          <SideNavHeading
            heading="Acme"
            icon={icon}
            {...props}
            data-probe="root"
            aria-details="hint"
            onMouseEnter={() => {
              entered += 1;
            }}
          />
        );
        const {container} = render(
          isCollapsed ? <Collapsed>{heading}</Collapsed> : heading,
        );
        const root = container.querySelector(`.${TARGET}`);
        expect(root).not.toBeNull();
        expect(root).toHaveAttribute('data-probe', 'root');
        expect(root).toHaveAttribute('aria-details', 'hint');
        await user.hover(root as Element);
        expect(entered).toBe(1);
      },
    );

    it.each([
      ['whole trigger', {}, false],
      ['links plus trigger', {headingHref: '/'}, false],
      ['collapsed menu button', {}, true],
    ] as [string, Partial<SideNavHeadingProps>, boolean][])(
      "runs the menu's own click before the caller's, which cannot replace it: %s",
      async (_name, props, isCollapsed) => {
        __resetMenuPressForTest();
        const user = userEvent.setup();
        const calls: string[] = [];
        const heading = (
          <SideNavHeading
            heading="Acme"
            icon={icon}
            menu={menu}
            {...props}
            aria-label="Caller name"
            onClick={() => {
              calls.push('caller');
            }}
          />
        );
        const {container} = render(
          isCollapsed ? <Collapsed>{heading}</Collapsed> : heading,
        );
        const root = container.querySelector(`.${TARGET}`) as HTMLElement;
        await user.click(root);
        expect(calls).toEqual(['caller']);
        const trigger = isCollapsed
          ? root
          : screen.getByRole('button', {name: /Open menu/});
        expect(trigger).toHaveAttribute('aria-expanded', 'true');
        if (isCollapsed) {
          expect(root).toHaveAttribute('aria-label', 'Acme');
        }
      },
    );
  });

  describe('menu trigger area', () => {
    function openMenuButton() {
      return screen.getByRole('button', {name: /Open menu/});
    }

    it('follows a heading link with a click, touch or keyboard and leaves the menu closed', async () => {
      __resetMenuPressForTest();
      const user = userEvent.setup();
      render(
        <SideNavHeading
          heading="Acme"
          headingHref="#home"
          superheading="Suite"
          superheadingHref="#suite"
          icon={icon}
          menu={menu}
        />,
      );
      const links = screen.getAllByRole('link');
      expect(links.length).toBeGreaterThan(1);
      for (const link of links) {
        await user.click(link);
        expect(openMenuButton()).toHaveAttribute('aria-expanded', 'false');
        link.focus();
        await user.keyboard('{Enter}');
        expect(openMenuButton()).toHaveAttribute('aria-expanded', 'false');
      }
    });

    it.each([
      ['whole trigger', {}],
      ['links plus trigger', {headingHref: '#home'}],
    ] as [string, Partial<SideNavHeadingProps>][])(
      'runs an end content control alone and leaves the menu closed: %s',
      async (_name, props) => {
        __resetMenuPressForTest();
        const user = userEvent.setup();
        let pressed = 0;
        render(
          <SideNavHeading
            heading="Acme"
            icon={icon}
            menu={menu}
            {...props}
            headerEndContent={
              <button
                type="button"
                onClick={() => {
                  pressed += 1;
                }}>
                Switch org
              </button>
            }
          />,
        );
        const control = screen.getByRole('button', {name: 'Switch org'});
        await user.click(control);
        expect(pressed).toBe(1);
        expect(openMenuButton()).toHaveAttribute('aria-expanded', 'false');
        control.focus();
        await user.keyboard('{Enter}');
        expect(pressed).toBe(2);
        expect(openMenuButton()).toHaveAttribute('aria-expanded', 'false');
      },
    );

    it('opens the menu on a hover over the block, not over a link or end content', async () => {
      __resetMenuPressForTest();
      const user = userEvent.setup();
      const {container} = render(
        <SideNavHeading
          heading="Acme"
          headingHref="#home"
          subheading="Account"
          icon={icon}
          menu={menu}
          headerEndContent={<button type="button">Switch org</button>}
        />,
      );
      for (const link of screen.getAllByRole('link', {name: 'Acme'})) {
        await user.hover(link);
        await afterHoverDelay();
        expect(openMenuButton()).toHaveAttribute('aria-expanded', 'false');
      }
      await user.hover(screen.getByRole('button', {name: 'Switch org'}));
      await afterHoverDelay();
      expect(openMenuButton()).toHaveAttribute('aria-expanded', 'false');
      const root = container.querySelector(`.${TARGET}`) as HTMLElement;
      await user.hover(within(root).getByText('Account'));
      await afterHoverDelay();
      expect(openMenuButton()).toHaveAttribute('aria-expanded', 'true');
    });

    it('does not open the menu on a hover over a disclosure summary in its icon', async () => {
      __resetMenuPressForTest();
      const user = userEvent.setup();
      render(
        <SideNavHeading
          heading="Acme"
          subheading="Account"
          icon={
            <details>
              <summary>Org</summary>
              Plan
            </details>
          }
          menu={menu}
        />,
      );
      // The heading renders its icon in each of its two layouts.
      for (const summary of screen.getAllByText('Org')) {
        await user.hover(summary);
        await afterHoverDelay();
        expect(openMenuButton()).toHaveAttribute('aria-expanded', 'false');
      }
    });

    it('treats a heading line whose destination is rejected as a link, not as the trigger area', async () => {
      __resetMenuPressForTest();
      const user = userEvent.setup();
      const {container} = render(
        <SideNavHeading
          heading="Acme"
          headingHref="#home"
          icon={icon}
          menu={menu}
        />,
      );
      const root = container.querySelector(`.${TARGET}`) as HTMLElement;
      const anchor = within(root).getAllByText('Acme')[0].closest('a');
      expect(anchor).not.toBeNull();
      anchor?.removeAttribute('href');
      await user.click(anchor as HTMLElement);
      expect(openMenuButton()).toHaveAttribute('aria-expanded', 'false');
      await user.hover(anchor as HTMLElement);
      await afterHoverDelay();
      expect(openMenuButton()).toHaveAttribute('aria-expanded', 'false');
    });

    it('still opens the whole-trigger menu with a click on the block', async () => {
      __resetMenuPressForTest();
      const user = userEvent.setup();
      const {container} = render(
        <SideNavHeading heading="Acme" icon={icon} menu={menu} />,
      );
      await user.click(container.querySelector(`.${TARGET}`) as HTMLElement);
      expect(openMenuButton()).toHaveAttribute('aria-expanded', 'true');
    });
  });

  describe('focus ring', () => {
    it.each([
      [
        'independent links',
        {superheading: 'Suite', superheadingHref: '/suite'},
      ],
      ['links plus trigger', {menu}],
    ] as [string, Partial<SideNavHeadingProps>][])(
      'draws the shared ring on the linked icon: %s',
      (_name, props) => {
        render(
          <SideNavHeading
            heading="Acme"
            icon={icon}
            headingHref="/"
            {...props}
          />,
        );
        const block = document.querySelector<HTMLElement>(`.${TARGET}`)!;
        const iconLink = within(block)
          .getAllByRole('link', {name: 'Acme'})
          .find(link => link.contains(within(block).getByTestId('app-icon')));
        expect(iconLink).toBeDefined();
        expectSharedFocusRing(iconLink!);
      },
    );

    it.each([
      ['whole trigger', false, {}],
      ['links plus trigger', false, {headingHref: '/'}],
      ['collapsed', true, {}],
    ] as [string, boolean, Partial<SideNavHeadingProps>][])(
      "draws the shared ring on the open menu's heading button: %s",
      async (_name, isCollapsed, props) => {
        const user = userEvent.setup();
        const heading = (
          <SideNavHeading heading="Acme" icon={icon} menu={menu} {...props} />
        );
        render(isCollapsed ? <Collapsed>{heading}</Collapsed> : heading);
        const trigger = screen.getByRole('button', {
          name: isCollapsed ? 'Acme' : /Open menu/,
        });
        await user.click(trigger);
        const headingButton = [...document.querySelectorAll('button')].find(
          button =>
            button !== trigger &&
            button.closest('[popover]') != null &&
            button.textContent?.includes('Acme'),
        );
        expect(headingButton).toBeDefined();
        expectSharedFocusRing(headingButton!);
      },
    );
  });
});

describe('first hover-open delay', () => {
  function openMenuButton() {
    return screen.getByRole('button', {name: /Open menu/});
  }

  it.each([
    ['whole trigger', {}],
    ['links plus trigger', {headingHref: '#home'}],
  ] as [string, Partial<SideNavHeadingProps>][])(
    'waits the menu hover delay before a hover opens the menu: %s',
    (_name, props) => {
      __resetMenuPressForTest();
      vi.useFakeTimers();
      try {
        const {container} = render(
          <SideNavHeading
            heading="Acme"
            subheading="Account"
            menu={menu}
            {...props}
          />,
        );
        const root = container.querySelector(`.${TARGET}`) as HTMLElement;
        fireEvent.mouseOver(within(root).getByText('Account'));
        act(() => {
          vi.advanceTimersByTime(MENU_HOVER_DELAY_MS - 10);
        });
        expect(openMenuButton()).toHaveAttribute('aria-expanded', 'false');
        act(() => {
          vi.advanceTimersByTime(10);
        });
        expect(openMenuButton()).toHaveAttribute('aria-expanded', 'true');
      } finally {
        vi.useRealTimers();
      }
    },
  );

  it.each([
    ['whole trigger', {}],
    ['links plus trigger', {headingHref: '#home'}],
  ] as [string, Partial<SideNavHeadingProps>][])(
    'keeps a hover-opened menu open when a click lands on its heading row within the click guard: %s',
    (_name, props) => {
      __resetMenuPressForTest();
      vi.useFakeTimers();
      try {
        const {container} = render(
          <SideNavHeading
            heading="Acme"
            subheading="Account"
            menu={menu}
            {...props}
          />,
        );
        const root = container.querySelector(`.${TARGET}`) as HTMLElement;
        fireEvent.mouseOver(within(root).getByText('Account'));
        act(() => {
          vi.advanceTimersByTime(MENU_HOVER_DELAY_MS);
        });
        expect(openMenuButton()).toHaveAttribute('aria-expanded', 'true');
        // The open panel covers the heading, so the click that confirms a
        // hover-open lands on the panel's heading row.
        const headingRow = screen.getByRole('menu', {
          name: 'Acme',
          hidden: true,
        }).previousElementSibling as HTMLElement;
        act(() => {
          vi.advanceTimersByTime(100);
        });
        fireEvent.click(headingRow);
        expect(openMenuButton()).toHaveAttribute('aria-expanded', 'true');
        expect(
          screen.getAllByRole('menuitem', {hidden: true})[0],
        ).toHaveFocus();
        // A later click on the row closes it, as before.
        fireEvent.click(headingRow);
        expect(openMenuButton()).toHaveAttribute('aria-expanded', 'false');
      } finally {
        vi.useRealTimers();
      }
    },
  );

  it('opens at once on a click, with no hover delay', async () => {
    __resetMenuPressForTest();
    const user = userEvent.setup();
    render(<SideNavHeading heading="Acme" menu={menu} />);
    await user.click(openMenuButton());
    expect(openMenuButton()).toHaveAttribute('aria-expanded', 'true');
  });
});

describe('long heading lines', () => {
  const LONG = 'A very long product name that cannot fit in a narrow rail';

  function truncatesOnOneLine(element: Element | null): void {
    expect(element).not.toBeNull();
    const style = getComputedStyle(element as Element);
    expect(style.whiteSpace).toBe('nowrap');
    expect(style.textOverflow).toBe('ellipsis');
    expect(style.overflow).toBe('hidden');
  }

  function wraps(element: Element | null, root: Element): void {
    expect(element).not.toBeNull();
    for (
      let node: Element | null = element;
      node != null && node !== root;
      node = node.parentElement
    ) {
      expect(getComputedStyle(node).whiteSpace).not.toBe('nowrap');
    }
  }

  it('keeps each plain-text line on one line with an ellipsis', () => {
    const {container} = render(
      <SideNavHeading
        superheading={`Suite: ${LONG}`}
        heading={LONG}
        subheading={`Account: ${LONG}`}
      />,
    );
    const root = container.querySelector(`.${TARGET}`) as HTMLElement;
    for (const text of [`Suite: ${LONG}`, LONG, `Account: ${LONG}`]) {
      truncatesOnOneLine(within(root).getByText(text));
    }
  });

  it('keeps the lines of a whole-heading link on one line with an ellipsis', () => {
    const {container} = render(
      <SideNavHeading
        superheading={`Suite: ${LONG}`}
        heading={LONG}
        headingHref="#home"
        subheading={`Account: ${LONG}`}
      />,
    );
    const root = container.querySelector(`.${TARGET}`) as HTMLElement;
    for (const text of [`Suite: ${LONG}`, LONG, `Account: ${LONG}`]) {
      truncatesOnOneLine(within(root).getByText(text));
    }
  });

  it('keeps the menu-configuration heading link on one line with an ellipsis, and wraps the lines rendered through Link', () => {
    const {container} = render(
      <SideNavHeading
        superheading={`Suite: ${LONG}`}
        superheadingHref="#suite"
        heading={LONG}
        headingHref="#home"
        subheading={`Account: ${LONG}`}
        subheadingHref="#account"
        menu={menu}
      />,
    );
    const root = container.querySelector(`.${TARGET}`) as HTMLElement;
    const headingLink = within(root).getByText(LONG).closest('a');
    expect(headingLink).toHaveAttribute('href', '#home');
    truncatesOnOneLine(headingLink);
    for (const [text, href] of [
      [`Suite: ${LONG}`, '#suite'],
      [`Account: ${LONG}`, '#account'],
    ]) {
      const link = within(root).getByText(text).closest('a');
      expect(link).toHaveAttribute('href', href);
      wraps(within(root).getByText(text), root);
    }
  });
});
