// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Link.test.tsx
 * @input Uses vitest, @testing-library/react, Link component
 * @output Unit tests for Link component behavior
 * @position Testing; validates Link.tsx implementation
 *
 * SYNC: When Link.tsx changes, update tests to match new behavior
 */

import {describe, it, expect, vi} from 'vitest';
import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {hasPressedArm} from '../__tests__/pressState';
import type {ReactNode} from 'react';
import {InteractiveRoleContext} from '../InteractiveRoleContext/InteractiveRoleContext';
import {LayerContentBoundary} from '../Layer/layerScopedContext';
import {Text} from '../Text/Text';
import {Link} from './Link';
import {LinkProvider} from './LinkProvider';
import {getTooltip} from '../__tests__/tooltipDescription';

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

describe('Link', () => {
  it('renders children as link text', () => {
    render(<Link href="/test">Click me</Link>);
    expect(screen.getByRole('link', {name: 'Click me'})).toBeInTheDocument();
  });

  it('renders with href attribute', () => {
    render(<Link href="/destination">Link</Link>);
    expect(screen.getByRole('link')).toHaveAttribute('href', '/destination');
  });

  it('renders as a button when href is undefined', () => {
    render(<Link>Action</Link>);
    expect(screen.getByRole('button', {name: 'Action'})).toBeInTheDocument();
  });

  it('renders as a button when href is explicitly undefined', () => {
    render(<Link href={undefined}>Action</Link>);
    expect(screen.getByRole('button', {name: 'Action'})).toBeInTheDocument();
  });

  it('button fallback fires onClick', async () => {
    const user = userEvent.setup();
    const handleClick = vi.fn();
    render(<Link onClick={handleClick}>Click me</Link>);

    await user.click(screen.getByRole('button'));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('button fallback stays focusable and inert when isDisabled', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <Link isDisabled onClick={onClick}>
        Disabled Action
      </Link>,
    );
    const button = screen.getByRole('button');
    expect(button).not.toHaveAttribute('disabled');
    expect(button).toHaveAttribute('aria-disabled', 'true');
    const nativeClick = vi.fn();
    button.addEventListener('click', nativeClick);
    await user.tab();
    expect(button).toHaveFocus();
    await user.keyboard('{Enter} ');
    expect(nativeClick).not.toHaveBeenCalled();
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('button fallback has type="button"', () => {
    render(<Link>Action</Link>);
    expect(screen.getByRole('button')).toHaveAttribute('type', 'button');
  });

  it('button fallback supports aria-label via label prop', () => {
    render(
      <Link label="Close dialog">
        <span aria-hidden="true">✕</span>
      </Link>,
    );
    expect(screen.getByRole('button')).toHaveAttribute(
      'aria-label',
      'Close dialog',
    );
  });

  it('does not render aria-label when label is omitted', () => {
    render(<Link href="/test">Visible text</Link>);
    expect(screen.getByRole('link')).not.toHaveAttribute('aria-label');
  });

  it('renders aria-label when label prop is provided', () => {
    render(
      <Link label="Accessible label" href="/test">
        <span aria-hidden="true">🏠</span>
      </Link>,
    );
    expect(screen.getByRole('link')).toHaveAttribute(
      'aria-label',
      'Accessible label',
    );
  });

  it('renders with different color values', () => {
    const {rerender} = render(
      <Link href="/test" color="accent">
        Accent
      </Link>,
    );
    expect(screen.getByRole('link')).toBeInTheDocument();

    rerender(
      <Link href="/test" color="secondary">
        Secondary
      </Link>,
    );
    expect(screen.getByRole('link')).toBeInTheDocument();

    rerender(
      <Link href="/test" color="inherit">
        Inherit
      </Link>,
    );
    expect(screen.getByRole('link')).toBeInTheDocument();
  });

  it('defaults the inner text type to body', () => {
    render(<Link href="/test">Body link</Link>);
    expect(screen.getByText('Body link')).toHaveClass('astryx-text');
    expect(screen.getByText('Body link')).toHaveAttribute('data-type', 'body');
  });

  it('forwards type="inherit" so the link adopts the surrounding text type', () => {
    render(
      <Link href="/test" type="inherit">
        Inline link
      </Link>,
    );
    // The inner Text renders with the `inherit` type, so font-size/line-height
    // inherit from the surrounding text rather than imposing the body type.
    const text = screen.getByText('Inline link');
    expect(text).toHaveClass('astryx-text');
    expect(text).toHaveAttribute('data-type', 'inherit');
    expect(text).not.toHaveAttribute('data-type', 'body');
  });

  it('applies hasUnderline style when true', () => {
    render(
      <Link href="/test" hasUnderline>
        Underlined Link
      </Link>,
    );
    expect(screen.getByRole('link')).toBeInTheDocument();
  });

  it('keeps a native link focused when it becomes disabled and when it is enabled again', () => {
    const fixture = (isDisabled: boolean) => (
      <Link href="/test" isDisabled={isDisabled} tabIndex={undefined}>
        Disabled Link
      </Link>
    );
    const {rerender} = render(fixture(false));
    screen.getByRole('link').focus();
    rerender(fixture(true));
    // The href-less anchor keeps a Tab stop and an explicit link role.
    const link = screen.getByRole('link', {name: 'Disabled Link'});
    expect(link).toHaveAttribute('aria-disabled', 'true');
    expect(link).toHaveAttribute('tabIndex', '0');
    // Visual classes are preserved in the disabled state.
    expect(link?.className).toContain('astryx-link');
    expect(link).toHaveFocus();
    rerender(fixture(false));
    const enabled = screen.getByRole('link', {name: 'Disabled Link'});
    expect(enabled).toHaveAttribute('href', '/test');
    expect(enabled).toHaveFocus();
    expect(document.body).not.toHaveFocus();
  });

  it('keeps focus while disabled, and has no element that takes focus when enabled with a rejected destination', () => {
    // A scheme the safe-destination check rejects.
    const rejected = ['data:text/html', 'x'].join(',');
    const fixture = (isDisabled: boolean) => (
      <Link href={rejected} isDisabled={isDisabled}>
        Destination
      </Link>
    );
    const {rerender, container} = render(fixture(true));
    const disabled = screen.getByRole('link', {name: 'Destination'});
    disabled.focus();
    expect(disabled).toHaveFocus();
    rerender(fixture(false));
    // The enabled form of a rejected destination is an anchor with no href
    // and no tab stop, so focus has nowhere to stay.
    const anchor = container.querySelector('a');
    expect(anchor).not.toHaveAttribute('href');
    expect(anchor).not.toHaveAttribute('tabindex');
  });

  it('keeps focus on the element it renders next when a focused button-form link gains a destination', () => {
    const fixture = (href?: string) => (
      <Link href={href} onClick={() => {}}>
        Destination
      </Link>
    );
    const {rerender} = render(fixture());
    screen.getByRole('button', {name: 'Destination'}).focus();
    rerender(fixture('/test'));
    expect(screen.getByRole('link', {name: 'Destination'})).toHaveFocus();
  });

  it('disabled link has no href attribute', () => {
    render(
      <Link href="/test" isDisabled>
        Disabled Link
      </Link>,
    );
    const link = screen.getByText('Disabled Link').closest('a');
    expect(link).not.toBeNull();
    expect(link).not.toHaveAttribute('href');
  });

  it('clicking a disabled link cancels default navigation', () => {
    render(
      <Link href="/test" isDisabled>
        Disabled Link
      </Link>,
    );
    const link = screen.getByText('Disabled Link').closest('a');
    expect(link).not.toBeNull();
    // fireEvent bypasses pointer-events, simulating programmatic/AT
    // activation. It returns false when preventDefault was called, i.e.
    // any default navigation behavior is cancelled.
    const notCancelled = fireEvent.click(link as HTMLAnchorElement);
    expect(notCancelled).toBe(false);
  });

  it('keeps focus and blocks activation when a link with onClick becomes disabled', () => {
    const handleClick = vi.fn();
    const fixture = (isDisabled: boolean) => (
      <Link href="/test" isDisabled={isDisabled} onClick={handleClick}>
        Destination
      </Link>
    );
    const {rerender} = render(fixture(false));
    screen.getByRole('link', {name: 'Destination'}).focus();
    rerender(fixture(true));
    // With onClick present, a disabled Link renders as a disabled <button>
    // (useInteractiveRole excludes a disabled href). Either way the rendered
    // root must carry no live href and never invoke the consumer handler.
    const button = screen.getByRole('button', {name: 'Destination'});
    expect(button).toHaveFocus();
    expect(button).not.toHaveAttribute('href');
    fireEvent.click(button);
    expect(handleClick).not.toHaveBeenCalled();
  });

  it('disabled link omits target and rel', () => {
    render(
      <Link href="https://example.com" isDisabled isExternalLink>
        Disabled External
      </Link>,
    );
    const link = screen.getByText('Disabled External').closest('a');
    expect(link).not.toBeNull();
    expect(link).not.toHaveAttribute('target');
    expect(link).not.toHaveAttribute('rel');
  });

  it('keeps focus when the disabled anchor replaces a router link without a DOM ref', () => {
    function RouterLink({
      ref: _ref,
      ...props
    }: React.ComponentPropsWithRef<'a'>) {
      return <CustomLink {...props} />;
    }
    const fixture = (isDisabled: boolean) => (
      <LinkProvider component={RouterLink}>
        <Link href="/custom" isDisabled={isDisabled} tabIndex={-1}>
          Destination
        </Link>
      </LinkProvider>
    );
    const {rerender} = render(fixture(false));
    const enabled = screen.getByRole('link', {name: 'Destination'});
    expect(enabled).toHaveAttribute('data-custom-link');
    enabled.focus();
    rerender(fixture(true));
    const disabled = screen.getByRole('link', {name: 'Destination'});
    expect(disabled).toHaveFocus();
    expect(disabled).toHaveAttribute('tabindex', '-1');
    expect(disabled).not.toHaveAttribute('data-custom-link');
    expect(disabled).not.toHaveAttribute('href');
  });

  it('renders external link with icon and target="_blank"', () => {
    render(
      <Link href="https://example.com" isExternalLink>
        External Link
      </Link>,
    );
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(link.querySelector('svg')).toBeInTheDocument();
  });

  it('announces the new-tab context via screen-reader text (obs-4)', () => {
    render(
      <Link href="https://example.com" isExternalLink>
        Docs
      </Link>,
    );
    // The link's accessible name includes the new-tab hint (the icon is
    // decorative).
    expect(
      screen.getByRole('link', {name: 'Docs (opens in new tab)'}),
    ).toBeInTheDocument();
  });

  it('supports a custom newTabLabel for localization', () => {
    render(
      <Link
        href="https://example.com"
        isExternalLink
        newTabLabel="(new window)">
        Docs
      </Link>,
    );
    expect(
      screen.getByRole('link', {name: 'Docs (new window)'}),
    ).toBeInTheDocument();
  });

  it('does not add new-tab text to non-external links', () => {
    render(<Link href="/internal">Internal</Link>);
    expect(screen.getByRole('link', {name: 'Internal'})).toBeInTheDocument();
  });

  it('renders external link with existing rel merged', () => {
    render(
      <Link href="https://example.com" isExternalLink rel="sponsored">
        External Link
      </Link>,
    );
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('rel', 'sponsored noopener noreferrer');
  });

  it('renders with custom target without isExternalLink', () => {
    render(
      <Link href="/test" target="_parent">
        Parent Link
      </Link>,
    );
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('target', '_parent');
  });

  it('adds safe rel tokens for explicit target="_blank"', () => {
    render(
      <Link href="/test" target="_blank">
        Blank Link
      </Link>,
    );
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('preserves existing rel tokens for explicit target="_blank"', () => {
    render(
      <Link href="/test" target="_blank" rel="sponsored noopener">
        Blank Link
      </Link>,
    );
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('rel', 'sponsored noopener noreferrer');
  });

  it('handles click events', async () => {
    const user = userEvent.setup();
    const handleClick = vi.fn((e: React.MouseEvent<HTMLAnchorElement>) => {
      e.preventDefault();
    });
    render(
      <Link href="/test" onClick={handleClick}>
        Click me
      </Link>,
    );

    await user.click(screen.getByRole('link'));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('forwards ref correctly', () => {
    const ref = vi.fn();
    render(
      <Link href="/test" ref={ref}>
        Test
      </Link>,
    );
    expect(ref).toHaveBeenCalledWith(expect.any(HTMLAnchorElement));
  });

  it('renders standalone link', () => {
    render(
      <Link href="/standalone" isStandalone>
        Standalone Link
      </Link>,
    );
    expect(screen.getByRole('link')).toBeInTheDocument();
  });

  it('renders link with tooltip', () => {
    render(
      <Link href="/settings" tooltip="Configure settings">
        Settings
      </Link>,
    );
    const link = screen.getByRole('link', {name: 'Settings'});
    expect(link).toBeInTheDocument();
  });

  it('renders custom component when as is provided', () => {
    render(
      <Link href="/custom" as={CustomLink}>
        Custom Link
      </Link>,
    );
    const link = screen.getByRole('link', {name: 'Custom Link'});
    expect(link).toHaveAttribute('data-custom-link');
    expect(link).toHaveAttribute('href', '/custom');
  });

  it('renders custom component from LinkProvider', () => {
    render(
      <LinkProvider component={CustomLink}>
        <Link href="/provider">Provider Link</Link>
      </LinkProvider>,
    );
    const link = screen.getByRole('link', {name: 'Provider Link'});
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
        <Link href="/override" as={CustomLink}>
          Override Link
        </Link>
      </LinkProvider>,
    );
    const link = screen.getByRole('link', {name: 'Override Link'});
    expect(link).toHaveAttribute('data-custom-link');
    expect(link).not.toHaveAttribute('data-another-link');
  });

  it('renders astryx-* class names for theme targeting', () => {
    render(
      <Link href="/test" color="secondary">
        Themed Link
      </Link>,
    );
    const link = screen.getByRole('link', {name: 'Themed Link'});
    expect(link.className).toContain('astryx-link');
    expect(link).toHaveAttribute('data-color', 'secondary');
  });

  it('keeps the reflected data-color when a caller passes its own', () => {
    const callerProps = {'data-color': 'danger'};
    render(
      <>
        <Link href="/test" color="secondary" {...callerProps}>
          Anchor Link
        </Link>
        <Link color="secondary" onClick={() => {}} {...callerProps}>
          Button Link
        </Link>
        <Link href="/test" color="secondary" isDisabled {...callerProps}>
          Disabled Link
        </Link>
      </>,
    );
    expect(screen.getByRole('link', {name: 'Anchor Link'})).toHaveAttribute(
      'data-color',
      'secondary',
    );
    expect(screen.getByRole('button', {name: 'Button Link'})).toHaveAttribute(
      'data-color',
      'secondary',
    );
    expect(screen.getByRole('link', {name: 'Disabled Link'})).toHaveAttribute(
      'data-color',
      'secondary',
    );
  });
});

describe('pressed state', () => {
  it('paints the pressed overlay behind a link while it is pressed', () => {
    render(<Link href="/docs">Docs</Link>);
    expect(hasPressedArm(screen.getByRole('link', {name: 'Docs'}))).toBe(true);
  });

  it('paints it on the button form too', () => {
    render(<Link onClick={() => {}}>Open</Link>);
    expect(hasPressedArm(screen.getByRole('button', {name: 'Open'}))).toBe(
      true,
    );
  });

  it('does not press a disabled link', () => {
    render(
      <Link href="/docs" isDisabled>
        Docs
      </Link>,
    );
    expect(hasPressedArm(screen.getByText('Docs').closest('a')!)).toBe(false);
  });
});

// =============================================================================
// Display: inside a clamped Text the anchor joins the text's line boxes, so
// the clamp can truncate it. Everywhere else it keeps its inline-flex box.
// Link never reads its children to decide (Link AV1).
// =============================================================================

/**
 * Extracts class-name tokens from a CSS selector (e.g. the selectorText of
 * a CSSStyleRule), so callers can match against an element's classList by
 * exact token rather than by substring. Handles compound selectors
 * (`.a.b:hover`) and comma-separated selector lists (`.a, .b`).
 */
function classTokensFromSelector(selectorText: string): string[] {
  const tokens: string[] = [];
  const classRegex = /\.([-_a-zA-Z0-9]+)/g;
  let match: RegExpExecArray | null;
  while ((match = classRegex.exec(selectorText)) !== null) {
    tokens.push(match[1]);
  }
  return tokens;
}

/**
 * Recursively collects every CSSStyleRule from a rule list, descending into
 * grouping rules (e.g. `@media`) so declarations nested in a condition are
 * not missed.
 */
function collectStyleRules(rules: CSSRuleList, out: CSSStyleRule[]): void {
  for (const rule of Array.from(rules)) {
    if (rule instanceof CSSStyleRule) {
      out.push(rule);
    } else if ('cssRules' in rule && rule.cssRules) {
      collectStyleRules((rule as CSSGroupingRule).cssRules, out);
    }
  }
}

/**
 * Returns the `display` value of every injected CSS rule that targets `el`,
 * matched via the CSSOM (real selector tokens + real class list) rather than
 * substring checks on raw selector/body text — a hashed atomic class like
 * `x1a` can be a substring of an unrelated class like `x1a2b3c4`, so
 * string-based matching can both false-positive and false-negative.
 */
function displayDeclarationsFor(el: Element): string[] {
  const classes = new Set(Array.from(el.classList));
  const styleRules: CSSStyleRule[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    collectStyleRules(rules, styleRules);
  }

  const declarations: string[] = [];
  for (const rule of styleRules) {
    const matchesElement = classTokensFromSelector(rule.selectorText).some(
      token => classes.has(token),
    );
    if (!matchesElement) {
      continue;
    }
    const display = rule.style.getPropertyValue('display');
    if (display) {
      declarations.push(display.trim());
    }
  }
  return declarations;
}

describe('Link display', () => {
  const inClamp = (link: ReactNode) => (
    <Text maxLines={2} hasTruncateTooltip={false}>
      Lead text {link} tail text
    </Text>
  );

  it('keeps its inline-flex box outside a clamped Text', () => {
    const {container} = render(<Link href="/docs">Documentation</Link>);
    expect(displayDeclarationsFor(container.querySelector('a')!)).toContain(
      'inline-flex',
    );
  });

  it('keeps its inline-flex box inside a Text that does not clamp', () => {
    const {container} = render(
      <Text>
        <Link href="/docs">Documentation</Link>
      </Text>,
    );
    expect(displayDeclarationsFor(container.querySelector('a')!)).toContain(
      'inline-flex',
    );
  });

  it('is inline inside a clamped Text, so the clamp can truncate it', () => {
    const {container} = render(
      inClamp(<Link href="/docs">Documentation</Link>),
    );
    const anchor = container.querySelector('a')!;
    expect(displayDeclarationsFor(anchor)).toContain('inline');
  });

  it('decides from the clamp, not the children: composed content is inline too', () => {
    const {container} = render(
      inClamp(
        <Link href="/docs">
          <strong>Docs</strong> home
        </Link>,
      ),
    );
    expect(displayDeclarationsFor(container.querySelector('a')!)).toContain(
      'inline',
    );
  });

  it('is inline inside a clamped Text for the external-link form', () => {
    const {container} = render(
      inClamp(
        <Link href="https://example.com" isExternalLink>
          External docs
        </Link>,
      ),
    );
    expect(displayDeclarationsFor(container.querySelector('a')!)).toContain(
      'inline',
    );
  });

  it('keeps its own box inside a clamped Text when it sets display or maxLines', () => {
    const {container} = render(
      inClamp(
        <>
          <Link href="/block" display="block">
            Block
          </Link>
          <Link href="/self" maxLines={1}>
            Self clamped
          </Link>
        </>,
      ),
    );
    for (const anchor of Array.from(container.querySelectorAll('a'))) {
      expect(displayDeclarationsFor(anchor)).not.toContain('inline');
    }
  });

  it('keeps the button form as an inline-flex box inside a clamped Text', () => {
    const {container} = render(
      inClamp(
        <Link onClick={() => {}} role="button">
          Action
        </Link>,
      ),
    );
    expect(
      displayDeclarationsFor(container.querySelector('button')!),
    ).not.toContain('inline');
  });

  it('keeps its own box in a layer opened inside a clamped Text', () => {
    const {container} = render(
      inClamp(
        <LayerContentBoundary>
          <Link href="/docs">In a layer</Link>
        </LayerContentBoundary>,
      ),
    );
    expect(displayDeclarationsFor(container.querySelector('a')!)).not.toContain(
      'inline',
    );
  });
});

describe('Link label color', () => {
  it('lets the label inherit the root color, so a theme styles Link through the link target', () => {
    for (const color of ['accent', 'primary', 'secondary'] as const) {
      const {container, unmount} = render(
        <Link href="/docs" color={color}>
          Docs
        </Link>,
      );
      const anchor = container.querySelector('a')!;
      expect(anchor).toHaveAttribute('data-color', color);
      const label = anchor.querySelector('.astryx-text')!;
      expect(label).toHaveAttribute('data-color', 'inherit');
      unmount();
    }
  });
});

describe('Link disabled exposure', () => {
  it('keeps aria-disabled and the link role when a caller passes its own', () => {
    const callerProps = {'aria-disabled': false, role: 'button'} as const;
    render(
      <Link href="/billing" isDisabled {...callerProps}>
        Billing
      </Link>,
    );
    const link = screen.getByText('Billing').closest('a') as HTMLElement;
    expect(link).toHaveAttribute('aria-disabled', 'true');
    expect(link).toHaveAttribute('role', 'link');
    expect(link).toHaveAttribute('tabindex', '0');
  });

  it('keeps aria-disabled and the button role on the button form when a caller passes its own', () => {
    const callerProps = {'aria-disabled': false, role: 'link'} as const;
    render(
      <Link onClick={() => {}} isDisabled {...callerProps}>
        Retry
      </Link>,
    );
    const button = screen.getByText('Retry').closest('button') as HTMLElement;
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).not.toHaveAttribute('role');
  });

  it('passes keys other than Enter and Space to the caller onKeyDown', () => {
    const onKeyDown = vi.fn();
    render(
      <Link href="/billing" isDisabled onKeyDown={onKeyDown}>
        Billing
      </Link>,
    );
    const link = screen.getByRole('link', {name: 'Billing'});
    fireEvent.keyDown(link, {key: 'Enter'});
    fireEvent.keyDown(link, {key: ' '});
    expect(onKeyDown).not.toHaveBeenCalled();
    fireEvent.keyDown(link, {key: 'Escape'});
    expect(onKeyDown).toHaveBeenCalledTimes(1);
    expect(onKeyDown.mock.calls[0][0].key).toBe('Escape');
  });
});

describe('Link inherited interactive role', () => {
  it('renders a button inside a button-role owner', () => {
    render(
      <InteractiveRoleContext value="button">
        <Link>Open menu</Link>
      </InteractiveRoleContext>,
    );
    const button = screen.getByRole('button', {name: 'Open menu'});
    expect(button.tagName).toBe('BUTTON');
    expect(button).toHaveAttribute('type', 'button');
  });

  it('renders the link component inside a link-role owner', () => {
    render(
      <InteractiveRoleContext value="link">
        <Link as={CustomLink}>Profile</Link>
      </InteractiveRoleContext>,
    );
    expect(screen.getByText('Profile').closest('a')).toHaveAttribute(
      'data-custom-link',
    );
  });

  it('renders the disabled anchor for a disabled Link inside a link-role owner', () => {
    render(
      <InteractiveRoleContext value="link">
        <Link href="/profile" as={CustomLink} isDisabled>
          Profile
        </Link>
      </InteractiveRoleContext>,
    );
    const link = screen.getByRole('link', {name: 'Profile'});
    expect(link).not.toHaveAttribute('data-custom-link');
    expect(link).not.toHaveAttribute('href');
    expect(link).toHaveAttribute('aria-disabled', 'true');
  });

  it('keeps focus while disabled, and renders an anchor that takes no focus when enabled inside a link-role owner with no href', () => {
    const fixture = (isDisabled: boolean) => (
      <InteractiveRoleContext value="link">
        <Link isDisabled={isDisabled}>Profile</Link>
      </InteractiveRoleContext>
    );
    const {rerender, container} = render(fixture(true));
    const disabled = screen.getByRole('link', {name: 'Profile'});
    disabled.focus();
    expect(disabled).toHaveFocus();
    rerender(fixture(false));
    const anchor = container.querySelector('a');
    expect(anchor).not.toHaveAttribute('href');
    expect(anchor).not.toHaveAttribute('tabindex');
  });

  it('renders a disabled button for a disabled Link with href inside a button-role owner', () => {
    render(
      <InteractiveRoleContext value="button">
        <Link href="/profile" isDisabled>
          Profile
        </Link>
      </InteractiveRoleContext>,
    );
    const button = screen.getByRole('button', {name: 'Profile'});
    expect(button.tagName).toBe('BUTTON');
    expect(button).toHaveAttribute('aria-disabled', 'true');
  });
});

describe('Link names and native attributes', () => {
  it('uses only the label as the name of an external link', () => {
    render(
      <Link href="https://example.com" isExternalLink label="Example site">
        Example
      </Link>,
    );
    expect(
      screen.getByRole('link', {name: 'Example site'}),
    ).toBeInTheDocument();
  });

  it('lets a caller aria-label replace the label', () => {
    render(
      <Link href="/docs" label="Documentation" aria-label="Product docs">
        Docs
      </Link>,
    );
    expect(screen.getByRole('link')).toHaveAttribute(
      'aria-label',
      'Product docs',
    );
  });

  it('passes referrerPolicy and download to the anchor', () => {
    render(
      <Link
        href="/report.csv"
        download="report.csv"
        referrerPolicy="no-referrer">
        Report
      </Link>,
    );
    const link = screen.getByRole('link', {name: 'Report'});
    expect(link).toHaveAttribute('referrerpolicy', 'no-referrer');
    expect(link).toHaveAttribute('download', 'report.csv');
  });

  it('adds caller className and style to the root and keeps the link target', () => {
    render(
      <Link href="/docs" className="caller-class" style={{marginInline: 4}}>
        Docs
      </Link>,
    );
    const link = screen.getByRole('link', {name: 'Docs'});
    expect(link.className).toContain('astryx-link');
    expect(link.className).toContain('caller-class');
    expect(link.style.marginInline).toBe('4px');
  });

  it('describes the link with its tooltip text', () => {
    render(
      <Link href="/settings" tooltip="Configure settings">
        Settings
      </Link>,
    );
    const link = screen.getByRole('link', {name: 'Settings'});
    const tooltip = getTooltip();
    expect(tooltip).toHaveTextContent('Configure settings');
    expect(link.getAttribute('aria-describedby')).toBe(tooltip.id);
  });

  it('adds no description when its tooltip repeats the link text', async () => {
    render(
      <Link href="/settings" tooltip="Settings">
        Settings
      </Link>,
    );
    const link = screen.getByRole('link', {name: 'Settings'});
    // The tooltip wires its trigger once the commit has run.
    await waitFor(() => expect(getTooltip()).toHaveTextContent('Settings'));
    expect(link).not.toHaveAttribute('aria-describedby');
  });
});

describe('Link caller handlers while disabled (spec:AST-085 FR2)', () => {
  it.each([
    ['a disabled anchor', {href: '/x'}],
    ['a disabled button form', {onClick: () => {}}],
  ])('%s runs no caller pointer, mouse or click handler', (_, own) => {
    const handlers = {
      onPointerDown: vi.fn(),
      onPointerUp: vi.fn(),
      onMouseDown: vi.fn(),
      onMouseEnter: vi.fn(),
    };
    render(
      <Link {...own} {...handlers} isDisabled>
        Docs
      </Link>,
    );
    const link = screen.getByText('Docs').closest('a, button') as HTMLElement;
    fireEvent.pointerDown(link);
    fireEvent.mouseDown(link);
    fireEvent.pointerUp(link);
    fireEvent.mouseEnter(link);
    fireEvent.click(link);
    for (const handler of Object.values(handlers)) {
      expect(handler).not.toHaveBeenCalled();
    }
  });

  it('passes a key other than Enter or Space to the caller', () => {
    const onKeyDown = vi.fn();
    render(
      <Link href="/x" isDisabled onKeyDown={onKeyDown}>
        Docs
      </Link>,
    );
    fireEvent.keyDown(screen.getByText('Docs').closest('a') as HTMLElement, {
      key: 'ArrowDown',
    });
    expect(onKeyDown).toHaveBeenCalledTimes(1);
  });
});
