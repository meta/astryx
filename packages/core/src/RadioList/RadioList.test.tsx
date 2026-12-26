// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file RadioList.test.tsx
 * @input Uses vitest, @testing-library/react, RadioList, RadioListItem
 * @output Component-specific callback, form, composition, layout, and styling
 *   tests. Shared radio-group role, name, state, focus, and interaction outcomes
 *   live in __tests__/RadioGroup.a11y.test.tsx and its Chromium twin.
 * @position Component-owned regression tests that do not duplicate the reusable
 *   radio-group contract.
 *
 * SYNC: When RadioList.tsx or RadioListItem.tsx changes, update tests to match new behavior
 */

import {useState, type ComponentProps} from 'react';
import {renderToString} from 'react-dom/server';
import {describe, it, expect, vi, beforeEach} from 'vitest';
import {act, render, screen, fireEvent, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as stylex from '@stylexjs/stylex';
import {
  hasReleaseFade,
  readsPressStrength,
  rulesDeclaredFor,
  rulesWithSelector,
} from '../__tests__/pressState';
import {
  RadioList,
  type RadioListContextValue,
  type RadioListProps,
} from './RadioList';
import {RadioListItem} from './RadioListItem';
import {FormLayout} from '../FormLayout/FormLayout';
import {getForcedColorsRules} from '../__tests__/forcedColors';
import {__resetInteractionModalityForTest} from '../utils/interactionModality';
import {getTooltip} from '../__tests__/tooltipDescription';

const itemTestStyles = stylex.create({
  custom: {marginBlockStart: 4},
});

// Mock showPopover/hidePopover (not implemented in jsdom) so the tooltip layer
// reflects its open state via a `popover-open` attribute the tests can assert.
beforeEach(() => {
  // Entry into an unselected group is corrected for keyboard input only, so
  // start each case from the keyboard rather than an earlier case's press.
  __resetInteractionModalityForTest();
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
    return originalMatches.call(this, selector);
  };
});

/** A pointer press on `target`, as the press controller and React read it. */
function pointerDown(
  target: Element,
  init: {pointerType: string; button: number; ctrlKey?: boolean},
): void {
  fireEvent.pointerDown(target, {pointerId: 1, ...init});
  fireEvent.pointerUp(target, {pointerId: 1, ...init});
}

/** Runs `check` on macOS, where a ctrl-click is the context click. */
function onApplePlatform(check: () => void): void {
  Object.defineProperty(navigator, 'platform', {
    configurable: true,
    get: () => 'MacIntel',
  });
  try {
    check();
  } finally {
    Reflect.deleteProperty(navigator, 'platform');
  }
}

