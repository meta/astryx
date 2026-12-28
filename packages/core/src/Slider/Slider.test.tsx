// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Slider.test.tsx
 * @input Uses vitest, @testing-library/react, userEvent, Slider component
 * @output Unit tests for Slider behavior and modifier-only focus-ring suppression
 * @position Testing; validates Slider.tsx implementation
 *
 * SYNC: When Slider.tsx changes, update tests to match new behavior
 */

import {InternationalizationProvider} from '../i18n';
import {
  Activity,
  Suspense,
  startTransition,
  use,
  useState,
  type ReactNode,
  useTransition,
} from 'react';
import {describe, it, expect, vi, beforeEach} from 'vitest';
import {render, screen, act, fireEvent, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  declaresPressedOverlay,
  rulesDeclaredFor,
} from '../__tests__/pressState';
import * as stylex from '@stylexjs/stylex';
import {Slider} from './Slider';
import {FormLayout} from '../FormLayout';
import {focusOutlineStyles} from '../utils/focusOutline.stylex';
import {
  __resetInteractionModalityForTest,
  getInteractionModality,
} from '../utils/interactionModality';
import {getTooltip} from '../__tests__/tooltipDescription';

// Mock showPopover/hidePopover (not implemented in jsdom) so the tooltip layer
// reflects its open state via a `popover-open` attribute the tests can assert.
beforeEach(() => {
  HTMLElement.prototype.showPopover = vi.fn(function (this: HTMLElement) {
    this.setAttribute('popover-open', '');
    const event = new Event('toggle', {bubbles: false});
    Object.defineProperty(event, 'newState', {value: 'open'});
    this.dispatchEvent(event);
  });
  HTMLElement.prototype.hidePopover = vi.fn(function (this: HTMLElement) {
    this.removeAttribute('popover-open');
    const event = new Event('toggle', {bubbles: false});
    Object.defineProperty(event, 'newState', {value: 'closed'});
    this.dispatchEvent(event);
  });
  const originalMatches = HTMLElement.prototype.matches;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (HTMLElement.prototype as any).matches = function (
    selector: string,
  ): boolean {
    if (selector === ':popover-open') {
      return this.hasAttribute('popover-open');
    }
    // jsdom does not derive :focus-visible from keyboard focus for a
    // div[role="slider"] thumb; treat the focused thumb as focus-visible so the
    // disabled-reason tooltip's keyboard-focus path can be exercised.
    if (selector === ':focus-visible') {
      return this === document.activeElement;
    }
    return originalMatches.call(this, selector);
  };
});

/** A thumb's control (the track container), where the pointer handlers live. */
function controlOf(thumb: HTMLElement): HTMLElement {
  const control = thumb.closest<HTMLElement>('.astryx-slider-control');
  if (control == null) {
    throw new Error('no slider control');
  }
  return control;
}

