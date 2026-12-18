// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Button.test.tsx
 * @input Uses vitest, @testing-library/react, Button component
 * @output Unit tests for Button component behavior
 * @position Testing; validates Button.tsx implementation
 *
 * SYNC: When Button.tsx changes, update tests to match new behavior
 */

import {readFileSync} from 'node:fs';
import {createRef, useRef, type ComponentPropsWithRef} from 'react';
import {describe, it, expect, onTestFinished, vi} from 'vitest';
import {
  render,
  screen,
  fireEvent,
  createEvent,
  act,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {Button} from './Button';
import {Icon} from '../Icon/Icon';
import * as stylex from '@stylexjs/stylex';
import {
  hasPressedArm,
  keepsPressOutsideCoarse,
  layerOnlyWhilePressed,
  releasesOnLayer,
  showsLayerPress,
} from '../__tests__/pressState';
import {PRESS_FADE_MS} from '../utils/pressGesture';
import {BROWSER_CLICK_WAIT_MS} from '../utils/browserClickWait';
import {
  __resetClickGuardForTest,
  __setEventTrustForTest,
} from '../utils/clickGuard';
import {Badge} from '../Badge/Badge';
import {useLongPress} from '../hooks/useLongPress';
import {Item} from '../Item/Item';
import {ButtonGroup} from '../ButtonGroup';
import {InputGroup} from '../InputGroup';
import {TextInput} from '../TextInput';
import {IconButton} from '../IconButton';
import {InternationalizationProvider} from '../i18n';
import {LinkProvider} from '../Link/LinkProvider';

const narrowRowProbe = stylex.create({
  rigid: {flexShrink: 0, minWidth: 'auto'},
});

describe('Button', () => {
  it('gives a Latin label its own direction, so a cut label keeps its start, and gives a right-to-left label its own right-to-left direction', () => {
    render(
      <div dir="rtl">
        <Button label="Monthly report" />
        <Button label="דוח חודשי" />
      </div>,
    );
    expect(screen.getByText('Monthly report')).toHaveAttribute('dir', 'ltr');
    expect(screen.getByText('דוח חודשי')).toHaveAttribute('dir', 'rtl');
    expect(screen.getByRole('button', {name: 'Monthly report'})).toBeTruthy();
  });

  it.each(['ltr', 'rtl'])(
    'leaves a label that mixes both scripts to the page on a %s page, as before',
    dir => {
      render(
        <div dir={dir}>
          <Button label="Invoice for שירה כהן" />
          <Button label="iPhone של דנה" />
        </div>,
      );
      expect(screen.getByText('Invoice for שירה כהן')).not.toHaveAttribute(
        'dir',
      );
      expect(screen.getByText('iPhone של דנה')).not.toHaveAttribute('dir');
    },
  );

  // Retained, narrowed: the shared contract proves the ROLE and the accessible
  // NAME in a real engine (button.role.exposed, button.name.exposed), which is
  // strictly stronger than asserting them here. What stays is the part it does
  // not own — that Button renders `label` as text a person can read, rather
  // than only as an accessible name.
  it('renders label as visible text', () => {
    render(<Button label="Click me" />);
    expect(screen.getByRole('button')).toHaveTextContent('Click me');
  });

  it('uses InputGroup end-cap geometry and keeps its keyboard ring above adjacent members', () => {
    const {rerender} = render(
      <InputGroup label="Visibility">
        <TextInput
          label="Audience"
          isLabelHidden
          value="Members"
          onChange={() => {}}
        />
        <Button label="Save" />
      </InputGroup>,
    );

    const addon = screen.getByRole('button', {name: 'Save'});
    expect(addon.className).toContain('baseGroupStyles.buttonAddon');
    expect(addon.className).toContain('groupEndStyles.inputGroupAddon');

    // jsdom cannot resolve this compound StyleX focus selector. Keep the
    // direct-child keyboard stacking rule explicit at its definition instead.
    const groupStylesSource = readFileSync(
      'packages/core/src/InputGroup/groupStyles.ts',
      'utf8',
    );
    expect(groupStylesSource).toContain(
      '`${DIRECT_INPUT_GROUP_ADDON}:focus-visible`',
    );
    expect(groupStylesSource).toMatch(
      /zIndex:\s*\{\s*default: null,\s*\[DIRECT_INPUT_GROUP_ADDON_FOCUS_VISIBLE\]: 2,/,
    );

    rerender(<Button label="Save" />);
    const standalone = screen.getByRole('button', {name: 'Save'});
    expect(standalone.className).not.toContain('groupStyles.buttonAddon');
  });

  it('renders children instead of label when provided', () => {
    render(<Button label="Accessible name">Custom content</Button>);
    const button = screen.getByRole('button');
    expect(button).toHaveTextContent('Custom content');
  });

  it('renders with different variants', () => {
    const {rerender} = render(<Button label="Primary" variant="primary" />);
    expect(screen.getByRole('button')).toBeInTheDocument();

    rerender(<Button label="Secondary" variant="secondary" />);
    expect(screen.getByRole('button')).toBeInTheDocument();

    rerender(<Button label="Ghost" variant="ghost" />);
    expect(screen.getByRole('button')).toBeInTheDocument();

    rerender(<Button label="Destructive" variant="destructive" />);
    expect(screen.getByRole('button')).toBeInTheDocument();
  });

  // Retained, narrowed: the shared contract proves an icon-only button HAS an
  // accessible name, computed by a real engine. What stays is Button's own
  // mapping — `isIconOnly` routes `label` to `aria-label` instead of to text,
  // and the icon is still rendered.
  it('maps label to aria-label and keeps the icon when icon-only', () => {
    render(
      <Button
        label="Settings"
        icon={<span data-testid="icon">⚙</span>}
        isIconOnly
      />,
    );
    const button = screen.getByRole('button');
    expect(button).toHaveAttribute('aria-label', 'Settings');
    expect(button).not.toHaveTextContent('Settings');
    expect(screen.getByTestId('icon')).toBeInTheDocument();
  });

  it('renders icon with text when both icon and children provided', () => {
    render(
      <Button label="Settings" icon={<span data-testid="icon">⚙</span>} />,
    );
    const button = screen.getByRole('button');
    expect(button).not.toHaveAttribute('aria-label');
    expect(button).toHaveTextContent('Settings');
    expect(screen.getByTestId('icon')).toBeInTheDocument();
  });

  it('shows isLoading state with spinner', () => {
    render(<Button label="Submit" isLoading />);
    const button = screen.getByRole('button');
    // Busy is aria-disabled (focusable), not native disabled — see #4871.
    expect(button).not.toBeDisabled();
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button.className).toContain('styles.inactive');
    expect(button.className).not.toContain('styles.disabled');
  });

  it('keeps the dimmed treatment for explicitly disabled buttons', () => {
    render(<Button label="Submit" isDisabled />);
    const button = screen.getByRole('button');
    expect(button).not.toHaveAttribute('disabled');
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button.className).toContain('styles.inactive');
    expect(button.className).toContain('styles.disabled');
  });

  it('keeps a caller-supplied aria-disabled and aria-busy', () => {
    render(<Button label="Assign" aria-disabled="true" aria-busy={true} />);
    const button = screen.getByRole('button', {name: 'Assign'});
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveAttribute('aria-busy', 'true');
  });

  it('sets aria-busy synchronously while clickAction is pending', async () => {
    // The spinner reveal is visually delayed (CSS animation-delay), but the
    // loading DOM state — aria-busy and aria-disabled — must not be delayed.
    const user = userEvent.setup();
    let resolveAction: (() => void) | undefined;
    const clickAction = vi.fn(
      async () =>
        new Promise<void>(resolve => {
          resolveAction = resolve;
        }),
    );
    render(<Button label="Save" clickAction={clickAction} />);
    const button = screen.getByRole('button');

    await user.click(button);
    expect(button).toHaveAttribute('aria-busy', 'true');
    // Busy is aria-disabled (focusable), not native disabled — see #4871.
    expect(button).not.toBeDisabled();
    expect(button).toHaveAttribute('aria-disabled', 'true');

    await act(async () => {
      resolveAction?.();
      await Promise.resolve();
    });
    expect(button).not.toHaveAttribute('aria-busy', 'true');
    expect(button).not.toBeDisabled();
    expect(button).not.toHaveAttribute('aria-disabled');
  });

  it('renders the loading spinner with the inherit shade for every variant (#2717)', () => {
    // The spinner must follow the button's resolved foreground color rather
    // than a hardcoded white, so it keeps contrast on themed variants like the
    // neutral theme's muted-red destructive button.
    for (const variant of [
      'primary',
      'secondary',
      'ghost',
      'destructive',
    ] as const) {
      const {container, unmount} = render(
        <Button label="Submit" variant={variant} isLoading />,
      );
      const spinner = container.querySelector('.astryx-spinner');
      expect(spinner).not.toBeNull();
      expect(spinner).toHaveAttribute('data-shade', 'inherit');
      unmount();
    }
  });

  it('handles click events', async () => {
    const user = userEvent.setup();
    const handleClick = vi.fn();
    render(<Button label="Click me" onClick={handleClick} />);

    await user.click(screen.getByRole('button'));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('does not fire click when disabled', async () => {
    const user = userEvent.setup();
    const handleClick = vi.fn();
    render(<Button label="Click me" isDisabled onClick={handleClick} />);

    await user.click(screen.getByRole('button'));
    expect(handleClick).not.toHaveBeenCalled();
  });

  it('does not fire click when loading', async () => {
    const user = userEvent.setup();
    const handleClick = vi.fn();
    render(<Button label="Click me" isLoading onClick={handleClick} />);

    await user.click(screen.getByRole('button'));
    expect(handleClick).not.toHaveBeenCalled();
  });

  it('forwards ref correctly', () => {
    const ref = vi.fn();
    render(<Button label="Test" ref={ref} />);
    expect(ref).toHaveBeenCalledWith(expect.any(HTMLButtonElement));
  });

  it('keeps its merged ref attached across unrelated rerenders', () => {
    const ref = vi.fn();
    const {rerender} = render(<Button label="Test" ref={ref} />);
    const button = screen.getByRole('button');
    expect(ref).toHaveBeenLastCalledWith(button);
    ref.mockClear();

    rerender(<Button label="Test" variant="primary" ref={ref} />);

    expect(ref).not.toHaveBeenCalled();
    expect(screen.getByRole('button')).toBe(button);
  });

  it.each([
    ['primary', 'accent'],
    ['destructive', 'error'],
  ] as const)(
    'gives a neutral Badge in a %s Button its fill pair inverted',
    (variant, fill) => {
      render(
        <Button
          label="Checkout"
          variant={variant}
          endContent={<Badge data-testid="count" label={3} />}
        />,
      );
      const button = getComputedStyle(screen.getByRole('button'));
      expect(button.getPropertyValue('--_button-fill')).toBe(
        `var(--color-${fill})`,
      );
      expect(button.getPropertyValue('--_button-on-fill')).toBe(
        `var(--color-on-${fill})`,
      );
      const badge = getComputedStyle(screen.getByTestId('count'));
      expect(badge.backgroundColor).toContain('--_button-on-fill');
      expect(badge.color).toContain('--_button-fill');
    },
  );

  it.each(['secondary', 'ghost'] as const)(
    'leaves a neutral Badge in a %s Button on its page colours',
    variant => {
      render(<Button label="Inbox" variant={variant} />);
      const button = getComputedStyle(screen.getByRole('button'));
      expect(button.getPropertyValue('--_button-fill')).toBe('');
      expect(button.getPropertyValue('--_button-on-fill')).toBe('');
    },
  );

  // endContent tests
  it('renders endContent after label', () => {
    render(
      <Button
        label="Click me"
        endContent={<Badge data-testid="end" label={3} />}
      />,
    );
    const button = screen.getByRole('button');
    expect(button).toHaveTextContent('Click me');
    expect(screen.getByTestId('end')).toBeInTheDocument();
    expect(screen.getByTestId('end')).toHaveTextContent('3');
  });

  it('renders endContent with children', () => {
    render(
      <Button
        label="Accessible name"
        endContent={<Badge data-testid="end" label="New" />}>
        Custom content
      </Button>,
    );
    const button = screen.getByRole('button');
    expect(button).toHaveTextContent('Custom content');
    expect(screen.getByTestId('end')).toBeInTheDocument();
  });

  it('renders endContent with icon and children', () => {
    render(
      <Button
        label="Settings"
        icon={<span data-testid="icon">⚙</span>}
        endContent={<Badge data-testid="end" label="New" />}
      />,
    );
    const button = screen.getByRole('button');
    expect(screen.getByTestId('icon')).toBeInTheDocument();
    expect(button).toHaveTextContent('Settings');
    expect(screen.getByTestId('end')).toBeInTheDocument();
  });

  it('does not render endContent for icon-only buttons', () => {
    render(
      <Button
        label="Settings"
        icon={<span data-testid="icon">⚙</span>}
        endContent={<Badge data-testid="end" label={3} />}
        isIconOnly
      />,
    );
    expect(screen.getByTestId('icon')).toBeInTheDocument();
    expect(screen.queryByTestId('end')).not.toBeInTheDocument();
  });

  it('wraps endContent in a container for color inheritance', () => {
    render(
      <Button
        label="Test"
        endContent={<Badge data-testid="end" label={3} />}
      />,
    );
    const badge = screen.getByTestId('end');
    // The badge should be inside a wrapper span that inherits color
    const wrapper = badge.parentElement;
    expect(wrapper?.tagName).toBe('SPAN');
  });

  it('hides endContent content when loading', () => {
    render(
      <Button
        label="Submit"
        isLoading
        endContent={<Badge data-testid="end" label={3} />}
      />,
    );
    // endContent should still be in the DOM
    expect(screen.getByTestId('end')).toBeInTheDocument();
    // Busy is aria-disabled (focusable), not native disabled — see #4871.
    const button = screen.getByRole('button');
    expect(button).not.toBeDisabled();
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveAttribute('aria-busy', 'true');
  });

  it('renders astryx-* classes and data attributes for theme targeting', () => {
    render(<Button label="Test" variant="secondary" size="sm" />);
    const button = screen.getByRole('button');
    expect(button.className).toContain('astryx-button');
    expect(button).toHaveAttribute('data-variant', 'secondary');
    expect(button).toHaveAttribute('data-size', 'sm');
  });

  it('applies string width as-is', () => {
    render(<Button label="Sign in" width="100%" />);
    const button = screen.getByRole('button');
    // StyleX compiles the dynamic width to an inline CSS custom property.
    expect(button.getAttribute('style')).toContain('100%');
    expect(button.className).toContain('dynamicStyles.width');
  });

  it('applies numeric width as pixels', () => {
    render(<Button label="Sign in" width={240} />);
    expect(screen.getByRole('button').getAttribute('style')).toContain('240');
  });

  it('omits width styling when the prop is not provided', () => {
    render(<Button label="Sign in" />);
    expect(screen.getByRole('button').className).not.toContain(
      'dynamicStyles.width',
    );
  });

  it('applies width when rendered as a link via href', () => {
    render(<Button label="Sign in" href="https://example.com" width="100%" />);
    expect(
      screen.getByRole('link', {name: 'Sign in'}).getAttribute('style'),
    ).toContain('100%');
  });

  // P0: onClick fires before clickAction, clickAction respects preventDefault
  it('fires onClick before clickAction', async () => {
    const user = userEvent.setup();
    const order: string[] = [];
    const handleClick = vi.fn(() => {
      order.push('onClick');
    });
    const handleAction = vi.fn(() => {
      order.push('clickAction');
    });
    render(
      <Button label="Test" onClick={handleClick} clickAction={handleAction} />,
    );

    await user.click(screen.getByRole('button'));
    expect(handleClick).toHaveBeenCalledTimes(1);
    expect(handleAction).toHaveBeenCalledTimes(1);
    expect(order).toEqual(['onClick', 'clickAction']);
  });

  it('does not call clickAction when onClick calls preventDefault', async () => {
    const user = userEvent.setup();
    const handleClick = vi.fn((e: React.MouseEvent) => e.preventDefault());
    const handleAction = vi.fn();
    render(
      <Button label="Test" onClick={handleClick} clickAction={handleAction} />,
    );

    await user.click(screen.getByRole('button'));
    expect(handleClick).toHaveBeenCalledTimes(1);
    expect(handleAction).not.toHaveBeenCalled();
  });

  it('fires clickAction once on a fast double-click (no double-submit)', async () => {
    let resolveAction: (() => void) | undefined;
    const handleAction = vi.fn(
      async () =>
        new Promise<void>(resolve => {
          resolveAction = resolve;
        }),
    );
    render(<Button label="Pay" clickAction={handleAction} />);

    const button = screen.getByRole('button');
    await act(async () => {
      fireEvent.click(button);
      fireEvent.click(button);
    });
    expect(handleAction).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveAction?.();
      await Promise.resolve();
    });
  });

  it('stays clickable (not disabled) while a clickAction is pending when isInterruptible', async () => {
    const user = userEvent.setup();
    let resolveAction: (() => void) | undefined;
    const clickAction = vi.fn(
      async () =>
        new Promise<void>(resolve => {
          resolveAction = resolve;
        }),
    );
    render(<Button label="Toggle" isInterruptible clickAction={clickAction} />);
    const button = screen.getByRole('button');

    await user.click(button);
    // Loading is announced via aria-busy, but the button is not disabled so it
    // can be re-clicked to interrupt the in-flight action.
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).not.toBeDisabled();

    await act(async () => {
      resolveAction?.();
      await Promise.resolve();
    });
    expect(button).not.toHaveAttribute('aria-busy', 'true');
    expect(button).not.toBeDisabled();
  });

  it('re-fires clickAction on re-click while pending when isInterruptible (no dedupe)', async () => {
    // Unlike the fire-once default, an interruptible action is not deduped: a
    // re-click while pending starts a fresh action that interrupts the prior.
    const resolvers: (() => void)[] = [];
    const clickAction = vi.fn(
      async () =>
        new Promise<void>(resolve => {
          resolvers.push(resolve);
        }),
    );
    render(<Button label="Toggle" isInterruptible clickAction={clickAction} />);

    const button = screen.getByRole('button');
    await act(async () => {
      fireEvent.click(button);
    });
    await act(async () => {
      fireEvent.click(button);
    });
    expect(clickAction).toHaveBeenCalledTimes(2);

    await act(async () => {
      resolvers.forEach(resolve => resolve());
      await Promise.resolve();
    });
  });

  // type/name/value/form props
  it('defaults type to button', () => {
    render(<Button label="Test" />);
    expect(screen.getByRole('button')).toHaveAttribute('type', 'button');
  });

  it('passes type=submit', () => {
    render(<Button label="Submit" type="submit" />);
    expect(screen.getByRole('button')).toHaveAttribute('type', 'submit');
  });

  it('withholds name while disabled so FormData omits the submitter (spec:AST-085 FR3)', () => {
    const {rerender} = render(
      <form data-testid="form">
        <Button label="Save" type="submit" name="intent" value="save" />
      </form>,
    );
    const form = screen.getByTestId<HTMLFormElement>('form');
    const enabledButton = screen.getByRole('button', {name: 'Save'});
    expect(enabledButton).toHaveAttribute('name', 'intent');
    expect(new FormData(form, enabledButton).get('intent')).toBe('save');

    rerender(
      <form data-testid="form">
        <Button
          label="Save"
          type="submit"
          name="intent"
          value="save"
          isDisabled
        />
      </form>,
    );
    const disabledButton = screen.getByRole('button', {name: 'Save'});
    expect(disabledButton).not.toHaveAttribute('name');
    expect(disabledButton).toHaveAttribute('aria-disabled', 'true');
    expect(disabledButton).not.toHaveAttribute('disabled');
    expect(new FormData(form, disabledButton).get('intent')).toBeNull();

    rerender(
      <form data-testid="form">
        <ButtonGroup label="Actions" isDisabled>
          <Button label="Save" type="submit" name="intent" value="save" />
        </ButtonGroup>
      </form>,
    );
    const groupDisabledButton = screen.getByRole('button', {name: 'Save'});
    expect(groupDisabledButton).not.toHaveAttribute('name');
    expect(groupDisabledButton).toHaveAttribute('aria-disabled', 'true');
    expect(groupDisabledButton).not.toHaveAttribute('disabled');
    expect(new FormData(form, groupDisabledButton).get('intent')).toBeNull();
  });

  describe('tooltip as description (FR12)', () => {
    it('describes the button by a tooltip that adds to its name', () => {
      render(<Button label="Save" tooltip="Save your changes" />);
      const button = screen.getByRole('button', {name: 'Save'});
      expect(button).toHaveAccessibleDescription('Save your changes');
    });

    it('adds no description when the tooltip repeats the visible name', () => {
      render(<Button label="Close" tooltip=" Close " />);
      const button = screen.getByRole('button', {name: 'Close'});
      expect(button).not.toHaveAttribute('aria-describedby');
    });

    it('adds no description when an icon-only tooltip repeats its label', () => {
      render(
        <Button
          label="Close"
          tooltip="Close"
          icon={<span>x</span>}
          isIconOnly
        />,
      );
      const button = screen.getByRole('button', {name: 'Close'});
      expect(button).not.toHaveAttribute('aria-describedby');
      // No hidden copy either, so browse mode reads the name once.
      expect(
        document.querySelector('span[hidden][id$="-description"]'),
      ).toBeNull();
    });

    it('describes the button with a hidden copy of a tooltip that adds to the name', () => {
      render(
        <Button
          label="Close"
          tooltip="Close the panel"
          icon={<span>x</span>}
          isIconOnly
        />,
      );
      const button = screen.getByRole('button', {name: 'Close'});
      expect(button).toHaveAccessibleDescription('Close the panel');
      const description = document.getElementById(
        button.getAttribute('aria-describedby') ?? '',
      );
      expect(description).toHaveAttribute('hidden');
      expect(button).not.toContainElement(description);
      // No layer until the first show.
      expect(screen.queryByRole('tooltip', {hidden: true})).toBeNull();
    });

    it('keeps the description when the tooltip is only part of the name', () => {
      // FR12's public rule is equality: a tooltip with fewer words than the
      // name still describes the Button.
      render(
        <Button
          label="Dismiss banner"
          tooltip="Dismiss"
          icon={<span>x</span>}
          isIconOnly
        />,
      );
      const button = screen.getByRole('button', {name: 'Dismiss banner'});
      expect(button).toHaveAccessibleDescription('Dismiss');
    });

    it('keeps a caller description when the tooltip repeats the name', () => {
      render(
        <>
          <span id="hint">Closes the panel</span>
          <Button label="Close" tooltip="Close" aria-describedby="hint" />
        </>,
      );
      const button = screen.getByRole('button', {name: 'Close'});
      expect(button).toHaveAttribute('aria-describedby', 'hint');
    });

    it('keeps the description when aria-labelledby names the button', () => {
      render(
        <>
          <span id="close-name">Close the editor</span>
          <Button
            label="Close"
            tooltip="Close"
            icon={<span>x</span>}
            isIconOnly
            aria-labelledby="close-name"
          />
        </>,
      );
      const button = screen.getByRole('button', {name: 'Close the editor'});
      expect(button).toHaveAccessibleDescription('Close');
    });

    it('adds no description when a decorative Icon sits beside a repeated label', () => {
      render(
        <Button label="Edit" icon={<Icon icon="close" />} tooltip="Edit" />,
      );
      const button = screen.getByRole('button', {name: 'Edit'});
      expect(button).not.toHaveAttribute('aria-describedby');
    });

    it('adds no description when a decorative Icon ends a repeated label', () => {
      render(
        <Button
          label="Sort"
          endContent={<Icon icon="close" />}
          tooltip="Sort"
        />,
      );
      const button = screen.getByRole('button', {name: 'Sort'});
      expect(button).not.toHaveAttribute('aria-describedby');
    });

    it('keeps the description when endContent adds to the name', () => {
      render(
        <Button
          label="Messages"
          tooltip="Messages"
          endContent={<span>3</span>}
        />,
      );
      const button = screen.getByRole('button', {name: 'Messages 3'});
      expect(button).toHaveAccessibleDescription('Messages');
    });

    it('compares with a caller aria-label, not the visible text', () => {
      render(
        <Button label="Clear" aria-label="Clear Search" tooltip="Clear" />,
      );
      const button = screen.getByRole('button', {name: 'Clear Search'});
      expect(button).toHaveAccessibleDescription('Clear');
    });
  });

  it('uses aria-disabled instead of disabled when tooltip is present and button is disabled', () => {
    render(<Button label="Test" tooltip="Reason disabled" isDisabled />);
    const button = screen.getByRole('button');
    // Should NOT have native disabled (so it stays focusable for tooltip)
    expect(button).not.toHaveAttribute('disabled');
    expect(button).toHaveAttribute('aria-disabled', 'true');
  });

  it('does not fire handlers when aria-disabled via tooltip', async () => {
    const user = userEvent.setup();
    const handleClick = vi.fn();
    render(
      <Button
        label="Test"
        tooltip="Reason disabled"
        isDisabled
        onClick={handleClick}
      />,
    );
    await user.click(screen.getByRole('button'));
    expect(handleClick).not.toHaveBeenCalled();
  });

  it('suppresses activation keys but passes other keys when aria-disabled via tooltip', async () => {
    const user = userEvent.setup();
    const handleKeyDown = vi.fn();
    render(
      <Button
        label="Test"
        tooltip="Reason disabled"
        isDisabled
        onKeyDown={handleKeyDown}
      />,
    );
    const button = screen.getByRole('button');
    button.focus();
    await user.keyboard('{Enter}');
    // Activation keys (Enter) should be suppressed
    expect(handleKeyDown).not.toHaveBeenCalled();

    // Non-activation keys (Escape) should reach consumer handler
    await user.keyboard('{Escape}');
    expect(handleKeyDown).toHaveBeenCalledTimes(1);
  });

  it('uses aria-disabled instead of disabled while isLoading, so the button stays focusable (#4871)', () => {
    render(<Button label="Save" isLoading />);
    const button = screen.getByRole('button');
    // Native disabled would move focus to <body> the moment the action
    // starts, losing the keyboard user's place — busy must stay
    // aria-disabled + focusable per the "Disabled vs Busy" convention.
    expect(button).not.toHaveAttribute('disabled');
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveAttribute('aria-busy', 'true');
    button.focus();
    expect(button).toHaveFocus();
  });

  it('does not fire onClick while aria-disabled via isLoading', async () => {
    const user = userEvent.setup();
    const handleClick = vi.fn();
    render(<Button label="Save" isLoading onClick={handleClick} />);
    await user.click(screen.getByRole('button'));
    expect(handleClick).not.toHaveBeenCalled();
  });

  it('does not let a click on a busy button reach a wrapping ancestor handler', async () => {
    // A native `disabled` element never dispatches a click, so it never
    // reaches an ancestor either. aria-disabled (busy-only) is a real,
    // interactive element that still dispatches one — preventDefault alone
    // only cancels the button's own default action, not propagation, so
    // an unrelated wrapper (a clickable row/card/backdrop) would otherwise
    // still fire.
    const user = userEvent.setup();
    const ancestorClick = vi.fn();
    render(
      <div onClick={ancestorClick}>
        <Button label="Save" isLoading />
      </div>,
    );
    await user.click(screen.getByRole('button'));
    expect(ancestorClick).not.toHaveBeenCalled();
  });

  it('does not let a click on a busy-only anchor Button reach a wrapping ancestor handler', async () => {
    const user = userEvent.setup();
    const ancestorClick = vi.fn();
    render(
      <div onClick={ancestorClick}>
        <Button label="Docs" href="https://example.com" isLoading />
      </div>,
    );
    await user.click(screen.getByRole('link'));
    expect(ancestorClick).not.toHaveBeenCalled();
  });

  it('suppresses activation keys but passes other keys while aria-disabled via isLoading', async () => {
    const user = userEvent.setup();
    const handleKeyDown = vi.fn();
    const handleKeyUpCapture = vi.fn();
    render(
      <Button
        label="Save"
        isLoading
        onKeyDown={handleKeyDown}
        onKeyUpCapture={handleKeyUpCapture}
      />,
    );
    const button = screen.getByRole('button');
    button.focus();
    await user.keyboard('{Enter}');
    expect(handleKeyDown).not.toHaveBeenCalled();

    await user.keyboard('{Escape}');
    expect(handleKeyDown).toHaveBeenCalledTimes(1);
    expect(handleKeyUpCapture).toHaveBeenCalledWith(
      expect.objectContaining({key: 'Escape'}),
    );
  });

  it('suppresses activation keys but passes other keys on a busy-only anchor Button', async () => {
    // The button-rendered path suppresses Enter/Space while aria-disabled;
    // the anchor-rendered path (href set, busy-only) shares the same
    // handleKeyDown but only wires onClick, so a consumer onKeyDown still
    // received Enter/Space on a busy link.
    const user = userEvent.setup();
    const handleKeyDown = vi.fn();
    render(
      <Button
        label="Docs"
        href="https://example.com"
        isLoading
        onKeyDown={handleKeyDown}
      />,
    );
    const link = screen.getByRole('link');
    link.focus();
    await user.keyboard('{Enter}');
    expect(handleKeyDown).not.toHaveBeenCalled();

    await user.keyboard('{Escape}');
    expect(handleKeyDown).toHaveBeenCalledTimes(1);
  });

  describe('a held Enter key', () => {
    it('cancels the auto-repeated keydowns and leaves the first one alone', () => {
      render(<Button label="Add" />);
      const button = screen.getByRole('button');

      // fireEvent returns false when the event's default was prevented, which
      // is what stops the native button from clicking again.
      expect(fireEvent.keyDown(button, {key: 'Enter'})).toBe(true);
      expect(fireEvent.keyDown(button, {key: 'Enter', repeat: true})).toBe(
        false,
      );
    });

    it('still lets a caller onKeyDown see the repeats', () => {
      const onKeyDown = vi.fn();
      render(<Button label="Add" onKeyDown={onKeyDown} />);
      const button = screen.getByRole('button');

      fireEvent.keyDown(button, {key: 'Enter'});
      fireEvent.keyDown(button, {key: 'Enter', repeat: true});

      expect(onKeyDown).toHaveBeenCalledTimes(2);
    });

    it('does not cancel a repeated key that is not Enter', () => {
      render(<Button label="Add" />);
      const button = screen.getByRole('button');

      expect(fireEvent.keyDown(button, {key: 'ArrowDown', repeat: true})).toBe(
        true,
      );
    });

    it('cancels the repeats on a Button that renders as a link', () => {
      render(<Button label="Docs" href="https://example.com" />);
      const link = screen.getByRole('link');

      expect(fireEvent.keyDown(link, {key: 'Enter', repeat: true})).toBe(false);
    });
  });

  it('uses aria-disabled (not native disabled) when isDisabled, even without a tooltip (AST-085)', () => {
    render(<Button label="Save" isDisabled />);
    const button = screen.getByRole('button');
    expect(button).not.toHaveAttribute('disabled');
    expect(button).toHaveAttribute('aria-disabled', 'true');
  });

  it('uses aria-disabled (not native disabled) when isDisabled and isLoading are both true', () => {
    render(<Button label="Save" isDisabled isLoading />);
    const button = screen.getByRole('button');
    expect(button).not.toHaveAttribute('disabled');
    expect(button).toHaveAttribute('aria-disabled', 'true');
  });

  it('has a live region that announces loading state', () => {
    const {rerender} = render(<Button label="Submit" />);
    const button = screen.getByRole('button');
    const liveRegion = button.querySelector('[role="status"]');
    expect(liveRegion).toBeInTheDocument();
    expect(liveRegion).toHaveTextContent('');

    rerender(<Button label="Submit" isLoading />);
    expect(liveRegion).toHaveTextContent('Loading');
  });

  it('mounts the loading live region empty when first rendered loading, then fills it (spec:AST-086 FR3)', async () => {
    render(<Button label="Submit" isLoading />);
    const button = screen.getByRole('button');
    // The Spinner also has role="status", so grab the live region explicitly.
    const regions = button.querySelectorAll('[role="status"]');
    const liveRegion = regions[regions.length - 1];
    expect(liveRegion).toHaveTextContent('');
    await waitFor(() => expect(liveRegion).toHaveTextContent('Loading'));
  });

  it('localizes the loading announcement through the i18n catalog', async () => {
    render(
      <InternationalizationProvider
        locale="fr"
        overrides={{fr: {'@astryx.button.loading': 'Chargement'}}}>
        <Button label="Submit" isLoading />
      </InternationalizationProvider>,
    );
    const button = screen.getByRole('button');
    // The Spinner also has role="status", so grab the live region explicitly.
    const regions = button.querySelectorAll('[role="status"]');
    const liveRegion = regions[regions.length - 1];
    await waitFor(() => expect(liveRegion).toHaveTextContent('Chargement'));
  });

  it('puts no display: contents element between the Button and its label', () => {
    // WebKit before macOS 15 drops an accessible name computed through a
    // `display: contents` element, so VoiceOver read the Button as unnamed.
    render(
      <Button label="Save" icon={<span>+</span>} endContent={<span>3</span>} />,
    );
    const button = screen.getByRole('button');
    for (
      let el = screen.getByText('Save').parentElement;
      el != null && el !== button;
      el = el.parentElement
    ) {
      expect(getComputedStyle(el).display).not.toBe('contents');
    }
  });

  describe('default size geometry (FR4)', () => {
    const callerStyles = stylex.create({
      short: {height: '20px', paddingBlock: 0},
    });

    // A caller's height decides a labelled button's height, as before the
    // button grew with its label: no minimum holds it at the element size.
    it("keeps a caller's height on a labelled button", () => {
      render(<Button label="More" size="sm" xstyle={callerStyles.short} />);
      const button = screen.getByRole('button', {name: 'More'});
      const computed = getComputedStyle(button);
      expect(computed.height).toBe('20px');
      expect(['', '0px', 'auto']).toContain(computed.minHeight);
    });

    it('pads a labelled button by its block padding, as before', () => {
      render(<Button label="Save" size="sm" />);
      const computed = getComputedStyle(
        screen.getByRole('button', {name: 'Save'}),
      );
      expect(computed.paddingBlock).toBe('var(--spacing-2)');
      expect(['', '0px', 'auto']).toContain(computed.minHeight);
    });
  });

  describe('in a narrow row', () => {
    // jsdom has no layout, so these assert the computed declarations that
    // produce the behavior. The real-browser widths are in the PR evidence.
    it('lets a labelled button shrink so its label truncates', () => {
      render(<Button label="A very long button label that should truncate" />);
      const style = getComputedStyle(screen.getByRole('button'));
      expect(style.minWidth).toBe('0');
      expect(style.maxWidth).toBe('100%');
      const label = screen.getByText(
        'A very long button label that should truncate',
      );
      expect(getComputedStyle(label).textOverflow).toBe('ellipsis');
      expect(getComputedStyle(label).overflow).toBe('hidden');
    });

    it('lets the content box shrink too, so the label inside it truncates', () => {
      render(<Button label="A very long button label that should truncate" />);
      const box = screen.getByText(
        'A very long button label that should truncate',
      ).parentElement!;
      const style = getComputedStyle(box);
      expect(style.minWidth).toBe('0');
      expect(style.flexShrink).toBe('1');
    });

    it('keeps the default flex-shrink so a row can shrink the button', () => {
      render(<Button label="Save" icon={<span>+</span>} />);
      const style = getComputedStyle(screen.getByRole('button'));
      // No opt-out: a labelled button (with or without an icon) shrinks.
      expect(style.flexShrink).not.toBe('0');
    });

    it('keeps an icon-only button square instead of shrinking it', () => {
      render(<Button label="Settings" icon={<span>⚙</span>} isIconOnly />);
      const style = getComputedStyle(screen.getByRole('button'));
      expect(style.flexShrink).toBe('0');
      expect(style.maxWidth).toBe('none');
      expect(style.aspectRatio).toBe('var(--button-icon-only-aspect)');
    });

    it('keeps IconButton square too, since it renders the icon-only mode', () => {
      render(<IconButton label="More actions" icon={<span>⋯</span>} />);
      const style = getComputedStyle(
        screen.getByRole('button', {name: 'More actions'}),
      );
      expect(style.flexShrink).toBe('0');
      expect(style.maxWidth).toBe('none');
    });

    it('caps an explicit width at the container instead of dropping it', () => {
      render(<Button label="Sign in" width={240} />);
      const button = screen.getByRole('button');
      expect(button.getAttribute('style')).toContain('240');
      expect(getComputedStyle(button).maxWidth).toBe('100%');
    });

    it('applies the same cap in link mode', () => {
      render(<Button label="Read the full release notes" href="#notes" />);
      const style = getComputedStyle(
        screen.getByRole('link', {name: 'Read the full release notes'}),
      );
      expect(style.minWidth).toBe('0');
      expect(style.maxWidth).toBe('100%');
    });

    it('shrinks inside a ButtonGroup like a standalone button', () => {
      render(
        <ButtonGroup label="Draft actions">
          <Button label="Save changes to draft" />
          <Button label="Discard" />
        </ButtonGroup>,
      );
      const style = getComputedStyle(
        screen.getByRole('button', {name: 'Save changes to draft'}),
      );
      expect(style.minWidth).toBe('0');
      expect(style.maxWidth).toBe('100%');
    });

    it('lets xstyle restore a rigid button', () => {
      render(<Button label="Cancel" xstyle={narrowRowProbe.rigid} />);
      const style = getComputedStyle(screen.getByRole('button'));
      expect(style.flexShrink).toBe('0');
      expect(style.minWidth).toBe('auto');
    });
  });

  describe('elevation', () => {
    it('reflects each elevation level as a theme attribute', () => {
      const attrFor = (elevation: 'none' | 'low' | 'med' | 'high') => {
        const {container} = render(
          <Button label="Save" elevation={elevation} />,
        );
        return container
          .querySelector('button')!
          .getAttribute('data-elevation');
      };
      expect(attrFor('none')).toBe('none');
      expect(attrFor('low')).toBe('low');
      expect(attrFor('med')).toBe('med');
      expect(attrFor('high')).toBe('high');
    });

    it('renders a distinct class for each elevation level', () => {
      const classFor = (elevation: 'none' | 'low' | 'med' | 'high') => {
        const {container} = render(
          <Button label="Save" elevation={elevation} />,
        );
        return container.querySelector('button')!.className;
      };
      const classes = new Set([
        classFor('none'),
        classFor('low'),
        classFor('med'),
        classFor('high'),
      ]);
      expect(classes.size).toBe(4);
    });

    it('defaults to flat (elevation none)', () => {
      const {container} = render(<Button label="Save" />);
      const button = container.querySelector('button')!;
      expect(button).toHaveAttribute('data-elevation', 'none');
      const {container: none} = render(
        <Button label="Save" elevation="none" />,
      );
      expect(button.className).toBe(none.querySelector('button')!.className);
    });
  });

  it('exposes aria-busy on the link-rendered button while loading', () => {
    render(
      <Button
        label="Docs"
        href="https://example.com"
        isLoading
        isInterruptible
      />,
    );
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('aria-busy', 'true');
  });

  it('does not set aria-busy on the link-rendered button when not loading', () => {
    render(<Button label="Docs" href="https://example.com" />);
    const link = screen.getByRole('link');
    expect(link).not.toHaveAttribute('aria-busy');
  });

  it('stays an anchor while busy-only, not a disabled <button> fallback (#4871)', () => {
    // Non-interruptible busy is exactly the isBusyOnlyDisabled case: not
    // isDisabled, blocked only because a fire-once action is in flight.
    // Swapping the element to <button disabled> here would drop focus the
    // same way the native disabled attribute did (credit @AKnassa, #4879).
    render(<Button label="Docs" href="https://example.com" isLoading />);
    const link = screen.getByRole('link', {name: 'Docs'});
    expect(link.tagName).toBe('A');
    expect(link).toHaveAttribute('href', 'https://example.com');
    expect(link).toHaveAttribute('aria-busy', 'true');
    expect(link).toHaveAttribute('aria-disabled', 'true');
    expect(link).not.toHaveAttribute('disabled');
  });

  it('keeps a busy-only anchor focusable and guards its navigation', () => {
    render(<Button label="Docs" href="https://example.com" isLoading />);
    const link = screen.getByRole('link', {name: 'Docs'});
    link.focus();
    expect(link).toHaveFocus();

    const event = createEvent.click(link);
    fireEvent(link, event);
    expect(event.defaultPrevented).toBe(true);
  });

  it.each([
    {platform: 'MacIntel', newTab: 'metaKey', other: 'ctrlKey'},
    {platform: 'iPhone', newTab: 'metaKey', other: 'ctrlKey'},
    {platform: 'Linux x86_64', newTab: 'ctrlKey', other: 'metaKey'},
    {platform: 'Win32', newTab: 'ctrlKey', other: 'metaKey'},
  ] as const)(
    'on $platform leaves only a $newTab click on a busy-only anchor to the browser, and runs no activation for any click',
    ({platform, newTab, other}) => {
      const platformSpy = vi
        .spyOn(navigator, 'platform', 'get')
        .mockReturnValue(platform);
      const handleClick = vi.fn();
      const handleAction = vi.fn();
      const ancestorClick = vi.fn();
      render(
        <div onClick={ancestorClick}>
          <Button
            label="Docs"
            href="https://example.com"
            isLoading
            onClick={handleClick}
            clickAction={handleAction}
          />
        </div>,
      );
      const link = screen.getByRole('link', {name: 'Docs'});
      const isCancelled = (modifier?: 'ctrlKey' | 'metaKey') => {
        const event = createEvent.click(
          link,
          modifier ? {[modifier]: true} : {},
        );
        fireEvent(link, event);
        return event.defaultPrevented;
      };

      expect(isCancelled(newTab)).toBe(false);
      expect(isCancelled(other)).toBe(true);
      expect(isCancelled()).toBe(true);
      expect(handleClick).not.toHaveBeenCalled();
      expect(handleAction).not.toHaveBeenCalled();
      expect(ancestorClick).not.toHaveBeenCalled();
      platformSpy.mockRestore();
    },
  );

  it('still cancels a Control-click on a busy button that is not a link', () => {
    render(<Button label="Save" isLoading />);
    const button = screen.getByRole('button');

    const event = createEvent.click(button, {ctrlKey: true});
    fireEvent(button, event);

    expect(event.defaultPrevented).toBe(true);
  });

  it('keeps focus and explicit tab order when a disabled href Button falls back to a button', async () => {
    const user = userEvent.setup();
    const ref = createRef<HTMLButtonElement>();
    const view = (isDisabled: boolean) => (
      <>
        <Button
          ref={ref}
          label="Docs"
          href="#docs"
          isDisabled={isDisabled}
          tabIndex={-1}
        />
        <button type="button">After</button>
      </>
    );
    const {rerender} = render(view(false));
    act(() => screen.getByRole('link').focus());
    rerender(view(true));
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    const button = screen.getByRole('button', {name: 'Docs'});
    expect(button).not.toHaveAttribute('disabled');
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveAttribute('tabindex', '-1');
    expect(button).toHaveFocus();
    expect(ref.current).toBe(button);
    await user.tab();
    const after = screen.getByRole('button', {name: 'After'});
    expect(after).toHaveFocus();
    rerender(view(false));
    expect(after).toHaveFocus();
    expect(screen.getByRole('link')).toHaveAttribute('href', '#docs');
  });

  it('keeps focus across disablement without a provider router forwarding its ref', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const clickAction = vi.fn();
    const router = vi.fn(
      ({
        ref: _ref,
        href,
        to,
        ...props
      }: ComponentPropsWithRef<'a'> & {to?: string}) => {
        if (href == null) {
          throw new Error('Router requires an href');
        }
        return <a {...props} href={href} data-destination={to} />;
      },
    );
    const view = (isDisabled: boolean) => (
      <LinkProvider component={router}>
        <Button
          label="Docs"
          href="#docs"
          isDisabled={isDisabled}
          onClick={onClick}
          clickAction={clickAction}
        />
      </LinkProvider>
    );
    const {rerender} = render(view(false));
    await user.tab();
    router.mockClear();
    rerender(view(true));
    const disabled = screen.getByRole('button', {name: 'Docs'});
    expect(disabled).toHaveFocus();
    expect(router).not.toHaveBeenCalled();
    expect(disabled).not.toHaveAttribute('href');
    await user.keyboard('{Enter} ');
    await user.click(disabled);
    expect(onClick).not.toHaveBeenCalled();
    expect(clickAction).not.toHaveBeenCalled();
    rerender(view(false));
    const enabled = screen.getByRole('link');
    expect(enabled).toHaveFocus();
    expect(enabled).toHaveAttribute('data-destination', '#docs');
    await user.click(enabled);
    expect(onClick).toHaveBeenCalledOnce();
    expect(clickAction).toHaveBeenCalledOnce();
  });

  it('keeps the focused router link and its destination while busy', () => {
    const Router = ({
      to,
      ...props
    }: ComponentPropsWithRef<'a'> & {to?: string}) => (
      <a {...props} data-destination={to} />
    );
    const view = (isLoading: boolean) => (
      <Button
        label="Docs"
        href="#docs"
        as={Router}
        target="_blank"
        rel="external"
        isLoading={isLoading}
      />
    );
    const {rerender} = render(view(false));
    const link = screen.getByRole('link', {name: 'Docs'});
    act(() => link.focus());
    rerender(view(true));
    expect(link).toHaveFocus();
    expect(link).toHaveAttribute('data-destination', '#docs');
    expect(link).toHaveAttribute('href', '#docs');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'external');
  });

  it('withholds disabled activation callbacks but preserves focus and non-activation key handling', () => {
    const activate = vi.fn();
    const inspect = vi.fn();
    render(
      <Button
        label="Save"
        isDisabled
        onClickCapture={activate}
        onDoubleClick={activate}
        onAuxClick={activate}
        onPointerDown={activate}
        onKeyDown={activate}
        onKeyDownCapture={activate}
        onKeyUp={activate}
        onKeyUpCapture={activate}
        onFocus={inspect}
        onBlur={inspect}
      />,
    );
    const button = screen.getByRole('button');
    fireEvent.click(button);
    fireEvent.doubleClick(button);
    fireEvent.pointerDown(button);
    fireEvent(
      button,
      new MouseEvent('auxclick', {bubbles: true, cancelable: true, button: 1}),
    );
    expect(fireEvent.keyDown(button, {key: 'Enter'})).toBe(false);
    fireEvent.keyUp(button, {key: 'Enter'});
    expect(fireEvent.keyDown(button, {key: ' '})).toBe(false);
    fireEvent.keyUp(button, {key: ' '});
    expect(activate).not.toHaveBeenCalled();
    act(() => button.focus());
    act(() => button.blur());
    expect(inspect).toHaveBeenCalledTimes(2);
    fireEvent.keyDown(button, {key: 'Escape'});
    expect(activate).toHaveBeenCalledOnce();
  });
});