describe('RadioList', () => {
  it("paints a primary mouse press on an option at once, and none for a macOS ctrl-click or a pen's barrel button", () => {
    render(
      <RadioList label="Plan" value="free" onChange={() => {}}>
        <RadioListItem label="Free" value="free" />
        <RadioListItem label="Pro" value="pro" />
      </RadioList>,
    );
    const target = screen.getByText('Pro');
    const row = target.closest('[data-astryx-pressable]');
    if (row == null) {
      throw new Error('the control has no press surface');
    }
    onApplePlatform(() =>
      pointerDown(target, {pointerType: 'mouse', button: 0, ctrlKey: true}),
    );
    expect(row).not.toHaveAttribute('data-astryx-press');
    pointerDown(target, {pointerType: 'pen', button: 2});
    expect(row).not.toHaveAttribute('data-astryx-press');
    fireEvent.pointerDown(target, {
      pointerId: 1,
      pointerType: 'mouse',
      button: 0,
    });
    expect(row).toHaveAttribute('data-astryx-press', 'on');
    fireEvent.pointerUp(target, {
      pointerId: 1,
      pointerType: 'mouse',
      button: 0,
    });
  });

  it('paints no row press for a mouse, pen or finger press on a select in end content, and one for a press on the label', () => {
    render(
      <RadioList label="Plan" value="free" onChange={() => {}}>
        <RadioListItem label="Free" value="free" />
        <RadioListItem
          label="Pro"
          value="pro"
          endContent={
            <select aria-label="Billing">
              <option>Monthly</option>
              <option>Yearly</option>
            </select>
          }
        />
      </RadioList>,
    );
    const select = screen.getByRole('combobox', {name: 'Billing'});
    const row = select.closest('[data-astryx-pressable]');
    if (row == null) {
      throw new Error('the control has no press surface');
    }
    for (const pointerType of ['mouse', 'pen', 'touch']) {
      fireEvent.pointerDown(select, {pointerId: 1, pointerType, button: 0});
      expect(row).not.toHaveAttribute('data-astryx-press');
      fireEvent.pointerUp(select, {pointerId: 1, pointerType, button: 0});
    }
    const label = screen.getByText('Pro');
    const mouse = {pointerId: 1, pointerType: 'mouse', button: 0};
    fireEvent.pointerDown(label, mouse);
    expect(row).toHaveAttribute('data-astryx-press', 'on');
    fireEvent.pointerUp(label, mouse);
  });

  it('renders with label', () => {
    render(
      <RadioList label="Preference" value="" onChange={() => {}}>
        <RadioListItem label="Option A" value="a" />
      </RadioList>,
    );
    expect(screen.getByText('Preference')).toBeInTheDocument();
  });

  it('renders radio items', () => {
    render(
      <RadioList label="Preference" value="" onChange={() => {}}>
        <RadioListItem label="Option A" value="a" />
        <RadioListItem label="Option B" value="b" />
        <RadioListItem label="Option C" value="c" />
      </RadioList>,
    );
    expect(screen.getAllByRole('radio')).toHaveLength(3);
  });

  it('calls onChange with value string when clicking a radio', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    render(
      <RadioList label="Preference" value="a" onChange={handleChange}>
        <RadioListItem label="Option A" value="a" />
        <RadioListItem label="Option B" value="b" />
      </RadioList>,
    );

    await user.click(screen.getByLabelText('Option B'));
    expect(handleChange).toHaveBeenCalledTimes(1);
    expect(handleChange).toHaveBeenCalledWith('b');
  });

  it('calls onChange when clicking on a label', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    render(
      <RadioList label="Preference" value="a" onChange={handleChange}>
        <RadioListItem label="Option A" value="a" />
        <RadioListItem label="Option B" value="b" />
      </RadioList>,
    );

    await user.click(screen.getByText('Option B'));
    expect(handleChange).toHaveBeenCalledWith('b');
  });

  it('calls onChange when clicking the description', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    render(
      <RadioList label="Preference" value="a" onChange={handleChange}>
        <RadioListItem label="Option A" value="a" description="First option" />
        <RadioListItem label="Option B" value="b" description="Second option" />
      </RadioList>,
    );

    // The whole row delegates surface clicks to the radio, so the description
    // is a live target — not dead space as it was before.
    await user.click(screen.getByText('Second option'));
    expect(handleChange).toHaveBeenCalledWith('b');
  });

  it('does not call onChange when group is disabled', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    render(
      <RadioList label="Preference" value="" onChange={handleChange} isDisabled>
        <RadioListItem label="Option A" value="a" />
      </RadioList>,
    );

    // userEvent honors `pointer-events: none`, so clicking the disabled row's
    // delegate surface is genuinely blocked (it refuses and throws) rather than
    // merely ignored by the handler — the guarantee this PR's delegation relies
    // on.
    await expect(user.click(screen.getByLabelText('Option A'))).rejects.toThrow(
      /pointer-events/i,
    );
    expect(handleChange).not.toHaveBeenCalled();
  });

  it('does not call onChange when individual item is disabled', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    render(
      <RadioList label="Preference" value="" onChange={handleChange}>
        <RadioListItem label="Option A" value="a" isDisabled />
      </RadioList>,
    );

    // userEvent honors `pointer-events: none`, so clicking the disabled row's
    // delegate surface is genuinely blocked (it refuses and throws) rather than
    // merely ignored by the handler — the guarantee this PR's delegation relies
    // on.
    await expect(user.click(screen.getByLabelText('Option A'))).rejects.toThrow(
      /pointer-events/i,
    );
    expect(handleChange).not.toHaveBeenCalled();
  });

  it('shows Required indicator when isRequired is true', () => {
    render(
      <RadioList label="Preference" value="" onChange={() => {}} isRequired>
        <RadioListItem label="Option A" value="a" />
      </RadioList>,
    );
    expect(screen.getByText(/Required/)).toBeInTheDocument();
  });

  it('keeps required radios valid until the group shows an error', () => {
    const {rerender} = render(
      <RadioList label="Preference" value="" onChange={() => {}} isRequired>
        <RadioListItem label="Option A" value="a" />
        <RadioListItem label="Option B" value="b" />
      </RadioList>,
    );
    // Native required alone makes Chromium report every radio invalid.
    for (const radio of screen.getAllByRole('radio')) {
      expect(radio).toBeRequired();
      expect(radio).toHaveAttribute('aria-invalid', 'false');
    }
    rerender(
      <RadioList
        label="Preference"
        value=""
        onChange={() => {}}
        isRequired
        status={{type: 'error', message: 'Pick one'}}>
        <RadioListItem label="Option A" value="a" />
        <RadioListItem label="Option B" value="b" />
      </RadioList>,
    );
    for (const radio of screen.getAllByRole('radio')) {
      expect(radio).toHaveAttribute('aria-invalid', 'true');
    }
  });

  it('shows Optional indicator when isOptional is true', () => {
    render(
      <RadioList label="Preference" value="" onChange={() => {}} isOptional>
        <RadioListItem label="Option A" value="a" />
      </RadioList>,
    );
    expect(screen.getByText(/Optional/)).toBeInTheDocument();
  });

  it('renders error status message', () => {
    render(
      <RadioList
        label="Preference"
        value=""
        onChange={() => {}}
        status={{type: 'error', message: 'Please select an option'}}>
        <RadioListItem label="Option A" value="a" />
      </RadioList>,
    );
    expect(screen.getByText('Please select an option')).toBeInTheDocument();
  });

  it('renders warning status message', () => {
    render(
      <RadioList
        label="Preference"
        value="a"
        onChange={() => {}}
        status={{type: 'warning', message: 'This may change later'}}>
        <RadioListItem label="Option A" value="a" />
      </RadioList>,
    );
    expect(screen.getByText('This may change later')).toBeInTheDocument();
  });

  it('renders success status message', () => {
    render(
      <RadioList
        label="Preference"
        value="a"
        onChange={() => {}}
        status={{type: 'success', message: 'Great choice!'}}>
        <RadioListItem label="Option A" value="a" />
      </RadioList>,
    );
    expect(screen.getByText('Great choice!')).toBeInTheDocument();
  });

  it('renders startContent', () => {
    render(
      <RadioList label="Preference" value="" onChange={() => {}}>
        <RadioListItem
          label="Option A"
          value="a"
          startContent={<span data-testid="start">★</span>}
        />
      </RadioList>,
    );
    expect(screen.getByTestId('start')).toBeInTheDocument();
  });

  it('renders endContent', () => {
    render(
      <RadioList label="Preference" value="" onChange={() => {}}>
        <RadioListItem
          label="Option A"
          value="a"
          endContent={<span data-testid="end">Badge</span>}
        />
      </RadioList>,
    );
    expect(screen.getByTestId('end')).toBeInTheDocument();
  });

  it('supports data-testid on RadioList', () => {
    render(
      <RadioList
        label="Preference"
        value=""
        onChange={() => {}}
        data-testid="my-radio-list">
        <RadioListItem label="Option A" value="a" />
      </RadioList>,
    );
    expect(screen.getByTestId('my-radio-list')).toBeInTheDocument();
  });

  it('supports data-testid on RadioListItem', () => {
    render(
      <RadioList label="Preference" value="" onChange={() => {}}>
        <RadioListItem label="Option A" value="a" data-testid="my-radio-item" />
      </RadioList>,
    );
    expect(screen.getByTestId('my-radio-item')).toBeInTheDocument();
  });

  it('visually hides label when isLabelHidden is true', () => {
    render(
      <RadioList
        label="Hidden label"
        isLabelHidden
        value=""
        onChange={() => {}}>
        <RadioListItem label="Option A" value="a" />
      </RadioList>,
    );
    const label = screen.getByText('Hidden label');
    expect(label).toBeInTheDocument();
    // The radiogroup is named by the label element via aria-labelledby (not a
    // duplicated aria-label), so its accessible name is still "Hidden label".
    expect(
      screen.getByRole('radiogroup', {name: 'Hidden label'}),
    ).toBeInTheDocument();
    expect(screen.getByRole('radiogroup')).toHaveAttribute('aria-labelledby');
    expect(screen.getByRole('radiogroup')).not.toHaveAttribute('aria-label');
  });

  it('renders the group label as a span, not a label element (forms-14)', () => {
    render(
      <RadioList label="Plan" value="" onChange={() => {}}>
        <RadioListItem label="Free" value="free" />
        <RadioListItem label="Pro" value="pro" />
      </RadioList>,
    );
    // A radiogroup's accessible name must not come from a literal `<label>`
    // element — a `<label>` names a single control and can't be associated
    // with a group. It is rendered as a `<span>` and referenced via
    // aria-labelledby (with no orphaned htmlFor).
    const labelEl = screen.getByText('Plan').parentElement!;
    expect(labelEl.tagName).toBe('SPAN');
    expect(labelEl.closest('label')).toBeNull();
    expect(labelEl).not.toHaveAttribute('for');
    const group = screen.getByRole('radiogroup', {name: 'Plan'});
    expect(group.getAttribute('aria-labelledby')).toBe(labelEl.id);
  });

  it('renders description on items', () => {
    render(
      <RadioList label="Preference" value="" onChange={() => {}}>
        <RadioListItem
          label="Option A"
          value="a"
          description="This is option A"
        />
      </RadioList>,
    );
    expect(screen.getByText('This is option A')).toBeInTheDocument();
  });

  it('renders description on the radio list group', () => {
    render(
      <RadioList
        label="Preference"
        description="Choose your preference"
        value=""
        onChange={() => {}}>
        <RadioListItem label="Option A" value="a" />
      </RadioList>,
    );
    expect(screen.getByText('Choose your preference')).toBeInTheDocument();
  });

  it('applies horizontal orientation', () => {
    render(
      <RadioList
        label="Preference"
        value=""
        onChange={() => {}}
        orientation="horizontal">
        <RadioListItem label="Option A" value="a" />
        <RadioListItem label="Option B" value="b" />
      </RadioList>,
    );
    // The radiogroup should exist and contain items
    const radiogroup = screen.getByRole('radiogroup');
    expect(radiogroup).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(2);
  });

  describe('focus management (no-selection tab stop)', () => {
    it('redirects to the last radio when focus enters an unselected group backward', () => {
      render(
        <>
          <RadioList label="Preference" value="" onChange={() => {}}>
            <RadioListItem label="Option A" value="a" />
            <RadioListItem label="Option B" value="b" />
            <RadioListItem label="Option C" value="c" />
          </RadioList>
          <button type="button">after</button>
        </>,
      );
      const radios = screen.getAllByRole('radio');
      const outside = screen.getByText('after');
      outside.focus();
      // Backward (Shift+Tab) entry: the browser focuses the last radio; the
      // group keeps it as the deterministic tab stop rather than jumping away.
      radios[radios.length - 1].focus();
      expect(radios[radios.length - 1]).toHaveFocus();
    });

    it('does not hijack focus moving between radios within the group', () => {
      render(
        <RadioList label="Preference" value="" onChange={() => {}}>
          <RadioListItem label="Option A" value="a" />
          <RadioListItem label="Option B" value="b" />
          <RadioListItem label="Option C" value="c" />
        </RadioList>,
      );
      const radios = screen.getAllByRole('radio');
      // Enter the group from outside, then move to a middle radio as arrow-key
      // navigation would. Intra-group movement must not be redirected back.
      radios[0].focus();
      radios[1].focus();
      expect(radios[1]).toHaveFocus();
      radios[2].focus();
      expect(radios[2]).toHaveFocus();
    });

    it('keeps disabled radios in the deterministic tab stop', () => {
      render(
        <>
          <button type="button">before</button>
          <RadioList label="Preference" value="" onChange={() => {}}>
            <RadioListItem label="Option A" value="a" isDisabled />
            <RadioListItem label="Option B" value="b" />
            <RadioListItem label="Option C" value="c" />
            <RadioListItem label="Option D" value="d" />
          </RadioList>
        </>,
      );
      const outside = screen.getByText('before');
      const optionC = screen.getByLabelText('Option C');
      // A middle radio (C) entered from outside is normalized to the first
      // radio (A): a disabled radio stays focusable (spec:AST-085 FR1).
      outside.focus();
      optionC.focus();
      expect(screen.getByLabelText('Option A')).toHaveFocus();
    });

    it('keeps focus on a middle radio that a pointer press focuses', () => {
      render(
        <>
          <button type="button">before</button>
          <RadioList label="Preference" value="" onChange={() => {}}>
            <RadioListItem label="Option A" value="a" />
            <RadioListItem label="Option B" value="b" />
            <RadioListItem label="Option C" value="c" />
          </RadioList>
        </>,
      );
      const outside = screen.getByText('before');
      const optionB = screen.getByLabelText('Option B');
      outside.focus();
      // A mouse or touch press focuses the radio it lands on. Moving focus
      // to the first radio would scroll the list and lose the press's click.
      fireEvent.pointerDown(optionB);
      optionB.focus();
      expect(optionB).toHaveFocus();
    });

    it('corrects keyboard entry again after a pointer press', () => {
      render(
        <>
          <button type="button">before</button>
          <RadioList label="Preference" value="" onChange={() => {}}>
            <RadioListItem label="Option A" value="a" />
            <RadioListItem label="Option B" value="b" />
            <RadioListItem label="Option C" value="c" />
          </RadioList>
        </>,
      );
      const outside = screen.getByText('before');
      const optionA = screen.getByLabelText('Option A');
      const optionB = screen.getByLabelText('Option B');
      fireEvent.pointerDown(outside);
      outside.focus();
      // The Tab that enters the group is pressed outside it.
      fireEvent.keyDown(outside, {key: 'Tab'});
      optionB.focus();
      expect(optionA).toHaveFocus();
    });
  });

  describe('disabledMessage', () => {
    const h = {hidden: true} as const;

    function renderGroup(props?: {onChange?: (v: string) => void}) {
      return render(
        <RadioList
          label="Plan"
          value="free"
          onChange={props?.onChange ?? (() => {})}
          isDisabled
          disabledMessage="Upgrade your account to change plans">
          <RadioListItem label="Free" value="free" />
          <RadioListItem label="Pro" value="pro" />
        </RadioList>,
      );
    }

    it('shows the reason tooltip on hover when the group is disabled with a reason', async () => {
      renderGroup();
      const tooltip = () => getTooltip();
      expect(tooltip()).toHaveTextContent(
        'Upgrade your account to change plans',
      );
      const group = screen.getByRole('radiogroup');
      fireEvent.mouseEnter(group);
      fireEvent.pointerMove(group);
      await waitFor(() => expect(tooltip()).toHaveAttribute('popover-open'));
      fireEvent.mouseLeave(group);
      await waitFor(() =>
        expect(tooltip()).not.toHaveAttribute('popover-open'),
      );
    });

    it('shows the reason tooltip on keyboard focus', async () => {
      const user = userEvent.setup();
      renderGroup();
      const tooltip = () => getTooltip();
      await user.tab();
      await waitFor(() => expect(tooltip()).toHaveAttribute('popover-open'));
    });

    it('describes each radio with the reason, as well as the radiogroup', () => {
      renderGroup();
      const tooltip = getTooltip();
      for (const name of ['Free', 'Pro']) {
        const radio = screen.getByRole('radio', {name});
        expect(radio.getAttribute('aria-describedby')?.split(' ')).toContain(
          tooltip.id,
        );
        expect(radio).toHaveAccessibleDescription(
          'Upgrade your account to change plans',
        );
      }
      expect(
        screen
          .getByRole('radiogroup')
          .getAttribute('aria-describedby')
          ?.split(' '),
      ).toContain(tooltip.id);
    });

    it("keeps a radio's own description ahead of the reason", () => {
      render(
        <RadioList
          label="Plan"
          value="free"
          onChange={() => {}}
          isDisabled
          disabledMessage="Upgrade your account to change plans">
          <RadioListItem
            label="Free"
            value="free"
            description="Up to 3 projects"
          />
        </RadioList>,
      );
      const tooltip = getTooltip();
      const radio = screen.getByRole('radio', {name: 'Free'});
      const ids = radio.getAttribute('aria-describedby')!.split(' ');
      expect(ids).toHaveLength(2);
      expect(ids[1]).toBe(tooltip.id);
      expect(radio).toHaveAccessibleDescription(
        'Up to 3 projects Upgrade your account to change plans',
      );
    });

    // spec:AST-085 FR5: a keyboard user hears the reason on the radio that
    // takes focus.
    it('describes the focused radio with the reason when Tab enters the group', async () => {
      const user = userEvent.setup();
      renderGroup();
      await user.tab();
      const free = screen.getByRole('radio', {name: 'Free'});
      expect(free).toHaveFocus();
      expect(free).toHaveAccessibleDescription(
        'Upgrade your account to change plans',
      );
    });

    it('opens the reason on a tap and selects nothing', async () => {
      __resetInteractionModalityForTest();
      const onChange = vi.fn();
      renderGroup({onChange});
      const tooltip = () => getTooltip();
      const pro = screen.getByRole('radio', {name: 'Pro'});
      // A tap, in the order a browser dispatches it.
      fireEvent.pointerEnter(pro, {pointerType: 'touch'});
      fireEvent.pointerDown(pro, {pointerType: 'touch'});
      fireEvent.pointerUp(pro, {pointerType: 'touch'});
      fireEvent.mouseEnter(pro);
      fireEvent.click(pro);
      await waitFor(() => expect(tooltip()).toHaveAttribute('popover-open'));
      expect(onChange).not.toHaveBeenCalled();
      expect(pro).not.toBeChecked();
    });

    it('adds no reason to the radios of a group that is not disabled', () => {
      render(
        <RadioList
          label="Plan"
          value="free"
          onChange={() => {}}
          disabledMessage="Upgrade your account to change plans">
          <RadioListItem label="Free" value="free" />
        </RadioList>,
      );
      expect(screen.getByRole('radio', {name: 'Free'})).not.toHaveAttribute(
        'aria-describedby',
      );
    });

    it('does not render a tooltip when not disabled', () => {
      render(
        <RadioList
          label="Plan"
          value="free"
          onChange={() => {}}
          disabledMessage="Upgrade your account to change plans">
          <RadioListItem label="Free" value="free" />
        </RadioList>,
      );
      expect(screen.queryByRole('tooltip', h)).not.toBeInTheDocument();
    });

    it('does not render a tooltip when disabled without a reason', () => {
      render(
        <RadioList label="Plan" value="free" onChange={() => {}} isDisabled>
          <RadioListItem label="Free" value="free" />
        </RadioList>,
      );
      expect(screen.queryByRole('tooltip', h)).not.toBeInTheDocument();
    });

    it('blocks selection while focusable-disabled', () => {
      const onChange = vi.fn();
      renderGroup({onChange});
      const pro = screen.getByRole('radio', {name: 'Pro', hidden: true});
      fireEvent.click(pro);
      expect(onChange).not.toHaveBeenCalled();
    });

    it('does not run a caller onClick while focusable-disabled', () => {
      const onClick = vi.fn();
      render(
        <RadioList
          label="Plan"
          value="free"
          onChange={() => {}}
          isDisabled
          disabledMessage="Upgrade your account to change plans">
          <RadioListItem label="Free" value="free" onClick={onClick} />
          <RadioListItem label="Pro" value="pro" onClick={onClick} />
        </RadioList>,
      );
      fireEvent.click(screen.getByRole('radio', {name: 'Pro', hidden: true}));
      fireEvent.click(screen.getByRole('radio', {name: 'Free', hidden: true}));
      expect(onClick).not.toHaveBeenCalled();
    });

    it('does not run a caller onClick from the keyboard while focusable-disabled', async () => {
      const user = userEvent.setup();
      const onClick = vi.fn();
      render(
        <RadioList
          label="Plan"
          value="free"
          onChange={() => {}}
          isDisabled
          disabledMessage="Upgrade your account to change plans">
          <RadioListItem label="Free" value="free" onClick={onClick} />
          <RadioListItem label="Pro" value="pro" onClick={onClick} />
        </RadioList>,
      );
      await user.tab();
      expect(
        screen.getByRole('radio', {name: 'Free', hidden: true}),
      ).toHaveFocus();
      // Space activates the focused radio.
      await user.keyboard(' ');
      expect(onClick).not.toHaveBeenCalled();
      // An arrow key moves onto the next radio, and the browser clicks it.
      await user.keyboard('{ArrowDown}');
      expect(onClick).not.toHaveBeenCalled();
    });

    it('still runs a caller onClick on an enabled radio', () => {
      const onClick = vi.fn();
      render(
        <RadioList label="Plan" value="free" onChange={() => {}}>
          <RadioListItem label="Free" value="free" />
          <RadioListItem label="Pro" value="pro" onClick={onClick} />
        </RadioList>,
      );
      fireEvent.click(screen.getByRole('radio', {name: 'Pro'}));
      expect(onClick).toHaveBeenCalledTimes(1);
    });
  });
  describe('form participation', () => {
    it('submits the selected value under htmlName', () => {
      const {container} = render(
        <form>
          <RadioList
            label="Preference"
            htmlName="pref"
            value="b"
            onChange={() => {}}>
            <RadioListItem label="Option A" value="a" />
            <RadioListItem label="Option B" value="b" />
          </RadioList>
        </form>,
      );
      const data = new FormData(container.querySelector('form')!);
      expect(data.get('pref')).toBe('b');
    });

    it('is excluded from form data when disabled, even with a disabledMessage', () => {
      const {container} = render(
        <form>
          <RadioList
            label="Preference"
            htmlName="pref"
            value="a"
            onChange={() => {}}
            isDisabled
            disabledMessage="Locked">
            <RadioListItem label="Option A" value="a" />
          </RadioList>
        </form>,
      );
      expect([
        ...new FormData(container.querySelector('form')!).keys(),
      ]).toEqual([]);
    });

    it('keeps working as an isolated group when htmlName is omitted', () => {
      const {container} = render(
        <form>
          <RadioList label="Preference" value="a" onChange={() => {}}>
            <RadioListItem label="Option A" value="a" />
          </RadioList>
        </form>,
      );
      // Auto-generated internal name still groups the radios, but the field
      // name is not part of the public form contract.
      const input = container.querySelector('input[type="radio"]')!;
      expect(input.getAttribute('name')).toBeTruthy();
    });
  });

  describe('RadioListItem rest forwarding', () => {
    it('forwards align to its Item row unchanged', () => {
      render(
        <RadioList label="Preference" value="" onChange={() => {}}>
          <RadioListItem label="Option A" value="a" data-testid="item-a" />
          <RadioListItem
            label="Option B"
            value="b"
            align="first-line"
            data-testid="item-b"
          />
        </RadioList>,
      );
      expect(screen.getByTestId('item-a')).toHaveAttribute(
        'data-align',
        'center',
      );
      expect(screen.getByTestId('item-b')).toHaveAttribute(
        'data-align',
        'first-line',
      );
    });

    it('forwards data-testid, id, and aria-* to the item root element', () => {
      render(
        <RadioList label="Preference" value="" onChange={() => {}}>
          <RadioListItem
            label="Option A"
            value="a"
            data-testid="item-a"
            id="item-a-id"
            aria-describedby="help-text"
          />
        </RadioList>,
      );
      const item = screen.getByTestId('item-a');
      expect(item).toHaveAttribute('id', 'item-a-id');
      expect(item).toHaveAttribute('aria-describedby', 'help-text');
    });

    it('routes aria-label to the radio control, not the row', () => {
      render(
        <RadioList label="Preference" value="" onChange={() => {}}>
          <RadioListItem
            label="Option A"
            value="a"
            data-testid="item-a"
            aria-label="Option A, first option"
          />
        </RadioList>,
      );
      expect(screen.getByTestId('item-a')).not.toHaveAttribute('aria-label');
      expect(
        screen.getByRole('radio', {name: 'Option A, first option'}),
      ).toBeInTheDocument();
    });
  });

  describe('RadioListItem rich content', () => {
    it('names the radio from the text of a ReactNode label', () => {
      render(
        <RadioList label="Plans" value="" onChange={() => {}}>
          <RadioListItem
            label={
              <span>
                Pro plan <em>(recommended)</em>
              </span>
            }
            value="pro"
          />
        </RadioList>,
      );
      // The radio points at its visible label, so the name is computed from
      // the rich node's own text.
      expect(
        screen.getByRole('radio', {name: 'Pro plan (recommended)'}),
      ).toBeInTheDocument();
    });

    it('lets aria-label override the name a ReactNode label would compute', () => {
      render(
        <RadioList label="Plans" value="" onChange={() => {}}>
          <RadioListItem
            label={
              <span>
                Pro plan <em>(recommended)</em>
              </span>
            }
            aria-label="Pro plan (recommended) option"
            value="pro"
          />
        </RadioList>,
      );
      expect(
        screen.getByRole('radio', {name: 'Pro plan (recommended) option'}),
      ).toBeInTheDocument();
    });

    it('selects the option when a ReactNode label is clicked', async () => {
      const onChange = vi.fn();
      const user = userEvent.setup();
      render(
        <RadioList label="Plans" value="" onChange={onChange}>
          <RadioListItem label={<span>Pro plan</span>} value="pro" />
        </RadioList>,
      );
      await user.click(screen.getByText('Pro plan'));
      expect(onChange).toHaveBeenCalledWith('pro');
    });

    it('keeps a link in a ReactNode label independent from selection', async () => {
      const onChange = vi.fn();
      const user = userEvent.setup();
      render(
        <RadioList label="Plans" value="" onChange={onChange}>
          <RadioListItem
            label={
              <>
                Pro plan <a href="#pricing">pricing details</a>
              </>
            }
            aria-label="Pro plan pricing details"
            value="pro"
          />
        </RadioList>,
      );
      const radio = screen.getByRole('radio', {
        name: 'Pro plan pricing details',
      });
      const link = screen.getByRole('link', {name: 'pricing details'});
      await user.tab();
      expect(radio).toHaveFocus();
      await user.tab();
      expect(link).toHaveFocus();
      await user.click(link);
      expect(onChange).not.toHaveBeenCalled();
    });

    it('renders a ReactNode description and keeps it linked to the radio', async () => {
      const onChange = vi.fn();
      const user = userEvent.setup();
      render(
        <RadioList label="Plans" value="" onChange={onChange}>
          <RadioListItem
            label="Pro plan"
            description={
              <span>
                See the <a href="#pricing">pricing page</a>
              </span>
            }
            value="pro"
          />
        </RadioList>,
      );
      const radio = screen.getByRole('radio', {name: 'Pro plan'});
      expect(radio).toHaveAccessibleDescription('See the pricing page');
      // The row delegates surface clicks to the radio, but a nested link is
      // its own click target — following it must not also select the option.
      await user.click(screen.getByRole('link', {name: 'pricing page'}));
      expect(onChange).not.toHaveBeenCalled();
    });

    it('leaves aria-describedby off when a conditional description renders nothing', () => {
      const showDetails = false;
      render(
        <RadioList label="Plans" value="" onChange={() => {}}>
          <RadioListItem
            label="Pro plan"
            // The common conditional-slot idiom yields `false`, not undefined.
            description={showDetails && <span>Billing details</span>}
            value="pro"
          />
        </RadioList>,
      );
      expect(screen.getByRole('radio')).not.toHaveAttribute('aria-describedby');
    });
  });

  describe('radio-list-item theme target', () => {
    it('renders astryx-radio-list-item, with its size, on every row', () => {
      render(
        <RadioList label="Preference" value="" onChange={() => {}} size="sm">
          <RadioListItem label="Option A" value="a" data-testid="row-a" />
          <RadioListItem label="Option B" value="b" data-testid="row-b" />
        </RadioList>,
      );
      for (const testid of ['row-a', 'row-b']) {
        const row = screen.getByTestId(testid);
        expect(row).toHaveClass('astryx-radio-list-item');
        expect(row).toHaveAttribute('data-size', 'sm');
        expect(row).toHaveAttribute('data-size', 'sm');
      }
    });

    it('carries the selected and disabled states a theme keys on', () => {
      render(
        <RadioList label="Preference" value="a" onChange={() => {}}>
          <RadioListItem label="Option A" value="a" data-testid="selected" />
          <RadioListItem label="Option B" value="b" data-testid="plain" />
          <RadioListItem
            label="Option C"
            value="c"
            isDisabled
            data-testid="disabled"
          />
        </RadioList>,
      );
      const selected = screen.getByTestId('selected');
      const plain = screen.getByTestId('plain');
      const disabled = screen.getByTestId('disabled');

      expect(selected).toHaveAttribute('data-selected', 'selected');
      expect(selected).toHaveAttribute('data-selected', 'selected');
      expect(plain).not.toHaveAttribute('data-selected');
      expect(plain).not.toHaveAttribute('data-selected');

      expect(disabled).toHaveAttribute('data-disabled', 'disabled');
      expect(disabled).toHaveAttribute('data-disabled', 'disabled');
      expect(plain).not.toHaveAttribute('data-disabled');
    });

    it('rides the painting row element (astryx-item), not a bare layout wrapper', () => {
      // The row target must sit on the element Item paints — the surface that
      // renders hover, density padding, and radius — so a theme styling
      // `radio-list-item`'s background/padding/borderRadius (and its `:hover`)
      // actually takes effect. Converges with how ListItem lands `list-item`
      // on the same element as `astryx-item`. The same element also carries
      // the reflected `data-size`, proving the variant surface moved with it.
      const {container} = render(
        <RadioList label="Preference" value="" onChange={() => {}}>
          <RadioListItem label="Option A" value="a" data-testid="row" />
        </RadioList>,
      );
      const row = screen.getByTestId('row');
      // A single element carries both the paint class and the theme target.
      expect(row).toHaveClass('astryx-item');
      expect(row).toHaveClass('astryx-radio-list-item');
      expect(row).toHaveAttribute('data-size');
      // No separate layout wrapper survives outside the painting row: the
      // target-bearing element is the same one Item renders.
      expect(
        container.querySelectorAll('.astryx-radio-list-item'),
      ).toHaveLength(1);
    });

    it('keeps the bare default row appearance: zeroed padding/radius, no default background', () => {
      // The architectural win — the target rides the painting Item — must not
      // change the DEFAULT look. The painting row zeroes Item's density
      // padding, its radius, and its interactive hover/press background, so an
      // unthemed RadioList renders as a flat surface (only the indicator tints
      // on hover via `indicatorScope`). This matches the appearance before the
      // target moved onto Item; a theme's `radio-list-item` overrides still win
      // from the higher `astryx-theme` layer.
      render(
        <RadioList label="Preference" value="a" onChange={() => {}}>
          <RadioListItem label="Selected" value="a" data-testid="selected" />
          <RadioListItem label="Plain" value="b" data-testid="plain" />
        </RadioList>,
      );
      const cssFor = (className: string): string => {
        const rules: string[] = [];
        const walk = (list: CSSRuleList) => {
          for (const rule of Array.from(list)) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const anyRule = rule as any;
            if (anyRule.cssRules) {
              walk(anyRule.cssRules);
            }
            if (
              typeof anyRule.cssText === 'string' &&
              anyRule.cssText.includes(`.${className}`)
            ) {
              rules.push(anyRule.cssText);
            }
          }
        };
        for (const sheet of Array.from(document.styleSheets)) {
          try {
            walk(sheet.cssRules);
          } catch {
            // cross-origin/inaccessible sheet — skip
          }
        }
        return rules.join('\n');
      };

      const plain = screen.getByTestId('plain');
      const atoms = plain.className
        .split(/\s+/)
        .filter(c => /^x[a-z0-9]+$/i.test(c));
      const declarations = atoms.map(cssFor).join('\n');

      // The bare-look declarations land on the painting row.
      expect(declarations).toMatch(/padding-block:\s*0/);
      expect(declarations).toMatch(/padding-inline:\s*0/);
      expect(declarations).toMatch(/border-radius:\s*0/);
      expect(declarations).toMatch(/background-color:\s*transparent/);

      // No default full-row hover highlight: the flat transparent background
      // replaces Item's interactive `:hover` overlay, so no hover rule paints
      // the row's own background. (The indicator still tints via its scope.)
      expect(declarations).not.toMatch(
        /:hover[^{]*\{[^}]*background-color:\s*var\(--color-overlay-hover\)/,
      );

      // No default selected-row background: the selected row differs from the
      // plain row only by state markers, not by a painted background class.
      const selected = screen.getByTestId('selected');
      const selectedAtoms = selected.className
        .split(/\s+/)
        .filter(c => /^x[a-z0-9]+$/i.test(c));
      const selectedDecls = selectedAtoms.map(cssFor).join('\n');
      expect(selectedDecls).not.toMatch(
        /background-color:\s*var\(--color-accent-muted\)/,
      );
    });
  });

  describe('coarse pointer and RTL hit-target positioning', () => {
    it.each([
      ['sm', 'ltr'],
      ['sm', 'rtl'],
      ['md', 'ltr'],
      ['md', 'rtl'],
    ] as const)(
      'applies centerInline styling to native input (size: %s, dir: %s)',
      (size, dir) => {
        const {container} = render(
          <div dir={dir}>
            <RadioList size={size} label="Choice" value="" onChange={() => {}}>
              <RadioListItem label="Option A" value="a" />
            </RadioList>
          </div>,
        );

        const input = container.querySelector(
          'input[type="radio"]',
        ) as HTMLInputElement;
        expect(input).toBeInTheDocument();
        expect(input.className).toContain('centerInline');
      },
    );
  });
});