describe('Slider', () => {
  // --- Aria labels ---

  it('single thumb takes its accessible name from the label', () => {
    render(<Slider label="Volume" value={50} />);
    const slider = screen.getByRole('slider');
    expect(slider).toHaveAccessibleName('Volume');
  });

  it('range thumbs have individual names composing with the group label', () => {
    render(<Slider label="Price range" value={[20, 80] as [number, number]} />);
    const sliders = screen.getAllByRole('slider');
    expect(sliders[0]).toHaveAccessibleName('Minimum value');
    expect(sliders[1]).toHaveAccessibleName('Maximum value');
  });

  it('translates the range thumb names under another locale', () => {
    render(
      <InternationalizationProvider
        locale="fr"
        overrides={{
          fr: {
            '@astryx.slider.minimumThumb': 'Valeur minimale',
            '@astryx.slider.maximumThumb': 'Valeur maximale',
          },
        }}>
        <Slider label="Prix" value={[20, 80] as [number, number]} />
      </InternationalizationProvider>,
    );
    const sliders = screen.getAllByRole('slider');
    expect(sliders[0]).toHaveAccessibleName('Valeur minimale');
    expect(sliders[1]).toHaveAccessibleName('Valeur maximale');
  });

  it('writes a range text value through one catalog message', () => {
    render(
      <InternationalizationProvider
        locale="fr"
        overrides={{fr: {'@astryx.slider.rangeValue': 'de {start} à {end}'}}}>
        <Slider
          label="Prix"
          value={[20, 80] as [number, number]}
          valueDisplay="text"
        />
      </InternationalizationProvider>,
    );
    expect(screen.getByText('de 20 à 80')).toBeInTheDocument();
  });

  it('sets aria-valuetext with formatValue', () => {
    render(
      <Slider label="Temperature" value={72} formatValue={v => `${v}°F`} />,
    );
    const slider = screen.getByRole('slider');
    expect(slider).toHaveAttribute('aria-valuetext', '72°F');
  });

  it('uses custom min and max', () => {
    render(<Slider label="Temperature" value={72} min={60} max={90} />);
    const slider = screen.getByRole('slider');
    expect(slider).toHaveAttribute('aria-valuemin', '60');
    expect(slider).toHaveAttribute('aria-valuemax', '90');
    expect(slider).toHaveAttribute('aria-valuenow', '72');
  });

  // The thumb and the fill are placed by their progress along the travel,
  // written inline as custom properties. CSS turns it into a translate in
  // the control's container units. jsdom computes neither, so a real browser
  // checks the geometry itself.
  const progressOf = (element: HTMLElement, name = '--_slider-progress') =>
    element.style.getPropertyValue(name);

  it.each([
    {value: 150, expectedValue: 100, expectedProgress: '1'},
    {value: -50, expectedValue: 0, expectedProgress: '0'},
  ])(
    'clamps a controlled value of $value to $expectedValue',
    ({value, expectedValue, expectedProgress}) => {
      render(<Slider label="Volume" value={value} min={0} max={100} />);
      const slider = screen.getByRole('slider');
      expect(slider).toHaveAttribute('aria-valuenow', String(expectedValue));
      expect(progressOf(slider)).toBe(expectedProgress);
    },
  );

  it.each([
    {value: 0, progress: '0'},
    {value: 25, progress: '0.25'},
    {value: 100, progress: '1'},
  ])(
    'places the thumb by its progress at value $value, horizontal and vertical',
    ({value, progress}) => {
      const {unmount} = render(
        <Slider label="Volume" value={value} min={0} max={100} />,
      );
      expect(progressOf(screen.getByRole('slider'))).toBe(progress);
      unmount();
      render(
        <Slider
          label="Volume"
          value={value}
          min={0}
          max={100}
          orientation="vertical"
        />,
      );
      expect(progressOf(screen.getByRole('slider'))).toBe(progress);
    },
  );

  it('places a range fill between the two thumbs and a single fill from the start', () => {
    const {container, rerender} = render(
      <Slider label="Volume" value={40} min={0} max={200} />,
    );
    const fills = () =>
      Array.from(
        container.querySelectorAll<HTMLElement>('[aria-hidden="true"] [style]'),
      ).filter(element => progressOf(element, '--_slider-fill-end') !== '');
    expect(fills().length).toBeGreaterThan(0);
    for (const fill of fills()) {
      expect(progressOf(fill, '--_slider-fill-start')).toBe('0');
      expect(progressOf(fill, '--_slider-fill-end')).toBe('0.2');
    }
    rerender(
      <Slider
        label="Volume"
        value={[50, 150] as [number, number]}
        min={0}
        max={200}
      />,
    );
    for (const fill of fills()) {
      expect(progressOf(fill, '--_slider-fill-start')).toBe('0.25');
      expect(progressOf(fill, '--_slider-fill-end')).toBe('0.75');
    }
  });

  it('reflects orientation and disabled state on the interactive control target', () => {
    render(
      <Slider
        label="Volume"
        value={50}
        orientation="vertical"
        valueDisplay="text"
        isDisabled
      />,
    );
    const control = controlOf(screen.getByRole('slider'));
    expect(control).not.toBeNull();
    expect(control).toHaveClass('astryx-slider-control');
    expect(control).toHaveAttribute('data-orientation', 'vertical');
    expect(control).toHaveAttribute('data-disabled', 'disabled');
    expect(control).not.toContainElement(screen.getByText('50'));
  });

  it('range thumb bounds include the minStepsBetweenThumbs gap', () => {
    render(
      <Slider
        label="Range"
        value={[20, 80] as [number, number]}
        min={0}
        max={100}
        step={5}
        minStepsBetweenThumbs={2}
      />,
    );
    const sliders = screen.getAllByRole('slider');
    // minGap = 2 steps * 5 = 10
    expect(sliders[0]).toHaveAttribute('aria-valuemax', '70');
    expect(sliders[1]).toHaveAttribute('aria-valuemin', '30');
  });

  // --- Label association ---

  // A <label htmlFor> must point at an existing form-associated element;
  // div[role="slider"] is not labelable, so the Slider label must render as a
  // group label instead (WCAG 1.3.1).
  const LABELABLE_TAGS = new Set([
    'BUTTON',
    'INPUT',
    'METER',
    'OUTPUT',
    'PROGRESS',
    'SELECT',
    'TEXTAREA',
  ]);

  function expectNoOrphanedLabels(container: HTMLElement) {
    for (const labelEl of container.querySelectorAll('label[for]')) {
      const target = document.getElementById(labelEl.getAttribute('for')!);
      expect(target).not.toBeNull();
      expect(LABELABLE_TAGS.has(target!.tagName)).toBe(true);
    }
  }

  it('single mode renders the label as a group label naming the thumb', () => {
    const {container} = render(<Slider label="Volume" value={50} />);
    expectNoOrphanedLabels(container);
    const slider = screen.getByRole('slider');
    const labelledBy = slider.getAttribute('aria-labelledby');
    expect(labelledBy).toBeTruthy();
    expect(document.getElementById(labelledBy!)).toHaveTextContent('Volume');
    expect(slider).toHaveAccessibleName('Volume');
  });

  it('range mode labels the slider group via aria-labelledby', () => {
    const {container} = render(
      <Slider label="Price range" value={[20, 80] as [number, number]} />,
    );
    expectNoOrphanedLabels(container);
    const group = screen.getByRole('group', {name: 'Price range'});
    const labelledBy = group.getAttribute('aria-labelledby');
    expect(labelledBy).toBeTruthy();
    expect(document.getElementById(labelledBy!)).toHaveTextContent(
      'Price range',
    );
  });

  it('sets aria-orientation for vertical', () => {
    render(<Slider label="Volume" value={50} orientation="vertical" />);
    const slider = screen.getByRole('slider');
    expect(slider).toHaveAttribute('aria-orientation', 'vertical');
  });

  it('sets aria-invalid when status type is error', () => {
    render(
      <Slider
        label="Volume"
        value={50}
        status={{type: 'error', message: 'Value too high'}}
      />,
    );
    const slider = screen.getByRole('slider');
    expect(slider).toHaveAttribute('aria-invalid', 'true');
  });

  it('associates description via aria-describedby', () => {
    render(
      <Slider
        label="Volume"
        value={50}
        description="Adjust the volume level"
      />,
    );
    const slider = screen.getByRole('slider');
    const describedby = slider.getAttribute('aria-describedby');
    expect(describedby).toBeTruthy();
    const descEl = document.getElementById(describedby!.split(' ')[0]);
    expect(descEl).toHaveTextContent('Adjust the volume level');
  });

  it('associates status message via aria-describedby', () => {
    render(
      <Slider
        label="Volume"
        value={50}
        description="Adjust the volume level"
        status={{type: 'error', message: 'Too loud'}}
      />,
    );
    const slider = screen.getByRole('slider');
    const describedby = slider.getAttribute('aria-describedby');
    expect(describedby).toBeTruthy();
    // Should have at least two IDs (description + status message)
    const ids = describedby!.split(' ');
    expect(ids.length).toBeGreaterThanOrEqual(2);
  });

  it('decorative track elements have aria-hidden', () => {
    const {container} = render(<Slider label="Volume" value={50} />);
    const ariaHidden = container.querySelectorAll('[aria-hidden="true"]');
    expect(ariaHidden.length).toBeGreaterThanOrEqual(2);
  });

  // --- Required state ---

  it('describes required state with the provider catalog', () => {
    render(
      <InternationalizationProvider
        locale="fr"
        overrides={{fr: {'@astryx.slider.required': 'Obligatoire'}}}>
        <Slider label="Volume" value={50} isRequired />
      </InternationalizationProvider>,
    );
    const slider = screen.getByRole('slider');
    expect(slider).toHaveAccessibleDescription(/Obligatoire/);
    expect(slider).not.toHaveAccessibleDescription(/Required/);
  });

  it('conveys required state through the accessible description', () => {
    render(<Slider label="Volume" value={50} isRequired />);
    const slider = screen.getByRole('slider');
    expect(slider).toHaveAccessibleDescription(/Required/);
    // aria-required is not a supported property of role="slider" in
    // WAI-ARIA 1.2, so it must never appear on the thumb.
    expect(slider).not.toHaveAttribute('aria-required');
  });

  it('conveys required state under FormLayout defaultOptionality="required" unless isOptional (FormLayout FR5)', () => {
    render(
      <FormLayout defaultOptionality="required">
        <Slider label="Volume" value={50} />
        <Slider label="Balance" value={50} isOptional />
      </FormLayout>,
    );
    const [volume, balance] = screen.getAllByRole('slider');
    expect(volume).toHaveAccessibleDescription(/Required/);
    expect(balance).not.toHaveAccessibleDescription(/Required/);
  });

  it('conveys required state on both thumbs of a range slider', () => {
    render(
      <Slider
        label="Price range"
        value={[20, 80] as [number, number]}
        isRequired
      />,
    );
    const sliders = screen.getAllByRole('slider');
    expect(sliders).toHaveLength(2);
    for (const thumb of sliders) {
      expect(thumb).toHaveAccessibleDescription(/Required/);
      expect(thumb).not.toHaveAttribute('aria-required');
    }
  });

  it('combines required with other describedby parts in the description', () => {
    render(
      <Slider
        label="Volume"
        value={50}
        description="Adjust the volume level"
        isRequired
      />,
    );
    const slider = screen.getByRole('slider');
    expect(slider).toHaveAccessibleDescription(/Adjust the volume level/);
    expect(slider).toHaveAccessibleDescription(/Required/);
  });

  it('does not mention required without isRequired', () => {
    render(
      <Slider
        label="Volume"
        value={50}
        description="Adjust the volume level"
      />,
    );
    const slider = screen.getByRole('slider');
    expect(slider).not.toHaveAccessibleDescription(/Required/);
    expect(slider).not.toHaveAttribute('aria-required');
  });

  // --- Disabled guards ---

  it('disables thumbs when isDisabled is true', () => {
    render(<Slider label="Volume" value={50} isDisabled />);
    const slider = screen.getByRole('slider');
    expect(slider).toHaveAttribute('aria-disabled', 'true');
    expect(slider).toHaveAttribute('tabIndex', '0');
  });

  it('does not fire onChange on pointer down when disabled', () => {
    const handleChange = vi.fn();
    render(
      <Slider
        label="Volume"
        value={50}
        min={0}
        max={100}
        onChange={handleChange}
        isDisabled
      />,
    );
    const slider = screen.getByRole('slider');
    const trackContainer = controlOf(slider);

    trackContainer.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      right: 200,
      bottom: 20,
      width: 200,
      height: 20,
      x: 0,
      y: 0,
      toJSON: () => {},
    });

    fireEvent.pointerDown(trackContainer, {
      clientX: 100,
      clientY: 10,
      pointerId: 1,
    });

    expect(handleChange).not.toHaveBeenCalled();
  });

  it('does not fire onChange on keyboard when disabled', () => {
    const handleChange = vi.fn();
    render(
      <Slider label="Volume" value={50} onChange={handleChange} isDisabled />,
    );
    const slider = screen.getByRole('slider');
    fireEvent.keyDown(slider, {key: 'ArrowRight'});
    expect(handleChange).not.toHaveBeenCalled();
  });

  it('leaves shortcut chords to the browser and the caller instead of stepping', () => {
    const handleChange = vi.fn();
    const handleChangeEnd = vi.fn();
    const onKeyDown = vi.fn();
    render(
      <Slider
        label="Volume"
        value={50}
        onChange={handleChange}
        onChangeEnd={handleChangeEnd}
        onKeyDown={onKeyDown}
      />,
    );
    const slider = screen.getByRole('slider');
    // Command or Alt with an arrow is history navigation, Control with
    // Home or PageUp belongs to the page: none of them moves the thumb,
    // and none is cancelled, so the browser and the caller still get it.
    for (const chord of [
      {key: 'ArrowLeft', metaKey: true},
      {key: 'ArrowRight', altKey: true},
      {key: 'Home', ctrlKey: true},
      {key: 'PageUp', ctrlKey: true},
    ]) {
      expect(fireEvent.keyDown(slider, chord)).toBe(true);
    }
    expect(handleChange).not.toHaveBeenCalled();
    expect(handleChangeEnd).not.toHaveBeenCalled();
    expect(onKeyDown).toHaveBeenCalledTimes(4);
  });

  it('keeps both thumbs of a disabled range as Tab stops that hold their values', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    render(
      <>
        <button type="button">Before</button>
        <Slider
          label="Price"
          value={[20, 80] as [number, number]}
          onChange={handleChange}
          isDisabled
        />
      </>,
    );
    const [lower, upper] = screen.getAllByRole('slider');
    for (const thumb of [lower, upper]) {
      expect(thumb).toHaveAttribute('aria-disabled', 'true');
      expect(thumb).toHaveAttribute('tabindex', '0');
    }
    act(() => {
      screen.getByRole('button', {name: 'Before'}).focus();
    });
    await user.tab();
    expect(lower).toHaveFocus();
    await user.keyboard('{End}');
    await user.tab();
    expect(upper).toHaveFocus();
    await user.keyboard('{Home}');
    expect(lower).toHaveAttribute('aria-valuenow', '20');
    expect(upper).toHaveAttribute('aria-valuenow', '80');
    expect(handleChange).not.toHaveBeenCalled();
  });

  describe('caller handlers while disabled (spec:AST-085 FR2)', () => {
    // A disabled slider stays focusable (aria-disabled, not native disabled),
    // so the browser no longer blocks its events: the component withholds
    // every caller handler except focus and blur, as a disabled text field does.
    const makeHandlers = () => ({
      onPointerDown: vi.fn(),
      onPointerMove: vi.fn(),
      onPointerUp: vi.fn(),
      onPointerCancel: vi.fn(),
      onKeyDown: vi.fn(),
      onClick: vi.fn(),
      onDoubleClick: vi.fn(),
    });

    const exercise = async (
      user: ReturnType<typeof userEvent.setup>,
      thumb: HTMLElement,
    ) => {
      const control = thumb.parentElement!;
      fireEvent.pointerDown(control, {clientX: 10, clientY: 10, pointerId: 1});
      fireEvent.pointerMove(control, {clientX: 20, clientY: 10, pointerId: 1});
      fireEvent.pointerUp(control, {clientX: 20, clientY: 10, pointerId: 1});
      fireEvent.pointerCancel(control, {pointerId: 1});
      await user.dblClick(thumb);
      act(() => thumb.focus());
      await user.keyboard('{ArrowRight}');
    };

    it('runs no caller handler from a disabled single slider, but still reports focus and blur', async () => {
      const user = userEvent.setup();
      const handlers = makeHandlers();
      const onFocus = vi.fn();
      const onBlur = vi.fn();
      render(
        <Slider
          label="Volume"
          value={50}
          isDisabled
          onFocus={onFocus}
          onBlur={onBlur}
          {...handlers}
        />,
      );
      const thumb = screen.getByRole('slider');
      await exercise(user, thumb);
      for (const [name, handler] of Object.entries(handlers)) {
        expect(handler, name).not.toHaveBeenCalled();
      }
      expect(onFocus).toHaveBeenCalled();
      act(() => thumb.blur());
      expect(onBlur).toHaveBeenCalled();
    });

    it('runs no caller handler from a disabled range slider', async () => {
      const user = userEvent.setup();
      const handlers = makeHandlers();
      render(
        <Slider label="Price" value={[20, 80]} isDisabled {...handlers} />,
      );
      const [thumb] = screen.getAllByRole('slider');
      await exercise(user, thumb);
      // The base props of a range slider land on the role="group" control.
      await user.click(screen.getByRole('group', {name: 'Price'}));
      for (const [name, handler] of Object.entries(handlers)) {
        expect(handler, name).not.toHaveBeenCalled();
      }
    });

    it('still runs every caller handler when the slider is enabled', async () => {
      const user = userEvent.setup();
      const handlers = makeHandlers();
      render(<Slider label="Volume" value={50} {...handlers} />);
      const thumb = screen.getByRole('slider');
      await exercise(user, thumb);
      for (const [name, handler] of Object.entries(handlers)) {
        expect(handler, name).toHaveBeenCalled();
      }
    });

    it('resumes caller handlers once re-enabled', async () => {
      const user = userEvent.setup();
      const onClick = vi.fn();
      const {rerender} = render(
        <Slider label="Volume" value={50} isDisabled onClick={onClick} />,
      );
      await user.click(screen.getByRole('slider'));
      expect(onClick).not.toHaveBeenCalled();
      rerender(<Slider label="Volume" value={50} onClick={onClick} />);
      await user.click(screen.getByRole('slider'));
      expect(onClick).toHaveBeenCalledOnce();
    });
  });

  // --- onChangeEnd on keyboard ---

  it('fires onChangeEnd on keyboard ArrowRight', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    const handleChangeEnd = vi.fn();
    function Owner() {
      const [value, setValue] = useState(50);
      return (
        <Slider
          label="Volume"
          value={value}
          step={5}
          onChange={(next: number) => {
            handleChange(next);
            setValue(next);
          }}
          onChangeEnd={handleChangeEnd}
        />
      );
    }
    render(<Owner />);
    const slider = screen.getByRole('slider');
    act(() => {
      slider.focus();
    });
    await user.keyboard('{ArrowRight}');
    expect(handleChange).toHaveBeenCalledWith(55);
    expect(handleChangeEnd).toHaveBeenCalledWith(55);
  });

  // --- Fractional step precision ---

  it('emits exact decimal values for fractional steps on keyboard', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    const handleChangeEnd = vi.fn();
    function Owner() {
      const [value, setValue] = useState(0.2);
      return (
        <Slider
          label="Opacity"
          value={value}
          min={0}
          max={1}
          step={0.1}
          onChange={(next: number) => {
            handleChange(next);
            setValue(next);
          }}
          onChangeEnd={handleChangeEnd}
        />
      );
    }
    render(<Owner />);
    const slider = screen.getByRole('slider');
    act(() => {
      slider.focus();
    });
    await user.keyboard('{ArrowRight}');
    // 0.2 + 0.1 must not surface binary float error (0.30000000000000004)
    expect(handleChange).toHaveBeenCalledWith(0.3);
    expect(handleChangeEnd).toHaveBeenCalledWith(0.3);
  });

  it('emits exact decimal values for fractional steps in range mode', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    const handleChangeEnd = vi.fn();
    function Owner() {
      const [value, setValue] = useState<[number, number]>([0.2, 0.6]);
      return (
        <Slider
          label="Range"
          value={value}
          min={0}
          max={1}
          step={0.1}
          onChange={(next: [number, number]) => {
            handleChange(next);
            setValue(next);
          }}
          onChangeEnd={handleChangeEnd}
        />
      );
    }
    render(<Owner />);
    const sliders = screen.getAllByRole('slider');
    act(() => {
      sliders[1].focus();
    });
    await user.keyboard('{ArrowRight}');
    // 0.6 + 0.1 snaps to 7 * 0.1, which is 0.7000000000000001 without rounding
    expect(handleChange).toHaveBeenCalledWith([0.2, 0.7]);
    expect(handleChangeEnd).toHaveBeenCalledWith([0.2, 0.7]);
  });

  /** A range the owner renders from its own state, as FR5 expects. */
  function FractionalRange({
    initial,
    minStepsBetweenThumbs,
    onChange,
    onChangeEnd,
  }: {
    initial: [number, number];
    minStepsBetweenThumbs: number;
    onChange: (value: [number, number]) => void;
    onChangeEnd: (value: [number, number]) => void;
  }) {
    const [value, setValue] = useState<[number, number]>(initial);
    return (
      <Slider
        label="Range"
        value={value}
        min={0}
        max={1}
        step={0.1}
        minStepsBetweenThumbs={minStepsBetweenThumbs}
        onChange={(next: [number, number]) => {
          onChange(next);
          setValue(next);
        }}
        onChangeEnd={onChangeEnd}
      />
    );
  }

  it('keeps the gap exact with a fractional step, in aria bounds and on keyboard', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    const handleChangeEnd = vi.fn();
    render(
      <FractionalRange
        initial={[0.4, 0.7]}
        minStepsBetweenThumbs={2}
        onChange={handleChange}
        onChangeEnd={handleChangeEnd}
      />,
    );
    const sliders = screen.getAllByRole('slider');
    // 0.7 - 2 * 0.1 is 0.49999999999999994 without rounding
    expect(sliders[0]).toHaveAttribute('aria-valuemax', '0.5');
    // 0.4 + 2 * 0.1 is 0.6000000000000001 without rounding
    expect(sliders[1]).toHaveAttribute('aria-valuemin', '0.6');
    act(() => {
      sliders[0].focus();
    });
    await user.keyboard('{ArrowRight}');
    expect(handleChange).toHaveBeenCalledWith([0.5, 0.7]);
    expect(handleChangeEnd).toHaveBeenCalledWith([0.5, 0.7]);
    expect(sliders[0]).toHaveAttribute('aria-valuenow', '0.5');
  });

  it('keeps the gap exact with a fractional step when a thumb pushes past it', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    const handleChangeEnd = vi.fn();
    render(
      <FractionalRange
        initial={[0.1, 0.6]}
        minStepsBetweenThumbs={2}
        onChange={handleChange}
        onChangeEnd={handleChangeEnd}
      />,
    );
    const sliders = screen.getAllByRole('slider');
    act(() => {
      sliders[1].focus();
    });
    // PageDown asks for 0.6 - 1. The gap holds the thumb at 0.1 + 2 * 0.1,
    // which is 0.30000000000000004 without rounding.
    await user.keyboard('{PageDown}');
    expect(handleChange).toHaveBeenCalledWith([0.1, 0.3]);
    expect(handleChangeEnd).toHaveBeenCalledWith([0.1, 0.3]);
  });

  // Guards the snap of a value that passes the gap without landing on it.
  it('still snaps a keyboard step that passes a fractional gap to the grid', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    function OffGridMax() {
      const [value, setValue] = useState<[number, number]>([0.84, 1.03]);
      return (
        <Slider
          label="Range"
          value={value}
          min={0}
          max={1.03}
          step={0.1}
          minStepsBetweenThumbs={1}
          onChange={(next: [number, number]) => {
            handleChange(next);
            setValue(next);
          }}
        />
      );
    }
    render(<OffGridMax />);
    const sliders = screen.getAllByRole('slider');
    act(() => {
      sliders[0].focus();
    });
    // 0.94 snaps to 0.9, which the 0.93 limit allows
    await user.keyboard('{ArrowRight}');
    expect(handleChange).toHaveBeenCalledWith([0.9, 1.03]);
  });

  // Guards against cutting real digits when the precision passes 20.
  it('keeps a sibling limit below 1e-20 instead of rounding it to 0', () => {
    render(
      <Slider
        label="Range"
        value={[0, 2 ** -70] as [number, number]}
        min={0}
        max={1}
        step={2 ** -72}
        minStepsBetweenThumbs={2}
      />,
    );
    const sliders = screen.getAllByRole('slider');
    expect(sliders[0]).toHaveAttribute('aria-valuemax', String(2 ** -71));
  });

  it('reports a gap that cancels to zero as 0, not -0', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    render(
      <Slider
        label="Range"
        value={[-0.5, 0.3] as [number, number]}
        min={-1}
        max={1}
        step={0.1}
        minStepsBetweenThumbs={3}
        onChange={handleChange}
      />,
    );
    const sliders = screen.getAllByRole('slider');
    act(() => {
      sliders[0].focus();
    });
    // 0.3 - 3 * 0.1 is -5.551115123125783e-17 without rounding
    await user.keyboard('{End}');
    const [low] = handleChange.mock.calls.at(-1)![0] as [number, number];
    expect(Object.is(low, 0)).toBe(true);
  });

  // Guards against rounding the gap onto the step grid.
  it('keeps the decimals of an off-grid value across a fractional step gap', () => {
    render(
      <Slider
        label="Range"
        value={[0.25, 0.75] as [number, number]}
        min={0}
        max={1}
        step={0.1}
        minStepsBetweenThumbs={1}
      />,
    );
    const sliders = screen.getAllByRole('slider');
    expect(sliders[0]).toHaveAttribute('aria-valuemax', '0.65');
    expect(sliders[1]).toHaveAttribute('aria-valuemin', '0.35');
  });

  it('End reaches an off-grid max from a non-zero min, and Home still reaches min', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onChangeEnd = vi.fn();
    // From min 1 with step 3 the grid is 1, 4, …, 100; max 101 is off it.
    function Owner() {
      const [value, setValue] = useState(49);
      return (
        <Slider
          label="Zoom"
          min={1}
          max={101}
          step={3}
          value={value}
          onChange={(next: number) => {
            onChange(next);
            setValue(next);
          }}
          onChangeEnd={onChangeEnd}
        />
      );
    }
    render(<Owner />);
    const thumb = screen.getByRole('slider');
    thumb.focus();

    await user.keyboard('{End}');
    expect(onChange).toHaveBeenLastCalledWith(101);
    expect(onChangeEnd).toHaveBeenLastCalledWith(101);

    await user.keyboard('{Home}');
    expect(onChange).toHaveBeenLastCalledWith(1);
    expect(onChangeEnd).toHaveBeenLastCalledWith(1);
  });

  it('End lands on max when max is off the step grid, while arrows still snap', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    function Owner() {
      const [value, setValue] = useState(48);
      return (
        <Slider
          label="Zoom"
          min={0}
          max={100}
          step={3}
          value={value}
          onChange={(next: number) => {
            onChange(next);
            setValue(next);
          }}
        />
      );
    }
    render(<Owner />);
    const thumb = screen.getByRole('slider');
    thumb.focus();

    await user.keyboard('{End}');
    expect(onChange).toHaveBeenLastCalledWith(100);

    // ORD1 for arrows and Page keys is unchanged: from max (100, off the
    // grid) ArrowLeft targets 97 and snaps to 96; from 96 PageUp targets 126
    // and clamps to 100, the bound.
    await user.keyboard('{ArrowLeft}');
    expect(onChange).toHaveBeenLastCalledWith(96);
    await user.keyboard('{PageUp}');
    expect(onChange).toHaveBeenLastCalledWith(100);
  });

  it('fires onChangeEnd on keyboard Home/End with correct value', async () => {
    const user = userEvent.setup();
    const handleChangeEnd = vi.fn();
    function Owner() {
      const [value, setValue] = useState(50);
      return (
        <Slider
          label="Volume"
          value={value}
          min={0}
          max={100}
          onChange={setValue}
          onChangeEnd={handleChangeEnd}
        />
      );
    }
    render(<Owner />);
    const slider = screen.getByRole('slider');
    act(() => {
      slider.focus();
    });
    await user.keyboard('{Home}');
    expect(handleChangeEnd).toHaveBeenCalledWith(0);
  });

  it('fires onChangeEnd with correct value for range mode on keyboard', async () => {
    const user = userEvent.setup();
    const handleChangeEnd = vi.fn();
    function Owner() {
      const [value, setValue] = useState<[number, number]>([20, 80]);
      return (
        <Slider
          label="Range"
          value={value}
          min={0}
          max={100}
          step={5}
          onChange={setValue}
          onChangeEnd={handleChangeEnd}
        />
      );
    }
    render(<Owner />);
    const sliders = screen.getAllByRole('slider');
    act(() => {
      sliders[0].focus();
    });
    await user.keyboard('{ArrowRight}');
    expect(handleChangeEnd).toHaveBeenCalledWith([25, 80]);
  });

  // --- onChangeEnd carries the value the owner renders ---

  describe('onChangeEnd after the owner responds to onChange', () => {
    function ClampingOwner({
      respond,
      onChangeEnd,
      initial = 50,
    }: {
      respond: (next: number, current: number) => number;
      onChangeEnd: (value: number) => void;
      initial?: number;
    }) {
      const [value, setValue] = useState(initial);
      return (
        <Slider
          label="Volume"
          value={value}
          step={5}
          onChange={(next: number) =>
            setValue(current => respond(next, current))
          }
          onChangeEnd={onChangeEnd}
        />
      );
    }

    it.each([
      ['clamps', (next: number) => Math.min(next, 52), 52],
      ['snaps to tens', (next: number) => Math.round(next / 10) * 10, 60],
    ] as const)(
      'carries the value an owner that %s renders after an arrow key',
      async (_name, respond, rendered) => {
        const user = userEvent.setup();
        const onChangeEnd = vi.fn();
        render(<ClampingOwner respond={respond} onChangeEnd={onChangeEnd} />);
        const slider = screen.getByRole('slider');
        act(() => {
          slider.focus();
        });
        await user.keyboard('{ArrowRight}');
        expect(slider).toHaveAttribute('aria-valuenow', String(rendered));
        expect(onChangeEnd).toHaveBeenCalledOnce();
        expect(onChangeEnd).toHaveBeenCalledWith(rendered);
      },
    );

    // FR5 gap: right after onChange a rejection looks like a later update,
    // so a rejected key step reports the value the slider emitted.
    it.each([
      ['{ArrowRight}', 55],
      ['{ArrowLeft}', 45],
      ['{PageUp}', 100],
      ['{PageDown}', 0],
      ['{Home}', 0],
      ['{End}', 100],
    ] as const)(
      'reports the emitted value when the owner rejects %s',
      async (key, emitted) => {
        const user = userEvent.setup();
        const onChangeEnd = vi.fn();
        render(
          <ClampingOwner
            respond={(_next, current) => current}
            onChangeEnd={onChangeEnd}
          />,
        );
        const slider = screen.getByRole('slider');
        act(() => {
          slider.focus();
        });
        await user.keyboard(key);
        expect(slider).toHaveAttribute('aria-valuenow', '50');
        expect(onChangeEnd).toHaveBeenCalledOnce();
        expect(onChangeEnd).toHaveBeenCalledWith(emitted);
      },
    );

    // A synchronous re-render that keeps the same numbers (a pending flag, a
    // saving state) gives an inline range a new array, which is no change.
    it('reports the step a range owner that renders isPending and updates value in a transition takes', async () => {
      const user = userEvent.setup();
      const onChangeEnd = vi.fn();
      function PendingRangeOwner() {
        const [value, setValue] = useState<[number, number]>([20, 80]);
        const [isPending, startPending] = useTransition();
        return (
          <>
            <span>{isPending ? 'pending' : 'idle'}</span>
            <Slider
              label="Range"
              value={[value[0], value[1]]}
              onChange={(next: [number, number]) =>
                startPending(() => setValue(next))
              }
              onChangeEnd={onChangeEnd}
            />
          </>
        );
      }
      render(<PendingRangeOwner />);
      const [start] = screen.getAllByRole('slider');
      act(() => {
        start.focus();
      });
      await user.keyboard('{ArrowRight}');
      await act(async () => {
        await Promise.resolve();
      });
      expect(start).toHaveAttribute('aria-valuenow', '21');
      expect(onChangeEnd).toHaveBeenCalledOnce();
      expect(onChangeEnd).toHaveBeenCalledWith([21, 80]);
    });

    it('reports the step a range owner that sets a saving state and updates value after a promise takes', async () => {
      const user = userEvent.setup();
      const onChangeEnd = vi.fn();
      function SavingRangeOwner() {
        const [value, setValue] = useState<[number, number]>([20, 80]);
        const [isSaving, setSaving] = useState(false);
        return (
          <>
            <span>{isSaving ? 'saving' : 'saved'}</span>
            <Slider
              label="Range"
              value={[value[0], value[1]]}
              onChange={(next: [number, number]) => {
                setSaving(true);
                void Promise.resolve().then(() => {
                  setValue(next);
                  setSaving(false);
                });
              }}
              onChangeEnd={onChangeEnd}
            />
          </>
        );
      }
      render(<SavingRangeOwner />);
      const [start] = screen.getAllByRole('slider');
      act(() => {
        start.focus();
      });
      await user.keyboard('{ArrowRight}');
      await act(async () => {
        await Promise.resolve();
      });
      expect(start).toHaveAttribute('aria-valuenow', '21');
      expect(onChangeEnd).toHaveBeenCalledOnce();
      expect(onChangeEnd).toHaveBeenCalledWith([21, 80]);
    });

    it('reports the step a single owner that renders isPending and updates value in a transition takes', async () => {
      const user = userEvent.setup();
      const onChangeEnd = vi.fn();
      function PendingOwner() {
        const [value, setValue] = useState(50);
        const [isPending, startPending] = useTransition();
        return (
          <>
            <span>{isPending ? 'pending' : 'idle'}</span>
            <Slider
              label="Volume"
              value={value}
              onChange={(next: number) => startPending(() => setValue(next))}
              onChangeEnd={onChangeEnd}
            />
          </>
        );
      }
      render(<PendingOwner />);
      const slider = screen.getByRole('slider');
      act(() => {
        slider.focus();
      });
      await user.keyboard('{ArrowRight}');
      await act(async () => {
        await Promise.resolve();
      });
      expect(slider).toHaveAttribute('aria-valuenow', '51');
      expect(onChangeEnd).toHaveBeenCalledOnce();
      expect(onChangeEnd).toHaveBeenCalledWith(51);
    });

    it.each([
      [
        'in a transition',
        (apply: () => void) => {
          startTransition(apply);
        },
      ],
      [
        'after a promise',
        (apply: () => void) => {
          void Promise.resolve().then(apply);
        },
      ],
    ] as const)(
      'reports the step an owner that updates value %s takes',
      async (_name, later) => {
        const user = userEvent.setup();
        const onChangeEnd = vi.fn();
        function LateOwner() {
          const [value, setValue] = useState(50);
          return (
            <Slider
              label="Volume"
              value={value}
              onChange={(next: number) => later(() => setValue(next))}
              onChangeEnd={onChangeEnd}
            />
          );
        }
        render(<LateOwner />);
        const slider = screen.getByRole('slider');
        act(() => {
          slider.focus();
        });
        await user.keyboard('{ArrowRight}');
        await act(async () => {
          await Promise.resolve();
        });
        expect(slider).toHaveAttribute('aria-valuenow', '51');
        expect(onChangeEnd).toHaveBeenCalledOnce();
        expect(onChangeEnd).toHaveBeenCalledWith(51);
      },
    );

    it('carries both values a range owner renders after it clamps a thumb', async () => {
      const user = userEvent.setup();
      const onChangeEnd = vi.fn();
      function RangeOwner() {
        const [value, setValue] = useState<[number, number]>([20, 80]);
        return (
          <Slider
            label="Range"
            value={value}
            min={0}
            max={100}
            step={10}
            onChange={([start, end]: [number, number]) =>
              setValue([Math.min(start, 25), end])
            }
            onChangeEnd={onChangeEnd}
          />
        );
      }
      render(<RangeOwner />);
      const [start] = screen.getAllByRole('slider');
      act(() => {
        start.focus();
      });
      await user.keyboard('{ArrowRight}');
      expect(start).toHaveAttribute('aria-valuenow', '25');
      expect(onChangeEnd).toHaveBeenCalledOnce();
      expect(onChangeEnd).toHaveBeenCalledWith([25, 80]);
    });

    it.each([
      ['a single slider answered with a range', 50, [55, 80]],
      ['a range slider answered with a single value', [20, 80], 25],
    ] as const)(
      'carries the shape the owner renders for %s',
      async (_name, initial, rendered) => {
        const user = userEvent.setup();
        const onSingleEnd = vi.fn();
        const onRangeEnd = vi.fn();
        function Owner() {
          const [value, setValue] = useState<number | ReadonlyArray<number>>(
            initial,
          );
          return typeof value === 'number' ? (
            <Slider
              label="Volume"
              value={value}
              step={5}
              onChange={() => setValue(rendered)}
              onChangeEnd={onSingleEnd}
            />
          ) : (
            <Slider
              label="Volume"
              value={[value[0], value[1]] as [number, number]}
              step={5}
              onChange={() => setValue(rendered)}
              onChangeEnd={onRangeEnd}
            />
          );
        }
        render(<Owner />);
        act(() => {
          screen.getAllByRole('slider')[0].focus();
        });
        await user.keyboard('{ArrowRight}');
        if (typeof rendered === 'number') {
          expect(onSingleEnd).toHaveBeenCalledWith(rendered);
          expect(onRangeEnd).not.toHaveBeenCalled();
        } else {
          expect(onRangeEnd).toHaveBeenCalledWith(rendered);
          expect(onSingleEnd).not.toHaveBeenCalled();
        }
      },
    );

    it('carries the emitted value when the owner hides the slider in its onChange', async () => {
      const user = userEvent.setup();
      const onChangeEnd = vi.fn();
      function Owner() {
        const [value, setValue] = useState(50);
        const [isHidden, setIsHidden] = useState(false);
        return (
          <Activity mode={isHidden ? 'hidden' : 'visible'}>
            <Slider
              label="Volume"
              value={value}
              step={5}
              onChange={(next: number) => {
                setValue(next);
                setIsHidden(true);
              }}
              onChangeEnd={onChangeEnd}
            />
          </Activity>
        );
      }
      render(<Owner />);
      act(() => {
        screen.getByRole('slider').focus();
      });
      await user.keyboard('{ArrowRight}');
      expect(onChangeEnd).toHaveBeenCalledOnce();
      expect(onChangeEnd).toHaveBeenCalledWith(55);
    });

    it('does not fire when the owner remounts the slider in its onChange', async () => {
      const user = userEvent.setup();
      const onChangeEnd = vi.fn();
      function Owner() {
        const [value, setValue] = useState(50);
        const [generation, setGeneration] = useState(0);
        return (
          <Slider
            key={generation}
            label="Volume"
            value={value}
            step={5}
            onChange={(next: number) => {
              setValue(next);
              setGeneration(current => current + 1);
            }}
            onChangeEnd={onChangeEnd}
          />
        );
      }
      render(<Owner />);
      act(() => {
        screen.getByRole('slider').focus();
      });
      await user.keyboard('{ArrowRight}');
      expect(screen.getByRole('slider')).toHaveAttribute('aria-valuenow', '55');
      expect(onChangeEnd).not.toHaveBeenCalled();
    });

    it('does not fire when the owner unmounts the slider in its onChange', async () => {
      const user = userEvent.setup();
      const onChangeEnd = vi.fn();
      function Owner() {
        const [value, setValue] = useState(50);
        const [isShown, setIsShown] = useState(true);
        return isShown ? (
          <Slider
            label="Volume"
            value={value}
            step={5}
            onChange={(next: number) => {
              setValue(next);
              setIsShown(false);
            }}
            onChangeEnd={onChangeEnd}
          />
        ) : null;
      }
      render(<Owner />);
      const slider = screen.getByRole('slider');
      act(() => {
        slider.focus();
      });
      await user.keyboard('{ArrowRight}');
      expect(screen.queryByRole('slider')).toBeNull();
      expect(onChangeEnd).not.toHaveBeenCalled();
    });
  });

  // --- Pointer handling ---

  it('reaches an off-grid max when dragging to the endpoint', () => {
    const onChange = vi.fn();
    render(
      <Slider
        label="Volume"
        value={0}
        min={0}
        max={100}
        step={3}
        valueDisplay="none"
        onChange={onChange}
      />,
    );
    const thumb = screen.getByRole('slider');
    const track = controlOf(thumb);
    track.getBoundingClientRect = () => new DOMRect(0, 0, 220, 20);

    fireEvent.pointerDown(thumb, {
      clientX: 10,
      clientY: 10,
      pointerId: 1,
      pointerType: 'mouse',
      button: 0,
      buttons: 1,
    });
    fireEvent.pointerMove(track, {
      clientX: 240,
      clientY: 10,
      pointerId: 1,
      pointerType: 'mouse',
      buttons: 1,
    });
    expect(onChange).toHaveBeenLastCalledWith(100);

    fireEvent.pointerUp(track, {
      clientX: 240,
      clientY: 10,
      pointerId: 1,
      pointerType: 'mouse',
    });
  });

  it('selects an off-grid max at the track endpoint but rounds interior positions', () => {
    const onChange = vi.fn();
    render(<Slider label="Volume" value={0} step={3} onChange={onChange} />);
    const track = controlOf(screen.getByRole('slider'));
    track.getBoundingClientRect = () => new DOMRect(0, 0, 220, 20);

    fireEvent.pointerDown(track, {clientX: 210, clientY: 10, pointerId: 1});
    expect(onChange).toHaveBeenLastCalledWith(100);

    fireEvent.pointerMove(track, {clientX: 208, clientY: 10, pointerId: 1});
    expect(onChange).toHaveBeenLastCalledWith(99);
    fireEvent.pointerMove(track, {clientX: 210, clientY: 10, pointerId: 1});
    expect(onChange).toHaveBeenLastCalledWith(100);
    fireEvent.pointerUp(track, {pointerId: 1});
  });

  it('fires onChangeEnd on pointer up after pointer down', () => {
    const handleChange = vi.fn();
    const handleChangeEnd = vi.fn();
    render(
      <Slider
        label="Volume"
        value={50}
        min={0}
        max={100}
        onChange={handleChange}
        onChangeEnd={handleChangeEnd}
      />,
    );
    const slider = screen.getByRole('slider');
    const trackContainer = controlOf(slider);

    trackContainer.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      right: 200,
      bottom: 20,
      width: 200,
      height: 20,
      x: 0,
      y: 0,
      toJSON: () => {},
    });

    fireEvent.pointerDown(trackContainer, {
      clientX: 100,
      clientY: 10,
      pointerId: 1,
    });
    fireEvent.pointerUp(trackContainer, {
      clientX: 100,
      clientY: 10,
      pointerId: 1,
    });

    expect(handleChangeEnd).toHaveBeenCalledTimes(1);
  });

  it('focuses closest thumb on track click', () => {
    render(
      <Slider label="Volume" value={50} min={0} max={100} onChange={vi.fn()} />,
    );
    const slider = screen.getByRole('slider');
    const trackContainer = controlOf(slider);

    trackContainer.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      right: 200,
      bottom: 20,
      width: 200,
      height: 20,
      x: 0,
      y: 0,
      toJSON: () => {},
    });

    fireEvent.pointerDown(trackContainer, {
      clientX: 100,
      clientY: 10,
      pointerId: 1,
    });

    expect(document.activeElement).toBe(slider);
  });

  // --- RTL pointer value mapping (RTL Phase 4) ---
  // Contract: the inline-start edge (value = min) is the RIGHT edge under RTL,
  // so the same physical click maps to the mirrored value relative to LTR.
  // `valueDisplay="none"` keeps the thumb a direct child of the track element
  // (no Tooltip wrapper) so the mocked rect lands on trackRef.

  it('maps a track click to the LTR value in the default direction', () => {
    const handleChange = vi.fn();
    render(
      <Slider
        label="Volume"
        value={0}
        min={0}
        max={100}
        valueDisplay="none"
        onChange={handleChange}
      />,
    );
    const track = controlOf(screen.getByRole('slider'));
    track.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      right: 200,
      bottom: 20,
      width: 200,
      height: 20,
      x: 0,
      y: 0,
      toJSON: () => {},
    });

    // Click at x=50 of a 200px track. The thumb's travel is the track minus
    // half a thumb at each end (180px from x=10), so the fraction is
    // (50 - 10) / 180 → value 22.
    fireEvent.pointerDown(track, {clientX: 50, clientY: 10, pointerId: 1});
    expect(handleChange).toHaveBeenLastCalledWith(22);
  });

  it('mirrors a track click to the RTL value when the track is rtl', () => {
    const handleChange = vi.fn();
    render(
      <Slider
        label="Volume"
        value={0}
        min={0}
        max={100}
        valueDisplay="none"
        onChange={handleChange}
      />,
    );
    const track = controlOf(screen.getByRole('slider'));
    track.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      right: 200,
      bottom: 20,
      width: 200,
      height: 20,
      x: 0,
      y: 0,
      toJSON: () => {},
    });

    // Force the track's computed direction to rtl (isRtlElement reads this).
    const realGetComputedStyle = window.getComputedStyle;
    const gcsSpy = vi
      .spyOn(window, 'getComputedStyle')
      .mockImplementation((el: Element, pseudo?: string | null) => {
        if (el === track) {
          return {direction: 'rtl'} as CSSStyleDeclaration;
        }
        return realGetComputedStyle(el, pseudo ?? undefined);
      });

    // Same physical click at x=50. Under RTL the inline start is the right
    // edge, so the fraction is (right - 10 - x) / 180 = 140/180 → value 78
    // (the mirror of the LTR value 22).
    fireEvent.pointerDown(track, {clientX: 50, clientY: 10, pointerId: 1});
    expect(handleChange).toHaveBeenLastCalledWith(78);

    gcsSpy.mockRestore();
  });

  it('follows the mirrored track under RTL: ArrowLeft increases, ArrowRight decreases, Up/Down unchanged', () => {
    const handleChange = vi.fn();
    render(
      <Slider
        label="Volume"
        value={50}
        min={0}
        max={100}
        step={1}
        valueDisplay="none"
        onChange={handleChange}
      />,
    );
    const thumb = screen.getByRole('slider');
    const track = controlOf(thumb);
    const realGetComputedStyle = window.getComputedStyle;
    const gcsSpy = vi
      .spyOn(window, 'getComputedStyle')
      .mockImplementation((el: Element, pseudo?: string | null) => {
        if (el === track) {
          return {direction: 'rtl'} as CSSStyleDeclaration;
        }
        return realGetComputedStyle(el, pseudo ?? undefined);
      });

    fireEvent.keyDown(thumb, {key: 'ArrowLeft'});
    expect(handleChange).toHaveBeenLastCalledWith(51);
    fireEvent.keyDown(thumb, {key: 'ArrowRight'});
    expect(handleChange).toHaveBeenLastCalledWith(49);
    fireEvent.keyDown(thumb, {key: 'ArrowUp'});
    expect(handleChange).toHaveBeenLastCalledWith(51);
    fireEvent.keyDown(thumb, {key: 'ArrowDown'});
    expect(handleChange).toHaveBeenLastCalledWith(49);

    gcsSpy.mockRestore();
  });

  it('keeps ArrowLeft decreasing on a vertical track under RTL', () => {
    const handleChange = vi.fn();
    render(
      <Slider
        label="Volume"
        value={50}
        min={0}
        max={100}
        step={1}
        orientation="vertical"
        valueDisplay="none"
        onChange={handleChange}
      />,
    );
    const thumb = screen.getByRole('slider');
    const track = controlOf(thumb);
    const realGetComputedStyle = window.getComputedStyle;
    const gcsSpy = vi
      .spyOn(window, 'getComputedStyle')
      .mockImplementation((el: Element, pseudo?: string | null) => {
        if (el === track) {
          return {direction: 'rtl'} as CSSStyleDeclaration;
        }
        return realGetComputedStyle(el, pseudo ?? undefined);
      });

    fireEvent.keyDown(thumb, {key: 'ArrowLeft'});
    expect(handleChange).toHaveBeenLastCalledWith(49);
    fireEvent.keyDown(thumb, {key: 'ArrowRight'});
    expect(handleChange).toHaveBeenLastCalledWith(51);

    gcsSpy.mockRestore();
  });

  // --- Mark label click snapping ---

  it('clicking a mark label snaps to that mark value, not pointer position', () => {
    const handleChange = vi.fn();
    render(
      <Slider
        label="Volume"
        value={50}
        min={0}
        max={100}
        step={3}
        onChange={handleChange}
        marks={[{value: 100, label: '100'}]}
      />,
    );
    const markLabel = screen.getByTestId('slider-mark-label');

    // Simulate a click on the left edge of the "100" label — pointer X would
    // map to ~99 if calculated from position, but should snap to 100.
    fireEvent.pointerDown(markLabel, {clientX: 1, clientY: 10, pointerId: 1});

    expect(handleChange).toHaveBeenCalledWith(100);
  });

  // --- Marks color ---

  /** Whether the element has an unconditional rule painting a token. */
  function declaresColorToken(el: Element, token: string): boolean {
    return rulesDeclaredFor(el).some(rule => {
      const selector = rule
        .slice(0, rule.indexOf('{'))
        .replaceAll(':not(#\\#)', '');
      return !selector.includes(':') && rule.includes(`var(${token})`);
    });
  }

  it('uses the track color for unfilled marks and the accent for filled marks', () => {
    render(
      <Slider
        label="Volume"
        value={50}
        min={0}
        max={100}
        marks={[{value: 25}, {value: 75}]}
      />,
    );
    const marks = screen.getAllByTestId('slider-mark');

    expect(marks).toHaveLength(2);
    expect(declaresColorToken(marks[0], '--color-track')).toBe(false);
    expect(declaresColorToken(marks[0], '--color-accent')).toBe(true);
    expect(declaresColorToken(marks[1], '--color-track')).toBe(true);
    expect(declaresColorToken(marks[1], '--color-accent')).toBe(false);
  });

  function declaresFillColor(el: Element): boolean {
    return declaresColorToken(el, '--color-accent');
  }

  it('colors marks at or behind the thumb with the fill color', () => {
    render(
      <Slider
        label="Volume"
        value={50}
        min={0}
        max={100}
        marks={[
          {value: 0},
          {value: 25},
          {value: 50},
          {value: 75},
          {value: 100},
        ]}
      />,
    );
    const marks = screen.getAllByTestId('slider-mark');
    expect(marks).toHaveLength(5);
    // Marks at 0, 25, and 50 sit at or behind the thumb: fill color.
    expect(declaresFillColor(marks[0])).toBe(true);
    expect(declaresFillColor(marks[1])).toBe(true);
    expect(declaresFillColor(marks[2])).toBe(true);
    // Marks at 75 and 100 sit ahead of the thumb: default mark color.
    expect(declaresFillColor(marks[3])).toBe(false);
    expect(declaresFillColor(marks[4])).toBe(false);
  });

  it('colors marks between the thumbs with the fill color in range mode', () => {
    render(
      <Slider
        label="Price range"
        value={[20, 80] as [number, number]}
        min={0}
        max={100}
        marks={[
          {value: 0},
          {value: 20},
          {value: 50},
          {value: 80},
          {value: 100},
        ]}
      />,
    );
    const marks = screen.getAllByTestId('slider-mark');
    expect(marks).toHaveLength(5);
    // The mark at 0 sits before the range: default mark color.
    expect(declaresFillColor(marks[0])).toBe(false);
    // Marks at 20, 50, and 80 sit between (or at) the thumbs: fill color.
    expect(declaresFillColor(marks[1])).toBe(true);
    expect(declaresFillColor(marks[2])).toBe(true);
    expect(declaresFillColor(marks[3])).toBe(true);
    // The mark at 100 sits after the range: default mark color.
    expect(declaresFillColor(marks[4])).toBe(false);
  });

  // --- Boundary clamping ---

  it('clamps value at max boundary', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    render(
      <Slider
        label="Volume"
        value={99}
        min={0}
        max={100}
        step={5}
        onChange={handleChange}
      />,
    );
    const slider = screen.getByRole('slider');
    act(() => {
      slider.focus();
    });
    await user.keyboard('{ArrowRight}');
    expect(handleChange).toHaveBeenCalledWith(100);
  });

  it('clamps value at min boundary', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    render(
      <Slider
        label="Volume"
        value={1}
        min={0}
        max={100}
        step={5}
        onChange={handleChange}
      />,
    );
    const slider = screen.getByRole('slider');
    act(() => {
      slider.focus();
    });
    await user.keyboard('{ArrowLeft}');
    expect(handleChange).toHaveBeenCalledWith(0);
  });

  describe('disabledMessage', () => {
    const h = {hidden: true} as const;

    function getTrack(): HTMLElement {
      return controlOf(screen.getByRole('slider'));
    }

    it('shows the reason tooltip on hover when disabled with a reason', async () => {
      render(
        <Slider
          label="Volume"
          value={50}
          valueDisplay="none"
          isDisabled
          disabledMessage="Volume is locked while sharing your screen"
        />,
      );
      const tooltip = getTooltip();
      expect(tooltip).toHaveTextContent(
        'Volume is locked while sharing your screen',
      );
      fireEvent.mouseEnter(getTrack());
      fireEvent.pointerMove(getTrack());
      await waitFor(() =>
        expect(screen.getByRole('tooltip', h)).toHaveAttribute('popover-open'),
      );
      fireEvent.mouseLeave(getTrack());
      await waitFor(() =>
        expect(screen.getByRole('tooltip', h)).not.toHaveAttribute(
          'popover-open',
        ),
      );
    });

    it('shows the reason tooltip on keyboard focus', async () => {
      const user = userEvent.setup();
      render(
        <Slider
          label="Volume"
          value={50}
          valueDisplay="none"
          isDisabled
          disabledMessage="Volume is locked while sharing your screen"
        />,
      );
      await user.tab();
      expect(screen.getByRole('slider')).toHaveFocus();
      await waitFor(() =>
        expect(screen.getByRole('tooltip', h)).toHaveAttribute('popover-open'),
      );
    });

    it('does not render a tooltip when not disabled', () => {
      render(
        <Slider
          label="Volume"
          value={50}
          valueDisplay="none"
          disabledMessage="Volume is locked while sharing your screen"
        />,
      );
      expect(screen.queryByRole('tooltip', h)).not.toBeInTheDocument();
    });

    it('does not render a tooltip when disabled without a reason', () => {
      render(
        <Slider label="Volume" value={50} valueDisplay="none" isDisabled />,
      );
      expect(screen.queryByRole('tooltip', h)).not.toBeInTheDocument();
    });

    it('keeps the thumb focusable via aria-disabled when a reason is provided', () => {
      render(
        <Slider
          label="Volume"
          value={50}
          valueDisplay="none"
          isDisabled
          disabledMessage="Volume is locked while sharing your screen"
        />,
      );
      const thumb = screen.getByRole('slider');
      expect(thumb).toHaveAttribute('aria-disabled', 'true');
      expect(thumb).toHaveAttribute('tabindex', '0');
    });

    it('links the reason tooltip via aria-describedby', () => {
      render(
        <Slider
          label="Volume"
          value={50}
          valueDisplay="none"
          isDisabled
          disabledMessage="Volume is locked while sharing your screen"
        />,
      );
      const thumb = screen.getByRole('slider');
      const tooltip = getTooltip();
      expect(thumb.getAttribute('aria-describedby')).toContain(tooltip.id);
    });

    it('blocks value changes while focusable-disabled', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(
        <Slider
          label="Volume"
          value={50}
          valueDisplay="none"
          onChange={onChange}
          isDisabled
          disabledMessage="Volume is locked while sharing your screen"
        />,
      );
      const thumb = screen.getByRole('slider');
      act(() => thumb.focus());
      await user.keyboard('{ArrowRight}');
      expect(onChange).not.toHaveBeenCalled();
    });

    it('stays focusable when disabled without a reason', () => {
      render(
        <Slider label="Volume" value={50} valueDisplay="none" isDisabled />,
      );
      expect(screen.getByRole('slider')).toHaveAttribute('tabindex', '0');
    });
  });
  describe('form participation', () => {
    it('submits the value under htmlName', () => {
      const {container} = render(
        <form>
          <Slider label="Volume" htmlName="volume" value={50} />
        </form>,
      );
      const data = new FormData(container.querySelector('form')!);
      expect(data.get('volume')).toBe('50');
    });

    it('submits both range values under the same name', () => {
      const {container} = render(
        <form>
          <Slider
            label="Price"
            htmlName="price"
            value={[20, 80] as [number, number]}
          />
        </form>,
      );
      const data = new FormData(container.querySelector('form')!);
      expect(data.getAll('price')).toEqual(['20', '80']);
    });

    it('is excluded from form data when disabled', () => {
      const {container} = render(
        <form>
          <Slider label="Volume" htmlName="volume" value={50} isDisabled />
        </form>,
      );
      expect([
        ...new FormData(container.querySelector('form')!).keys(),
      ]).toEqual([]);
    });
  });

  describe('focus ring modality', () => {
    beforeEach(() => {
      __resetInteractionModalityForTest();
    });

    // The ring is a stylex class, so derive it from the same source the
    // component applies rather than hardcoding a hash.
    const RING = stylex
      .props(focusOutlineStyles.focusVisible)
      .className!.split(' ');
    const isRinged = (el: HTMLElement) =>
      RING.every(c => el.classList.contains(c));

    // The track has no layout in jsdom; pointer maths needs a real rect.
    const grabTrack = (thumb: HTMLElement) => {
      const track = controlOf(thumb);
      track.getBoundingClientRect = () => ({
        left: 0,
        top: 0,
        right: 200,
        bottom: 20,
        width: 200,
        height: 20,
        x: 0,
        y: 0,
        toJSON: () => {},
      });
      fireEvent.pointerDown(track, {clientX: 100, clientY: 10, pointerId: 1});
    };

    it('rings when the thumb is reached with the keyboard', async () => {
      const user = userEvent.setup();
      render(<Slider label="Volume" value={50} onChange={vi.fn()} />);
      await user.tab();
      expect(isRinged(screen.getByRole('slider'))).toBe(true);
    });

    it('does not ring when the thumb is grabbed with the mouse', () => {
      render(<Slider label="Volume" value={50} onChange={vi.fn()} />);
      const thumb = screen.getByRole('slider');
      grabTrack(thumb);
      expect(thumb).toHaveFocus();
      expect(isRinged(thumb)).toBe(false);
    });

    it('drops the ring when the mouse grabs a thumb that already had it', async () => {
      const user = userEvent.setup();
      render(<Slider label="Volume" value={50} onChange={vi.fn()} />);
      await user.tab();
      const thumb = screen.getByRole('slider');
      expect(isRinged(thumb)).toBe(true);
      // Already focused, so focus() fires no focus event.
      grabTrack(thumb);
      expect(isRinged(thumb)).toBe(false);
    });

    it('brings the ring back when an arrow key follows a mouse drag', () => {
      render(<Slider label="Volume" value={50} onChange={vi.fn()} />);
      const thumb = screen.getByRole('slider');
      grabTrack(thumb);
      expect(isRinged(thumb)).toBe(false);
      fireEvent.keyDown(thumb, {key: 'ArrowRight'});
      expect(isRinged(thumb)).toBe(true);
    });

    it('leaves the ring off for a modifier chord after a mouse drag', () => {
      render(<Slider label="Volume" value={50} onChange={vi.fn()} />);
      const thumb = screen.getByRole('slider');
      grabTrack(thumb);
      // Copying or reloading is not navigation, and the mouse is still on it.
      fireEvent.keyDown(thumb, {key: 'c', metaKey: true});
      expect(isRinged(thumb)).toBe(false);
    });

    it('leaves the ring off for a bare Shift press after a mouse drag', () => {
      render(<Slider label="Volume" value={50} onChange={vi.fn()} />);
      const thumb = screen.getByRole('slider');
      grabTrack(thumb);
      fireEvent.keyDown(thumb, {key: 'Shift', shiftKey: true});
      expect(getInteractionModality()).toBe('keyboard');
      expect(isRinged(thumb)).toBe(false);
    });

    it.each([
      ['Meta', {metaKey: true}],
      ['Alt', {altKey: true}],
      ['Control', {ctrlKey: true}],
    ])(
      'leaves the ring off for %s and its chord after bare Shift',
      (key, flags) => {
        render(<Slider label="Volume" value={50} onChange={vi.fn()} />);
        const thumb = screen.getByRole('slider');
        grabTrack(thumb);
        fireEvent.keyDown(thumb, {key: 'Shift', shiftKey: true});
        fireEvent.keyUp(thumb, {key: 'Shift'});
        fireEvent.keyDown(thumb, {key, ...flags});
        expect(isRinged(thumb)).toBe(false);
        fireEvent.keyDown(thumb, {key: 'c', ...flags});
        expect(getInteractionModality()).toBe('keyboard');
        expect(isRinged(thumb)).toBe(false);
      },
    );

    it('restores the ring and changes value for Shift+Arrow after bare Shift', () => {
      const onChange = vi.fn();
      render(<Slider label="Volume" value={50} onChange={onChange} />);
      const thumb = screen.getByRole('slider');
      grabTrack(thumb);
      onChange.mockClear();
      fireEvent.keyDown(thumb, {key: 'Shift', shiftKey: true});
      expect(isRinged(thumb)).toBe(false);
      expect(onChange).not.toHaveBeenCalled();

      fireEvent.keyDown(thumb, {key: 'ArrowRight', shiftKey: true});
      expect(isRinged(thumb)).toBe(true);
      expect(onChange).toHaveBeenCalledWith(51);
    });

    it('preserves an existing keyboard ring when Shift is pressed', async () => {
      const user = userEvent.setup();
      render(<Slider label="Volume" value={50} onChange={vi.fn()} />);
      await user.tab();
      const thumb = screen.getByRole('slider');

      fireEvent.keyDown(thumb, {key: 'Shift', shiftKey: true});
      expect(isRinged(thumb)).toBe(true);
    });

    it('rings when Shift+Tab returns to a mouse-focused thumb', async () => {
      const user = userEvent.setup();
      render(
        <>
          <Slider label="Volume" value={50} onChange={vi.fn()} />
          <button type="button">After slider</button>
        </>,
      );
      const thumb = screen.getByRole('slider');
      grabTrack(thumb);
      expect(isRinged(thumb)).toBe(false);
      await user.click(screen.getByRole('button', {name: 'After slider'}));

      await user.tab({shift: true});
      expect(thumb).toHaveFocus();
      expect(isRinged(thumb)).toBe(true);
    });

    it('drops the ring on blur', async () => {
      const user = userEvent.setup();
      render(<Slider label="Volume" value={50} onChange={vi.fn()} />);
      await user.tab();
      const thumb = screen.getByRole('slider');
      expect(isRinged(thumb)).toBe(true);
      act(() => thumb.blur());
      expect(isRinged(thumb)).toBe(false);
    });

    it('rings the range thumb the keyboard reached, not its sibling', async () => {
      const user = userEvent.setup();
      render(
        <Slider
          label="Price"
          value={[20, 80] as [number, number]}
          onChange={vi.fn()}
        />,
      );
      await user.tab();
      await user.tab();
      const thumbs = screen.getAllByRole('slider');
      expect(thumbs[1]).toHaveFocus();
      expect(isRinged(thumbs[1])).toBe(true);
      expect(isRinged(thumbs[0])).toBe(false);
    });
  });
});

