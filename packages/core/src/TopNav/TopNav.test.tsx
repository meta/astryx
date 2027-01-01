// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TopNav.test.tsx
 * @input Uses vitest, @testing-library/react, TopNav components
 * @output Unit tests for TopNav component suite
 * @position Testing; validates TopNav implementations
 *
 * SYNC: When TopNav components change, update tests to match new behavior
 */

import {createRef, useState} from 'react';
import * as stylex from '@stylexjs/stylex';
import {describe, it, expect, vi} from 'vitest';
import {fireEvent, render, screen, act} from '@testing-library/react';
import {__resetMenuPressForTest} from '../hooks/useMenuPress';
import {expectNativeLinkClicks} from '../hooks/__tests__/menuLinkClicks';
import {NavHeadingMenu, NavHeadingMenuItem} from '../NavMenu';
import userEvent from '@testing-library/user-event';
import {TopNav} from './TopNav';
import {TopNavRenderContext} from './TopNavRenderContext';
import {TopNavHeading} from './TopNavHeading';
import {NavIcon} from '../NavIcon';
import {TopNavItem} from './TopNavItem';
import {TopNavMegaMenuFeaturedCard} from './TopNavMegaMenuFeaturedCard';
import {LinkProvider} from '../Link/LinkProvider';
import {InternationalizationProvider} from '../i18n/InternationalizationProvider';
import koreanCatalog from '../../locales/ko-KR.json';
import {rtlStyles} from '../utils';

function CustomLink({
  children,
  ref,
  ...props
}: React.ComponentPropsWithRef<'a'>) {
  return (
    <a ref={ref} data-custom-link {...props}>
      {children}
    </a>
  );
}

describe('TopNav', () => {
  it('renders with navigation role', () => {
    render(<TopNav label="Main navigation" />);
    expect(screen.getByRole('navigation')).toBeInTheDocument();
  });

  it('renders aria-label from label prop', () => {
    render(<TopNav label="Primary navigation" />);
    expect(screen.getByRole('navigation')).toHaveAttribute(
      'aria-label',
      'Primary navigation',
    );
  });

  it('defaults the landmark label to "Top navigation" when label is omitted', () => {
    render(<TopNav />);
    expect(
      screen.getByRole('navigation', {name: 'Top navigation'}),
    ).toBeInTheDocument();
  });

  it('defaults the landmark label in mobile-bar mode', () => {
    render(
      <TopNavRenderContext value="mobile-bar">
        <TopNav heading={<span>Logo</span>} />
      </TopNavRenderContext>,
    );
    expect(
      screen.getByRole('navigation', {name: 'Top navigation'}),
    ).toBeInTheDocument();
  });

  it('custom label overrides the default in mobile-bar mode', () => {
    render(
      <TopNavRenderContext value="mobile-bar">
        <TopNav label="Utility navigation" />
      </TopNavRenderContext>,
    );
    expect(
      screen.getByRole('navigation', {name: 'Utility navigation'}),
    ).toBeInTheDocument();
  });

  it('keeps a plain-text heading in its own one-line box in mobile-bar mode', () => {
    render(
      <TopNavRenderContext value="mobile-bar">
        <TopNav heading="Northwind Internal Usage Analytics" />
      </TopNavRenderContext>,
    );
    const text = screen.getByText('Northwind Internal Usage Analytics');
    expect(text.tagName).toBe('SPAN');
    expect(text.className).toContain('mobileBarHeadingText');
  });

  it('gives a Latin plain-text mobile-bar heading its own direction, and gives a right-to-left heading its own right-to-left direction', () => {
    render(
      <div dir="rtl">
        <TopNavRenderContext value="mobile-bar">
          <TopNav heading="Northwind Analytics" />
        </TopNavRenderContext>
        <TopNavRenderContext value="mobile-bar">
          <TopNav heading="ניתוח נתונים" />
        </TopNavRenderContext>
      </div>,
    );
    expect(screen.getByText('Northwind Analytics')).toHaveAttribute(
      'dir',
      'ltr',
    );
    expect(screen.getByText('ניתוח נתונים')).toHaveAttribute('dir', 'rtl');
  });

  it('passes an element heading through unwrapped in mobile-bar mode', () => {
    render(
      <TopNavRenderContext value="mobile-bar">
        <TopNav heading={<span data-testid="title-content">Logo</span>} />
      </TopNavRenderContext>,
    );
    expect(screen.getByTestId('title-content')).toBeInTheDocument();
    expect(
      document.querySelector('[class*="mobileBarHeadingText"]'),
    ).toBeNull();
  });

  it('renders heading slot content', () => {
    render(<TopNav heading={<span data-testid="title-content">Logo</span>} />);
    expect(screen.getByTestId('title-content')).toBeInTheDocument();
  });

  it('renders startContent slot', () => {
    render(
      <TopNav
        startContent={<span data-testid="start-content">Nav Items</span>}
      />,
    );
    expect(screen.getByTestId('start-content')).toBeInTheDocument();
  });

  it('renders children as startContent', () => {
    render(
      <TopNav>
        <TopNavItem label="Home" href="/" />
        <TopNavItem label="About" href="/about" />
      </TopNav>,
    );

    expect(screen.getByRole('link', {name: 'Home'})).toBeInTheDocument();
    expect(screen.getByRole('link', {name: 'About'})).toBeInTheDocument();
  });

  it('prefers startContent when both startContent and children are provided', () => {
    render(
      <TopNav startContent={<TopNavItem label="Start" href="/start" />}>
        <TopNavItem label="Child" href="/child" />
      </TopNav>,
    );

    expect(screen.getByRole('link', {name: 'Start'})).toBeInTheDocument();
    expect(screen.queryByRole('link', {name: 'Child'})).not.toBeInTheDocument();
  });

  it('renders endContent slot', () => {
    render(
      <TopNav endContent={<span data-testid="end-content">Actions</span>} />,
    );
    expect(screen.getByTestId('end-content')).toBeInTheDocument();
  });

  it('renders centerContent slot', () => {
    render(
      <TopNav
        centerContent={<span data-testid="center-content">Center</span>}
      />,
    );
    expect(screen.getByTestId('center-content')).toBeInTheDocument();
  });

  it('renders all slots together', () => {
    render(
      <TopNav
        heading={<span data-testid="title">Title</span>}
        startContent={<span data-testid="start">Start</span>}
        centerContent={<span data-testid="center">Center</span>}
        endContent={<span data-testid="end">End</span>}
      />,
    );
    expect(screen.getByTestId('title')).toBeInTheDocument();
    expect(screen.getByTestId('start')).toBeInTheDocument();
    expect(screen.getByTestId('center')).toBeInTheDocument();
    expect(screen.getByTestId('end')).toBeInTheDocument();
  });

  it('renders without centerContent (backward compatible)', () => {
    render(
      <TopNav
        heading={<span data-testid="title">Title</span>}
        startContent={<span data-testid="start">Start</span>}
        endContent={<span data-testid="end">End</span>}
      />,
    );
    expect(screen.getByTestId('title')).toBeInTheDocument();
    expect(screen.getByTestId('start')).toBeInTheDocument();
    expect(screen.getByTestId('end')).toBeInTheDocument();
  });

  it('renders centerContent without endContent', () => {
    render(
      <TopNav
        heading={<span data-testid="title">Title</span>}
        centerContent={<span data-testid="center">Center</span>}
      />,
    );
    expect(screen.getByTestId('title')).toBeInTheDocument();
    expect(screen.getByTestId('center')).toBeInTheDocument();

    const nav = screen.getByRole('navigation');
    // 3 child divs: left section, center section, right section (even without endContent)
    expect(nav.children).toHaveLength(3);
  });

  it('renders centerContent without startContent', () => {
    render(
      <TopNav
        centerContent={<span data-testid="center">Center</span>}
        endContent={<span data-testid="end">End</span>}
      />,
    );
    expect(screen.getByTestId('center')).toBeInTheDocument();
    expect(screen.getByTestId('end')).toBeInTheDocument();

    const nav = screen.getByRole('navigation');
    // 3 child divs: left section, center section, right section
    expect(nav.children).toHaveLength(3);
  });

  it('forwards ref correctly', () => {
    const ref = vi.fn();
    render(<TopNav ref={ref} />);
    expect(ref).toHaveBeenCalledWith(expect.any(HTMLElement));
  });

  it('does not create a stacking context on nav element', () => {
    render(
      <TopNav
        label="Main navigation"
        startContent={<span>Start</span>}
        endContent={<span>End</span>}
      />,
    );
    const nav = screen.getByRole('navigation');
    // Nav itself should NOT have position: relative — the wrapper provides
    // positioning context for the mega menu panel.
    expect(nav).not.toHaveStyle({position: 'relative'});
  });

  it('lets the heading column shrink so a long heading can truncate', () => {
    render(
      <TopNav
        label="Main navigation"
        heading={<span>A very long product name</span>}
        endContent={<span>End</span>}
      />,
    );
    const column = screen.getByText('A very long product name').parentElement!;
    expect(getComputedStyle(column).flexShrink).toBe('1');
  });
});