describe('one Tab stop', () => {
  it('takes the other radios out of the Tab order for one Tab press', () => {
    vi.useFakeTimers();
    try {
      render(
        <RadioList label="Notify" value="sms" onChange={() => {}}>
          <RadioListItem label="Email" value="email" />
          <RadioListItem label="SMS" value="sms" />
          <RadioListItem label="Push" value="push" />
        </RadioList>,
      );
      const email = screen.getByRole('radio', {name: 'Email'});
      const sms = screen.getByRole('radio', {name: 'SMS'});
      const push = screen.getByRole('radio', {name: 'Push'});
      email.focus();
      fireEvent.keyDown(email, {key: 'Tab'});
      expect(sms.tabIndex).toBe(-1);
      expect(push.tabIndex).toBe(-1);
      expect(email.tabIndex).toBe(0);
      vi.runAllTimers();
      expect(sms).not.toHaveAttribute('tabindex');
      expect(push).not.toHaveAttribute('tabindex');
    } finally {
      vi.useRealTimers();
    }
  });

  it('restores the original tab indexes when a second Tab press comes before the restore', () => {
    vi.useFakeTimers();
    try {
      render(
        <RadioList label="Notify" value="sms" onChange={() => {}}>
          <RadioListItem label="Email" value="email" />
          <RadioListItem label="SMS" value="sms" />
          <RadioListItem label="Push" value="push" />
        </RadioList>,
      );
      const email = screen.getByRole('radio', {name: 'Email'});
      const sms = screen.getByRole('radio', {name: 'SMS'});
      const push = screen.getByRole('radio', {name: 'Push'});
      email.focus();
      fireEvent.keyDown(email, {key: 'Tab'});
      fireEvent.keyDown(email, {key: 'Tab', shiftKey: true});
      expect(sms.tabIndex).toBe(-1);
      vi.runAllTimers();
      expect(sms).not.toHaveAttribute('tabindex');
      expect(push).not.toHaveAttribute('tabindex');
    } finally {
      vi.useRealTimers();
    }
  });

  it('restores the tab indexes when focus leaves the group before the restore', () => {
    vi.useFakeTimers();
    try {
      render(
        <>
          <RadioList label="Notify" value="sms" onChange={() => {}}>
            <RadioListItem label="Email" value="email" />
            <RadioListItem label="SMS" value="sms" />
          </RadioList>
          <button type="button">Next</button>
        </>,
      );
      const email = screen.getByRole('radio', {name: 'Email'});
      const sms = screen.getByRole('radio', {name: 'SMS'});
      email.focus();
      fireEvent.keyDown(email, {key: 'Tab'});
      expect(sms.tabIndex).toBe(-1);
      screen.getByRole('button', {name: 'Next'}).focus();
      expect(sms).not.toHaveAttribute('tabindex');
    } finally {
      vi.useRealTimers();
    }
  });

  it("restores a nested group's radios after a Tab press in it", () => {
    vi.useFakeTimers();
    try {
      render(
        <RadioList label="Plan" value="team" onChange={() => {}}>
          <RadioListItem label="Solo" value="solo" />
          <RadioListItem
            label="Team"
            value="team"
            endContent={
              <RadioList label="Seats" value="ten" onChange={() => {}}>
                <RadioListItem label="Five" value="five" />
                <RadioListItem label="Ten" value="ten" />
              </RadioList>
            }
          />
        </RadioList>,
      );
      const five = screen.getByRole('radio', {name: 'Five'});
      const ten = screen.getByRole('radio', {name: 'Ten'});
      const solo = screen.getByRole('radio', {name: 'Solo'});
      five.focus();
      fireEvent.keyDown(five, {key: 'Tab'});
      expect(ten.tabIndex).toBe(-1);
      expect(solo).not.toHaveAttribute('tabindex');
      vi.runAllTimers();
      expect(ten).not.toHaveAttribute('tabindex');
      expect(solo).not.toHaveAttribute('tabindex');
    } finally {
      vi.useRealTimers();
    }
  });

  it('works for a group rendered in a same-origin iframe', () => {
    vi.useFakeTimers();
    const iframe = document.createElement('iframe');
    document.body.appendChild(iframe);
    try {
      const frameDocument = iframe.contentDocument!;
      const container = frameDocument.body.appendChild(
        frameDocument.createElement('div'),
      );
      const {unmount} = render(
        <RadioList label="Notify" value="sms" onChange={() => {}}>
          <RadioListItem label="Email" value="email" />
          <RadioListItem label="SMS" value="sms" />
        </RadioList>,
        {container},
      );
      const email = container.querySelector<HTMLInputElement>(
        'input[value="email"]',
      )!;
      const sms =
        container.querySelector<HTMLInputElement>('input[value="sms"]')!;
      expect(email instanceof HTMLInputElement).toBe(false);
      fireEvent.keyDown(email, {key: 'Tab'});
      expect(sms.tabIndex).toBe(-1);
      vi.runAllTimers();
      expect(sms).not.toHaveAttribute('tabindex');
      unmount();
    } finally {
      iframe.remove();
      vi.useRealTimers();
    }
  });

  it('leaves the Tab order alone for other keys and for Ctrl+Tab', () => {
    render(
      <RadioList label="Notify" value="sms" onChange={() => {}}>
        <RadioListItem label="Email" value="email" />
        <RadioListItem label="SMS" value="sms" />
      </RadioList>,
    );
    const email = screen.getByRole('radio', {name: 'Email'});
    const sms = screen.getByRole('radio', {name: 'SMS'});
    fireEvent.keyDown(email, {key: 'ArrowDown'});
    fireEvent.keyDown(email, {key: 'Tab', ctrlKey: true});
    expect(sms).not.toHaveAttribute('tabindex');
  });

  it("runs a caller's onKeyDown after its own handling", () => {
    const onKeyDown = vi.fn();
    render(
      <RadioList
        label="Notify"
        value="sms"
        onChange={() => {}}
        onKeyDown={onKeyDown}>
        <RadioListItem label="Email" value="email" />
        <RadioListItem label="SMS" value="sms" />
      </RadioList>,
    );
    fireEvent.keyDown(screen.getByRole('radio', {name: 'Email'}), {
      key: 'Tab',
    });
    expect(onKeyDown).toHaveBeenCalledTimes(1);
  });
});

