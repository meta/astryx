// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file InputClearButton.test.tsx
 * @input Uses node:fs, node:path, vitest, @testing-library/react, user-event,
 *   @stylexjs/stylex, InputClearButton, Icon and the global icon registry, theme, and the shared
 *   declaredValue StyleX read-back helper
 * @output Unit tests for the shared clear-button primitive
 * @position Testing; validates InputClearButton.tsx — the single home for the
 *   clearable input family's clear (✕) affordance and its theme target. Covers
 *   the accessible name, the generic tooltip on hover and keyboard focus,
 *   keyboard and pointer activation, decorative registry glyph, both theme
 *   targets, touch hit area, and xstyle forwarding.
 *
 * SYNC: When InputClearButton.tsx changes, update tests to match new behavior.
 */

import {readFileSync} from 'node:fs';
import path from 'node:path';
import {describe, it, expect, vi, afterEach} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as stylex from '@stylexjs/stylex';
import {
  InputClearButton,
  InternalInputClearButton,
  type InputClearButtonProps,
} from './InputClearButton';
import {Icon, registerIcons, resetIcons} from '../Icon';
import {InternationalizationProvider} from '../i18n';
import {defineTheme} from '../theme/defineTheme';
import {generateThemeCSS} from '../theme/generateThemeRules';
import {declaredValue} from '../__tests__/stylexDeclarations';
import {touchHitAreaStyles} from '../internal/touchHitArea.stylex';
import {
  getTooltip,
  getTooltipDescriptions,
  tooltipTextOnHover,
} from '../__tests__/tooltipDescription';

function generateThemeTestCSS(theme: Parameters<typeof generateThemeCSS>[0]) {
  const {prose, component} = generateThemeCSS(theme);
  return [prose, component].filter(Boolean).join('\n\n');
}

const getGlyph = (): HTMLElement => {
  const button = screen.getByRole('button', {name: 'Clear'});
  const icon = button.querySelector('.astryx-icon');
  if (icon == null) {
    throw new Error('clear glyph not found');
  }
  return icon as HTMLElement;
};

const testStyles = stylex.create({
  wide: {width: '999px'},
});

describe('InputClearButton public props', () => {
  it('keep popup invoker handlers internal', () => {
    const hasPointerDown: 'onPointerDown' extends keyof InputClearButtonProps
      ? true
      : false = false;
    const hasClickCapture: 'onClickCapture' extends keyof InputClearButtonProps
      ? true
      : false = false;

    expect(hasPointerDown).toBe(false);
    expect(hasClickCapture).toBe(false);
  });
});