describe('a press focuses the thumb it lands on', () => {
  // Coincident range thumbs rely on it: a press that never moves leaves
  // focus on the upper thumb, whatever pointer pressed it.
  for (const pointerType of ['mouse', 'touch', 'pen'] as const) {
    it(`for a ${pointerType}`, () => {
      render(<Slider label="Volume" value={50} onChange={() => {}} />);
      const thumb = screen.getByRole('slider');
      expect(document.activeElement).not.toBe(thumb);
      fireEvent.pointerDown(thumb, {
        pointerId: 1,
        pointerType,
        button: 0,
        isPrimary: true,
        clientX: 100,
        clientY: 10,
      });
      expect(document.activeElement).toBe(thumb);
    });
  }
});

describe('one pointer per drag', () => {
  // valueDisplay="none" keeps the thumb a direct child of the track, so the
  // mocked rect lands on it: 200 px wide, thumbs travel 10 px (0) to 190 px
  // (100), value = (x - 10) / 1.8.
  function ControlledSlider({
    id,
    onChangeEnd,
  }: {
    id: string;
    onChangeEnd?: (value: number) => void;
  }) {
    const [value, setValue] = useState(50);
    return (
      <Slider
        label={id}
        value={value}
        min={0}
        max={100}
        valueDisplay="none"
        onChange={setValue}
        onChangeEnd={onChangeEnd}
      />
    );
  }

  function trackOf(thumb: HTMLElement): HTMLElement {
    const track = controlOf(thumb);
    track.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      right: 200,
      bottom: 20,
      width: 200,
      height: 20,
      x: 0,
      y: 0,
      toJSON: () => {},
    });
    return track;
  }

  it('ignores a second finger that lands, moves or lifts during a drag', () => {
    const onChangeEnd = vi.fn();
    render(<ControlledSlider id="Volume" onChangeEnd={onChangeEnd} />);
    const thumb = screen.getByRole('slider');
    const track = trackOf(thumb);

    fireEvent.pointerDown(track, {clientX: 100, clientY: 10, pointerId: 1});
    fireEvent.pointerDown(track, {clientX: 28, clientY: 10, pointerId: 2});
    expect(thumb).toHaveAttribute('aria-valuenow', '50');

    fireEvent.pointerMove(track, {clientX: 136, clientY: 10, pointerId: 1});
    fireEvent.pointerMove(track, {clientX: 46, clientY: 10, pointerId: 2});
    expect(thumb).toHaveAttribute('aria-valuenow', '70');

    // The second finger lifting does not end the first finger's drag.
    fireEvent.pointerUp(track, {clientX: 46, clientY: 10, pointerId: 2});
    expect(onChangeEnd).not.toHaveBeenCalled();
    expect(declaresPressedOverlay(thumb)).toBe(true);

    fireEvent.pointerMove(track, {clientX: 154, clientY: 10, pointerId: 1});
    fireEvent.pointerUp(track, {clientX: 154, clientY: 10, pointerId: 1});
    expect(thumb).toHaveAttribute('aria-valuenow', '80');
    expect(onChangeEnd).toHaveBeenCalledOnce();
    expect(onChangeEnd).toHaveBeenCalledWith(80);
    expect(declaresPressedOverlay(thumb)).toBe(false);
  });

  it('ends the drag when its pointer capture is lost without an up', () => {
    const onChangeEnd = vi.fn();
    render(<ControlledSlider id="Volume" onChangeEnd={onChangeEnd} />);
    const thumb = screen.getByRole('slider');
    const track = trackOf(thumb);

    fireEvent.pointerDown(track, {clientX: 136, clientY: 10, pointerId: 1});
    fireEvent.lostPointerCapture(track, {pointerId: 1});
    expect(onChangeEnd).toHaveBeenCalledOnce();
    expect(onChangeEnd).toHaveBeenCalledWith(70);
    expect(declaresPressedOverlay(thumb)).toBe(false);

    // The slider answers the next press.
    fireEvent.pointerDown(track, {clientX: 28, clientY: 10, pointerId: 3});
    expect(thumb).toHaveAttribute('aria-valuenow', '10');
  });

  it('ends the drag when its control node is replaced mid-drag and the capture is lost', () => {
    // A FormLayout direction change re-renders the field in another layout,
    // replacing the control node while the drag holds it. The browser then
    // fires lostpointercapture at the document, not at the removed node.
    const onChangeEnd = vi.fn();
    function InLayout({
      direction,
    }: {
      direction: 'vertical' | 'horizontal-labels';
    }) {
      return (
        <FormLayout direction={direction}>
          <ControlledSlider id="Volume" onChangeEnd={onChangeEnd} />
        </FormLayout>
      );
    }
    const {rerender} = render(<InLayout direction="vertical" />);
    const before = trackOf(screen.getByRole('slider'));
    fireEvent.pointerDown(before, {clientX: 136, clientY: 10, pointerId: 1});

    rerender(<InLayout direction="horizontal-labels" />);
    fireEvent.lostPointerCapture(document, {pointerId: 1});
    expect(onChangeEnd).toHaveBeenCalledOnce();

    // The slider answers the next press on whichever node it renders now.
    const thumb = screen.getByRole('slider');
    const after = trackOf(thumb);
    fireEvent.pointerDown(after, {clientX: 28, clientY: 10, pointerId: 3});
    expect(thumb).toHaveAttribute('aria-valuenow', '10');
  });

  it('holds a document listener only while a drag is in progress', () => {
    const add = vi.spyOn(document, 'addEventListener');
    const remove = vi.spyOn(document, 'removeEventListener');
    const lostCapture = (spy: typeof add) =>
      spy.mock.calls.filter(([type]) => type === 'lostpointercapture');
    const {unmount} = render(<ControlledSlider id="Volume" />);
    const track = trackOf(screen.getByRole('slider'));
    // Idle: no document listener.
    expect(lostCapture(add)).toHaveLength(0);

    fireEvent.pointerDown(track, {clientX: 136, clientY: 10, pointerId: 1});
    expect(lostCapture(add)).toHaveLength(1);
    const listener = lostCapture(add)[0][1];
    fireEvent.pointerUp(track, {clientX: 136, clientY: 10, pointerId: 1});
    expect(lostCapture(remove).map(([, fn]) => fn)).toEqual([listener]);

    // A slider unmounted mid-drag removes its listener too.
    fireEvent.pointerDown(track, {clientX: 28, clientY: 10, pointerId: 2});
    const second = lostCapture(add)[1][1];
    unmount();
    expect(lostCapture(remove).map(([, fn]) => fn)).toEqual([listener, second]);
    add.mockRestore();
    remove.mockRestore();
  });

  it('lets two fingers drag two sliders at once', () => {
    render(
      <>
        <ControlledSlider id="Treble" />
        <ControlledSlider id="Bass" />
      </>,
    );
    const treble = screen.getByRole('slider', {name: 'Treble'});
    const bass = screen.getByRole('slider', {name: 'Bass'});
    const trebleTrack = trackOf(treble);
    const bassTrack = trackOf(bass);

    fireEvent.pointerDown(trebleTrack, {
      clientX: 100,
      clientY: 10,
      pointerId: 1,
    });
    fireEvent.pointerDown(bassTrack, {clientX: 100, clientY: 10, pointerId: 2});
    fireEvent.pointerMove(trebleTrack, {
      clientX: 154,
      clientY: 10,
      pointerId: 1,
    });
    fireEvent.pointerMove(bassTrack, {clientX: 28, clientY: 10, pointerId: 2});

    expect(treble).toHaveAttribute('aria-valuenow', '80');
    expect(bass).toHaveAttribute('aria-valuenow', '10');
  });
});