describe('TopNavHeading', () => {
  it("carries mode=drawer as the phone menu's title, and no mode in the bar", () => {
    const {container, unmount} = render(
      <TopNavRenderContext value="drawer">
        <TopNavHeading heading="Acme" />
      </TopNavRenderContext>,
    );
    expect(
      container
        .querySelector('.astryx-top-nav-heading')
        ?.getAttribute('data-mode'),
    ).toBe('drawer');
    unmount();
    const bar = render(
      <TopNavRenderContext value="mobile-bar">
        <TopNavHeading heading="Acme" />
      </TopNavRenderContext>,
    );
    expect(
      bar.container
        .querySelector('.astryx-top-nav-heading')
        ?.hasAttribute('data-mode'),
    ).toBe(false);
  });

  it('renders heading text', () => {
    render(<TopNavHeading heading="My App" />);
    expect(screen.getByText('My App')).toBeInTheDocument();
  });

  it('renders logo element', () => {
    render(<TopNavHeading logo={<span data-testid="logo">Logo</span>} />);
    expect(screen.getByTestId('logo')).toBeInTheDocument();
  });

  it('renders both logo and heading', () => {
    render(
      <TopNavHeading
        heading="Dashboard"
        logo={<span data-testid="logo">Logo</span>}
      />,
    );
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getByTestId('logo')).toBeInTheDocument();
  });

  // jsdom does not place grid items, so this locks the track that puts
  // headerEndContent at the inline end when the root is wider than its parts.
  it('gives the text track the free space so header end content sits at the inline end', () => {
    const {rerender} = render(
      <TopNavHeading
        logo={<span>Logo</span>}
        heading="Product"
        headerEndContent={<span>End</span>}
      />,
    );
    const withLogo = screen
      .getByText('Product')
      .closest('.astryx-top-nav-heading');
    expect(withLogo).not.toBeNull();
    expect(getComputedStyle(withLogo!).gridTemplateColumns).toBe(
      'auto minmax(0,1fr)',
    );

    rerender(
      <TopNavHeading heading="Product" headerEndContent={<span>End</span>} />,
    );
    const textOnly = screen
      .getByText('Product')
      .closest('.astryx-top-nav-heading');
    expect(getComputedStyle(textOnly!).gridTemplateColumns).toBe(
      'minmax(0,1fr)',
    );
  });

  it('clips each linked line inside its column and leaves the column overflow visible', () => {
    render(
      <TopNavHeading
        superheading="Suite"
        superheadingHref="/suite"
        heading="Product"
        headingHref="/product"
        subheading="Account"
        subheadingHref="/account"
      />,
    );
    for (const name of ['Suite', 'Product', 'Account']) {
      const link = screen.getByRole('link', {name});
      const style = getComputedStyle(link);
      expect(style.overflow).toBe('hidden');
      expect(style.minWidth).toBe('0');
      expect(style.maxWidth).toBe('100%');
    }
    // The column itself is not a clip, so the link's own focus ring can paint.
    const column = screen.getByRole('link', {name: 'Product'}).parentElement;
    expect(getComputedStyle(column!).overflow).toBe('');
  });

  it('counts the chevron row in the text track when the heading has a menu', () => {
    const {rerender} = render(
      <TopNavHeading
        logo={<span>Logo</span>}
        heading="Product"
        menu={<div>Menu</div>}
      />,
    );
    const withLogo = document.querySelector('.astryx-top-nav-heading');
    expect(getComputedStyle(withLogo!).gridTemplateColumns).toBe(
      'auto minmax(calc(var(--spacing-7) + var(--spacing-1)),1fr)',
    );

    rerender(<TopNavHeading heading="Product" menu={<div>Menu</div>} />);
    const textOnly = document.querySelector('.astryx-top-nav-heading');
    expect(getComputedStyle(textOnly!).gridTemplateColumns).toBe(
      'minmax(calc(var(--spacing-7) + var(--spacing-1)),1fr)',
    );
  });

  it('gives a logo-only heading a single track', () => {
    render(
      <TopNavHeading
        logo={<span>Logo</span>}
        headingHref="/home"
        logoLabel="Home"
      />,
    );
    const root = screen.getByRole('link', {name: 'Home'});
    expect(root).toHaveClass('astryx-top-nav-heading');
    expect(getComputedStyle(root).display).toBe('grid');
    expect(getComputedStyle(root).gridTemplateColumns).toBe('');
    expect(root.childElementCount).toBe(1);
  });

  describe('logo link accessible name', () => {
    const logo = <img src="/logo.png" alt="" />;

    // A logo image is decorative; when the logo is wrapped in a link the link
    // itself needs an accessible name, otherwise axe reports link-name.
    it('names the logo link in the independent-links config', () => {
      render(
        <TopNavHeading
          logo={logo}
          superheading="Suite"
          superheadingHref="/suite"
          heading="Product"
          headingHref="/product"
        />,
      );
      // No link should have an empty accessible name.
      for (const link of screen.getAllByRole('link')) {
        expect(link).toHaveAccessibleName();
      }
      // The logo link is named from the heading.
      expect(
        screen.getAllByRole('link', {name: 'Product'}).length,
      ).toBeGreaterThanOrEqual(1);
    });

    it('names the logo link in the menu + hrefs config', () => {
      render(
        <TopNavHeading
          logo={logo}
          superheading="Suite"
          superheadingHref="/suite"
          heading="Product"
          headingHref="/product"
          menu={<a href="#menu">Menu item</a>}
        />,
      );
      for (const link of screen.getAllByRole('link')) {
        expect(link).toHaveAccessibleName();
      }
    });

    it('names a logo-only link via logoLabel', () => {
      render(
        <TopNavHeading logo={logo} headingHref="/home" logoLabel="Home" />,
      );
      expect(screen.getByRole('link', {name: 'Home'})).toHaveAttribute(
        'href',
        '/home',
      );
    });
  });

  it('renders as anchor when headingHref is provided', () => {
    render(<TopNavHeading heading="Home" headingHref="/" />);
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/');
  });

  it('renders as div when no href', () => {
    render(<TopNavHeading heading="Home" />);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('forwards ref correctly', () => {
    const ref = vi.fn();
    render(<TopNavHeading heading="Test" ref={ref} />);
    expect(ref).toHaveBeenCalledWith(expect.any(HTMLElement));
  });

  it("holds a NavHeadingMenu's items in its own named menu, with no menu inside it", async () => {
    __resetMenuPressForTest();
    const user = userEvent.setup();
    render(
      <TopNavHeading
        heading="Acme"
        menu={
          <NavHeadingMenu>
            <NavHeadingMenuItem label="Docs" href="/docs" />
            <NavHeadingMenuItem label="Status" href="/status" />
          </NavHeadingMenu>
        }
      />,
    );
    await user.click(screen.getByRole('button', {name: 'Acme, Open menu'}));
    const menus = screen.getAllByRole('menu', {hidden: true});
    expect(menus).toHaveLength(1);
    expect(menus[0]).toHaveAccessibleName('Acme');
    for (const name of ['Docs', 'Status']) {
      expect(menus[0]).toContainElement(
        screen.getByRole('menuitem', {name, hidden: true}),
      );
    }
  });

  it('includes the visible heading in the menu trigger name without hrefs', () => {
    render(<TopNavHeading heading="Acme" menu={<div>Menu content</div>} />);
    expect(screen.getByRole('button')).toHaveAccessibleName('Acme, Open menu');
  });

  it('includes the heading in the translated menu trigger name with independent links', () => {
    render(
      <InternationalizationProvider
        locale="ko-KR"
        messages={{'ko-KR': koreanCatalog}}>
        <TopNavHeading
          heading="Acme"
          headingHref="/acme"
          menu={<div>Menu content</div>}
        />
      </InternationalizationProvider>,
    );
    expect(screen.getByRole('button')).toHaveAccessibleName('Acme, 메뉴 열기');
    expect(screen.getByRole('link', {name: 'Acme'})).toHaveAttribute(
      'href',
      '/acme',
    );
  });

  it('keeps the translated generic menu trigger name when the optional heading is absent or empty', () => {
    const menu = <div>Menu content</div>;
    const {rerender} = render(
      <InternationalizationProvider
        locale="ko-KR"
        messages={{'ko-KR': koreanCatalog}}>
        <TopNavHeading menu={menu} />
      </InternationalizationProvider>,
    );
    expect(screen.getByRole('button')).toHaveAccessibleName('메뉴 열기');

    rerender(
      <InternationalizationProvider
        locale="ko-KR"
        messages={{'ko-KR': koreanCatalog}}>
        <TopNavHeading heading="" menu={menu} />
      </InternationalizationProvider>,
    );
    expect(screen.getByRole('button')).toHaveAccessibleName('메뉴 열기');
  });

  // ===========================================================================
  // Menu popover semantics — the popup must not be announced as a modal
  // dialog, and role="menu" must be scoped to the actual menu items so the
  // heading button is not an invalid child of the menu.
  // ===========================================================================

  // The popover layer keeps `popover` content display:none in jsdom even
  // when open, hiding it from role queries — so these tests assert the
  // popup's ARIA semantics at the DOM level instead.
  describe('menu popover semantics', () => {
    const menuItems = (
      <>
        <div role="menuitem">Alpha</div>
        <div role="menuitem">Beta</div>
      </>
    );

    it('acts on the product-menu item a press slid across it lifts on, once (family:action-groups FR1, FR2, FR5)', async () => {
      __resetMenuPressForTest();
      const user = userEvent.setup();
      const onFirst = vi.fn();
      const onSecond = vi.fn();
      render(
        <TopNavHeading
          heading="My App"
          menu={
            <>
              <div role="menuitem" tabIndex={-1} onClick={onFirst}>
                Alpha
              </div>
              <div role="menuitem" tabIndex={-1} onClick={onSecond}>
                Beta
              </div>
            </>
          }
        />,
      );
      await user.click(screen.getByRole('button', {name: /Open menu/}));
      const FIRST = 'Alpha';
      const SECOND = 'Beta';
      const item = (name: string) =>
        screen.getByRole('menuitem', {name, hidden: true});
      for (const pointer of [
        {pointerType: 'touch', pointerId: 1},
        {pointerType: 'mouse', pointerId: 2, button: 0},
      ]) {
        onFirst.mockClear();
        onSecond.mockClear();
        fireEvent.pointerDown(item(FIRST), pointer);
        fireEvent.pointerMove(item(SECOND), pointer);
        fireEvent.pointerUp(item(SECOND), pointer);
        expect(onSecond).toHaveBeenCalledTimes(1);
        expect(onFirst).not.toHaveBeenCalled();
      }
    });

    it('leaves a Ctrl-, Cmd-, Shift- or middle click on a link item in its product menu to the browser', async () => {
      __resetMenuPressForTest();
      const user = userEvent.setup();
      render(
        <TopNavHeading
          heading="My App"
          menu={
            <NavHeadingMenu>
              <NavHeadingMenuItem label="Docs" href="/docs" />
              <NavHeadingMenuItem label="Status" href="/status" />
            </NavHeadingMenu>
          }
        />,
      );
      await user.click(screen.getByRole('button', {name: /Open menu/}));
      expectNativeLinkClicks(
        screen.getByRole('menuitem', {name: 'Docs', hidden: true}),
      );
    });

    it.each([
      {links: 'without links', headingHref: undefined},
      {links: 'with a heading link', headingHref: '/home'},
    ])(
      'opens and focuses the first item on ArrowDown from the menu button ($links)',
      ({headingHref}) => {
        render(
          <TopNavHeading
            heading="My App"
            headingHref={headingHref}
            menu={
              <NavHeadingMenu>
                <NavHeadingMenuItem label="One" onClick={() => {}} />
                <NavHeadingMenuItem label="Two" onClick={() => {}} />
              </NavHeadingMenu>
            }
          />,
        );
        const trigger = screen.getByRole('button', {name: /Open menu/});
        trigger.focus();
        fireEvent.keyDown(trigger, {key: 'ArrowDown'});
        expect(trigger).toHaveAttribute('aria-expanded', 'true');
        expect(
          screen.getByRole('menuitem', {name: 'One', hidden: true}),
        ).toHaveFocus();
      },
    );

    it('moves focus one item per arrow key in a NavHeadingMenu (APG menu)', async () => {
      __resetMenuPressForTest();
      const user = userEvent.setup();
      render(
        <TopNavHeading
          heading="My App"
          menu={
            <NavHeadingMenu>
              <NavHeadingMenuItem label="One" onClick={() => {}} />
              <NavHeadingMenuItem label="Two" onClick={() => {}} />
              <NavHeadingMenuItem label="Three" onClick={() => {}} />
            </NavHeadingMenu>
          }
        />,
      );
      await user.click(screen.getByRole('button', {name: /Open menu/}));
      const item = (name: string) =>
        screen.getByRole('menuitem', {name, hidden: true});
      item('One').focus();
      fireEvent.keyDown(item('One'), {key: 'ArrowDown'});
      expect(item('Two')).toHaveFocus();
      fireEvent.keyDown(item('Two'), {key: 'ArrowDown'});
      expect(item('Three')).toHaveFocus();
      fireEvent.keyDown(item('Three'), {key: 'ArrowUp'});
      expect(item('Two')).toHaveFocus();
    });

    it('after a pointer pick, returns focus to the trigger without a keyboard ring (interaction-modality INV1)', async () => {
      __resetMenuPressForTest();
      const user = userEvent.setup();
      render(
        <TopNavHeading
          heading="My App"
          menu={
            <NavHeadingMenu>
              <NavHeadingMenuItem label="Alpha" onClick={() => {}} />
              <NavHeadingMenuItem label="Beta" onClick={() => {}} />
            </NavHeadingMenu>
          }
        />,
      );
      const trigger = screen.getByRole('button', {name: /Open menu/});
      await user.click(trigger);
      const focusSpy = vi.spyOn(trigger, 'focus');
      const alpha = screen.getByRole('menuitem', {name: 'Alpha', hidden: true});
      const mouse = {pointerType: 'mouse', pointerId: 4, button: 0};
      alpha.focus();
      fireEvent.pointerDown(alpha, mouse);
      fireEvent.pointerUp(alpha, mouse);
      expect(focusSpy).toHaveBeenCalledWith(
        expect.objectContaining({focusVisible: false}),
      );
    });

    it('does not wrap the heading menu popup in a modal dialog', async () => {
      const user = userEvent.setup();
      render(<TopNavHeading heading="My App" menu={menuItems} />);
      await user.click(screen.getByRole('button', {name: /Open menu/}));
      expect(document.querySelector('[role="dialog"]')).toBeNull();
      expect(document.querySelector('[aria-modal="true"]')).toBeNull();
    });

    it('scopes role="menu" to only menuitem children with an accessible name', async () => {
      const user = userEvent.setup();
      render(<TopNavHeading heading="My App" menu={menuItems} />);
      await user.click(screen.getByRole('button', {name: /Open menu/}));
      const menu = document.querySelector('[role="menu"]');
      expect(menu).not.toBeNull();
      expect(menu).toHaveAttribute('aria-label', 'My App');
      const children = Array.from(menu!.children);
      expect(children.length).toBeGreaterThan(0);
      for (const child of children) {
        expect(child).toHaveAttribute('role', 'menuitem');
      }
    });

    it('keeps the popup heading button outside the menu and closes on click', async () => {
      const user = userEvent.setup();
      render(<TopNavHeading heading="My App" menu={menuItems} />);
      const trigger = screen.getByRole('button', {name: /Open menu/});
      await user.click(trigger);
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
      const menu = document.querySelector('[role="menu"]');
      expect(menu).not.toBeNull();
      // The heading replica button in the popup is a sibling of the menu,
      // not an invalid menu child.
      const headingButton = Array.from(
        document.querySelectorAll('button'),
      ).find(b => b !== trigger && b.textContent?.includes('My App'));
      expect(headingButton).toBeDefined();
      expect(menu!.contains(headingButton!)).toBe(false);
      // Clicking it still closes the popup.
      fireEvent.click(headingButton!);
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
    });

    it('applies the same semantics in mixed mode (menu + hrefs)', async () => {
      const user = userEvent.setup();
      render(
        <TopNavHeading
          heading="Product"
          headingHref="/product"
          menu={menuItems}
        />,
      );
      await user.click(screen.getByRole('button', {name: /Open menu/}));
      expect(document.querySelector('[role="dialog"]')).toBeNull();
      const menu = document.querySelector('[role="menu"]');
      expect(menu).not.toBeNull();
      expect(menu).toHaveAttribute('aria-label', 'Product');
      for (const child of Array.from(menu!.children)) {
        expect(child).toHaveAttribute('role', 'menuitem');
      }
    });
  });
});

describe('NavIcon', () => {
  it('renders icon content', () => {
    render(<NavIcon icon={<span data-testid="icon">Icon</span>} />);
    expect(screen.getByTestId('icon')).toBeInTheDocument();
  });

  it('forwards ref correctly', () => {
    const ref = vi.fn();
    render(<NavIcon icon={<span>Icon</span>} ref={ref} />);
    expect(ref).toHaveBeenCalledWith(expect.any(HTMLSpanElement));
  });
});

describe('TopNavItem', () => {
  it('renders label as visible text', () => {
    render(<TopNavItem label="Home" />);
    expect(screen.getByText('Home')).toBeInTheDocument();
  });

  it('renders as anchor element', () => {
    render(<TopNavItem label="Home" href="/" />);
    const link = screen.getByRole('link', {name: 'Home'});
    expect(link).toHaveAttribute('href', '/');
  });

  it('preserves the custom link-renderer path for an explicit empty href', () => {
    render(
      <TopNavItem
        label="Current page"
        href=""
        onClick={vi.fn()}
        as={CustomLink}
      />,
    );
    expect(screen.getByText('Current page')).toHaveAttribute(
      'data-custom-link',
    );
  });

  it('makes an onClick-only bar item a keyboard button without changing its anchor host', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const onSubmit = vi.fn(event => {
      event.preventDefault();
    });
    render(
      <form onSubmit={onSubmit}>
        <TopNavItem label="Feedback" onClick={onClick} />
      </form>,
    );
    const action = screen.getByRole('button', {name: 'Feedback'});
    expect(action.tagName).toBe('A');
    expect(action).toHaveAttribute('role', 'button');
    await user.tab();
    expect(action).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledTimes(1);
    await user.keyboard(' ');
    expect(onClick).toHaveBeenCalledTimes(2);
    await user.click(action);
    expect(onClick).toHaveBeenCalledTimes(3);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('makes an onClick-only drawer item keyboard operable', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <TopNavRenderContext value="drawer">
        <TopNavItem label="Feedback" onClick={onClick} />
      </TopNavRenderContext>,
    );
    const action = screen.getByRole('button', {name: 'Feedback'});
    expect(action.tagName).toBe('A');
    expect(action).toHaveAttribute('role', 'button');
    await user.tab();
    expect(action).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledTimes(1);
    await user.keyboard(' ');
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('keeps bar action defaults when optional DOM props are undefined', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <TopNavItem
        label="Feedback"
        onClick={onClick}
        role={undefined}
        tabIndex={undefined}
      />,
    );
    const action = screen.getByRole('button', {name: 'Feedback'});
    await user.tab();
    expect(action).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('keeps drawer action defaults when optional DOM props are undefined', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <TopNavRenderContext value="drawer">
        <TopNavItem
          label="Feedback"
          onClick={onClick}
          role={undefined}
          tabIndex={undefined}
        />
      </TopNavRenderContext>,
    );
    const action = screen.getByRole('button', {name: 'Feedback'});
    await user.tab();
    expect(action).toHaveFocus();
    await user.keyboard(' ');
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('forwards action refs and DOM props through the existing custom link renderer', () => {
    const ref = createRef<HTMLAnchorElement>();
    const onMouseEnter = vi.fn();
    const customLink = vi.fn(CustomLink);
    render(
      <LinkProvider component={customLink}>
        <TopNavItem
          label="Feedback"
          onClick={vi.fn()}
          as={customLink}
          ref={ref}
          id="feedback"
          tabIndex={-1}
          data-source="navigation"
          className="consumer-action"
          style={{marginInlineStart: 4}}
          onMouseEnter={onMouseEnter}
        />
      </LinkProvider>,
    );
    const action = screen.getByRole('button', {name: 'Feedback'});
    expect(ref.current).toBe(action);
    expect(action).toHaveAttribute('id', 'feedback');
    expect(action).toHaveAttribute('tabindex', '-1');
    expect(action).toHaveAttribute('data-source', 'navigation');
    expect(action).toHaveClass('consumer-action');
    expect(action.style.marginInlineStart).toBe('4px');
    fireEvent.mouseEnter(action);
    expect(onMouseEnter).toHaveBeenCalledOnce();
    expect(action).toHaveAttribute('data-custom-link');
    expect(customLink).toHaveBeenCalled();
  });

  it('activates an action on Enter down and Space release, without repeated Space activation', () => {
    const onClick = vi.fn();
    render(<TopNavItem label="Feedback" onClick={onClick} />);
    const action = screen.getByRole('button', {name: 'Feedback'});
    expect(fireEvent.keyDown(action, {key: 'Enter'})).toBe(false);
    expect(onClick).toHaveBeenCalledTimes(1);
    fireEvent.keyUp(action, {key: 'Enter'});
    expect(fireEvent.keyDown(action, {key: ' '})).toBe(false);
    expect(fireEvent.keyDown(action, {key: ' ', repeat: true})).toBe(false);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(fireEvent.keyUp(action, {key: ' '})).toBe(false);
    expect(onClick).toHaveBeenCalledTimes(2);
    fireEvent.keyUp(action, {key: ' '});
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('activates an action once for a held Enter', () => {
    const onClick = vi.fn();
    render(<TopNavItem label="Feedback" onClick={onClick} />);
    const action = screen.getByRole('button', {name: 'Feedback'});
    fireEvent.keyDown(action, {key: 'Enter'});
    // fireEvent returns false when the default action was prevented.
    expect(fireEvent.keyDown(action, {key: 'Enter', repeat: true})).toBe(false);
    expect(onClick).toHaveBeenCalledTimes(1);
    fireEvent.keyUp(action, {key: 'Enter'});
    fireEvent.keyDown(action, {key: 'Enter'});
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('lets a caller keydown handler cancel Enter and Space activation', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const onKeyDown = vi.fn(event => {
      event.preventDefault();
    });
    render(
      <TopNavItem label="Feedback" onClick={onClick} onKeyDown={onKeyDown} />,
    );
    await user.tab();
    await user.keyboard('{Enter} ');
    expect(onKeyDown).toHaveBeenCalledTimes(2);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('lets a caller keyup handler cancel Space activation', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const onKeyUp = vi.fn(event => {
      event.preventDefault();
    });
    render(<TopNavItem label="Feedback" onClick={onClick} onKeyUp={onKeyUp} />);
    await user.tab();
    await user.keyboard(' ');
    expect(
      onKeyUp.mock.calls.filter(([event]) => event.key === ' '),
    ).toHaveLength(1);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('cancels a pending Space action when focus leaves and forwards blur', () => {
    const onClick = vi.fn();
    const onBlur = vi.fn();
    render(<TopNavItem label="Feedback" onClick={onClick} onBlur={onBlur} />);
    const action = screen.getByRole('button', {name: 'Feedback'});
    fireEvent.keyDown(action, {key: ' '});
    fireEvent.blur(action);
    fireEvent.keyUp(action, {key: ' '});
    expect(onBlur).toHaveBeenCalledOnce();
    expect(onClick).not.toHaveBeenCalled();
  });

  it('does not carry a pending Space action to a replacement custom-link node', () => {
    function ReplacingLink(props: React.ComponentPropsWithRef<'a'>) {
      const [version, setVersion] = useState(0);
      return (
        <a
          key={version}
          {...props}
          onDoubleClick={() => setVersion(value => value + 1)}
        />
      );
    }
    const onClick = vi.fn();
    render(
      <TopNavItem label="Feedback" onClick={onClick} as={ReplacingLink} />,
    );
    const previous = screen.getByRole('button', {name: 'Feedback'});
    fireEvent.keyDown(previous, {key: ' '});
    fireEvent.doubleClick(previous);
    const current = screen.getByRole('button', {name: 'Feedback'});
    expect(current).not.toBe(previous);
    expect(previous).not.toBeInTheDocument();
    fireEvent.keyUp(current, {key: ' '});
    expect(onClick).not.toHaveBeenCalled();
    fireEvent.keyDown(current, {key: ' '});
    fireEvent.keyUp(current, {key: ' '});
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('keeps the custom action host focused and inert when disabled', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const {rerender} = render(
      <TopNavItem label="Feedback" onClick={onClick} as={CustomLink} />,
    );
    const action = screen.getByRole('button', {name: 'Feedback'});
    await user.tab();
    rerender(
      <TopNavItem
        label="Feedback"
        onClick={onClick}
        as={CustomLink}
        isDisabled
      />,
    );
    expect(screen.getByRole('button', {name: 'Feedback'})).toBe(action);
    expect(action).toHaveAttribute('data-custom-link');
    expect(action).toHaveFocus();
    await user.keyboard('{Enter} ');
    expect(fireEvent.click(action)).toBe(false);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('preserves inferred anchor-specific click targets and callback refs', () => {
    const onClick = vi.fn();
    const onRef = vi.fn();
    render(
      <TopNavItem
        label="Feedback"
        href="/feedback"
        onClick={event => {
          event.preventDefault();
          onClick(event.currentTarget.href);
        }}
        ref={node => {
          if (node) {
            onRef(node.href);
          }
        }}
      />,
    );
    fireEvent.click(screen.getByRole('link', {name: 'Feedback'}));
    expect(onClick).toHaveBeenCalledOnce();
    expect(onClick).toHaveBeenCalledWith(expect.stringMatching(/\/feedback$/));
    expect(onRef).toHaveBeenCalledWith(expect.stringMatching(/\/feedback$/));
  });

  it('keeps a focused action mounted and inert when disabled', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const onKeyDown = vi.fn();
    const {rerender} = render(
      <TopNavItem label="Feedback" onClick={onClick} onKeyDown={onKeyDown} />,
    );
    const action = screen.getByRole('button', {name: 'Feedback'});
    await user.tab();
    expect(action).toHaveFocus();
    rerender(
      <TopNavItem
        label="Feedback"
        onClick={onClick}
        onKeyDown={onKeyDown}
        isDisabled
      />,
    );
    expect(screen.getByRole('button', {name: 'Feedback'})).toBe(action);
    expect(action).toHaveFocus();
    expect(action).toHaveAttribute('aria-disabled', 'true');
    expect(action).not.toHaveAttribute('disabled');
    await user.keyboard('{Enter} ');
    expect(fireEvent.click(action)).toBe(false);
    expect(onClick).not.toHaveBeenCalled();
    // A disabled item runs no caller handler except onFocus and onBlur.
    await user.keyboard('{Escape}');
    expect(onKeyDown).not.toHaveBeenCalled();
  });

  it('keeps an initially disabled drawer action in its tab order without activating', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <TopNavRenderContext value="drawer">
        <TopNavItem label="Feedback" onClick={onClick} isDisabled />
      </TopNavRenderContext>,
    );
    const action = screen.getByRole('button', {name: 'Feedback'});
    await user.tab();
    expect(action).toHaveFocus();
    expect(action).toHaveAttribute('aria-disabled', 'true');
    expect(action).not.toHaveAttribute('disabled');
    await user.keyboard('{Enter} ');
    expect(fireEvent.click(action)).toBe(false);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('renders children instead of label when provided', () => {
    render(<TopNavItem label="Accessible name">Custom content</TopNavItem>);
    expect(screen.getByText('Custom content')).toBeInTheDocument();
  });

  it('applies aria-current when isSelected', () => {
    render(<TopNavItem label="Home" href="#" isSelected />);
    expect(screen.getByRole('link')).toHaveAttribute('aria-current', 'page');
  });

  it('does not have aria-current when not selected', () => {
    render(<TopNavItem label="Home" href="#" />);
    expect(screen.getByRole('link')).not.toHaveAttribute('aria-current');
  });

  it('applies aria-disabled when isDisabled', () => {
    render(<TopNavItem label="Home" href="#" isDisabled />);
    expect(screen.getByText('Home').closest('a')).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('keeps its tab stop and link role when disabled (spec:AST-085 FR1, FR5)', async () => {
    const user = userEvent.setup();
    render(<TopNavItem label="Home" href="#" isDisabled />);
    const item = screen.getByRole('link', {name: 'Home'});
    expect(item).toHaveAttribute('aria-disabled', 'true');
    expect(item).toHaveAttribute('tabIndex', '0');
    await user.tab();
    expect(item).toHaveFocus();
  });

  describe('disabled items do not navigate', () => {
    it('drops href/target and suppresses clicks when disabled (default mode)', () => {
      const handleClick = vi.fn();
      render(
        <TopNavItem
          label="Home"
          href="/home"
          target="_blank"
          onClick={handleClick}
          isDisabled
        />,
      );
      // The href-less anchor keeps the link role and its tab stop, so it is
      // found and announced as disabled, with no live destination.
      const item = screen.getByRole('link', {name: 'Home'});
      expect(item).not.toHaveAttribute('href');
      expect(item).not.toHaveAttribute('target');
      expect(item).toHaveAttribute('aria-disabled', 'true');
      expect(item).toHaveAttribute('tabIndex', '0');

      // fireEvent bypasses pointer-events: none, simulating programmatic/AT
      // activation. It returns false when preventDefault was called, i.e.
      // any default navigation behavior is cancelled.
      const notCancelled = fireEvent.click(item);
      expect(notCancelled).toBe(false);
      expect(handleClick).not.toHaveBeenCalled();
    });

    it('drops href/target and suppresses clicks when disabled (drawer mode)', () => {
      const handleClick = vi.fn();
      render(
        <TopNavRenderContext value="drawer">
          <TopNavItem
            label="Home"
            href="/home"
            target="_blank"
            onClick={handleClick}
            isDisabled
          />
        </TopNavRenderContext>,
      );
      const item = screen.getByRole('link', {name: 'Home'});
      expect(item).not.toHaveAttribute('href');
      expect(item).not.toHaveAttribute('target');
      expect(item).toHaveAttribute('aria-disabled', 'true');
      expect(item).toHaveAttribute('tabIndex', '0');

      // fireEvent bypasses pointer-events: none, simulating programmatic/AT
      // activation. It returns false when preventDefault was called.
      const notCancelled = fireEvent.click(item);
      expect(notCancelled).toBe(false);
      expect(handleClick).not.toHaveBeenCalled();
    });

    it.each([
      ['default', undefined],
      ['drawer', 'drawer' as const],
    ])(
      'stays inert from the keyboard once focused (%s mode)',
      async (_name, mode) => {
        const user = userEvent.setup();
        const handleClick = vi.fn();
        const handleKeyDown = vi.fn();
        const item = (
          <TopNavItem
            label="Home"
            href="/home"
            onClick={handleClick}
            onKeyDown={handleKeyDown}
            isDisabled
          />
        );
        render(
          mode ? (
            <TopNavRenderContext value={mode}>{item}</TopNavRenderContext>
          ) : (
            item
          ),
        );
        await user.tab();
        expect(screen.getByRole('link', {name: 'Home'})).toHaveFocus();
        await user.keyboard('{Enter}');
        await user.keyboard(' ');
        expect(handleClick).not.toHaveBeenCalled();
        expect(handleKeyDown).not.toHaveBeenCalled();
      },
    );

    it.each([
      ['default', null],
      ['drawer', 'drawer' as const],
    ])(
      'does not run a disabled item’s caller handlers (%s mode)',
      (_name, mode) => {
        const onPointerDown = vi.fn();
        const onMouseDown = vi.fn();
        const onKeyDown = vi.fn();
        const item = (
          <TopNavItem
            label="Home"
            href="/home"
            isDisabled
            onPointerDown={onPointerDown}
            onMouseDown={onMouseDown}
            onKeyDown={onKeyDown}
          />
        );
        render(
          mode ? (
            <TopNavRenderContext value={mode}>{item}</TopNavRenderContext>
          ) : (
            item
          ),
        );
        const anchor = screen.getByText('Home').closest('a') as HTMLElement;
        fireEvent.pointerDown(anchor);
        fireEvent.mouseDown(anchor);
        fireEvent.keyDown(anchor, {key: 'x'});
        expect(onPointerDown).not.toHaveBeenCalled();
        expect(onMouseDown).not.toHaveBeenCalled();
        expect(onKeyDown).not.toHaveBeenCalled();
      },
    );

    it('still runs an enabled item’s caller handlers', () => {
      const onPointerDown = vi.fn();
      const onKeyDown = vi.fn();
      render(
        <TopNavItem
          label="Home"
          href="/home"
          onPointerDown={onPointerDown}
          onKeyDown={onKeyDown}
        />,
      );
      const anchor = screen.getByText('Home').closest('a') as HTMLElement;
      fireEvent.pointerDown(anchor);
      fireEvent.keyDown(anchor, {key: 'x'});
      expect(onPointerDown).toHaveBeenCalledTimes(1);
      expect(onKeyDown).toHaveBeenCalledTimes(1);
    });

    it('keeps href and click behavior for enabled items (default mode)', async () => {
      const user = userEvent.setup();
      const handleClick = vi.fn();
      render(<TopNavItem label="Home" href="#" onClick={handleClick} />);
      const link = screen.getByRole('link', {name: 'Home'});
      expect(link).toHaveAttribute('href', '#');
      expect(link).not.toHaveAttribute('aria-disabled');

      await user.click(link);
      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it('keeps href and click behavior for enabled items (drawer mode)', async () => {
      const user = userEvent.setup();
      const handleClick = vi.fn();
      render(
        <TopNavRenderContext value="drawer">
          <TopNavItem label="Home" href="#" onClick={handleClick} />
        </TopNavRenderContext>,
      );
      const link = screen.getByRole('link', {name: 'Home'});
      expect(link).toHaveAttribute('href', '#');
      expect(link).not.toHaveAttribute('aria-disabled');

      await user.click(link);
      expect(handleClick).toHaveBeenCalledTimes(1);
    });
  });

  it('renders icon with label', () => {
    render(
      <TopNavItem
        label="Settings"
        icon={<span data-testid="icon">Icon</span>}
      />,
    );
    expect(screen.getByTestId('icon')).toBeInTheDocument();
    expect(screen.getByText('Settings')).toBeInTheDocument();
  });

  it('hides label and sets aria-label when isIconOnly', () => {
    render(
      <TopNavItem
        label="Settings"
        href="#"
        icon={<span data-testid="icon">⚙️</span>}
        isIconOnly
      />,
    );
    expect(screen.getByTestId('icon')).toBeInTheDocument();
    expect(screen.queryByText('Settings')).not.toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('aria-label', 'Settings');
  });

  it('handles click events', async () => {
    const user = userEvent.setup();
    const handleClick = vi.fn();
    render(<TopNavItem label="Click me" href="#" onClick={handleClick} />);

    await user.click(screen.getByRole('link'));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('forwards ref correctly', () => {
    const ref = vi.fn();
    render(<TopNavItem label="Test" ref={ref} />);
    expect(ref).toHaveBeenCalledWith(expect.any(HTMLAnchorElement));
  });

  it('renders custom component when as is provided', () => {
    render(<TopNavItem label="Home" href="/" as={CustomLink} />);
    const link = screen.getByRole('link', {name: 'Home'});
    expect(link).toHaveAttribute('data-custom-link');
    expect(link).toHaveAttribute('href', '/');
  });

  it('renders custom component from LinkProvider', () => {
    render(
      <LinkProvider component={CustomLink}>
        <TopNavItem label="Home" href="/" />
      </LinkProvider>,
    );
    const link = screen.getByRole('link', {name: 'Home'});
    expect(link).toHaveAttribute('data-custom-link');
  });

  it('as prop overrides LinkProvider', () => {
    function AnotherLink({
      children,
      ref,
      ...props
    }: React.ComponentPropsWithRef<'a'>) {
      return (
        <a ref={ref} data-another-link {...props}>
          {children}
        </a>
      );
    }
    render(
      <LinkProvider component={AnotherLink}>
        <TopNavItem label="Home" href="/" as={CustomLink} />
      </LinkProvider>,
    );
    const link = screen.getByRole('link', {name: 'Home'});
    expect(link).toHaveAttribute('data-custom-link');
    expect(link).not.toHaveAttribute('data-another-link');
  });

  describe('TopNavMegaMenuFeaturedCard rest forwarding', () => {
    it('forwards data-testid, id, and aria-* to the root element', () => {
      render(
        <TopNavMegaMenuFeaturedCard
          title="What's new"
          description="Details"
          data-testid="featured-card"
          id="card-1"
          aria-label="Featured"
        />,
      );
      const card = screen.getByTestId('featured-card');
      expect(card).toHaveAttribute('id', 'card-1');
      expect(card).toHaveAttribute('aria-label', 'Featured');
    });
  });

  describe('TopNavMegaMenuFeaturedCard image alt handling', () => {
    it('marks the image as explicitly decorative when imageAlt is omitted', () => {
      render(
        <TopNavMegaMenuFeaturedCard
          title="What's new"
          image="/promo.jpg"
          data-testid="featured-card"
        />,
      );
      const img = screen.getByTestId('featured-card').querySelector('img');
      expect(img).toHaveAttribute('alt', '');
      expect(img).toHaveAttribute('role', 'presentation');
      expect(img).toHaveAttribute('aria-hidden', 'true');
      // The image must not be exposed to assistive technology as a nameless img.
      expect(screen.queryByRole('img')).toBeNull();
    });

    it('exposes the image with normal img semantics when imageAlt is provided', () => {
      render(
        <TopNavMegaMenuFeaturedCard
          title="What's new"
          image="/promo.jpg"
          imageAlt="Team collaboration"
        />,
      );
      const img = screen.getByRole('img', {name: 'Team collaboration'});
      expect(img).not.toHaveAttribute('role');
      expect(img).not.toHaveAttribute('aria-hidden');
    });

    it('keeps title and link semantics unchanged with a decorative image', () => {
      render(
        <TopNavMegaMenuFeaturedCard
          title="What's new"
          image="/promo.jpg"
          linkLabel="Read the announcement"
          linkHref="/blog/v4"
        />,
      );
      expect(screen.getByText("What's new")).toBeInTheDocument();
      const link = screen.getByRole('link', {name: /Read the announcement/});
      expect(link).toHaveAttribute('href', '/blog/v4');
    });

    // design:bidirectionality DR4: the arrow points toward the inline end, so
    // it mirrors in RTL. jsdom does not apply compiled StyleX CSS, so this pins
    // the structure the mirror relies on: the arrow sits in its own element
    // carrying the shared rtlStyles.mirror, and the link name is unchanged.
    it('wraps the link arrow in the shared RTL mirror', () => {
      const {className: mirrorClassName} = stylex.props(rtlStyles.mirror);
      const mirrorClasses = mirrorClassName?.split(' ') ?? [];
      expect(mirrorClasses.length).toBeGreaterThan(0);
      render(
        <div dir="rtl">
          <TopNavMegaMenuFeaturedCard
            title="What's new"
            linkLabel="Read the announcement"
            linkHref="/blog/v4"
          />
        </div>,
      );
      const link = screen.getByRole('link', {
        name: 'Read the announcement →',
      });
      const arrow = Array.from(link.querySelectorAll('span')).find(
        span => span.textContent === '→',
      );
      expect(arrow).toBeDefined();
      for (const className of mirrorClasses) {
        expect(arrow).toHaveClass(className);
      }
    });
  });
});

describe('TopNavHeading hover/click guard', () => {
  // tabIndex={-1} matches real menu items; a bare role=menuitem div is not
  // focusable.
  const menuItems = (
    <>
      <div role="menuitem" tabIndex={-1}>
        Alpha
      </div>
      <div role="menuitem" tabIndex={-1}>
        Beta
      </div>
    </>
  );

  it('keeps the menu open when a hover-open is immediately clicked', async () => {
    vi.useFakeTimers({shouldAdvanceTime: true});
    const user = userEvent.setup({advanceTimers: vi.advanceTimersByTime});
    render(<TopNavHeading heading="My App" menu={menuItems} />);
    const trigger = screen.getByRole('button', {name: /Open menu/});

    await user.hover(trigger);
    act(() => {
      vi.advanceTimersByTime(50);
    });
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    vi.useRealTimers();
  });

  it('closes on a click that lands well after the hover-open', async () => {
    vi.useFakeTimers({shouldAdvanceTime: true});
    const user = userEvent.setup({advanceTimers: vi.advanceTimersByTime});
    render(<TopNavHeading heading="My App" menu={menuItems} />);
    const trigger = screen.getByRole('button', {name: /Open menu/});

    await user.hover(trigger);
    act(() => {
      vi.advanceTimersByTime(50);
    });
    act(() => {
      vi.advanceTimersByTime(1200);
    });

    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    vi.useRealTimers();
  });

  it('leaves focus on the trigger for a hover-open, and moves it in on click', async () => {
    vi.useFakeTimers({shouldAdvanceTime: true});
    const user = userEvent.setup({advanceTimers: vi.advanceTimersByTime});
    render(<TopNavHeading heading="My App" menu={menuItems} />);
    const trigger = screen.getByRole('button', {name: /Open menu/});

    await user.hover(trigger);
    act(() => {
      vi.advanceTimersByTime(50);
    });
    const firstItem = screen.getAllByRole('menuitem', {hidden: true})[0];
    expect(firstItem).not.toHaveFocus();

    await user.click(trigger);
    expect(firstItem).toHaveFocus();

    vi.useRealTimers();
  });

  it('keeps a hover-opened menu open when a click lands on its panel heading within the click guard', async () => {
    __resetMenuPressForTest();
    vi.useFakeTimers({shouldAdvanceTime: true});
    try {
      const user = userEvent.setup({advanceTimers: vi.advanceTimersByTime});
      render(<TopNavHeading heading="My App" menu={menuItems} />);
      const trigger = screen.getByRole('button', {name: /Open menu/});

      await user.hover(trigger);
      act(() => {
        vi.advanceTimersByTime(200);
      });
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
      // The panel overlaps the block, so the click that confirms a
      // hover-open lands on the panel's heading button.
      const panelHeading = screen.getByRole('menu', {hidden: true})
        .previousElementSibling as HTMLElement;
      await user.click(panelHeading);
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getAllByRole('menuitem', {hidden: true})[0]).toHaveFocus();
      // A later click on it closes the menu, as before.
      act(() => {
        vi.advanceTimersByTime(600);
      });
      await user.click(panelHeading);
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
    } finally {
      vi.useRealTimers();
    }
  });

  it('returns focus to the trigger on Escape', async () => {
    const user = userEvent.setup();
    render(<TopNavHeading heading="My App" menu={menuItems} />);
    const trigger = screen.getByRole('button', {name: /Open menu/});

    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    await user.keyboard('{Escape}');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveFocus();
  });
});
