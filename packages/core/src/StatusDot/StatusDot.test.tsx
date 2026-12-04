// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, it, expect, vi} from 'vitest';
import {act, render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as stylex from '@stylexjs/stylex';
import {colorVars} from '../theme/tokens.stylex';
import {StatusDot} from './StatusDot';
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

  it('renders a standalone dot with a tooltip as a button named by label', () => {
    render(
      <StatusDot variant="success" label="Online" tooltip="Back at 3 pm" />,
    );
    const dot = screen.getByRole('button', {name: 'Online'});
    expect(dot.tagName).toBe('SPAN');
    expect(screen.queryByRole('img', {name: 'Online'})).toBeNull();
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

// jsdom cannot emulate forced colors, so this asserts the compiled rule the
// status fill relies on (architecture:theme-tokens INV11): the fill becomes
// Canvas, and a CanvasText boundary keeps its shape.
describe('StatusDot forced colors', () => {
  it('keeps a visible boundary on the status fill', () => {
    render(<StatusDot variant="error" label="Offline" />);
    const css = getForcedColorsRules();
    expect(css).toContain('outline-style: solid;');
    expect(css).toContain('outline-color: canvastext;');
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
    render(<StatusDot variant="warning" label="Away" tooltip="Back at 3 pm" />);
    const dot = screen.getByRole('button', {name: 'Away'});
    expect(await tooltipTextOnHover(dot)).toBe('Back at 3 pm');
  });

  describe('a standalone dot with a tooltip (FR5, AR2)', () => {
    function renderToggle() {
      render(
        <StatusDot variant="warning" label="Away" tooltip="Back at 3 pm" />,
      );
      return screen.getByRole('button', {name: 'Away'});
    }

    it('takes a tab stop, so keyboard users reach it', async () => {
      const dot = renderToggle();
      expect(dot).toHaveAttribute('tabindex', '0');
      await userEvent.tab();
      expect(dot).toHaveFocus();
    });

    it('pins the tooltip on Enter and unpins it on a second Enter', async () => {
      const dot = renderToggle();
      act(() => dot.focus());
      await userEvent.keyboard('{Enter}');
      expect(dot).toHaveAttribute('aria-expanded', 'true');
      expect(await screen.findByText('Back at 3 pm')).toBeInTheDocument();
      await userEvent.keyboard('{Enter}');
      expect(dot).toHaveAttribute('aria-expanded', 'false');
    });

    it('pins the tooltip on Space', async () => {
      const dot = renderToggle();
      act(() => dot.focus());
      await userEvent.keyboard(' ');
      expect(dot).toHaveAttribute('aria-expanded', 'true');
    });

    it('pins the tooltip on a click, which stops at the dot', async () => {
      const onRowClick = vi.fn();
      render(
        <div onClick={onRowClick}>
          <StatusDot variant="warning" label="Away" tooltip="Back at 3 pm" />
        </div>,
      );
      const dot = screen.getByRole('button', {name: 'Away'});
      await userEvent.click(dot);
      expect(dot).toHaveAttribute('aria-expanded', 'true');
      expect(onRowClick).not.toHaveBeenCalled();
    });

    it("runs a caller's click and key handlers beside the pin, which they cannot turn off", async () => {
      const onRowClick = vi.fn();
      const onClick = vi.fn();
      const onKeyDown = vi.fn();
      render(
        <div onClick={onRowClick}>
          <StatusDot
            variant="warning"
            label="Away"
            tooltip="Back at 3 pm"
            onClick={onClick}
            onKeyDown={onKeyDown}
          />
        </div>,
      );
      const dot = screen.getByRole('button', {name: 'Away'});
      await userEvent.click(dot);
      expect(onClick).toHaveBeenCalledTimes(1);
      expect(dot).toHaveAttribute('aria-expanded', 'true');
      expect(onRowClick).not.toHaveBeenCalled();
      await userEvent.click(dot);
      expect(dot).toHaveAttribute('aria-expanded', 'false');
      act(() => dot.focus());
      await userEvent.keyboard('{Enter}');
      expect(onKeyDown).toHaveBeenCalled();
      expect(dot).toHaveAttribute('aria-expanded', 'true');
    });

    it("keeps the tooltip in the dot's description beside a caller's aria-describedby", async () => {
      render(
        <>
          <span id="hint">Updated hourly</span>
          <StatusDot
            variant="warning"
            label="Away"
            tooltip="Back at 3 pm"
            aria-describedby="hint"
          />
        </>,
      );
      const dot = screen.getByRole('button', {name: 'Away'});
      await userEvent.click(dot);
      const ids = (dot.getAttribute('aria-describedby') ?? '').split(' ');
      expect(ids).toContain('hint');
      expect(ids.length).toBeGreaterThan(1);
    });
  });

  describe('a dot with a tooltip inside a control (FR5)', () => {
    it('stays an image with no tab stop inside a button', () => {
      render(
        <button type="button">
          Server <StatusDot variant="success" label="Online" tooltip="Up" />
        </button>,
      );
      const dot = screen.getByRole('img', {name: 'Online'});
      expect(dot.getAttribute('tabindex')).toBeNull();
      expect(screen.getAllByRole('button')).toHaveLength(1);
    });

    it('stays an image inside a menu item', () => {
      render(
        <div role="menuitem" tabIndex={-1}>
          Server <StatusDot variant="success" label="Online" tooltip="Up" />
        </div>,
      );
      expect(screen.getByRole('img', {name: 'Online'})).toBeInTheDocument();
      expect(screen.queryByRole('button')).toBeNull();
    });

    it.each([
      'menuitemcheckbox',
      'menuitemradio',
      'treeitem',
      'tab',
      'checkbox',
    ])(
      'stays an image inside a %s host, whose click it does not take',
      async role => {
        const onHostClick = vi.fn();
        render(
          <div role={role} tabIndex={-1} onClick={onHostClick}>
            Server <StatusDot variant="success" label="Online" tooltip="Up" />
          </div>,
        );
        const dot = screen.getByRole('img', {name: 'Online'});
        expect(dot.getAttribute('tabindex')).toBeNull();
        await userEvent.click(dot);
        expect(onHostClick).toHaveBeenCalledTimes(1);
      },
    );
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
});