describe('pressed state', () => {
  it('paints the pressed overlay on the thumb for as long as it is dragged, from wherever the press lands', () => {
    render(
      <Slider label="Volume" value={50} min={0} max={100} onChange={vi.fn()} />,
    );
    const thumb = screen.getByRole('slider');
    const trackContainer = controlOf(thumb);
    trackContainer.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      right: 200,
      bottom: 20,
      width: 200,
      height: 20,
      x: 0,
      y: 0,
      toJSON: () => {},
    });

    expect(declaresPressedOverlay(thumb)).toBe(false);
    // A slider is a drag: the press lands on the track, not the thumb, and
    // the thumb follows it. The pressed paint follows the drag.
    fireEvent.pointerDown(trackContainer, {
      clientX: 20,
      clientY: 10,
      pointerId: 1,
    });
    expect(declaresPressedOverlay(thumb)).toBe(true);
    fireEvent.pointerMove(trackContainer, {
      clientX: 120,
      clientY: 10,
      pointerId: 1,
    });
    expect(declaresPressedOverlay(thumb)).toBe(true);
    fireEvent.pointerUp(trackContainer, {
      clientX: 120,
      clientY: 10,
      pointerId: 1,
    });
    expect(declaresPressedOverlay(thumb)).toBe(false);
  });

  it('paints only the thumb being dragged in a range slider', () => {
    render(
      <Slider
        label="Price"
        value={[20, 80] as [number, number]}
        min={0}
        max={100}
        onChange={vi.fn()}
      />,
    );
    const [start, end] = screen.getAllByRole('slider');
    // In range mode the control is the group; each thumb sits in its own
    // value-tooltip wrapper.
    const trackContainer = screen.getByRole('group');
    trackContainer.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      right: 200,
      bottom: 20,
      width: 200,
      height: 20,
      x: 0,
      y: 0,
      toJSON: () => {},
    });
    fireEvent.pointerDown(trackContainer, {
      clientX: 170,
      clientY: 10,
      pointerId: 1,
    });
    expect(declaresPressedOverlay(end)).toBe(true);
    expect(declaresPressedOverlay(start)).toBe(false);
    fireEvent.pointerUp(trackContainer, {
      clientX: 170,
      clientY: 10,
      pointerId: 1,
    });
    expect(declaresPressedOverlay(end)).toBe(false);
  });

  it('keeps a direct press on the visible upper thumb when range values coincide', () => {
    render(
      <Slider
        label="Price"
        value={[50, 50] as [number, number]}
        min={0}
        max={100}
        onChange={vi.fn()}
      />,
    );
    const [start, end] = screen.getAllByRole('slider');
    const trackContainer = screen.getByRole('group');
    trackContainer.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      right: 200,
      bottom: 20,
      width: 200,
      height: 20,
      x: 0,
      y: 0,
      toJSON: () => {},
    });

    // A mouse press on a thumb is the thumb's pan (spec:AST-094 FR43). So it
    // is a real mouse press: the gesture host takes only a known pointer.
    fireEvent.pointerDown(end, {
      clientX: 100,
      clientY: 10,
      pointerId: 1,
      pointerType: 'mouse',
      isPrimary: true,
      button: 0,
      buttons: 1,
    });
    expect(declaresPressedOverlay(end)).toBe(true);
    expect(declaresPressedOverlay(start)).toBe(false);
  });

  it('does not press a disabled slider', () => {
    render(<Slider label="Volume" value={50} isDisabled onChange={vi.fn()} />);
    const thumb = screen.getByRole('slider');
    fireEvent.pointerDown(controlOf(thumb), {
      clientX: 20,
      clientY: 10,
      pointerId: 1,
    });
    expect(declaresPressedOverlay(thumb)).toBe(false);
  });

  it('takes only a primary click: a right click or a macOS ctrl-click on the track neither moves the value nor presses (spec:AST-094 FR43)', () => {
    const handleChange = vi.fn();
    render(<Slider label="Volume" value={50} onChange={handleChange} />);
    const thumb = screen.getByRole('slider');
    const track = controlOf(thumb);
    track.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      right: 200,
      bottom: 20,
      width: 200,
      height: 20,
      x: 0,
      y: 0,
      toJSON: () => {},
    });
    const press = (
      pointerId: number,
      init: {button: number; ctrlKey?: boolean},
    ) => {
      fireEvent.pointerDown(track, {
        clientX: 20,
        clientY: 10,
        pointerId,
        pointerType: 'mouse',
        isPrimary: true,
        ...init,
      });
      fireEvent.pointerUp(track, {clientX: 20, clientY: 10, pointerId});
    };
    // A right click is the context request, not a press.
    press(1, {button: 2});
    expect(handleChange).not.toHaveBeenCalled();
    expect(declaresPressedOverlay(thumb)).toBe(false);
    // So is a ctrl-click on macOS.
    const platform = vi
      .spyOn(navigator, 'platform', 'get')
      .mockReturnValue('MacIntel');
    try {
      press(2, {button: 0, ctrlKey: true});
      expect(handleChange).not.toHaveBeenCalled();
      expect(declaresPressedOverlay(thumb)).toBe(false);
    } finally {
      platform.mockRestore();
    }
    // A primary click there still sets the value, toward the click.
    press(3, {button: 0});
    expect(handleChange).toHaveBeenCalledTimes(1);
    expect(handleChange.mock.calls[0][0]).toBeLessThan(50);
  });
});

