// Copyright (c) Meta Platforms, Inc. and affiliates.

import {afterEach, describe, it, expect, onTestFinished, vi} from 'vitest';
import type {ReactNode} from 'react';
import userEvent from '@testing-library/user-event';
import {fireEvent, render, screen} from '@testing-library/react';
import * as stylex from '@stylexjs/stylex';
import {colorVars} from '../theme/tokens.stylex';
import {StatusDot, type StatusDotVariant} from './StatusDot';
import {Button} from '../Button/Button';
import {Item} from '../Item/Item';
import {Link} from '../Link/Link';
import {Collapsible} from '../Collapsible/Collapsible';
import {TabList} from '../TabList/TabList';
import {Tab} from '../TabList/Tab';
import {TabMenu} from '../TabList/TabMenu';
import {TreeList} from '../TreeList/TreeList';
import {Breadcrumbs} from '../Breadcrumbs/Breadcrumbs';
import {BreadcrumbItem} from '../Breadcrumbs/BreadcrumbItem';
import {Token} from '../Token/Token';
import {SideNavItem} from '../SideNav/SideNavItem';
import {SideNavHeading} from '../SideNav/SideNavHeading';
import {NavHeadingMenu} from '../NavMenu/NavHeadingMenu';
import {NavHeadingMenuItem} from '../NavMenu/NavHeadingMenuItem';
import {CommandPaletteItem} from '../CommandPalette/CommandPaletteItem';
import {Selector} from '../Selector/Selector';
import {MultiSelector} from '../MultiSelector/MultiSelector';
import {BaseTypeahead} from '../Typeahead/BaseTypeahead';
import {TopNavItem} from '../TopNav/TopNavItem';
import {TopNavMegaMenuItem} from '../TopNav/TopNavMegaMenuItem';
import {SegmentedControl} from '../SegmentedControl/SegmentedControl';
import {SegmentedControlItem} from '../SegmentedControl/SegmentedControlItem';
import {Popover} from '../Popover/Popover';
import {Avatar} from '../Avatar/Avatar';
import {Markdown} from '../Markdown/Markdown';
import {AvatarGroupOverflow} from '../AvatarGroup/AvatarGroupOverflow';
import {ComplexSelector} from '../ComplexSelector/ComplexSelector';
import {TopNavHeading} from '../TopNav/TopNavHeading';
import {TopNavMenu} from '../TopNav/TopNavMenu';
import {TopNavRenderContext} from '../TopNav/TopNavRenderContext';
import {Stepper} from '../Stepper/Stepper';
import {Step} from '../Stepper/Step';
import {Dialog} from '../Dialog/Dialog';
import {createSwipe} from '../Swipe/createSwipe';
import {Citation} from '../Citation/Citation';
import {ChatToolCalls} from '../Chat/ChatToolCalls';
import {Banner} from '../Banner/Banner';
import {EmptyState} from '../EmptyState/EmptyState';
import {ChatComposerInput} from '../Chat/ChatComposerInput';
import {createStaticSource} from '../Typeahead/createStaticSource';
import {getForcedColorsRules} from '../__tests__/forcedColors';
import {declaredValue} from '../__tests__/stylexDeclarations';
import {rulesDeclaredFor} from '../__tests__/pressState';
import {
  getTooltipDescriptions,
  tooltipTextOnHover,
} from '../__tests__/tooltipDescription';

const callerStyles = stylex.create({
  caller: {
    width: '12px',
    backgroundColor: 'transparent',
  },
});

/** Renders a StatusDot and returns its root element. */
function renderDot(props: React.ComponentProps<typeof StatusDot>) {
  render(<StatusDot {...props} />);
  return screen.getByRole('img', {name: props.label});
}

