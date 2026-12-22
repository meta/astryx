// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file SelectableCardGroup.test.tsx
 * @input Uses SelectableCardGroup, SelectableCard, Testing Library
 * @output Tests the group's semantics and selection
 * @position A single choice is a radio group of native radios sharing a name;
 * several choices are a named group of checkboxes.
 */

import {startTransition, useState} from 'react';
import {describe, it, expect, vi} from 'vitest';
import {render, screen, fireEvent, act} from '@testing-library/react';
import {SelectableCard} from '../SelectableCard/SelectableCard';
import {SelectableCardGroup} from './SelectableCardGroup';

const PLANS = ['Basic', 'Pro', 'Team'];

function Single({
  initial = null,
  onChange,
  isDisabled,
}: {
  initial?: string | null;
  onChange?: (value: string) => void;
  isDisabled?: boolean;
}) {
  const [value, setValue] = useState<string | null>(initial);
  return (
    <SelectableCardGroup
      label="Plan"
      description="Billed monthly"
      value={value}
      isDisabled={isDisabled}
      onChange={v => {
        setValue(v);
        onChange?.(v);
      }}>
      {PLANS.map(plan => (
        <SelectableCard key={plan} value={plan} label={plan}>
          {plan}
        </SelectableCard>
      ))}
    </SelectableCardGroup>
  );
}

function Multiple({onChange}: {onChange?: (value: string[]) => void}) {
  const [value, setValue] = useState<string[]>(['Basic']);
  return (
    <SelectableCardGroup
      label="Add-ons"
      type="multiple"
      value={value}
      onChange={v => {
        setValue(v);
        onChange?.(v);
      }}>
      {PLANS.map(plan => (
        <SelectableCard key={plan} value={plan} label={plan}>
          {plan}
        </SelectableCard>
      ))}
    </SelectableCardGroup>
  );
}