describe('coincident range thumbs', () => {
  // A 200 px control: the thumbs travel from 10 px (value 0) to 190 px
  // (value 100), so value = (x - 10) / 1.8.
  function mockGroupRect() {
    screen.getByRole('group').getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      right: 200,
      bottom: 20,
      width: 200,
      height: 20,
      x: 0,
      y: 0,
      toJSON: () => {},
    });
  }

  // A mouse press on a thumb is the thumb's pan, so these are real mouse
  // presses: the gesture host takes only a known pointer. A drag starts once
  // the pointer has moved 10 px. The value then follows its further travel
  // over the control's 200 px, 2 px a value.
  const mouse = (clientX: number, buttons = 1) => ({
    clientX,
    clientY: 10,
    pointerId: 1,
    pointerType: 'mouse',
    isPrimary: true,
    button: 0,
    buttons,
  });

  function ControlledRange({
    initial,
    onChange,
  }: {
    initial: [number, number];
    onChange: (value: [number, number]) => void;
  }) {
    const [value, setValue] = useState<[number, number]>(initial);
    return (
      <Slider
        label="Price"
        value={value}
        min={0}
        max={100}
        onChange={(next: [number, number]) => {
          onChange(next);
          setValue(next);
        }}
      />
    );
  }

  it('drags the lower thumb when a drag from two thumbs at the maximum goes toward the minimum', () => {
    const onChange = vi.fn();
    render(<ControlledRange initial={[100, 100]} onChange={onChange} />);
    mockGroupRect();
    const [start, end] = screen.getAllByRole('slider');

    // The press lands on the upper thumb, the one painted on top. 110 px
    // toward the minimum is 100 px past the threshold: 50 values.
    fireEvent.pointerDown(end, mouse(190));
    fireEvent.pointerMove(end, mouse(80));

    expect(onChange).toHaveBeenLastCalledWith([50, 100]);
    expect(start).toHaveAttribute('aria-valuenow', '50');
    expect(end).toHaveAttribute('aria-valuenow', '100');
  });

  it('leaves the press and focus on the upper thumb, drawn on top, when a press on the shared thumbs never moves', () => {
    const onChange = vi.fn();
    render(<ControlledRange initial={[50, 50]} onChange={onChange} />);
    mockGroupRect();
    const [start, end] = screen.getAllByRole('slider');
    // Both thumbs share a stacking level, so the later one in the document,
    // the upper thumb, is drawn over the lower one and takes the press.
    expect(
      start.compareDocumentPosition(end) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    fireEvent.pointerDown(end, mouse(100));
    expect(declaresPressedOverlay(end)).toBe(true);
    expect(declaresPressedOverlay(start)).toBe(false);
    fireEvent.pointerUp(end, mouse(100, 0));
    expect(onChange).not.toHaveBeenCalled();
    expect(start).toHaveAttribute('aria-valuenow', '50');
    expect(end).toHaveAttribute('aria-valuenow', '50');
    expect(document.activeElement).toBe(end);
  });

  it('holds a press on the mark label of the shared value on the upper thumb, as a press on the thumbs does', () => {
    function MarkedRange() {
      const [value, setValue] = useState<[number, number]>([50, 50]);
      return (
        <Slider
          label="Price"
          value={value}
          min={0}
          max={100}
          marks={[{value: 50, label: '50%'}]}
          onChange={setValue}
        />
      );
    }
    render(<MarkedRange />);
    mockGroupRect();
    const [start, end] = screen.getAllByRole('slider');
    const label = screen
      .getByText('50%')
      .closest<HTMLElement>('[data-mark-value]')!;
    // The label sits at the shared value, so nothing says which way the
    // drag goes yet: the upper thumb, drawn over the lower one, holds the
    // press, as it does for a press on the thumbs.
    fireEvent.pointerDown(label, {clientX: 100, clientY: 10, pointerId: 1});
    expect(declaresPressedOverlay(end)).toBe(true);
    expect(declaresPressedOverlay(start)).toBe(false);
    expect(document.activeElement).toBe(end);
    fireEvent.pointerUp(label, {clientX: 100, clientY: 10, pointerId: 1});
    expect(start).toHaveAttribute('aria-valuenow', '50');
    expect(end).toHaveAttribute('aria-valuenow', '50');
    expect(document.activeElement).toBe(end);
  });

  it('hands the drag, its focus and its pressed paint to the thumb the first movement picks', () => {
    const onChange = vi.fn();
    render(<ControlledRange initial={[50, 50]} onChange={onChange} />);
    mockGroupRect();
    const [start, end] = screen.getAllByRole('slider');

    fireEvent.pointerDown(end, mouse(100));
    expect(declaresPressedOverlay(end)).toBe(true);
    expect(onChange).not.toHaveBeenCalled();

    // 50 px toward the minimum is 40 px past the threshold, 20 values down,
    // which only the lower thumb can follow.
    fireEvent.pointerMove(end, mouse(50));
    expect(onChange).toHaveBeenLastCalledWith([30, 50]);
    expect(declaresPressedOverlay(start)).toBe(true);
    expect(declaresPressedOverlay(end)).toBe(false);
    expect(document.activeElement).toBe(start);

    // Back past the shared value, 60 px past the threshold the other way.
    // The lower thumb stays at 50, and the upper one takes the drag to 80.
    fireEvent.pointerMove(end, mouse(150));
    expect(onChange).toHaveBeenLastCalledWith([50, 80]);
    expect(declaresPressedOverlay(end)).toBe(true);
    expect(declaresPressedOverlay(start)).toBe(false);
    expect(document.activeElement).toBe(end);
    fireEvent.pointerUp(end, mouse(150, 0));
    expect(declaresPressedOverlay(end)).toBe(false);
  });

  it('commits a press beside the shared value to no thumb until the pointer moves', () => {
    const onChange = vi.fn();
    const {unmount} = render(
      <ControlledRange initial={[80, 80]} onChange={onChange} />,
    );
    mockGroupRect();
    let [, end] = screen.getAllByRole('slider');
    // Pressed 2 px below the shared value (154 px), nothing moves; 30 px
    // toward the maximum is 20 px past the threshold, 10 values up.
    fireEvent.pointerDown(end, mouse(152));
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.pointerMove(end, mouse(182));
    expect(onChange).toHaveBeenLastCalledWith([80, 90]);
    fireEvent.pointerUp(end, mouse(182, 0));
    unmount();

    render(<ControlledRange initial={[80, 80]} onChange={onChange} />);
    mockGroupRect();
    const [start, upper] = screen.getAllByRole('slider');
    end = upper;
    onChange.mockClear();
    // Pressed 2 px above it, the drag still waits for the first movement. A
    // move of 110 px toward the minimum is 100 px past the threshold, 50
    // values down.
    fireEvent.pointerDown(end, mouse(156));
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.pointerMove(end, mouse(46));
    expect(onChange).toHaveBeenLastCalledWith([30, 80]);
    expect(start).toHaveAttribute('aria-valuenow', '30');
  });

  it('picks the thumb by the mirrored direction under RTL', () => {
    const onChange = vi.fn();
    const realGetComputedStyle = window.getComputedStyle;
    // Under RTL the inline start is the right edge: value = (190 - x) / 1.8.
    const asRtl = () => {
      const group = screen.getByRole('group');
      return vi
        .spyOn(window, 'getComputedStyle')
        .mockImplementation((el: Element, pseudo?: string | null) =>
          el === group
            ? ({direction: 'rtl'} as CSSStyleDeclaration)
            : realGetComputedStyle(el, pseudo ?? undefined),
        );
    };
    const {unmount} = render(
      <ControlledRange initial={[50, 50]} onChange={onChange} />,
    );
    mockGroupRect();
    let spy = asRtl();
    let [, end] = screen.getAllByRole('slider');
    // Leftward is toward the maximum: the upper thumb follows.
    // Right to left the value grows leftward: 70 px left is 60 px past the
    // threshold, 30 values up, which the upper thumb takes.
    fireEvent.pointerDown(end, mouse(100));
    fireEvent.pointerMove(end, mouse(30));
    expect(onChange).toHaveBeenLastCalledWith([50, 80]);
    fireEvent.pointerUp(end, mouse(30, 0));
    spy.mockRestore();
    unmount();

    // Rightward is toward the minimum: the lower thumb follows.
    render(<ControlledRange initial={[50, 50]} onChange={onChange} />);
    mockGroupRect();
    spy = asRtl();
    const [start, upper] = screen.getAllByRole('slider');
    end = upper;
    // 70 px right is 30 values down: the lower thumb takes it, and focus.
    fireEvent.pointerDown(end, mouse(100));
    fireEvent.pointerMove(end, mouse(170));
    expect(onChange).toHaveBeenLastCalledWith([20, 50]);
    expect(document.activeElement).toBe(start);
    spy.mockRestore();
  });

  it('hands a drag from coincident thumbs to the other thumb once the pointer passes their value the other way', () => {
    const onChange = vi.fn();
    render(<ControlledRange initial={[80, 80]} onChange={onChange} />);
    mockGroupRect();
    const [, end] = screen.getAllByRole('slider');
    // 20 px toward the minimum, 10 past the threshold, picks the lower
    // thumb: 5 values down.
    fireEvent.pointerDown(end, mouse(154));
    fireEvent.pointerMove(end, mouse(134));
    expect(onChange).toHaveBeenLastCalledWith([75, 80]);
    // Back past the shared value to 38 px past the threshold the other way.
    // The lower thumb stops at 80, and the upper one takes the drag to 99.
    fireEvent.pointerMove(end, mouse(182));
    expect(onChange).toHaveBeenLastCalledWith([80, 99]);
    fireEvent.pointerUp(end, mouse(182, 0));
  });

  it('measures the first movement from a press on a mark label against the press, not the mark', () => {
    const onChange = vi.fn();
    function MarkedRange() {
      const [value, setValue] = useState<[number, number]>([50, 50]);
      return (
        <Slider
          label="Price"
          value={value}
          min={0}
          max={100}
          marks={[{value: 50, label: '50%'}]}
          onChange={(next: [number, number]) => {
            onChange(next);
            setValue(next);
          }}
        />
      );
    }
    render(<MarkedRange />);
    mockGroupRect();
    const label = screen
      .getByText('50%')
      .closest<HTMLElement>('[data-mark-value]')!;
    // A press on the label right of its mark (52), dragged toward the
    // minimum: the lower thumb follows, as it does on main.
    fireEvent.pointerDown(label, {clientX: 104, clientY: 10, pointerId: 1});
    fireEvent.pointerMove(label, {clientX: 103, clientY: 10, pointerId: 1});
    fireEvent.pointerMove(label, {clientX: 46, clientY: 10, pointerId: 1});
    expect(onChange).toHaveBeenLastCalledWith([20, 50]);
    fireEvent.pointerUp(label, {clientX: 46, clientY: 10, pointerId: 1});
  });

  it('keeps a drag that began with a track press beside coincident thumbs on the thumb it moved', () => {
    const onChange = vi.fn();
    render(<ControlledRange initial={[50, 50]} onChange={onChange} />);
    mockGroupRect();
    const track = screen.getByRole('group');
    // A track press below the shared value takes the lower thumb there; the
    // drag on to the maximum stops it against the upper thumb, as the same
    // drag from separate thumbs does. Only a drag that began on the shared
    // thumbs hands itself over.
    fireEvent.pointerDown(track, {clientX: 46, clientY: 10, pointerId: 1});
    expect(onChange).toHaveBeenLastCalledWith([20, 50]);
    fireEvent.pointerMove(track, {clientX: 154, clientY: 10, pointerId: 1});
    expect(onChange).toHaveBeenLastCalledWith([50, 50]);
    fireEvent.pointerUp(track, {clientX: 154, clientY: 10, pointerId: 1});
  });

  it('closes the value tooltip of the thumb a drag was handed away from', () => {
    render(<ControlledRange initial={[50, 50]} onChange={vi.fn()} />);
    mockGroupRect();
    const [start, end] = screen.getAllByRole('slider');
    const tipOf = (thumb: HTMLElement) =>
      document.getElementById(
        (thumb.getAttribute('aria-describedby') ?? '')
          .split(' ')
          .map(id => id.replace(/-description$/, ''))
          .find(
            id =>
              document.getElementById(id)?.getAttribute('role') === 'tooltip',
          ) ?? '',
      );
    fireEvent.pointerDown(end, mouse(100));
    fireEvent.pointerMove(end, mouse(64));
    fireEvent.pointerUp(end, mouse(64, 0));
    expect(document.activeElement).toBe(start);
    expect(tipOf(end)).not.toHaveAttribute('popover-open');
  });

  it('moves the upper thumb for a track press above the shared value', () => {
    const onChange = vi.fn();
    render(<ControlledRange initial={[50, 50]} onChange={onChange} />);
    mockGroupRect();
    const [, end] = screen.getAllByRole('slider');

    fireEvent.pointerDown(screen.getByRole('group'), {
      clientX: 154,
      clientY: 10,
      pointerId: 1,
    });

    expect(onChange).toHaveBeenLastCalledWith([50, 80]);
    expect(declaresPressedOverlay(end)).toBe(true);
    expect(document.activeElement).toBe(end);
  });

  it('moves the lower thumb for a track press below the shared value', () => {
    const onChange = vi.fn();
    render(<ControlledRange initial={[50, 50]} onChange={onChange} />);
    mockGroupRect();
    const [start] = screen.getAllByRole('slider');

    fireEvent.pointerDown(screen.getByRole('group'), {
      clientX: 46,
      clientY: 10,
      pointerId: 1,
    });

    expect(onChange).toHaveBeenLastCalledWith([20, 50]);
    expect(document.activeElement).toBe(start);
  });

  it('still drags the upper thumb from two thumbs at the minimum toward the maximum', () => {
    const onChange = vi.fn();
    render(<ControlledRange initial={[0, 0]} onChange={onChange} />);
    mockGroupRect();
    const [, end] = screen.getAllByRole('slider');

    // 110 px toward the maximum is 100 px past the threshold: 50 values.
    fireEvent.pointerDown(end, mouse(10));
    fireEvent.pointerMove(end, mouse(120));

    expect(onChange).toHaveBeenLastCalledWith([0, 50]);
  });
});