describe('StatusDot', () => {
  it('renders with role="img" and aria-label', () => {
    render(<StatusDot variant="success" label="Online" />);
    const dot = screen.getByRole('img', {name: 'Online'});
    expect(dot).toBeInTheDocument();
  });

  it('renders as a span element', () => {
    render(<StatusDot variant="success" label="Online" />);
    const dot = screen.getByRole('img', {name: 'Online'});
    expect(dot.tagName).toBe('SPAN');
  });

  it('renders with all variant types', () => {
    const variants = [
      'success',
      'warning',
      'error',
      'accent',
      'neutral',
    ] as const;

    for (const variant of variants) {
      const {unmount} = render(<StatusDot variant={variant} label={variant} />);
      expect(screen.getByRole('img', {name: variant})).toBeInTheDocument();
      unmount();
    }
  });

  it('renders at fixed 8px size', () => {
    render(<StatusDot variant="success" label="Online" />);
    const dot = screen.getByRole('img', {name: 'Online'});
    expect(dot).toBeInTheDocument();
  });

  it('forwards ref', () => {
    const ref = {current: null as HTMLSpanElement | null};
    render(<StatusDot ref={ref} variant="success" label="Online" />);
    expect(ref.current).toBeInstanceOf(HTMLSpanElement);
  });

  it('supports data-testid', () => {
    render(
      <StatusDot variant="success" label="Online" data-testid="status-dot" />,
    );
    expect(screen.getByTestId('status-dot')).toBeInTheDocument();
  });

  it('is not focusable', () => {
    render(<StatusDot variant="success" label="Online" />);
    const dot = screen.getByRole('img', {name: 'Online'});
    expect(dot.getAttribute('tabindex')).toBeNull();
  });

  it('renders with isPulsing', () => {
    render(<StatusDot variant="success" label="Live" isPulsing />);
    const dot = screen.getByRole('img', {name: 'Live'});
    expect(dot).toBeInTheDocument();
  });

  it('renders without isPulsing by default', () => {
    render(<StatusDot variant="success" label="Online" />);
    const dot = screen.getByRole('img', {name: 'Online'});
    expect(dot).toBeInTheDocument();
  });

  it('renders with tooltip', () => {
    render(<StatusDot variant="success" label="Online" tooltip="Online" />);
    const dot = screen.getByRole('img', {name: 'Online'});
    expect(dot).toBeInTheDocument();
  });

  it('renders every variant as a plain childless dot by default (design review #4373)', () => {
    // The dot is deliberately a colour-only signal by default — no built-in
    // per-variant glyph. Making the status accessible in context (label,
    // icon, or an accessible alternative) is the builder's responsibility;
    // see the usage guidance.
    const variants = [
      'success',
      'warning',
      'error',
      'accent',
      'neutral',
    ] as const;
    for (const variant of variants) {
      const dot = renderDot({variant, label: `plain-${variant}`});
      expect(dot.childElementCount, variant).toBe(0);
    }
  });

  describe('custom icon (parity with AvatarStatusDot)', () => {
    const ICON_TESTID = 'custom-icon';
    function Icon() {
      return <svg data-testid={ICON_TESTID} />;
    }

    it('renders a provided icon inside the dot', () => {
      renderDot({variant: 'success', label: 'Verified', icon: <Icon />});
      expect(screen.getByTestId(ICON_TESTID)).toBeInTheDocument();
    });

    it('hides the icon wrapper from assistive tech (the label carries the status)', () => {
      renderDot({variant: 'success', label: 'Verified', icon: <Icon />});
      const iconEl = screen.getByTestId(ICON_TESTID);
      expect(iconEl.closest('[aria-hidden="true"]')).not.toBeNull();
    });

    it.each([false, true, null, undefined, ''])(
      'ignores %s and keeps the plain dot (safe for `cond && <Icon />`)',
      value => {
        const dot = renderDot({
          variant: 'error',
          label: 'Offline',
          icon: value,
        });
        expect(dot.childElementCount).toBe(0);
      },
    );

    it('keeps the accessible name on the dot when an icon renders', () => {
      const dot = renderDot({
        variant: 'success',
        label: 'Verified',
        icon: <Icon />,
      });
      expect(dot).toHaveAttribute('role', 'img');
      expect(dot).toHaveAttribute('aria-label', 'Verified');
    });
  });

  describe('variant ink (a passed icon paints from currentColor)', () => {
    it('paints each status plate in its icon role with the surface as ink', () => {
      // A status dot is a mark on the page: the icon role holds 3:1 or more
      // against the page and card surfaces, where the strong warning fill
      // lands near 1.8:1 on a muted card. An icon inherits the ink via
      // `currentColor`; the surface ink keeps the same pair the other way
      // round.
      const probe = stylex.create({
        success: {
          backgroundColor: colorVars['--color-icon-success'],
          color: colorVars['--color-background-surface'],
        },
        warning: {
          backgroundColor: colorVars['--color-icon-warning'],
          color: colorVars['--color-background-surface'],
        },
        error: {
          backgroundColor: colorVars['--color-icon-error'],
          color: colorVars['--color-background-surface'],
        },
      });
      for (const variant of ['success', 'warning', 'error'] as const) {
        const dot = renderDot({variant, label: variant});
        const atomicClasses = (stylex.props(probe[variant]).className ?? '')
          .split(' ')
          // Dev mode prepends a per-file `File__style.key` debug class that
          // legitimately differs between the probe and the component.
          .filter(cls => !cls.includes('__'));
        expect(atomicClasses.length).toBeGreaterThan(0);
        for (const cls of atomicClasses) {
          expect(dot.className, variant).toContain(cls);
        }
      }
    });
  });

  describe('accessible name (label reaches AT without hover)', () => {
    it('exposes the status label as the accessible name for every variant, without a tooltip', () => {
      const variants = [
        'success',
        'warning',
        'error',
        'accent',
        'neutral',
      ] as const;
      for (const variant of variants) {
        const {unmount} = render(
          <StatusDot variant={variant} label={`Status: ${variant}`} />,
        );
        const dot = screen.getByRole('img', {name: `Status: ${variant}`});
        expect(dot).toHaveAttribute('aria-label', `Status: ${variant}`);
        // The name must not depend on hover or focus.
        expect(dot.getAttribute('tabindex')).toBeNull();
        unmount();
      }
    });
  });
});