// jsdom cannot emulate forced-colors rendering, so this asserts that the
// compiled output includes the forced-colors rule; visual behavior needs
// manual verification under Windows High Contrast.
describe('forced colors (WCAG 1.4.11)', () => {
  it('compiles a forced-colors fill so the selected dot survives Windows High Contrast', () => {
    render(
      <RadioList label="Preference" value="a" onChange={() => {}}>
        <RadioListItem label="Option A" value="a" />
      </RadioList>,
    );
    // The painted inner dot would be stripped to Canvas (invisible), making
    // checked and unchecked radios identical; CanvasText keeps it perceivable.
    expect(getForcedColorsRules()).toContain('background-color: canvastext;');
  });
});

/** Does the element's own CSS paint the row's mouse press (`--_radio-row-press`)? */
function readsRowPress(el: Element): boolean {
  return rulesDeclaredFor(el).some(rule =>
    rule.includes('var(--_radio-row-press'),
  );
}

/**
 * Does the row declare the mouse press's paint while pressed, but not while a
 * nested control is the pressed one?
 */
function declaresRowPress(el: Element): boolean {
  return rulesWithSelector(el, ':active').some(
    rule =>
      rule.includes('--_radio-row-press:') &&
      rule.includes('var(--color-overlay-pressed)') &&
      rule.includes(':not(:has(button:not([aria-readonly="true"]):active'),
  );
}