describe('Slider after a render React discards', () => {
  // A transition that suspends for good: React renders it, then keeps the
  // committed tree and never commits that render.
  const forever = new Promise<never>(() => {});
  function Forever(): null {
    use(forever);
    return null;
  }
  function Discardable({
    children,
    isPending = false,
  }: {
    children: ReactNode;
    isPending?: boolean;
  }) {
    return (
      <Suspense fallback={null}>
        {children}
        {isPending ? <Forever /> : null}
      </Suspense>
    );
  }
  function pressTrackAtMiddle() {
    const trackContainer = controlOf(screen.getByRole('slider'));
    trackContainer.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      right: 200,
      bottom: 20,
      width: 200,
      height: 20,
      x: 0,
      y: 0,
      toJSON: () => {},
    });
    fireEvent.pointerDown(trackContainer, {
      clientX: 100,
      clientY: 10,
      pointerId: 1,
    });
    fireEvent.pointerUp(trackContainer, {
      clientX: 100,
      clientY: 10,
      pointerId: 1,
    });
  }

  it('reports the change end to the committed callback', async () => {
    const onChangeEnd = vi.fn();
    const discardedOnChangeEnd = vi.fn();
    const slider = (onEnd: (value: number) => void) => (
      <Slider
        label="Volume"
        value={50}
        min={0}
        max={100}
        onChange={() => {}}
        onChangeEnd={onEnd}
      />
    );
    const {rerender} = render(<Discardable>{slider(onChangeEnd)}</Discardable>);
    await act(async () => {
      startTransition(() => {
        rerender(
          <Discardable isPending>{slider(discardedOnChangeEnd)}</Discardable>,
        );
      });
    });

    pressTrackAtMiddle();

    expect(onChangeEnd).toHaveBeenCalledOnce();
    expect(discardedOnChangeEnd).not.toHaveBeenCalled();
  });

  it('reports the committed value at the change end', async () => {
    const onChangeEnd = vi.fn();
    const slider = (value: number) => (
      <Slider
        label="Volume"
        value={value}
        min={0}
        max={100}
        onChange={() => {}}
        onChangeEnd={onChangeEnd}
      />
    );
    const {rerender} = render(<Discardable>{slider(50)}</Discardable>);
    await act(async () => {
      startTransition(() => {
        rerender(<Discardable isPending>{slider(80)}</Discardable>);
      });
    });

    pressTrackAtMiddle();

    expect(onChangeEnd).toHaveBeenLastCalledWith(50);
  });
});