describe('Button long press under a finger', () => {
  /** Sends a finger's or a pen's pointer event, which the press controller hears. */
  function pointer(
    target: Element,
    type: 'pointerdown' | 'pointerup',
    {pointerId = 1, pointerType = 'touch', button = 0} = {},
  ): void {
    const event = new Event(type, {bubbles: true, cancelable: true});
    Object.assign(event, {
      button,
      clientX: 1,
      clientY: 1,
      pointerId,
      pointerType,
    });
    target.dispatchEvent(event);
  }

  /** Sends a long press's contextmenu, as Chrome does, from `pointerType`. */
  function holdMenu(target: Element, pointerType = 'touch'): MouseEvent {
    const menu = new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
    });
    Object.assign(menu, {pointerType});
    target.dispatchEvent(menu);
    return menu;
  }

  function advance(ms: number): void {
    act(() => {
      vi.advanceTimersByTime(ms);
    });
  }

  /** A finger held past the long-press threshold on `target`, as on Android. */
  function longPress(target: Element, pointerType = 'touch'): MouseEvent {
    pointer(target, 'pointerdown', {pointerType});
    advance(600);
    return holdMenu(target, pointerType);
  }

  /** Makes the primary pointer coarse, as on a touch-first device. */
  function makePointerCoarse(): void {
    const matchMedia = window.matchMedia.bind(window);
    vi.spyOn(window, 'matchMedia').mockImplementation(query => {
      const list = matchMedia(query);
      return query === '(pointer: coarse)'
        ? Object.assign(Object.create(list) as MediaQueryList, {matches: true})
        : list;
    });
    onTestFinished(() => {
      vi.restoreAllMocks();
    });
  }

  function runOnFakeClock(): void {
    vi.useFakeTimers();
    onTestFinished(() => {
      vi.useRealTimers();
    });
  }

  /** Counts a click as the browser's own, as the click guard reads it. */
  function trustClicks(): WeakSet<Event> {
    const browserClicks = new WeakSet<Event>();
    __setEventTrustForTest(event => browserClicks.has(event));
    onTestFinished(() => {
      __setEventTrustForTest(null);
      __resetClickGuardForTest();
    });
    return browserClicks;
  }

  function browserClick(target: Element, browserClicks: WeakSet<Event>): void {
    const click = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      detail: 1,
    });
    browserClicks.add(click);
    target.dispatchEvent(click);
  }

  it.each(['touch', 'pen'])(
    'prevents the long-press menu of a %s and clicks the Button once on the still lift when the browser sends no click, as on Android',
    pointerType => {
      runOnFakeClock();
      makePointerCoarse();
      const onClick = vi.fn();
      render(<Button label="Archive" onClick={onClick} />);
      const label = screen.getByText('Archive');
      expect(longPress(label, pointerType).defaultPrevented).toBe(true);
      pointer(label, 'pointerup', {pointerType});
      advance(BROWSER_CLICK_WAIT_MS);
      expect(onClick).toHaveBeenCalledTimes(1);
      pointer(label, 'pointerup', {pointerType});
      advance(BROWSER_CLICK_WAIT_MS);
      expect(onClick).toHaveBeenCalledTimes(1);
    },
  );

  it('clicks the Button at the still lift, and runs it once when the browser clicks late after that', () => {
    runOnFakeClock();
    makePointerCoarse();
    const browserClicks = trustClicks();
    const onClick = vi.fn();
    render(<Button label="Archive" onClick={onClick} />);
    const button = screen.getByRole('button', {name: 'Archive'});
    longPress(button);
    pointer(button, 'pointerup');
    expect(onClick).toHaveBeenCalledTimes(1);
    advance(100);
    browserClick(button, browserClicks);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("does not run the held Button at a second finger's lift elsewhere, nor at its own lift after it", () => {
    runOnFakeClock();
    makePointerCoarse();
    const onClick = vi.fn();
    render(<Button label="Archive" onClick={onClick} />);
    const button = screen.getByRole('button', {name: 'Archive'});
    longPress(button);
    pointer(document.body, 'pointerdown', {pointerId: 2});
    pointer(document.body, 'pointerup', {pointerId: 2});
    advance(BROWSER_CLICK_WAIT_MS);
    expect(onClick).not.toHaveBeenCalled();
    pointer(button, 'pointerup');
    advance(BROWSER_CLICK_WAIT_MS);
    expect(onClick).not.toHaveBeenCalled();
  });

  function renderInLongPressRow(onClick: () => void, onLongPress: () => void) {
    function LongPressRow() {
      const {onTouchStart, onTouchMove, onTouchEnd, onTouchCancel} =
        useLongPress({onLongPress});
      return (
        <div
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
          onTouchCancel={onTouchCancel}>
          <Button label="Archive" onClick={onClick} />
        </div>
      );
    }
    render(<LongPressRow />);
    const button = screen.getByRole('button', {name: 'Archive'});
    pointer(button, 'pointerdown');
    fireEvent.touchStart(button, {touches: [{clientX: 1, clientY: 1}]});
    advance(900);
    expect(onLongPress).toHaveBeenCalledTimes(1);
    return button;
  }

  it('does not run the Button after a long press that a useLongPress element around it ran, as on Android', () => {
    runOnFakeClock();
    makePointerCoarse();
    const onClick = vi.fn();
    const button = renderInLongPressRow(onClick, vi.fn());
    // Android sends the long press's contextmenu and no click.
    holdMenu(button);
    pointer(button, 'pointerup');
    fireEvent.touchEnd(button);
    advance(BROWSER_CLICK_WAIT_MS);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("cancels the lift's touchend after a long press that a useLongPress element around it ran, so iOS sends no click to the Button", () => {
    runOnFakeClock();
    makePointerCoarse();
    const onClick = vi.fn();
    const button = renderInLongPressRow(onClick, vi.fn());
    // iOS sends no contextmenu. It clicks after a long hold that selects
    // nothing, unless the lift's touchend is cancelled.
    pointer(button, 'pointerup');
    expect(fireEvent.touchEnd(button)).toBe(false);
    advance(BROWSER_CLICK_WAIT_MS);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('keeps the browser menu and runs nothing for a mouse right click, on a touch-first device too', () => {
    runOnFakeClock();
    makePointerCoarse();
    const onClick = vi.fn();
    render(<Button label="Archive" onClick={onClick} />);
    const button = screen.getByRole('button', {name: 'Archive'});
    pointer(button, 'pointerdown', {pointerType: 'mouse'});
    expect(holdMenu(button, 'mouse').defaultPrevented).toBe(false);
    pointer(button, 'pointerup', {pointerType: 'mouse'});
    advance(BROWSER_CLICK_WAIT_MS);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("keeps the menu and runs nothing for a pen's barrel-button press on the Button", () => {
    runOnFakeClock();
    makePointerCoarse();
    const onClick = vi.fn();
    render(<Button label="Archive" onClick={onClick} />);
    const button = screen.getByRole('button', {name: 'Archive'});
    pointer(button, 'pointerdown', {pointerType: 'pen', button: 2});
    expect(holdMenu(button, 'pen').defaultPrevented).toBe(false);
    pointer(button, 'pointerup', {pointerType: 'pen', button: 2});
    advance(BROWSER_CLICK_WAIT_MS);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("keeps a mouse's menu, on the Button or elsewhere, during a finger's hold, and runs nothing at the lift", () => {
    runOnFakeClock();
    makePointerCoarse();
    const onClick = vi.fn();
    render(<Button label="Archive" onClick={onClick} />);
    const button = screen.getByRole('button', {name: 'Archive'});
    pointer(button, 'pointerdown');
    advance(600);
    expect(holdMenu(document.body, 'mouse').defaultPrevented).toBe(false);
    expect(holdMenu(button, 'mouse').defaultPrevented).toBe(false);
    pointer(button, 'pointerup');
    advance(BROWSER_CLICK_WAIT_MS);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('prevents the long-press menu and clicks a Button once that an Item row delegates its press to, as on Android', () => {
    runOnFakeClock();
    makePointerCoarse();
    const onClick = vi.fn();
    function DelegatingRow() {
      const ref = useRef<HTMLButtonElement>(null);
      return (
        <Item
          label={<Button ref={ref} label="Open" onClick={onClick} />}
          interactiveRef={ref}
        />
      );
    }
    render(<DelegatingRow />);
    const label = screen.getByText('Open');
    expect(longPress(label).defaultPrevented).toBe(true);
    pointer(label, 'pointerup');
    expect(onClick).toHaveBeenCalledTimes(1);
    advance(BROWSER_CLICK_WAIT_MS);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("keeps a keyboard's menu on the focused Button during a finger's hold, and runs nothing at the lift", () => {
    runOnFakeClock();
    makePointerCoarse();
    const onClick = vi.fn();
    render(<Button label="Archive" onClick={onClick} />);
    const button = screen.getByRole('button', {name: 'Archive'});
    pointer(button, 'pointerdown');
    advance(600);
    // A keyboard's contextmenu (Shift+F10, the Menu key) has no pointer type.
    expect(holdMenu(button, '').defaultPrevented).toBe(false);
    pointer(button, 'pointerup');
    advance(BROWSER_CLICK_WAIT_MS);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('leaves a long press that an element around the Button handles, such as a context menu trigger, to that element', () => {
    runOnFakeClock();
    makePointerCoarse();
    const onClick = vi.fn();
    const onMenu = vi.fn();
    render(
      <div
        onContextMenu={event => {
          event.preventDefault();
          onMenu();
        }}>
        <Button label="Archive" onClick={onClick} />
      </div>,
    );
    const label = screen.getByText('Archive');
    longPress(label);
    pointer(label, 'pointerup');
    advance(BROWSER_CLICK_WAIT_MS);
    expect(onMenu).toHaveBeenCalledTimes(1);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('leaves no listener behind once the hold ends, so the page keeps its next menu', () => {
    runOnFakeClock();
    makePointerCoarse();
    const {unmount} = render(
      <div onContextMenu={event => event.stopPropagation()}>
        <Button label="Archive" />
      </div>,
    );
    const button = screen.getByRole('button', {name: 'Archive'});
    longPress(button);
    unmount();
    pointer(document.body, 'pointerup');
    expect(holdMenu(document.body, 'mouse').defaultPrevented).toBe(false);
  });

  it('keeps the browser menu and clicks nothing for a link Button under a finger', () => {
    runOnFakeClock();
    makePointerCoarse();
    const onClick = vi.fn();
    render(<Button label="Docs" href="#docs" onClick={onClick} />);
    const link = screen.getByText('Docs');
    expect(longPress(link).defaultPrevented).toBe(false);
    pointer(link, 'pointerup');
    advance(BROWSER_CLICK_WAIT_MS);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('Button pressed state (touch)', () => {
  it('paints the touch press on a compositor layer and releases it on the press clock', () => {
    render(<Button label="Save" />);
    const button = screen.getByRole('button', {name: 'Save'});
    // The touch arms the controller writes, under a coarse primary pointer:
    // `on` shows the pressed token on the button's `::before` layer on the
    // first frame; `fading` runs the layer's opacity release on the press
    // clock. A mouse keeps `:active`.
    expect(button).toHaveAttribute('data-astryx-pressable');
    expect(hasPressedArm(button)).toBe(true);
    expect(showsLayerPress(button)).toBe(true);
    expect(releasesOnLayer(button, '::before', PRESS_FADE_MS)).toBe(true);
  });

  it('has no press layer and no isolation at rest under a coarse pointer, only while a press is on or fading', () => {
    render(<Button label="Save" />);
    const button = screen.getByRole('button', {name: 'Save'});
    // At rest the button is no stacking context, and a `::before` a caller
    // styles through `xstyle` keeps its own opacity, z-index and position.
    expect(layerOnlyWhilePressed(button, '::before')).toBe(true);
  });

  it('keeps the press it always had under any other pointer: no layer, no isolation, the strength’s release', () => {
    render(<Button label="Save" />);
    const button = screen.getByRole('button', {name: 'Save'});
    // A finger on a touch screen beside a mouse, and the mouse itself, see
    // what they always saw.
    expect(keepsPressOutsideCoarse(button, '::before')).toBe(true);
  });
});