describe('InputClearButton', () => {
  it('shows a generic "Clear" tooltip while the accessible name keeps the field label', async () => {
    // A long field label repeated in the tooltip reads as awkward copy
    // ("Clear Assigned engineering partner"); the field's own label already
    // sits beside the glyph. The contextual name stays for assistive tech.
    const showPopover = vi.spyOn(HTMLElement.prototype, 'showPopover');
    render(
      <InputClearButton
        label="Clear Assigned engineering partner"
        onClick={() => {}}
      />,
    );

    const button = screen.getByRole('button', {
      name: 'Clear Assigned engineering partner',
    });
    // The name already says "Clear", so the tooltip adds no description and a
    // screen reader does not read the word twice.
    expect(button).toHaveAccessibleDescription('');
    expect(getTooltipDescriptions()).toHaveLength(0);

    expect(await tooltipTextOnHover(button)).toBe('Clear');
    expect(showPopover).toHaveBeenCalled();
    showPopover.mockRestore();
  });

  it('shows the generic "Clear" tooltip when keyboard focus reaches it', () => {
    render(
      <InputClearButton
        label="Clear Assigned engineering partner"
        onClick={() => {}}
      />,
    );
    const button = screen.getByRole('button', {
      name: 'Clear Assigned engineering partner',
    });
    // jsdom does not match :focus-visible, so the test says the focus came
    // from the keyboard.
    const matches = button.matches.bind(button);
    vi.spyOn(button, 'matches').mockImplementation((selector: string) =>
      selector === ':focus-visible' ? true : matches(selector),
    );
    fireEvent.keyDown(document, {key: 'Tab'});
    fireEvent.focusIn(button);

    const tooltips = screen.getAllByRole('tooltip', {hidden: true});
    expect(tooltips).toHaveLength(1);
    expect(tooltips[0]).toHaveTextContent(/^Clear$/);
    expect(button).toHaveAccessibleDescription('');
  });

  it('runs onClick once for Enter and once for Space from the keyboard', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<InputClearButton label="Clear Search" onClick={onClick} />);
    await user.tab();
    expect(screen.getByRole('button', {name: 'Clear Search'})).toHaveFocus();

    await user.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledTimes(1);
    await user.keyboard(' ');
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('localizes the tooltip through the catalog', () => {
    render(
      <InternationalizationProvider
        locale="en"
        overrides={{en: {'@astryx.inputClearButton.tooltip': 'Leeren'}}}>
        <InputClearButton label="Suche leeren" onClick={() => {}} />
      </InternationalizationProvider>,
    );
    expect(screen.getByRole('button', {name: 'Suche leeren'})).toBeTruthy();
    expect(getTooltip()).toHaveTextContent(/^Leeren$/);
  });

  it('renders a real button with the given accessible label', () => {
    render(<InputClearButton label="Clear" onClick={() => {}} />);
    const button = screen.getByRole('button', {name: 'Clear'});
    expect(button.tagName).toBe('BUTTON');
  });

  it('renders no visible text so the button stays icon-only', () => {
    // `label` is the accessible name only: Button's isIconOnly drops the
    // visible label span, so the affordance keeps its square glyph footprint.
    render(<InputClearButton label="Clear" onClick={() => {}} />);
    expect(screen.getByRole('button', {name: 'Clear'}).textContent).toBe('');
  });

  it('fires onClick with the native event when pressed', () => {
    const onClick = vi.fn();
    render(<InputClearButton label="Clear" onClick={onClick} />);
    fireEvent.click(screen.getByRole('button', {name: 'Clear'}));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onClick.mock.calls[0][0]).toMatchObject({type: 'click'});
  });

  it('renders the astryx-input-clear-icon target on the glyph', () => {
    // One canonical target on the icon element itself — so a theme restyles
    // the clear glyph across the whole input family from a single place.
    render(<InputClearButton label="Clear" onClick={() => {}} />);
    const glyph = getGlyph();
    expect(glyph).toHaveClass('astryx-input-clear-icon');
    expect(glyph).toHaveClass('astryx-icon');
  });

  it('matches a standalone inherit/sm close icon aside from the target class', () => {
    // The glyph is a secondary/sm close icon (matching the other field
    // affordances — chevrons, calendar toggles, status icons); aside from the
    // target class it is exactly that standalone Icon, so the default look is
    // defined once here rather than per input.
    render(<InputClearButton label="Clear" onClick={() => {}} />);
    const glyph = getGlyph();

    const {container} = render(
      <Icon icon="close" size="sm" color="secondary" />,
    );
    const refIcon = container.querySelector('.astryx-icon') as HTMLElement;

    const styleClasses = (el: HTMLElement) =>
      el.className
        .split(' ')
        .filter(c => c !== 'astryx-input-clear-icon')
        .sort();

    expect(styleClasses(glyph)).toEqual(styleClasses(refIcon));
  });

  it('hides the glyph from assistive tech so the label is the whole name', () => {
    // The Icon carries no label of its own, so it stays decorative and never
    // duplicates or dilutes the button's announcement.
    render(<InputClearButton label="Clear" onClick={() => {}} />);
    expect(getGlyph()).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByRole('button')).toHaveAccessibleName('Clear');
  });

  it('merges a consumer iconClassName beside the canonical target', () => {
    render(
      <InputClearButton
        label="Clear"
        onClick={() => {}}
        iconClassName="consumer-clear-icon"
      />,
    );
    const glyph = getGlyph();
    expect(glyph).toHaveClass('astryx-input-clear-icon');
    expect(glyph).toHaveClass('consumer-clear-icon');
  });

  it('exposes input-clear-icon so a theme reaches the glyph color, size, and hover', () => {
    const theme = defineTheme({
      name: 'input-clear-icon-test',
      components: {
        'input-clear-icon': {
          base: {
            width: '12px',
            height: '12px',
            fontSize: '12px',
            color: 'var(--color-icon-secondary)',
            ':hover': {color: 'var(--color-icon-primary)'},
          },
        },
      },
    });
    const css = generateThemeTestCSS(theme);
    expect(css).toContain('.astryx-input-clear-icon {');
    expect(css).toContain('width: 12px');
    expect(css).toContain('.astryx-input-clear-icon:hover');
    expect(css).toContain('color: var(--color-icon-primary)');
  });

  it('renders the astryx-input-clear-button target on the button wrapper', () => {
    render(<InputClearButton label="Clear" onClick={() => {}} />);
    const button = screen.getByRole('button', {name: 'Clear'});
    expect(button).toHaveClass('astryx-input-clear-button');
  });

  it('keeps its own 20px height when no xstyle is given', () => {
    // The button pins a 20px box of its own (tighter than Button's sm
    // default); the coarse-pointer overlay below grows the hit area from it.
    render(<InputClearButton label="Clear" onClick={() => {}} />);
    expect(declaredValue(screen.getByRole('button'), 'height')).toBe('20px');
  });

  it('applies the caller xstyle to the button', () => {
    render(
      <InputClearButton
        label="Clear"
        onClick={() => {}}
        xstyle={testStyles.wide}
      />,
    );
    expect(declaredValue(screen.getByRole('button'), 'width')).toBe('999px');
  });

  it("takes Button's shared touch band under a finger, and its own 24px target only under a fine pointer", () => {
    // Under a finger the clear button's target grows toward 44 px through
    // Button's band (AST-094 FR42), and reaches only 2 px toward the field's
    // other parts. Under a fine pointer its own ::after grows it to 24 px
    // (WCAG 2.5.8), away from the text; it is off under a coarse pointer, so
    // each pointer type has one hit area.
    render(<InputClearButton label="Clear" onClick={() => {}} />);
    const button = screen.getByRole('button', {name: 'Clear'});
    const roomToward = new Set<string>();
    for (const sheet of Array.from(document.styleSheets)) {
      for (const rule of Array.from(sheet.cssRules)) {
        if (
          rule instanceof CSSStyleRule &&
          [...button.classList].some(name =>
            rule.selectorText.startsWith(`.${name}`),
          )
        ) {
          roomToward.add(
            rule.style.getPropertyValue('--_hit-room-inline-start').trim(),
          );
        }
      }
    }
    expect(roomToward).toContain('2px');
    const bandClasses = (stylex.props(touchHitAreaStyles.band).className ?? '')
      .split(/\s+/)
      .filter(Boolean);
    expect(bandClasses.length).toBeGreaterThan(0);
    const band = [...button.querySelectorAll('*')].find(element =>
      bandClasses.every(bandClass => element.classList.contains(bandClass)),
    );
    expect(band).toBeDefined();
    const source = readFileSync(
      path.resolve(__dirname, './InputClearButton.tsx'),
      'utf-8',
    );
    expect(source).not.toContain('--_input-clear-hit-inset');
    expect(source).toContain("const FINE_POINTER = '@media (pointer: fine)';");
    expect(source).toContain(
      "'--_input-clear-target': {default: null, [FINE_POINTER]: '\"\"'}",
    );
  });

  it('exposes input-clear-button so a theme controls the button size and hover', () => {
    const theme = defineTheme({
      name: 'input-clear-button-test',
      components: {
        'input-clear-button': {
          base: {
            height: '28px',
            ':hover': {backgroundImage: 'none'},
          },
        },
      },
    });
    const css = generateThemeTestCSS(theme);
    expect(css).toContain('.astryx-input-clear-button {');
    expect(css).toContain('height: 28px');
    expect(css).toContain('.astryx-input-clear-button:hover');
    expect(css).toContain('background-image: none');
  });
});