describe('Slider text value', () => {
  it('reserves room for a max that lies off the step grid, which End shows', () => {
    render(
      <Slider
        label="Off grid"
        min={0}
        max={10.25}
        step={1}
        value={0}
        valueDisplay="text"
      />,
    );
    const text = screen.getByText('0');
    // "10.25" is the longest text: five characters plus one.
    expect(text.getAttribute('style') ?? '').toContain('6ch');
  });

  it("reserves a range's room through its catalog message", () => {
    render(
      <InternationalizationProvider
        locale="fr"
        overrides={{fr: {'@astryx.slider.rangeValue': 'de {start} à {end}'}}}>
        <Slider
          label="Prix"
          value={[20, 80] as [number, number]}
          valueDisplay="text"
        />
      </InternationalizationProvider>,
    );
    const text = screen.getByText('de 20 à 80');
    // "de 100 à 100" is the longest text: twelve characters plus one.
    expect(text.getAttribute('style') ?? '').toContain('13ch');
  });

  it('renders without a duplicate-key warning when both ends format alike', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <Slider label="Fixed" min={5} max={5} value={5} valueDisplay="text" />,
    );
    expect(
      error.mock.calls.some(call => String(call[0]).includes('same key')),
    ).toBe(false);
    error.mockRestore();
  });
});