describe('StatusDot theme target names', () => {
  it('renders only the canonical target class', () => {
    render(<StatusDot variant="success" label="Online" />);
    const dot = screen.getByRole('img', {name: 'Online'});
    expect(dot).toHaveClass('astryx-status-dot');
    expect(dot).not.toHaveClass('astryx-statusdot');
  });
});

// jsdom cannot emulate forced colors, so this asserts the compiled rule
// each dot relies on: the fill becomes Canvas, and a CanvasText boundary
// keeps its shape.
describe('StatusDot forced colors', () => {
  it('keeps a visible boundary on the status fill', () => {
    render(<StatusDot variant="error" label="Offline" />);
    const css = getForcedColorsRules();
    expect(css).toContain('outline-style: solid;');
    expect(css).toContain('outline-color: canvastext;');
  });

  it('gives every variant, accent and neutral too, the same boundary', () => {
    for (const variant of [
      'success',
      'warning',
      'error',
      'accent',
      'neutral',
    ] as const) {
      const {unmount} = render(<StatusDot variant={variant} label={variant} />);
      const dot = screen.getByRole('img', {name: variant});
      const boundaryRules = getForcedColorsRules()
        .split('\n')
        .filter(rule => rule.includes('outline-style: solid'));
      const hasBoundary = Array.from(dot.classList).some(name =>
        boundaryRules.some(rule =>
          new RegExp(`\\.${name}(?![\\w-])`).test(rule),
        ),
      );
      expect(hasBoundary, variant).toBe(true);
      unmount();
    }
  });
});