describe('InputClearButton glyph source', () => {
  afterEach(() => {
    resetIcons();
  });

  it('renders the close glyph from the global icon registry', () => {
    // The glyph is resolved by name, so a consumer that swaps the icon set via
    // registerIcons() gets its own close glyph in every clearable input.
    registerIcons({
      close: (
        <svg data-testid="custom-close">
          <path d="M0 0" />
        </svg>
      ),
    });
    render(<InputClearButton label="Clear" onClick={() => {}} />);
    expect(getGlyph()).toContainElement(screen.getByTestId('custom-close'));
  });
});

describe('InputClearButton pointer and focus interactions', () => {
  it('prevents default on pointerdown and mousedown to keep focus on input', () => {
    render(<InputClearButton label="Clear" onClick={() => {}} />);
    const button = screen.getByRole('button', {name: 'Clear'});

    const pointerDownEvent = fireEvent.pointerDown(button);
    expect(pointerDownEvent).toBe(false);

    const mouseDownEvent = fireEvent.mouseDown(button);
    expect(mouseDownEvent).toBe(false);
  });

  it('composes custom onPointerDown while preventing default in InternalInputClearButton', () => {
    const handlePointerDown = vi.fn();
    render(
      <InternalInputClearButton
        label="Clear"
        onClick={() => {}}
        onPointerDown={handlePointerDown}
        onClickCapture={() => {}}
      />,
    );
    const button = screen.getByRole('button', {name: 'Clear'});
    const pointerDownEvent = fireEvent.pointerDown(button);

    expect(handlePointerDown).toHaveBeenCalledTimes(1);
    expect(pointerDownEvent).toBe(false);
  });

  it('leaves a touch pointerdown uncancelled so the tap still clicks, and still keeps focus through mousedown', () => {
    const handlePointerDown = vi.fn();
    render(
      <InternalInputClearButton
        label="Clear"
        onClick={() => {}}
        onPointerDown={handlePointerDown}
        onClickCapture={() => {}}
      />,
    );
    const button = screen.getByRole('button', {name: 'Clear'});

    expect(fireEvent.pointerDown(button, {pointerType: 'touch'})).toBe(true);
    expect(handlePointerDown).toHaveBeenCalledTimes(1);
    expect(fireEvent.mouseDown(button)).toBe(false);
  });
});