describe('pressed state', () => {
  it('paints the pressed overlay over the radio indicator while the row is pressed', () => {
    const {container} = render(
      <RadioList label="Plan" value="a" onChange={() => {}}>
        <RadioListItem label="Option A" value="a" />
        <RadioListItem label="Option B" value="b" />
      </RadioList>,
    );
    const circle = container.querySelector('.astryx-radio-indicator');
    const wrapper = circle?.parentElement?.parentElement;
    const row = circle?.closest('[data-astryx-pressable]');
    if (wrapper == null || row == null) {
      throw new Error('the radio has no pressable row or indicator wrapper');
    }
    // The row declares the mouse press's paint while it is pressed, and the
    // layer over the circle reads it.
    expect(declaresRowPress(row)).toBe(true);
    expect(readsRowPress(wrapper)).toBe(true);
  });

  it('does not expose a pressed arm on a disabled radio', () => {
    const {container} = render(
      <RadioList label="Plan" value="a" onChange={() => {}}>
        <RadioListItem label="Unavailable" value="b" isDisabled />
      </RadioList>,
    );
    const circle = container.querySelector('.astryx-radio-indicator');
    const wrapper = circle?.parentElement?.parentElement;
    const row = wrapper?.closest('.astryx-item');
    if (wrapper == null || row == null) {
      throw new Error('the radio has no row or indicator wrapper');
    }
    expect(declaresRowPress(row)).toBe(false);
    expect(readsRowPress(wrapper)).toBe(false);
  });

  it('fades the touch press out from the row, with the overlay reading its strength', () => {
    const {container} = render(
      <RadioList label="Plan" value="a" onChange={() => {}}>
        <RadioListItem label="Option A" value="a" />
        <RadioListItem label="Option B" value="b" />
      </RadioList>,
    );
    const circle = container.querySelector('.astryx-radio-indicator');
    const wrapper = circle?.parentElement?.parentElement;
    const row = circle?.closest('[data-astryx-pressable]');
    if (wrapper == null || row == null) {
      throw new Error('the radio has no pressable row or indicator wrapper');
    }
    // The controller writes the row; the row owns the strength and its
    // release, and the owner-drawn layer over the circle paints the pressed
    // token at that strength on both touch arms.
    expect(hasReleaseFade(row)).toBe(true);
    expect(readsPressStrength(wrapper, '[data-astryx-press="on"]')).toBe(true);
    expect(readsPressStrength(wrapper)).toBe(true);
    // The row itself paints nothing under a finger, as under a mouse: only
    // the circle answers.
    expect(readsPressStrength(row, '[data-astryx-press="on"]')).toBe(false);
  });
});