describe('onChangeEnd after a pointer release', () => {
  /** The control, measured as 200 px wide: value = (x - 10) / 1.8. */
  function measuredTrack(thumb: HTMLElement): HTMLElement {
    const track = controlOf(thumb);
    track.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      right: 200,
      bottom: 20,
      width: 200,
      height: 20,
      x: 0,
      y: 0,
      toJSON: () => {},
    });
    return track;
  }

  it('reports the value the owner renders when it clamps the drag', () => {
    const onChangeEnd = vi.fn();
    function ClampingSlider() {
      const [value, setValue] = useState(50);
      return (
        <Slider
          label="Volume"
          value={value}
          valueDisplay="none"
          onChange={(next: number) => setValue(Math.min(next, 60))}
          onChangeEnd={onChangeEnd}
        />
      );
    }
    render(<ClampingSlider />);
    const thumb = screen.getByRole('slider');
    const track = measuredTrack(thumb);
    fireEvent.pointerDown(track, {clientX: 100, clientY: 10, pointerId: 1});
    fireEvent.pointerMove(track, {clientX: 154, clientY: 10, pointerId: 1});
    expect(onChangeEnd).not.toHaveBeenCalled();
    fireEvent.pointerUp(track, {clientX: 154, clientY: 10, pointerId: 1});
    expect(thumb).toHaveAttribute('aria-valuenow', '60');
    expect(onChangeEnd).toHaveBeenCalledOnce();
    expect(onChangeEnd).toHaveBeenCalledWith(60);
  });
});

describe('value tooltip', () => {
  it('shows the formatted value in a tooltip on keyboard focus', async () => {
    const user = userEvent.setup();
    render(
      <Slider
        label="Volume"
        value={40}
        onChange={() => {}}
        formatValue={v => `${v}%`}
      />,
    );
    await user.tab();
    expect(screen.getByRole('slider')).toHaveFocus();
    await waitFor(() => {
      const tooltip = screen.getByRole('tooltip', {hidden: true});
      expect(tooltip).toHaveAttribute('popover-open');
      expect(tooltip).toHaveTextContent('40%');
    });
  });

  it('renders no value tooltip with valueDisplay="text"', async () => {
    const user = userEvent.setup();
    render(
      <Slider
        label="Volume"
        value={40}
        onChange={() => {}}
        formatValue={v => `${v}%`}
        valueDisplay="text"
      />,
    );
    await user.tab();
    expect(
      screen.queryByRole('tooltip', {hidden: true}),
    ).not.toBeInTheDocument();
    expect(screen.getByText('40%')).toBeInTheDocument();
  });
});

describe('Slider row sizer', () => {
  it('adds nothing to an enclosing form: no element, no value, no field to validate', () => {
    const {container} = render(
      <form>
        <Slider
          label="Volume"
          value={40}
          onChange={() => {}}
          htmlName="volume"
        />
        <Slider label="Plain" value={10} onChange={() => {}} />
      </form>,
    );
    const form = container.querySelector('form') as HTMLFormElement;
    const names = Array.from(form.elements).map(
      element => (element as HTMLInputElement).name,
    );
    // The only form control is the named Slider's hidden value input.
    expect(names).toEqual(['volume']);
    expect(Array.from(new FormData(form).keys())).toEqual(['volume']);
    expect(form.checkValidity()).toBe(true);
  });

  it('is hidden from every reader and takes no focus or pointer', () => {
    const {container} = render(
      <Slider label="Volume" value={40} onChange={() => {}} />,
    );
    const sizer = container.querySelector(
      'input[size="20"]',
    ) as HTMLInputElement;
    expect(sizer).not.toBeNull();
    expect(sizer.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(sizer.disabled).toBe(true);
    expect(sizer.tabIndex).toBe(-1);
    expect(sizer.getAttribute('autocomplete')).toBe('off');
    expect(sizer.hasAttribute('name')).toBe(false);
    expect(sizer.form).toBeNull();
    expect(sizer.value).toBe('');
    expect(screen.getAllByRole('slider')).toHaveLength(1);
    expect(screen.queryByRole('textbox')).toBeNull();
  });
});

describe('Slider row sizer on the server', () => {
  it('renders the same markup on the server as the first client render', async () => {
    const {renderToString} = await import('react-dom/server');
    const {hydrateRoot} = await import('react-dom/client');
    const element = <Slider label="Volume" value={40} onChange={() => {}} />;
    const html = renderToString(element);
    expect(html).toContain('size="20"');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const errors: unknown[] = [];
    await act(async () => {
      hydrateRoot(host, element, {
        onRecoverableError: error => errors.push(error),
      });
    });
    expect(errors).toEqual([]);
    host.remove();
  });
});