describe('StatusDot contract', () => {
  it('draws an 8px inline-flex dot that does not shrink', () => {
    const dot = renderDot({variant: 'success', label: 'Online'});
    expect(declaredValue(dot, 'width')).toBe('8px');
    expect(declaredValue(dot, 'height')).toBe('8px');
    expect(declaredValue(dot, 'flex-shrink')).toBe('0');
    expect(declaredValue(dot, 'display')).toBe('inline-flex');
  });

  it('paints the accent and neutral dots from their plate and ink tokens', () => {
    const probe = stylex.create({
      accent: {
        backgroundColor: colorVars['--color-accent'],
        color: colorVars['--color-on-accent'],
      },
      neutral: {
        backgroundColor: colorVars['--color-icon-secondary'],
        color: colorVars['--color-background-surface'],
      },
    });
    for (const variant of ['accent', 'neutral'] as const) {
      const expected = Object.assign(document.createElement('span'), {
        className: stylex.props(probe[variant]).className ?? '',
      });
      const plate = declaredValue(expected, 'background-color');
      const ink = declaredValue(expected, 'color');
      expect(plate, variant).not.toBeNull();
      expect(ink, variant).not.toBeNull();
      const dot = renderDot({variant, label: variant});
      expect(declaredValue(dot, 'background-color'), variant).toBe(plate);
      expect(declaredValue(dot, 'color'), variant).toBe(ink);
      expect(dot).toHaveAttribute('data-variant', variant);
    }
  });

  it('draws a theme-added variant the theme does not paint as the neutral dot, still reflecting it', () => {
    const neutral = renderDot({variant: 'neutral', label: 'Neutral'});
    const dot = renderDot({
      variant: 'paused' as StatusDotVariant,
      label: 'Paused',
    });
    expect(declaredValue(dot, 'background-color')).toBe(
      declaredValue(neutral, 'background-color'),
    );
    expect(declaredValue(dot, 'color')).toBe(declaredValue(neutral, 'color'));
    expect(declaredValue(dot, 'background-color')).not.toBeNull();
    expect(dot).toHaveAttribute('data-variant', 'paused');
  });

  it('pulses over 2 seconds, ease-in-out, without end', () => {
    const dot = renderDot({variant: 'success', label: 'Live', isPulsing: true});
    expect(declaredValue(dot, 'animation-name')).not.toBeNull();
    expect(declaredValue(dot, 'animation-duration')).toBe('2s');
    expect(declaredValue(dot, 'animation-timing-function')).toBe('ease-in-out');
    expect(declaredValue(dot, 'animation-iteration-count')).toBe('infinite');
  });

  it('stops the pulse when reduced motion is requested', () => {
    const dot = renderDot({variant: 'success', label: 'Live', isPulsing: true});
    const rules = rulesDeclaredFor(dot, {
      insideMedia: /prefers-reduced-motion: reduce/,
    }).filter(rule => !rule.includes('::'));
    expect(rules.some(rule => rule.includes('animation-name: none'))).toBe(
      true,
    );
  });

  it('does not animate a resting dot', () => {
    const dot = renderDot({variant: 'success', label: 'Online'});
    expect(declaredValue(dot, 'animation-name')).toBeNull();
  });

  it('shows the tooltip text when the pointer rests on the dot', async () => {
    const dot = renderDot({
      variant: 'warning',
      label: 'Away',
      tooltip: 'Back at 3 pm',
    });
    expect(await tooltipTextOnHover(dot)).toBe('Back at 3 pm');
  });

  it('renders no tooltip for an empty tooltip string', () => {
    const dot = renderDot({variant: 'warning', label: 'Away', tooltip: ''});
    expect(dot).not.toHaveAttribute('aria-describedby');
    expect(getTooltipDescriptions()).toHaveLength(0);
  });

  it('lets a caller role and aria-label replace the image role and name', () => {
    render(
      <StatusDot
        variant="success"
        label="Online"
        role="status"
        aria-label="Server online"
      />,
    );
    expect(screen.getByRole('status', {name: 'Server online'})).toHaveClass(
      'astryx-status-dot',
    );
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('lets xstyle win over component styles, and keeps className and style', () => {
    render(
      <StatusDot
        variant="success"
        label="Online"
        xstyle={callerStyles.caller}
        className="app-dot"
        style={{marginInlineStart: 4}}
      />,
    );
    const dot = screen.getByRole('img', {name: 'Online'});
    expect(declaredValue(dot, 'width')).toBe('12px');
    expect(declaredValue(dot, 'background-color')).toBe('transparent');
    expect(dot).toHaveClass('app-dot', 'astryx-status-dot');
    expect(dot).toHaveStyle({marginInlineStart: '4px'});
  });

  describe('performance (PR1)', () => {
    afterEach(() => {
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    });

    it('calls none of the spied listener, observer, frame or timer APIs while the five built-in variants mount, plain, pulsing or with an icon', () => {
      let observers = 0;
      class CountingObserver {
        constructor() {
          observers += 1;
        }
        observe() {}
        unobserve() {}
        disconnect() {}
        takeRecords() {
          return [];
        }
      }
      vi.stubGlobal('ResizeObserver', CountingObserver);
      vi.stubGlobal('IntersectionObserver', CountingObserver);
      vi.stubGlobal('MutationObserver', CountingObserver);
      const frames = vi.fn();
      vi.stubGlobal('requestAnimationFrame', frames);
      // React's root adds its own listeners when it mounts, so the root
      // mounts before the spies start.
      const {rerender, unmount} = render(<span />);
      const listeners = [
        vi.spyOn(EventTarget.prototype, 'addEventListener'),
        vi.spyOn(window, 'addEventListener'),
        vi.spyOn(document, 'addEventListener'),
      ];
      const timeouts = vi.spyOn(window, 'setTimeout');
      const intervals = vi.spyOn(window, 'setInterval');
      rerender(
        <>
          <StatusDot variant="success" label="Online" />
          <StatusDot variant="warning" label="Away" isPulsing />
          <StatusDot
            variant="error"
            label="Offline"
            icon={<svg aria-hidden="true" />}
          />
          <StatusDot variant="accent" label="New" />
          <StatusDot variant="neutral" label="Idle" />
        </>,
      );
      unmount();
      for (const listener of listeners) {
        expect(listener).not.toHaveBeenCalled();
      }
      expect(observers).toBe(0);
      expect(frames).not.toHaveBeenCalled();
      expect(timeouts).not.toHaveBeenCalled();
      expect(intervals).not.toHaveBeenCalled();
    });
  });
});

describe('StatusDot tooltip placement', () => {
  it('makes a standalone dot with a tooltip its own focus stop, still an image', () => {
    render(<StatusDot variant="warning" label="Away" tooltip="Back at 3 pm" />);
    const dot = screen.getByRole('img', {name: 'Away'});
    expect(dot).toHaveAttribute('tabindex', '0');
    expect(screen.queryByRole('button')).toBeNull();
    expect(dot).not.toHaveAttribute('aria-expanded');
  });

  it('shows a standalone dot tooltip when keyboard focus reaches the dot', async () => {
    render(<StatusDot variant="warning" label="Away" tooltip="Back at 3 pm" />);
    const dot = screen.getByRole('img', {name: 'Away'});
    // jsdom has no :focus-visible; keyboard focus matches it in a browser.
    const realMatches = dot.matches.bind(dot);
    vi.spyOn(dot, 'matches').mockImplementation((selector: string) =>
      selector === ':focus-visible' ? true : realMatches(selector),
    );
    await userEvent.tab();
    expect(dot).toHaveFocus();
    expect(
      await screen.findByRole('tooltip', {hidden: true}),
    ).toHaveTextContent('Back at 3 pm');
  });

  it('passes a click on a standalone dot to its container', async () => {
    const onContainerClick = vi.fn();
    render(
      <div onClick={onContainerClick}>
        <StatusDot variant="warning" label="Away" tooltip="Back at 3 pm" />
      </div>,
    );
    await userEvent.click(screen.getByRole('img', {name: 'Away'}));
    expect(onContainerClick).toHaveBeenCalledTimes(1);
  });

  it('adds no focus stop inside a button and joins the tooltip text to its name', () => {
    render(
      <Button
        label="Ana"
        onClick={() => {}}
        endContent={
          <StatusDot variant="warning" label="Busy" tooltip="In a meeting" />
        }
      />,
    );
    const dot = screen.getByRole('img', {name: 'Busy'});
    expect(dot).not.toHaveAttribute('tabindex');
    expect(dot).not.toHaveAttribute('aria-describedby');
    expect(
      screen.getByRole('button', {name: 'Ana Busy In a meeting'}),
    ).toBeInTheDocument();
  });

  it("takes pointer events back in a Button's icon slot, so a hover still previews its tooltip", () => {
    render(
      <Button
        label="Ana"
        onClick={() => {}}
        icon={
          <StatusDot variant="warning" label="Busy" tooltip="In a meeting" />
        }
      />,
    );
    const dot = screen.getByRole('img', {name: 'Busy'});
    // Button's icon box takes no pointer events.
    expect(
      getComputedStyle(dot.parentElement as HTMLElement).pointerEvents,
    ).toBe('none');
    expect(getComputedStyle(dot).pointerEvents).toBe('auto');
  });

  it('joins the tooltip text to a menu item row name', () => {
    render(
      <Item
        role="menuitem"
        label="Ana"
        endContent={
          <StatusDot variant="warning" label="Busy" tooltip="In a meeting" />
        }
      />,
    );
    expect(screen.getByRole('img', {name: 'Busy'})).not.toHaveAttribute(
      'tabindex',
    );
    expect(
      screen.getByRole('menuitem', {name: 'Ana Busy In a meeting'}),
    ).toBeInTheDocument();
  });

  it('joins the tooltip text to a link name', () => {
    render(
      <Link href="/people/ana">
        Ana <StatusDot variant="warning" label="Busy" tooltip="In a meeting" />
      </Link>,
    );
    expect(
      screen.getByRole('link', {name: 'Ana Busy In a meeting'}),
    ).toBeInTheDocument();
  });

  it('joins the tooltip text to a SideNavItem row name', () => {
    render(
      <SideNavItem
        label="Inbox"
        href="/inbox"
        endContent={
          <StatusDot variant="warning" label="Busy" tooltip="In a meeting" />
        }
      />,
    );
    expect(
      screen.getByRole('link', {name: 'Inbox Busy In a meeting'}),
    ).toBeInTheDocument();
  });

  it('joins the tooltip text to a SideNavHeading link name', () => {
    render(
      <SideNavHeading
        heading="Acme"
        headingHref="/"
        icon={
          <StatusDot variant="warning" label="Busy" tooltip="In a meeting" />
        }
      />,
    );
    expect(
      screen.getByRole('link', {name: 'Busy In a meeting Acme'}),
    ).toBeInTheDocument();
  });

  it('joins the tooltip text to a tab name', () => {
    render(
      <TabList role="tablist" value="inbox" onChange={() => {}}>
        <Tab
          value="inbox"
          label="Inbox"
          endContent={
            <StatusDot variant="warning" label="Busy" tooltip="In a meeting" />
          }
        />
      </TabList>,
    );
    expect(
      screen.getByRole('tab', {name: 'Inbox Busy In a meeting'}),
    ).toBeInTheDocument();
  });

  it('joins the tooltip text to a TabMenu item name', async () => {
    const user = userEvent.setup();
    render(
      <TabList value="inbox" onChange={() => {}}>
        <Tab value="inbox" label="Inbox" />
        <TabMenu
          label="More"
          options={[
            {
              value: 'archive',
              label: 'Archive',
              icon: (
                <StatusDot
                  variant="warning"
                  label="Busy"
                  tooltip="In a meeting"
                />
              ),
            },
          ]}
        />
      </TabList>,
    );
    await user.click(screen.getByRole('button', {name: 'More'}));
    expect(
      screen.getByRole('menuitemradio', {
        name: 'Busy In a meeting Archive',
        hidden: true,
      }),
    ).toBeInTheDocument();
  });

  it('adds no focus stop inside a Link without href or onClick', () => {
    render(
      <Link>
        Cleo <StatusDot variant="error" label="Offline" tooltip="Back Monday" />
      </Link>,
    );
    expect(screen.getByRole('img', {name: 'Offline'})).not.toHaveAttribute(
      'tabindex',
    );
  });

  it('joins the tooltip text to a Collapsible trigger name', () => {
    render(
      <Collapsible
        trigger={
          <>
            Build 812{' '}
            <StatusDot
              variant="success"
              label="Passed"
              tooltip="Passed in 4 min"
            />
          </>
        }>
        Details
      </Collapsible>,
    );
    expect(screen.getByRole('img', {name: 'Passed'})).not.toHaveAttribute(
      'tabindex',
    );
    expect(
      screen.getByRole('button', {name: /Build 812 Passed Passed in 4 min/}),
    ).toBeInTheDocument();
  });

  it.each(['treeitem', 'gridcell'])(
    'adds no focus stop inside an Item row with role %s',
    role => {
      render(
        <Item
          role={role}
          label="Docs"
          endContent={
            <StatusDot variant="warning" label="Busy" tooltip="In a meeting" />
          }
        />,
      );
      expect(screen.getByRole('img', {name: 'Busy'})).not.toHaveAttribute(
        'tabindex',
      );
    },
  );

  describe('adds no focus stop inside other Core controls', () => {
    const dot = (
      <StatusDot variant="warning" label="Busy" tooltip="In a meeting" />
    );
    const expectNoStop = () =>
      expect(
        screen.getByRole('img', {name: 'Busy', hidden: true}),
      ).not.toHaveAttribute('tabindex');

    it.each<[string, () => ReactNode]>([
      [
        'a TabList tab',
        () => (
          <TabList value="home" onChange={() => {}}>
            <Tab value="home" label="Home" endContent={dot} />
          </TabList>
        ),
      ],
      [
        'a TreeList item',
        () => (
          <TreeList items={[{id: 'docs', label: 'Docs', endContent: dot}]} />
        ),
      ],
      [
        'a Breadcrumbs link',
        () => (
          <Breadcrumbs>
            <BreadcrumbItem href="/ana">Ana {dot}</BreadcrumbItem>
            <BreadcrumbItem isCurrent>Profile</BreadcrumbItem>
          </Breadcrumbs>
        ),
      ],
      [
        'a Breadcrumbs menu trigger',
        () => (
          <Breadcrumbs>
            <BreadcrumbItem menu={[{label: 'Data', onClick: () => {}}]}>
              Teams {dot}
            </BreadcrumbItem>
            <BreadcrumbItem isCurrent>Overview</BreadcrumbItem>
          </Breadcrumbs>
        ),
      ],
      [
        'a Token link',
        () => <Token label="Ana" href="/ana" endContent={dot} />,
      ],
      [
        'a SideNavItem link',
        () => <SideNavItem label="Inbox" href="/inbox" endContent={dot} />,
      ],
      [
        'a SideNavHeading link',
        () => <SideNavHeading heading="Team" headingHref="/team" icon={dot} />,
      ],
      [
        'a NavHeadingMenuItem',
        () => (
          <NavHeadingMenu>
            <NavHeadingMenuItem label={<>Docs {dot}</>} href="#docs" />
          </NavHeadingMenu>
        ),
      ],
      [
        'a TabMenu item',
        () => (
          <TabList value="home" onChange={() => {}}>
            <Tab value="home" label="Home" />
            <TabMenu
              label="More"
              options={[{value: 'busy', label: 'Busy room', icon: dot}]}
            />
          </TabList>
        ),
      ],
      [
        'a TopNavItem link',
        () => <TopNavItem label="Inbox" href="/inbox" icon={dot} />,
      ],
      [
        'a TopNavMegaMenuItem link',
        () => <TopNavMegaMenuItem title="Reports" href="#reports" icon={dot} />,
      ],
      [
        'a SegmentedControl item',
        () => (
          <SegmentedControl value="busy" onChange={() => {}} label="Status">
            <SegmentedControlItem value="busy" label="Busy room" icon={dot} />
          </SegmentedControl>
        ),
      ],
      [
        'an Avatar link, in its status',
        () => <Avatar name="Ana Lee" href="/ana" status={dot} />,
      ],
      [
        'an AvatarGroup overflow button',
        () => (
          <AvatarGroupOverflow count={3} onClick={() => {}}>
            {dot}
          </AvatarGroupOverflow>
        ),
      ],
      [
        'a ComplexSelector trigger',
        () => (
          <ComplexSelector label="Owner" value={[]} triggerLabel={dot}>
            {() => null}
          </ComplexSelector>
        ),
      ],
      [
        'a TopNavHeading link, in its logo',
        () => <TopNavHeading heading="Team" headingHref="/team" logo={dot} />,
      ],
      [
        'a TopNavMenu item',
        () => (
          <TopNavMenu
            label="Menu"
            items={[{title: 'Reports', href: '#reports', icon: dot}]}
          />
        ),
      ],
      [
        'a clickable Stepper step, in its indicator',
        () => (
          <Stepper activeStep={0} onStepClick={() => {}}>
            <Step step={0} label="Shipping" indicator={dot} />
          </Stepper>
        ),
      ],
      [
        'a static Avatar with a name tooltip, in its status',
        () => <Avatar name="Ana Lee" tooltip="Ana Lee" status={dot} />,
      ],
      [
        "a Markdown link's inline plugin content",
        () => (
          <Markdown
            inlinePlugins={[
              {
                pattern: /\bBUSY\b/g,
                render: (_m, key) => <span key={key}>{dot}</span>,
              },
            ]}>
            {'[Ana BUSY](https://example.com/ana)'}
          </Markdown>
        ),
      ],
      [
        'a static AvatarGroup overflow',
        () => <AvatarGroupOverflow count={3}>{dot}</AvatarGroupOverflow>,
      ],
      [
        'a non-clickable Stepper step, in its hidden indicator',
        () => (
          <Stepper activeStep={0}>
            <Step step={0} label="Shipping" indicator={dot} />
          </Stepper>
        ),
      ],
      [
        'a logo-only TopNavHeading link',
        () => <TopNavHeading headingHref="/team" logo={dot} />,
      ],
      [
        'a SideNavHeading icon link beside its own heading links',
        () => (
          <SideNavHeading
            heading="Team"
            headingHref="/team"
            subheading="Overview"
            subheadingHref="/team/overview"
            icon={dot}
          />
        ),
      ],
      [
        "an Item's swipe action button",
        () => (
          <Item
            label="Docs"
            swipe={createSwipe({
              leading: [
                {id: 'busy', label: 'Busy', icon: dot, onActivate: () => {}},
              ],
            })}
          />
        ),
      ],
      [
        'a Citation link, in its icon',
        () => (
          <Citation
            source={{
              title: 'Status report',
              url: 'https://example.com',
              icon: dot,
            }}
            number={1}
          />
        ),
      ],
      [
        'a ChatToolCalls detail row, in its stats',
        () => (
          <ChatToolCalls
            defaultIsExpanded
            calls={[
              {
                name: 'read_file',
                status: 'complete',
                stats: dot,
                resultDetail: 'ok',
              },
            ]}
          />
        ),
      ],
      [
        'an unlinked Citation, in its hidden icon',
        () => (
          <Citation source={{title: 'Status report', icon: dot}} number={1} />
        ),
      ],
      [
        "a Banner's hidden icon",
        () => <Banner status="info" title="Heads up" icon={dot} />,
      ],
      [
        "an EmptyState's hidden icon",
        () => <EmptyState title="Nothing here" icon={dot} />,
      ],
      [
        'a CommandPalette item',
        () => <CommandPaletteItem value="ana">Ana {dot}</CommandPaletteItem>,
      ],
    ])('inside %s', (_host, renderHost) => {
      render(renderHost());
      expectNoStop();
    });

    it('inside a Selector trigger and option', async () => {
      const user = userEvent.setup();
      render(
        <Selector
          label="Status"
          value="busy"
          onChange={() => {}}
          options={[{value: 'busy', label: 'Busy'}]}
          renderOption={() => dot}
          renderValue={() => dot}
        />,
      );
      const expectNoStops = () => {
        for (const img of screen.getAllByRole('img', {
          name: 'Busy',
          hidden: true,
        })) {
          expect(img).not.toHaveAttribute('tabindex');
        }
      };
      expectNoStops();
      await user.click(screen.getByRole('combobox'));
      expectNoStops();
    });

    it('keeps the stop of a dot in a layer opened from inside a control', () => {
      render(
        <Link href="#ana">
          Ana{' '}
          <Popover isOpen content={dot} label="Status">
            <span>status</span>
          </Popover>
        </Link>,
      );
      expect(
        screen.getByRole('img', {name: 'Busy', hidden: true}),
      ).toHaveAttribute('tabindex', '0');
    });

    it('keeps the stop of a dot in a Dialog opened from inside a control', () => {
      // jsdom has no modal dialog methods.
      const {showModal, close} = HTMLDialogElement.prototype;
      HTMLDialogElement.prototype.showModal = vi.fn(function (
        this: HTMLDialogElement,
      ) {
        this.setAttribute('open', '');
      });
      HTMLDialogElement.prototype.close = vi.fn(function (
        this: HTMLDialogElement,
      ) {
        this.removeAttribute('open');
      });
      onTestFinished(() => {
        HTMLDialogElement.prototype.showModal = showModal;
        HTMLDialogElement.prototype.close = close;
      });
      render(
        <Link href="#ana">
          Ana{' '}
          <Dialog isOpen onOpenChange={() => {}} aria-label="Status">
            {dot}
          </Dialog>
        </Link>,
      );
      expect(
        screen.getByRole('img', {name: 'Busy', hidden: true}),
      ).toHaveAttribute('tabindex', '0');
    });

    const tap = (element: HTMLElement) => {
      fireEvent.pointerEnter(element, {pointerType: 'touch'});
      fireEvent.pointerDown(element, {pointerType: 'touch'});
      fireEvent.pointerUp(element, {pointerType: 'touch'});
      fireEvent.click(element);
    };

    it('opens the tooltip on a tap of a dot in a static slot', async () => {
      render(<Banner status="info" title="Heads up" icon={dot} />);
      tap(screen.getByRole('img', {name: 'Busy', hidden: true}));
      expect(
        await screen.findByRole('tooltip', {hidden: true}),
      ).toHaveTextContent('In a meeting');
    });

    it('leaves a tap on a dot inside a control to the control', async () => {
      render(<Button label="Ana">Ana {dot}</Button>);
      tap(screen.getByRole('img', {name: 'Busy', hidden: true}));
      await new Promise(resolve => setTimeout(resolve, 50));
      expect(screen.queryByRole('tooltip', {hidden: true})).toBeNull();
    });

    it('keeps the stop of a dot in a TopNavMenu drawer item that is not a control', () => {
      render(
        <TopNavRenderContext value="drawer">
          <TopNavMenu label="Menu" items={[{title: 'Reports', icon: dot}]} />
        </TopNavRenderContext>,
      );
      expect(
        screen.getByRole('img', {name: 'Busy', hidden: true}),
      ).toHaveAttribute('tabindex', '0');
    });

    it('keeps the stop of a dot in a TopNavItem that is not a control', () => {
      render(<TopNavItem label="Inbox" icon={dot} />);
      expect(
        screen.getByRole('img', {name: 'Busy', hidden: true}),
      ).toHaveAttribute('tabindex', '0');
    });

    it('inside a Typeahead option', async () => {
      const user = userEvent.setup();
      const items = [{id: 'busy', label: 'Busy'}];
      render(
        <BaseTypeahead
          aria-label="Status"
          searchSource={{search: () => items, bootstrap: () => items}}
          value={null}
          onChange={() => {}}
          hasEntriesOnFocus
          renderItem={() => dot}
        />,
      );
      await user.click(screen.getByRole('combobox'));
      expect(
        await screen.findByRole('option', {hidden: true}),
      ).toBeInTheDocument();
      expectNoStop();
    });

    it('inside a chat trigger-menu option', async () => {
      const user = userEvent.setup();
      render(
        <ChatComposerInput
          debounceMs={0}
          triggers={[
            {
              character: '@',
              searchSource: createStaticSource([{id: 'ana', label: 'Ana'}]),
              renderItem: () => dot,
              onSelect: item => ({value: `@${item.id}`, label: item.label}),
            },
          ]}
        />,
      );
      await user.type(screen.getByRole('combobox'), '@an');
      expect(
        await screen.findByRole('option', {hidden: true}),
      ).toBeInTheDocument();
      expectNoStop();
    });

    it('inside a MultiSelector option', async () => {
      const user = userEvent.setup();
      render(
        <MultiSelector
          label="Status"
          value={[]}
          onChange={() => {}}
          options={[{value: 'busy', label: 'Busy'}]}
          renderOption={() => dot}
        />,
      );
      await user.click(screen.getByRole('combobox'));
      expectNoStop();
    });
  });

  it('keeps a focus stop for a dot outside a row action, in its end content', () => {
    render(
      <Item
        label="Docs"
        onClick={() => {}}
        endContent={
          <StatusDot variant="warning" label="Busy" tooltip="In a meeting" />
        }
      />,
    );
    expect(screen.getByRole('img', {name: 'Busy'})).toHaveAttribute(
      'tabindex',
      '0',
    );
  });

  it('does not repeat a tooltip that matches the label inside a control', () => {
    render(
      <Button
        label="Ana"
        onClick={() => {}}
        endContent={
          <StatusDot variant="success" label="Online" tooltip="Online" />
        }
      />,
    );
    expect(
      screen.getByRole('button', {name: 'Ana Online'}),
    ).toBeInTheDocument();
  });

  it('previews a hosted dot tooltip on hover', async () => {
    render(
      <Button
        label="Ana"
        onClick={() => {}}
        endContent={
          <StatusDot variant="warning" label="Busy" tooltip="In a meeting" />
        }
      />,
    );
    expect(
      await tooltipTextOnHover(screen.getByRole('img', {name: 'Busy'})),
    ).toBe('In a meeting');
  });
});