describe('RadioList group disabled state', () => {
  it('marks a disabled radiogroup aria-disabled', () => {
    render(
      <RadioList label="Size" isDisabled value="small" onChange={() => {}}>
        <RadioListItem value="small" label="Small" />
      </RadioList>,
    );
    expect(screen.getByRole('radiogroup', {name: 'Size'})).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('leaves an enabled radiogroup without aria-disabled', () => {
    render(
      <RadioList label="Size" value="small" onChange={() => {}}>
        <RadioListItem value="small" label="Small" />
      </RadioList>,
    );
    expect(screen.getByRole('radiogroup', {name: 'Size'})).not.toHaveAttribute(
      'aria-disabled',
    );
  });

  it("keeps a caller's own aria-disabled on an enabled radiogroup (FR8)", () => {
    render(
      <RadioList
        label="Size"
        value="small"
        onChange={() => {}}
        aria-disabled="true">
        <RadioListItem value="small" label="Small" />
      </RadioList>,
    );
    expect(screen.getByRole('radiogroup', {name: 'Size'})).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });
});

describe('RadioList record contract', () => {
  it('orders the group description: caller ids, description, status message, then the disabled reason (FR1)', () => {
    render(
      <>
        <p id="caller-note">Changes apply next week</p>
        <RadioList
          label="Preference"
          value="a"
          onChange={() => {}}
          aria-describedby="caller-note"
          description="Pick one"
          status={{type: 'warning', message: 'Check your plan'}}
          isDisabled
          disabledMessage="Locked by your admin">
          <RadioListItem label="Option A" value="a" />
        </RadioList>
      </>,
    );
    const ids =
      screen
        .getByRole('radiogroup')
        .getAttribute('aria-describedby')
        ?.split(' ') ?? [];
    expect(ids).toHaveLength(4);
    expect(ids[0]).toBe('caller-note');
    expect(document.getElementById(ids[1])).toHaveTextContent('Pick one');
    expect(document.getElementById(ids[2])).toHaveTextContent(
      'Check your plan',
    );
    // The reason's id is the one each radio of the group adds.
    expect(ids[3]).toBe(
      screen.getByRole('radio').getAttribute('aria-describedby'),
    );
  });

  it('renders the label tooltip as a button named after the group label (FR1)', () => {
    render(
      <RadioList
        label="Preference"
        labelTooltip="How we use it"
        value=""
        onChange={() => {}}>
        <RadioListItem label="Option A" value="a" />
      </RadioList>,
    );
    expect(
      screen.getByRole('button', {name: 'About Preference'}),
    ).toBeInTheDocument();
  });

  it('calls onChange once for a click on an option label or description (FR3)', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <RadioList label="Preference" value="" onChange={onChange}>
        <RadioListItem label="Option A" value="a" />
        <RadioListItem label="Option B" value="b" description="Second" />
      </RadioList>,
    );
    await user.click(screen.getByText('Option A'));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith('a');
    await user.click(screen.getByText('Second'));
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onChange).toHaveBeenLastCalledWith('b');
  });

  it('enters an empty group disabled with a reason on its first radio (FR4)', () => {
    render(
      <>
        <button type="button">Before</button>
        <RadioList
          label="Preference"
          value=""
          onChange={() => {}}
          isDisabled
          disabledMessage="Locked">
          <RadioListItem label="Option A" value="a" />
          <RadioListItem label="Option B" value="b" />
          <RadioListItem label="Option C" value="c" />
        </RadioList>
      </>,
    );
    const radios = screen.getAllByRole('radio');
    screen.getByRole('button', {name: 'Before'}).focus();
    // A browser that lands mid-group on entry.
    radios[1].focus();
    expect(radios[0]).toHaveFocus();
    expect(radios[0]).toHaveAttribute('aria-disabled', 'true');
  });

  it('runs a caller onFocus after its entry handling (FR4, FR8)', () => {
    const focusedAtCall: Element[] = [];
    render(
      <>
        <button type="button">Before</button>
        <RadioList
          label="Preference"
          value=""
          onChange={() => {}}
          onFocus={() => {
            if (document.activeElement) {
              focusedAtCall.push(document.activeElement);
            }
          }}>
          <RadioListItem label="Option A" value="a" />
          <RadioListItem label="Option B" value="b" />
          <RadioListItem label="Option C" value="c" />
        </RadioList>
      </>,
    );
    const radios = screen.getAllByRole('radio');
    screen.getByRole('button', {name: 'Before'}).focus();
    radios[1].focus();
    expect(radios[0]).toHaveFocus();
    // The caller first runs once the entry redirect has moved focus.
    expect(focusedAtCall[0]).toBe(radios[0]);
  });

  it('keeps the radios of a group disabled without a reason focusable and aria-disabled (FR5)', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <>
        <button type="button">Before</button>
        <RadioList label="Plan" value="free" onChange={onChange} isDisabled>
          <RadioListItem label="Free" value="free" />
          <RadioListItem label="Pro" value="pro" />
        </RadioList>
      </>,
    );
    const radios = screen.getAllByRole('radio');
    for (const radio of radios) {
      expect(radio).not.toBeDisabled();
      expect(radio).toHaveAttribute('aria-disabled', 'true');
    }
    screen.getByRole('button', {name: 'Before'}).focus();
    await user.tab();
    expect(radios[0]).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    fireEvent.click(radios[1]);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('keeps an individually disabled radio focusable and aria-disabled (RadioListItem FR6)', () => {
    const onChange = vi.fn();
    render(
      <RadioList label="Plan" value="free" onChange={onChange}>
        <RadioListItem label="Free" value="free" />
        <RadioListItem label="Pro" value="pro" isDisabled />
      </RadioList>,
    );
    const pro = screen.getByRole('radio', {name: 'Pro'});
    expect(pro).not.toBeDisabled();
    expect(pro).toHaveAttribute('aria-disabled', 'true');
    pro.focus();
    expect(pro).toHaveFocus();
    fireEvent.click(pro);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('does not block a form when every option of a required group is disabled', () => {
    const {container} = render(
      <form>
        <RadioList
          label="Plan"
          htmlName="plan"
          value=""
          onChange={() => {}}
          isRequired>
          <RadioListItem label="Free" value="free" isDisabled />
          <RadioListItem label="Pro" value="pro" isDisabled />
        </RadioList>
      </form>,
    );
    expect(container.querySelector('form')!.checkValidity()).toBe(true);
  });

  it('leaves a checked disabled option out of the form in server-rendered HTML', () => {
    const host = document.createElement('form');
    host.innerHTML = renderToString(
      <RadioList label="Plan" htmlName="plan" value="pro" onChange={() => {}}>
        <RadioListItem label="Free" value="free" />
        <RadioListItem label="Pro" value="pro" isDisabled />
      </RadioList>,
    );
    const pro = host.querySelector<HTMLInputElement>('input[value="pro"]')!;
    expect(pro).toHaveAttribute('form', '');
    expect([...new FormData(host).keys()]).toEqual([]);
  });

  it('keeps the radios in one form group again once a disabled option is no longer checked', () => {
    function Plan({value}: {value: string}) {
      return (
        <form>
          <RadioList
            label="Plan"
            htmlName="plan"
            value={value}
            onChange={() => {}}>
            <RadioListItem label="Free" value="free" />
            <RadioListItem label="Pro" value="pro" isDisabled />
          </RadioList>
        </form>
      );
    }
    const {container, rerender} = render(<Plan value="pro" />);
    const form = container.querySelector('form')!;
    const radios = Array.from(
      container.querySelectorAll<HTMLInputElement>('input[type="radio"]'),
    );
    expect(radios.map(radio => radio.form)).toEqual([null, null]);
    rerender(<Plan value="free" />);
    expect(radios.map(radio => radio.form)).toEqual([form, form]);
    expect([...new FormData(form).entries()]).toEqual([['plan', 'free']]);
  });

  it('submits no value for a disabled option or a group disabled without a reason (FR5)', () => {
    const {container} = render(
      <>
        <form data-testid="item-disabled">
          <RadioList label="Plan" htmlName="plan" value="b" onChange={() => {}}>
            <RadioListItem label="Option A" value="a" />
            <RadioListItem label="Option B" value="b" isDisabled />
          </RadioList>
        </form>
        <form data-testid="group-disabled">
          <RadioList
            label="Region"
            htmlName="region"
            value="a"
            onChange={() => {}}
            isDisabled>
            <RadioListItem label="Option A" value="a" />
          </RadioList>
        </form>
      </>,
    );
    for (const form of Array.from(container.querySelectorAll('form'))) {
      expect([...new FormData(form).keys()]).toEqual([]);
    }
  });

  it('exposes a form-level required default only through aria-required (FR6)', () => {
    render(
      <FormLayout defaultOptionality="required">
        <RadioList label="Preference" value="" onChange={() => {}}>
          <RadioListItem label="Option A" value="a" />
          <RadioListItem label="Option B" value="b" />
        </RadioList>
      </FormLayout>,
    );
    expect(screen.getByRole('radiogroup')).toHaveAttribute(
      'aria-required',
      'true',
    );
    for (const radio of screen.getAllByRole('radio')) {
      expect(radio).not.toBeRequired();
    }
  });

  it('reflects a disabled group on the radio-list target as data-disabled (FR9)', () => {
    const {rerender} = render(
      <RadioList label="Preference" value="" onChange={() => {}}>
        <RadioListItem label="Option A" value="a" />
      </RadioList>,
    );
    const group = screen.getByRole('radiogroup');
    expect(group).not.toHaveAttribute('data-disabled');
    rerender(
      <RadioList label="Preference" value="" onChange={() => {}} isDisabled>
        <RadioListItem label="Option A" value="a" />
      </RadioList>,
    );
    expect(group).toHaveAttribute('data-disabled', 'disabled');
  });

  it('puts the radio-list target with orientation and size on the radiogroup, and the size on every item (FR7, FR9)', () => {
    const {rerender} = render(
      <RadioList label="Preference" value="" onChange={() => {}}>
        <RadioListItem label="Option A" value="a" />
      </RadioList>,
    );
    const group = screen.getByRole('radiogroup');
    expect(group).toHaveClass('astryx-radio-list');
    expect(group).toHaveAttribute('data-orientation', 'vertical');
    expect(group).toHaveAttribute('data-size', 'md');
    rerender(
      <RadioList
        label="Preference"
        value=""
        onChange={() => {}}
        orientation="horizontal"
        size="sm">
        <RadioListItem label="Option A" value="a" />
        <RadioListItem label="Option B" value="b" />
      </RadioList>,
    );
    expect(screen.getByRole('radiogroup')).toHaveAttribute(
      'data-orientation',
      'horizontal',
    );
    expect(screen.getByRole('radiogroup')).toHaveAttribute('data-size', 'sm');
    for (const radio of screen.getAllByRole('radio')) {
      expect(radio.closest('.astryx-radio-list-item')).toHaveAttribute(
        'data-size',
        'sm',
      );
    }
  });

  it('puts data-testid on the radiogroup (FR8)', () => {
    render(
      <RadioList
        label="Preference"
        value=""
        onChange={() => {}}
        data-testid="group">
        <RadioListItem label="Option A" value="a" />
      </RadioList>,
    );
    expect(screen.getByTestId('group')).toBe(screen.getByRole('radiogroup'));
  });
});

describe('RadioListItem record contract', () => {
  it('throws when rendered outside a RadioList (FR1)', () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    try {
      expect(() =>
        render(<RadioListItem label="Option A" value="a" />),
      ).toThrow(/must be used within/);
    } finally {
      consoleError.mockRestore();
    }
  });

  it('renders startContent after the radio, ahead of the label (FR2)', () => {
    render(
      <RadioList label="Preference" value="" onChange={() => {}}>
        <RadioListItem
          label="Option A"
          value="a"
          startContent={<span data-testid="start">*</span>}
        />
      </RadioList>,
    );
    const radio = screen.getByRole('radio', {name: 'Option A'});
    const start = screen.getByTestId('start');
    const label = screen.getByText('Option A');
    expect(
      radio.compareDocumentPosition(start) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      start.compareDocumentPosition(label) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('runs a caller onClick on the radio once for a direct click and once for a row-surface click (FR4)', async () => {
    const user = userEvent.setup();
    const targets: EventTarget[] = [];
    render(
      <RadioList label="Plan" value="" onChange={() => {}}>
        <RadioListItem
          label="Pro"
          value="pro"
          description="Billed monthly"
          onClick={event => targets.push(event.currentTarget)}
        />
      </RadioList>,
    );
    const radio = screen.getByRole('radio', {name: 'Pro'});
    await user.click(radio);
    expect(targets).toEqual([radio]);
    await user.click(screen.getByText('Billed monthly'));
    expect(targets).toEqual([radio, radio]);
  });

  it('puts ref, className, style and xstyle on the row (FR12)', () => {
    const ref = {current: null as HTMLDivElement | null};
    render(
      <RadioList label="Preference" value="" onChange={() => {}}>
        <RadioListItem
          ref={ref}
          label="Option A"
          value="a"
          className="caller-row"
          style={{scrollMarginTop: '7px'}}
          xstyle={itemTestStyles.custom}
        />
      </RadioList>,
    );
    const row = screen
      .getByRole('radio', {name: 'Option A'})
      .closest('.astryx-radio-list-item');
    expect(row).not.toBeNull();
    expect(ref.current).toBe(row);
    expect(row).toHaveClass('caller-row');
    expect((row as HTMLElement).style.scrollMarginTop).toBe('7px');
    expect(row!.className).toContain(
      stylex.props(itemTestStyles.custom).className!.split(' ')[0],
    );
  });
});

describe('isClearable (FR10)', () => {
  function Clearable({
    initial = 'sms',
    onChange,
    onItemClick,
    isDisabled = false,
  }: {
    initial?: string | null;
    onChange?: (value: string | null) => void;
    onItemClick?: () => void;
    isDisabled?: boolean;
  }) {
    const [value, setValue] = useState<string | null>(initial);
    return (
      <RadioList
        label="Notifications"
        isClearable
        isDisabled={isDisabled}
        value={value}
        onChange={next => {
          onChange?.(next);
          setValue(next);
        }}>
        <RadioListItem label="Email" value="email" />
        <RadioListItem label="SMS" value="sms" onClick={onItemClick} />
      </RadioList>
    );
  }

  it('a click on the checked radio clears the group once, after the caller onClick', () => {
    const calls: string[] = [];
    render(
      <Clearable
        onChange={value => calls.push(`change:${value}`)}
        onItemClick={() => calls.push('click')}
      />,
    );
    const sms = screen.getByRole('radio', {name: 'SMS'});
    fireEvent.click(sms);
    expect(calls).toEqual(['click', 'change:null']);
    expect(sms).not.toBeChecked();
    expect(screen.getByRole('radio', {name: 'Email'})).not.toBeChecked();
  });

  it('a click on the row of the checked option clears it too', () => {
    const onChange = vi.fn();
    render(<Clearable onChange={onChange} />);
    fireEvent.click(screen.getByText('SMS'));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it('Space on the checked radio clears it; Enter does not', () => {
    const onChange = vi.fn();
    render(<Clearable onChange={onChange} />);
    const sms = screen.getByRole('radio', {name: 'SMS'});
    fireEvent.keyDown(sms, {key: 'Enter'});
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.keyDown(sms, {key: ' '});
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it('Space on an unchecked radio leaves it to the browser: no clear, no click, the keydown not prevented', () => {
    const onChange = vi.fn();
    render(<Clearable onChange={onChange} />);
    const email = screen.getByRole('radio', {name: 'Email'});
    const onClick = vi.fn();
    email.addEventListener('click', onClick);
    const isNotPrevented = fireEvent.keyDown(email, {key: ' '});
    expect(isNotPrevented).toBe(true);
    expect(onClick).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('a click on an unchecked radio picks it, and a click after a clear picks again', () => {
    const onChange = vi.fn();
    render(<Clearable initial={null} onChange={onChange} />);
    expect(screen.getByRole('radio', {name: 'SMS'})).not.toBeChecked();
    fireEvent.click(screen.getByRole('radio', {name: 'Email'}));
    expect(onChange).toHaveBeenLastCalledWith('email');
    fireEvent.click(screen.getByRole('radio', {name: 'Email'}));
    expect(onChange).toHaveBeenLastCalledWith(null);
    fireEvent.click(screen.getByRole('radio', {name: 'Email'}));
    expect(onChange).toHaveBeenLastCalledWith('email');
  });

  it('a disabled group never clears', () => {
    const onChange = vi.fn();
    render(<Clearable isDisabled onChange={onChange} />);
    const sms = screen.getByRole('radio', {name: 'SMS'});
    fireEvent.click(sms);
    fireEvent.keyDown(sms, {key: ' '});
    expect(onChange).not.toHaveBeenCalled();
  });

  it('without isClearable, activating the checked radio changes nothing', () => {
    const onChange = vi.fn();
    render(
      <RadioList label="Notifications" value="sms" onChange={onChange}>
        <RadioListItem label="Email" value="email" />
        <RadioListItem label="SMS" value="sms" />
      </RadioList>,
    );
    const sms = screen.getByRole('radio', {name: 'SMS'});
    fireEvent.click(sms);
    fireEvent.keyDown(sms, {key: ' '});
    expect(onChange).not.toHaveBeenCalled();
  });

  it('with a cleared value, focus entering the group mid-way lands on the first radio', () => {
    render(
      <>
        <button type="button">before</button>
        <RadioList
          label="Notifications"
          isClearable
          value={null}
          onChange={() => {}}>
          <RadioListItem label="Email" value="email" />
          <RadioListItem label="SMS" value="sms" />
          <RadioListItem label="Push" value="push" />
        </RadioList>
      </>,
    );
    screen.getByText('before').focus();
    screen.getByRole('radio', {name: 'SMS'}).focus();
    expect(screen.getByRole('radio', {name: 'Email'})).toHaveFocus();
  });
});

describe('RadioList types without isClearable', () => {
  it('keeps the string-only props and context a caller already uses', () => {
    interface Wrapped extends RadioListProps {
      hint?: string;
    }
    const handler: (value: string) => void = vi.fn();
    const props: Wrapped = {
      label: 'Plan',
      value: 'a',
      onChange: handler,
      children: null,
    };
    const context: RadioListContextValue = {
      name: 'plan',
      value: 'a',
      onChange: handler,
      isDisabled: false,
      hasDisabledMessage: false,
      isRequired: false,
      size: 'md',
    };
    expect(props.onChange).toBe(context.onChange);
    // ComponentProps of the component keeps the string-only shape too.
    type Inferred = ComponentProps<typeof RadioList>;
    const inferred: Omit<Inferred, 'children'> = {
      label: 'Plan',
      value: 'a',
      onChange: handler,
    };
    expect(inferred.value).toBe('a');
  });
});

describe('RadioList clears the browser radio focus memory on leaving (FR4, PR1)', () => {
  function renameCount(value: string | null) {
    render(
      <>
        <RadioList label="Plan" isClearable value={value} onChange={() => {}}>
          <RadioListItem label="Basic" value="basic" />
          <RadioListItem label="Pro" value="pro" />
        </RadioList>
        <button type="button">After</button>
      </>,
    );
    const group = screen.getByRole('radiogroup');
    const records: MutationRecord[] = [];
    const observer = new MutationObserver(found => records.push(...found));
    observer.observe(group, {
      subtree: true,
      attributes: true,
      attributeFilter: ['name'],
    });
    act(() => screen.getByRole('radio', {name: 'Pro'}).focus());
    act(() => screen.getByRole('button', {name: 'After'}).focus());
    records.push(...observer.takeRecords());
    observer.disconnect();
    return records.length;
  }

  it('with an empty value, leaving the group writes the radios name again', () => {
    expect(renameCount('')).toBe(2);
  });

  it('with nothing picked in a clearable group, leaving writes the radios name again', () => {
    expect(renameCount(null)).toBe(2);
  });

  it('with a picked value, leaving changes nothing', () => {
    expect(renameCount('pro')).toBe(0);
  });

  it('with a value no option carries, leaving changes nothing', () => {
    expect(renameCount('none-of-these')).toBe(0);
  });
});