describe('SelectableCardGroup', () => {
  it('a single choice is a named radiogroup of radios sharing one name', () => {
    render(<Single initial="Pro" />);
    const group = screen.getByRole('radiogroup', {name: 'Plan'});
    expect(group).toHaveAccessibleDescription('Billed monthly');
    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(3);
    const names = new Set(radios.map(r => r.getAttribute('name')));
    expect(names.size).toBe(1);
    expect([...names][0]).toBeTruthy();
    expect(screen.getByRole('radio', {name: 'Pro'})).toBeChecked();
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('reflects its type to themes as data-type', () => {
    const {unmount} = render(<Single />);
    expect(screen.getByRole('radiogroup')).toHaveAttribute(
      'data-type',
      'single',
    );
    unmount();
    render(<Multiple />);
    expect(screen.getByRole('group', {name: 'Add-ons'})).toHaveAttribute(
      'data-type',
      'multiple',
    );
  });

  it('reflects its disabled state to themes as data-disabled', () => {
    const {rerender} = render(
      <SelectableCardGroup label="Plan" value={null} onChange={() => {}}>
        <SelectableCard value="Basic" label="Basic">
          Basic
        </SelectableCard>
      </SelectableCardGroup>,
    );
    const group = screen.getByRole('radiogroup', {name: 'Plan'});
    expect(group).not.toHaveAttribute('data-disabled');
    rerender(
      <SelectableCardGroup
        label="Plan"
        isDisabled
        value={null}
        onChange={() => {}}>
        <SelectableCard value="Basic" label="Basic">
          Basic
        </SelectableCard>
      </SelectableCardGroup>,
    );
    expect(group).toHaveAttribute('data-disabled', 'disabled');
  });

  it('reflects its orientation to themes as data-orientation', () => {
    const {rerender} = render(
      <SelectableCardGroup label="Plan" value={null} onChange={() => {}}>
        <SelectableCard value="Basic" label="Basic">
          Basic
        </SelectableCard>
      </SelectableCardGroup>,
    );
    const group = screen.getByRole('radiogroup', {name: 'Plan'});
    expect(group).toHaveAttribute('data-orientation', 'horizontal');
    rerender(
      <SelectableCardGroup
        label="Plan"
        orientation="vertical"
        value={null}
        onChange={() => {}}>
        <SelectableCard value="Basic" label="Basic">
          Basic
        </SelectableCard>
      </SelectableCardGroup>,
    );
    expect(group).toHaveAttribute('data-orientation', 'vertical');
  });

  it('a visually hidden label still names and describes the group', () => {
    render(
      <SelectableCardGroup
        label="Plan"
        isLabelHidden
        description="Billed monthly"
        value={null}
        onChange={() => {}}>
        <SelectableCard value="Basic" label="Basic">
          Basic
        </SelectableCard>
      </SelectableCardGroup>,
    );
    const group = screen.getByRole('radiogroup', {name: 'Plan'});
    expect(group).toHaveAccessibleDescription('Billed monthly');
  });

  it('choosing a card moves the selection and reports its value', () => {
    const onChange = vi.fn();
    render(<Single initial="Basic" onChange={onChange} />);
    fireEvent.click(screen.getByText('Team'));
    expect(onChange).toHaveBeenCalledWith('Team');
    expect(screen.getByRole('radio', {name: 'Team'})).toBeChecked();
    expect(screen.getByRole('radio', {name: 'Basic'})).not.toBeChecked();
  });

  it('choosing the chosen card again changes nothing', () => {
    const onChange = vi.fn();
    render(<Single initial="Basic" onChange={onChange} />);
    fireEvent.click(screen.getByText('Basic'));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('radio', {name: 'Basic'})).toBeChecked();
  });

  it('takes the other radios out of the Tab order for one Tab press, so a re-render with nothing chosen adds no Tab stop', () => {
    vi.useFakeTimers();
    try {
      render(<Single />);
      const [basic, pro, team] = screen.getAllByRole('radio');
      basic.focus();
      fireEvent.keyDown(basic, {key: 'Tab'});
      expect(pro).toHaveAttribute('tabindex', '-1');
      expect(team).toHaveAttribute('tabindex', '-1');
      expect(basic).not.toHaveAttribute('tabindex', '-1');
      vi.runAllTimers();
      expect(pro).not.toHaveAttribute('tabindex');
      expect(team).not.toHaveAttribute('tabindex');
    } finally {
      vi.useRealTimers();
    }
  });

  it("passes a card's Enter to a caller's onKeyDown on a single-choice group", () => {
    const onKeyDown = vi.fn();
    render(
      <SelectableCardGroup
        label="Plan"
        value={null}
        onChange={() => {}}
        onKeyDown={onKeyDown}>
        {PLANS.map(plan => (
          <SelectableCard key={plan} value={plan} label={plan}>
            {plan}
          </SelectableCard>
        ))}
      </SelectableCardGroup>,
    );
    fireEvent.keyDown(screen.getAllByRole('radio')[0], {key: 'Enter'});
    expect(onKeyDown).toHaveBeenCalledTimes(1);
  });

  it('leaves a several-choice group Tab order alone', () => {
    render(<Multiple />);
    const [basic, pro] = screen.getAllByRole('checkbox');
    basic.focus();
    fireEvent.keyDown(basic, {key: 'Tab'});
    expect(pro).not.toHaveAttribute('tabindex');
  });

  it('a disabled group selects nothing and keeps its cards focusable', () => {
    const onChange = vi.fn();
    render(<Single isDisabled onChange={onChange} />);
    expect(screen.getByRole('radiogroup')).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    fireEvent.click(screen.getByText('Pro'));
    expect(onChange).not.toHaveBeenCalled();
    for (const radio of screen.getAllByRole('radio')) {
      expect(radio).toHaveAttribute('aria-disabled', 'true');
      expect(radio).not.toBeDisabled();
    }
  });

  it('several choices are a named group of checkboxes that toggle', () => {
    const onChange = vi.fn();
    render(<Multiple onChange={onChange} />);
    expect(screen.getByRole('group', {name: 'Add-ons'})).toBeInTheDocument();
    expect(screen.getAllByRole('checkbox')).toHaveLength(3);
    expect(screen.queryByRole('radio')).toBeNull();
    fireEvent.click(screen.getByText('Team'));
    expect(onChange).toHaveBeenLastCalledWith(['Basic', 'Team']);
    fireEvent.click(screen.getByText('Basic'));
    expect(onChange).toHaveBeenLastCalledWith(['Team']);
    expect(screen.getByRole('checkbox', {name: 'Team'})).toBeChecked();
    expect(screen.getByRole('checkbox', {name: 'Basic'})).not.toBeChecked();
  });

  it("a card's own isDisabled holds in an enabled group", () => {
    const onChange = vi.fn();
    render(
      <SelectableCardGroup label="Plan" value="Basic" onChange={onChange}>
        {PLANS.map(plan => (
          <SelectableCard
            key={plan}
            value={plan}
            label={plan}
            isDisabled={plan === 'Team'}>
            {plan}
          </SelectableCard>
        ))}
      </SelectableCardGroup>,
    );
    expect(screen.getByRole('radio', {name: 'Team'})).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(screen.getByRole('radio', {name: 'Pro'})).not.toHaveAttribute(
      'aria-disabled',
    );
    fireEvent.click(screen.getByText('Team'));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('a disabled group submits nothing with its form, and keeps its grouping', () => {
    const {container} = render(
      <form>
        <Single initial="Pro" isDisabled />
      </form>,
    );
    const form = container.querySelector('form');
    if (form == null) {
      throw new Error('no form');
    }
    expect([...new FormData(form).keys()]).toEqual([]);
    const names = new Set(
      screen.getAllByRole('radio').map(r => r.getAttribute('name')),
    );
    expect(names.size).toBe(1);
  });

  it("an enabled group submits the chosen card's value under htmlName", () => {
    const {container} = render(
      <form>
        <SelectableCardGroup
          label="Plan"
          htmlName="plan"
          value="Pro"
          onChange={() => {}}>
          {PLANS.map(plan => (
            <SelectableCard key={plan} value={plan} label={plan}>
              {plan}
            </SelectableCard>
          ))}
        </SelectableCardGroup>
      </form>,
    );
    const form = container.querySelector('form');
    if (form == null) {
      throw new Error('no form');
    }
    expect([...new FormData(form).entries()]).toEqual([['plan', 'Pro']]);
  });

  it('a chosen card disabled on its own submits nothing, and the group keeps one form owner', () => {
    const {container} = render(
      <form>
        <SelectableCardGroup
          label="Plan"
          htmlName="plan"
          value="Team"
          onChange={() => {}}>
          {PLANS.map(plan => (
            <SelectableCard
              key={plan}
              value={plan}
              label={plan}
              isDisabled={plan === 'Team'}>
              {plan}
            </SelectableCard>
          ))}
        </SelectableCardGroup>
      </form>,
    );
    const form = container.querySelector('form');
    if (form == null) {
      throw new Error('no form');
    }
    expect([...new FormData(form).entries()]).toEqual([]);
    const owners = new Set(
      screen.getAllByRole('radio').map(r => r.getAttribute('form')),
    );
    expect([...owners]).toEqual(['']);
  });

  it("keeps the caller's aria-labelledby beside its own", () => {
    render(
      <>
        <span id="extra-label">Billing</span>
        <SelectableCardGroup
          label="Plan"
          aria-labelledby="extra-label"
          value={null}
          onChange={() => {}}>
          <SelectableCard value="Basic" label="Basic">
            Basic
          </SelectableCard>
        </SelectableCardGroup>
      </>,
    );
    expect(
      screen.getByRole('radiogroup', {name: 'Plan Billing'}),
    ).toBeInTheDocument();
  });

  it('styles the Field box through container props, not the group', () => {
    render(
      <SelectableCardGroup
        label="Plan"
        value={null}
        onChange={() => {}}
        containerClassName="field-box"
        containerStyle={{marginTop: 7}}>
        <SelectableCard value="Basic" label="Basic">
          Basic
        </SelectableCard>
      </SelectableCardGroup>,
    );
    const group = screen.getByRole('radiogroup', {name: 'Plan'});
    expect(group).not.toHaveClass('field-box');
    const box = group.closest('.field-box');
    expect(box).not.toBeNull();
    expect((box as HTMLElement).style.marginTop).toBe('7px');
  });
});

function Clearable({
  initial = null,
  onChange,
}: {
  initial?: string | null;
  onChange?: (value: string | null) => void;
}) {
  const [value, setValue] = useState<string | null>(initial);
  return (
    <SelectableCardGroup
      label="Plan"
      type="singleClearable"
      value={value}
      onChange={v => {
        setValue(v);
        onChange?.(v);
      }}>
      {PLANS.map(plan => (
        <SelectableCard key={plan} value={plan} label={plan}>
          {plan}
        </SelectableCard>
      ))}
    </SelectableCardGroup>
  );
}

describe('SelectableCardGroup type="singleClearable" (spec:AST-144 FR1–FR4)', () => {
  it('is a radiogroup of radios, and reflects its type', () => {
    render(<Clearable initial="Pro" />);
    const group = screen.getByRole('radiogroup', {name: 'Plan'});
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(group.closest('[data-type]')?.getAttribute('data-type')).toBe(
      'singleClearable',
    );
  });

  it("a click on the chosen card's surface clears it once", () => {
    const onChange = vi.fn();
    render(<Clearable initial="Pro" onChange={onChange} />);
    fireEvent.click(screen.getByText('Pro'));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(screen.getByRole('radio', {name: 'Pro'})).not.toBeChecked();
  });

  it("a click on the chosen card's radio clears it once", () => {
    const onChange = vi.fn();
    render(<Clearable initial="Pro" onChange={onChange} />);
    fireEvent.click(screen.getByRole('radio', {name: 'Pro'}));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('Space on the chosen radio clears it once; Enter never clears', () => {
    const onChange = vi.fn();
    render(<Clearable initial="Pro" onChange={onChange} />);
    const pro = screen.getByRole('radio', {name: 'Pro'});
    fireEvent.keyDown(pro, {key: 'Enter'});
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.keyDown(pro, {key: ' '});
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('choosing another card still reports its value, and a cleared group picks again', () => {
    const onChange = vi.fn();
    render(<Clearable initial="Pro" onChange={onChange} />);
    fireEvent.click(screen.getByText('Team'));
    expect(onChange).toHaveBeenLastCalledWith('Team');
    fireEvent.click(screen.getByText('Team'));
    expect(onChange).toHaveBeenLastCalledWith(null);
    fireEvent.click(screen.getByText('Basic'));
    expect(onChange).toHaveBeenLastCalledWith('Basic');
  });

  it("a caller's onClick on the chosen card's radio runs before the clear, also for Space", () => {
    const calls: string[] = [];
    function Logged() {
      const [value, setValue] = useState<string | null>('Pro');
      return (
        <SelectableCardGroup
          label="Plan"
          type="singleClearable"
          value={value}
          onChange={v => {
            calls.push(`change:${v}`);
            setValue(v);
          }}>
          {PLANS.map(plan => (
            <SelectableCard
              key={plan}
              value={plan}
              label={plan}
              onClick={() => calls.push(`click:${plan}`)}>
              {plan}
            </SelectableCard>
          ))}
        </SelectableCardGroup>
      );
    }
    render(<Logged />);
    fireEvent.click(screen.getByRole('radio', {name: 'Pro'}));
    expect(calls).toEqual(['click:Pro', 'change:null']);
    calls.length = 0;
    fireEvent.click(screen.getByRole('radio', {name: 'Team'}));
    calls.length = 0;
    fireEvent.keyDown(screen.getByRole('radio', {name: 'Team'}), {key: ' '});
    expect(calls).toEqual(['click:Team', 'change:null']);
  });

  it('a clear the parent applies in a transition makes the first radio the Tab stop after it commits', async () => {
    function InTransition() {
      const [value, setValue] = useState<string | null>('Team');
      return (
        <SelectableCardGroup
          label="Plan"
          type="singleClearable"
          value={value}
          onChange={v => startTransition(() => setValue(v))}>
          {PLANS.map(plan => (
            <SelectableCard key={plan} value={plan} label={plan}>
              {plan}
            </SelectableCard>
          ))}
        </SelectableCardGroup>
      );
    }
    render(<InTransition />);
    await act(async () => {
      fireEvent.click(screen.getByRole('radio', {name: 'Team'}));
    });
    const [basic, pro, team] = PLANS.map(plan =>
      screen.getByRole('radio', {name: plan}),
    );
    expect(team).not.toBeChecked();
    expect(basic.getAttribute('tabindex')).toBeNull();
    expect(pro.tabIndex).toBe(-1);
    expect(team.tabIndex).toBe(-1);
  });

  it('when the parent keeps its value after a clear, the chosen radio stays the Tab stop', async () => {
    render(
      <SelectableCardGroup
        label="Plan"
        type="singleClearable"
        value="Pro"
        onChange={() => {}}>
        {PLANS.map(plan => (
          <SelectableCard key={plan} value={plan} label={plan}>
            {plan}
          </SelectableCard>
        ))}
      </SelectableCardGroup>,
    );
    fireEvent.click(screen.getByRole('radio', {name: 'Pro'}));
    await Promise.resolve();
    expect(screen.getByRole('radio', {name: 'Pro'})).toBeChecked();
    expect(screen.getByRole('radio', {name: 'Pro'}).tabIndex).toBe(0);
    expect(
      screen.getByRole('radio', {name: 'Basic'}).getAttribute('tabindex'),
    ).toBeNull();
  });

  it('a type="single" group never reports null for its chosen card', () => {
    const onChange = vi.fn();
    render(<Single initial="Pro" onChange={onChange} />);
    fireEvent.click(screen.getByRole('radio', {name: 'Pro'}));
    fireEvent.keyDown(screen.getByRole('radio', {name: 'Pro'}), {key: ' '});
    expect(onChange).not.toHaveBeenCalled();
  });
});
