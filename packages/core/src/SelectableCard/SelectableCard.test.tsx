// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file SelectableCard.test.tsx
 * @input Uses vitest, Testing Library, and SelectableCard
 * @output Component-specific callback, keyboard extension, and styling tests;
 *   shared checkbox semantics live under CheckboxInput/__tests__.
 * @position Local behavior coverage that remains after AST-021 migration.
 */

import {Profiler, useState, type ReactNode} from 'react';
import {describe, it, expect, vi} from 'vitest';
import {render, screen, fireEvent, waitFor, act} from '@testing-library/react';
import {
  SelectableCard,
  type SelectableCardIndicatorDetails,
  type SelectableCardIndicatorProps,
} from './SelectableCard';
import {
  SelectableCardIndicatorState,
  type SelectableCardIndicatorStateValue,
} from './SelectableCardIndicatorState';
import {SelectableCardGroup} from '../SelectableCardGroup/SelectableCardGroup';
import {CheckboxIndicator} from '../Indicator/CheckboxIndicator';
import {RadioIndicator} from '../Indicator/RadioIndicator';
import type {IndicatorProps} from '../Indicator/types';
import {getForcedColorsRules} from '../__tests__/forcedColors';
import {
  afterPaintsPress,
  hasReleaseFade,
  pressArmsShadowedByDefault,
  readsPressStrength,
} from '../__tests__/pressState';

describe('SelectableCard', () => {
  it('renders children', () => {
    render(
      <SelectableCard label="Test" isSelected={false} onChange={() => {}}>
        <span>Card content</span>
      </SelectableCard>,
    );
    expect(screen.getByText('Card content')).toBeInTheDocument();
  });

  it('calls onChange with true when card surface is clicked (unselected)', () => {
    const handleChange = vi.fn();
    render(
      <SelectableCard label="Test" isSelected={false} onChange={handleChange}>
        <span>Content</span>
      </SelectableCard>,
    );
    fireEvent.click(screen.getByText('Content'));
    expect(handleChange).toHaveBeenCalledWith(true);
  });

  it('calls onChange with false when card surface is clicked (selected)', () => {
    const handleChange = vi.fn();
    render(
      <SelectableCard label="Test" isSelected={true} onChange={handleChange}>
        <span>Content</span>
      </SelectableCard>,
    );
    fireEvent.click(screen.getByText('Content'));
    expect(handleChange).toHaveBeenCalledWith(false);
  });

  it('calls onChange when checkbox itself is clicked', () => {
    const handleChange = vi.fn();
    render(
      <SelectableCard label="Test" isSelected={false} onChange={handleChange}>
        Content
      </SelectableCard>,
    );
    const checkbox = screen.getByRole('checkbox', {name: 'Test'});
    fireEvent.click(checkbox);
    expect(handleChange).toHaveBeenCalledWith(true);
  });

  it('does not call onChange when disabled card is clicked', () => {
    const handleChange = vi.fn();
    render(
      <SelectableCard
        label="Disabled"
        isSelected={false}
        onChange={handleChange}
        isDisabled>
        <span>Content</span>
      </SelectableCard>,
    );
    fireEvent.click(screen.getByText('Content'));
    expect(handleChange).not.toHaveBeenCalled();
  });

  it('calls onChange with true when Enter is pressed on the checkbox (unselected)', () => {
    const handleChange = vi.fn();
    render(
      <SelectableCard label="Test" isSelected={false} onChange={handleChange}>
        Content
      </SelectableCard>,
    );
    const checkbox = screen.getByRole('checkbox', {name: 'Test'});
    fireEvent.keyDown(checkbox, {key: 'Enter'});
    expect(handleChange).toHaveBeenCalledWith(true);
  });

  it('calls onChange with false when Enter is pressed on the checkbox (selected)', () => {
    const handleChange = vi.fn();
    render(
      <SelectableCard label="Test" isSelected={true} onChange={handleChange}>
        Content
      </SelectableCard>,
    );
    const checkbox = screen.getByRole('checkbox', {name: 'Test'});
    fireEvent.keyDown(checkbox, {key: 'Enter'});
    expect(handleChange).toHaveBeenCalledWith(false);
  });

  it('toggles once for a held Enter, whose auto-repeat changes nothing', () => {
    function Host({onChange}: {onChange: (selected: boolean) => void}) {
      const [isSelected, setIsSelected] = useState(false);
      return (
        <SelectableCard
          label="Test"
          isSelected={isSelected}
          onChange={next => {
            setIsSelected(next);
            onChange(next);
          }}>
          Content
        </SelectableCard>
      );
    }
    const handleChange = vi.fn();
    render(<Host onChange={handleChange} />);
    const checkbox = screen.getByRole('checkbox', {name: 'Test'});
    fireEvent.keyDown(checkbox, {key: 'Enter'});
    const repeat = fireEvent.keyDown(checkbox, {key: 'Enter', repeat: true});
    fireEvent.keyDown(checkbox, {key: 'Enter', repeat: true});
    expect(handleChange).toHaveBeenCalledTimes(1);
    expect(checkbox).toBeChecked();
    // The repeat is still taken, so no enclosing form submits.
    expect(repeat).toBe(false);
  });

  it('does not toggle on Enter when disabled', () => {
    const handleChange = vi.fn();
    render(
      <SelectableCard
        label="Disabled"
        isSelected={false}
        onChange={handleChange}
        isDisabled>
        Content
      </SelectableCard>,
    );
    const checkbox = screen.getByRole('checkbox', {name: 'Disabled'});
    fireEvent.keyDown(checkbox, {key: 'Enter'});
    expect(handleChange).not.toHaveBeenCalled();
  });

  it('does not toggle on Space when disabled', () => {
    const handleChange = vi.fn();
    render(
      <SelectableCard
        label="Disabled"
        isSelected={false}
        onChange={handleChange}
        isDisabled>
        Content
      </SelectableCard>,
    );
    const checkbox = screen.getByRole('checkbox', {name: 'Disabled'});
    fireEvent.keyDown(checkbox, {key: ' '});
    expect(handleChange).not.toHaveBeenCalled();
  });

  it('toggles exactly once on Space (native), not doubled by the Enter handler', () => {
    const handleChange = vi.fn();
    render(
      <SelectableCard label="Test" isSelected={false} onChange={handleChange}>
        Content
      </SelectableCard>,
    );
    const checkbox = screen.getByRole('checkbox', {name: 'Test'});
    // Space activates the native checkbox, firing a single change event.
    fireEvent.click(checkbox);
    fireEvent.keyDown(checkbox, {key: ' '});
    expect(handleChange).toHaveBeenCalledTimes(1);
    expect(handleChange).toHaveBeenCalledWith(true);
  });

  describe('elevation', () => {
    const noop = () => {};

    it('forwards a distinct elevation class to the card for each level', () => {
      const classFor = (elevation: 'none' | 'low' | 'med' | 'high') => {
        const {container} = render(
          <SelectableCard
            label="Card"
            isSelected={false}
            onChange={noop}
            elevation={elevation}>
            Content
          </SelectableCard>,
        );
        return container.firstElementChild!.className;
      };
      const classes = new Set([
        classFor('none'),
        classFor('low'),
        classFor('med'),
        classFor('high'),
      ]);
      expect(classes.size).toBe(4);
    });

    it('still varies elevation while selected (ring composes with elevation)', () => {
      const selectedClassFor = (elevation: 'none' | 'med') => {
        const {container} = render(
          <SelectableCard
            label="Card"
            isSelected
            onChange={noop}
            elevation={elevation}>
            Content
          </SelectableCard>,
        );
        return container.firstElementChild!.className;
      };
      // A selected card at 'med' must differ from a selected card at 'none' —
      // proving the selection ring does not clobber the elevation shadow.
      expect(selectedClassFor('med')).not.toBe(selectedClassFor('none'));
    });
  });
});

describe('SelectableCard pressed state (touch)', () => {
  it('fades the touch press out on the card, whose overlay layer reads its strength', () => {
    const {container} = render(
      <SelectableCard label="Test" isSelected={false} onChange={() => {}}>
        Content
      </SelectableCard>,
    );
    const card = container.querySelector('[data-astryx-pressable]');
    if (card == null) {
      throw new Error('the card carries no pressable marker');
    }
    expect(hasReleaseFade(card)).toBe(true);
    expect(readsPressStrength(card, '[data-astryx-press="on"]')).toBe(true);
    expect(readsPressStrength(card)).toBe(true);
    expect(afterPaintsPress(card, '[data-astryx-press="on"]')).toBe(true);
    expect(afterPaintsPress(card)).toBe(true);
    // In a layered stylesheet a press arm on a custom property the card also
    // declares without it never applies.
    expect(pressArmsShadowedByDefault(card)).toEqual([]);
  });
});

describe('SelectableCard target, handler order and passthrough (FR1, FR2, FR5, FR6)', () => {
  function card(container: HTMLElement) {
    const root = container.querySelector('.astryx-selectable-card');
    if (!(root instanceof HTMLElement)) {
      throw new Error('no selectable-card target');
    }
    return root;
  }

  it('reflects variant, selection and disabled on the selectable-card target', () => {
    const {container, rerender} = render(
      <SelectableCard
        label="Test"
        isSelected={false}
        onChange={() => {}}
        variant="blue">
        Content
      </SelectableCard>,
    );
    expect(card(container)).toHaveAttribute('data-variant', 'blue');
    expect(card(container)).toHaveAttribute('data-selected', 'false');
    expect(card(container)).not.toHaveAttribute('data-disabled');
    rerender(
      <SelectableCard
        label="Test"
        isSelected
        onChange={() => {}}
        variant="blue"
        isDisabled>
        Content
      </SelectableCard>,
    );
    expect(card(container)).toHaveAttribute('data-selected', 'true');
    expect(card(container)).toHaveAttribute('data-disabled', 'disabled');
  });

  it('toggles once for a surface click and then runs the caller onClick', () => {
    const calls: string[] = [];
    render(
      <SelectableCard
        label="Test"
        isSelected={false}
        onChange={value => calls.push(`change:${value}`)}
        onClick={() => calls.push('click')}>
        <span>Content</span>
      </SelectableCard>,
    );
    fireEvent.click(screen.getByText('Content'));
    expect(calls).toEqual(['change:true', 'click']);
  });

  it('runs the caller onClick before the toggle for a click on the checkbox, and not for Enter', () => {
    const calls: string[] = [];
    render(
      <SelectableCard
        label="Test"
        isSelected={false}
        onChange={value => calls.push(`change:${value}`)}
        onClick={() => calls.push('click')}>
        Content
      </SelectableCard>,
    );
    const checkbox = screen.getByRole('checkbox', {name: 'Test'});
    fireEvent.click(checkbox);
    expect(calls).toEqual(['click', 'change:true']);
    calls.length = 0;
    fireEvent.keyDown(checkbox, {key: 'Enter'});
    expect(calls).toEqual(['change:true']);
  });

  it('does not toggle for a click on a nested button, but still runs the caller onClick', () => {
    const onChange = vi.fn();
    const onClick = vi.fn();
    const onNested = vi.fn();
    render(
      <SelectableCard
        label="Test"
        isSelected={false}
        onChange={onChange}
        onClick={onClick}>
        <button type="button" onClick={onNested}>
          Details
        </button>
      </SelectableCard>,
    );
    fireEvent.click(screen.getByRole('button', {name: 'Details'}));
    expect(onNested).toHaveBeenCalledOnce();
    expect(onChange).not.toHaveBeenCalled();
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('runs no caller onClick or onMouseUp while disabled', () => {
    const onClick = vi.fn();
    const onMouseUp = vi.fn();
    render(
      <SelectableCard
        label="Test"
        isSelected={false}
        onChange={() => {}}
        onClick={onClick}
        onMouseUp={onMouseUp}
        isDisabled>
        <span>Content</span>
      </SelectableCard>,
    );
    fireEvent.mouseUp(screen.getByText('Content'));
    fireEvent.click(screen.getByText('Content'));
    expect(onClick).not.toHaveBeenCalled();
    expect(onMouseUp).not.toHaveBeenCalled();
  });

  it('connects ref and data props to the card root, which adds no role or tab stop', () => {
    const ref = {current: null as HTMLDivElement | null};
    const {container} = render(
      <SelectableCard
        ref={ref}
        label="Test"
        isSelected={false}
        onChange={() => {}}
        data-testid="plan"
        className="caller"
        style={{marginInlineStart: '4px'}}>
        Content
      </SelectableCard>,
    );
    const root = card(container);
    expect(ref.current).toBe(root);
    expect(screen.getByTestId('plan')).toBe(root);
    expect(root).toHaveClass('caller');
    expect(root.style.marginInlineStart).toBe('4px');
    expect(root).not.toHaveAttribute('role');
    expect(root).not.toHaveAttribute('tabindex');
  });
});

// jsdom cannot emulate forced-colors rendering, so this asserts that the
// compiled output holds the forced-colors ring; the browser spec
// SelectableCardForcedColors.a11y.chromium.spec.ts checks the paint.
describe('SelectableCard forced colors (FR3)', () => {
  it('compiles a Highlight ring on the selected card for forced colors', () => {
    render(
      <SelectableCard label="React" isSelected={true} onChange={() => {}}>
        React
      </SelectableCard>,
    );
    const css = getForcedColorsRules();
    expect(css).toMatch(/::after\s*\{[^}]*border-color: highlight/);
    expect(css).toMatch(/::after\s*\{[^}]*border-width: 2px/);
  });
});

describe("SelectableCard — a form control's label inside the card", () => {
  it('toggles the control and does not change the selection', () => {
    const onChange = vi.fn();
    render(
      <SelectableCard label="Plan" isSelected={false} onChange={onChange}>
        <label>
          <input type="checkbox" /> Auto-renew
        </label>
      </SelectableCard>,
    );
    fireEvent.click(screen.getByText('Auto-renew'));
    expect(screen.getByRole('checkbox', {name: 'Auto-renew'})).toBeChecked();
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('nested content (FR9)', () => {
  function Controls({name}: {name: string}) {
    return (
      <>
        <button type="button">{`${name} details`}</button>
        <a href="#terms">{`${name} terms`}</a>
        <input aria-label={`${name} note`} />
        <input type="checkbox" aria-label={`${name} gift`} />
        <div
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-label={`${name} message`}>
          Message
        </div>
      </>
    );
  }

  function Cards({
    onStandalone,
    onGroup,
  }: {
    onStandalone: (isSelected: boolean) => void;
    onGroup: (value: string | null) => void;
  }) {
    return (
      <>
        <SelectableCard
          label="Standalone"
          isSelected={false}
          onChange={onStandalone}>
          <Controls name="Standalone" />
        </SelectableCard>
        <SelectableCardGroup label="Plan" value="basic" onChange={onGroup}>
          <SelectableCard value="basic" label="Basic">
            <Controls name="Basic" />
          </SelectableCard>
          <SelectableCard value="pro" label="Pro">
            <Controls name="Pro" />
          </SelectableCard>
        </SelectableCardGroup>
      </>
    );
  }

  it('a click, Space, Enter or an arrow key in a nested control changes no selection, standalone or in a group', () => {
    const onStandalone = vi.fn();
    const onGroup = vi.fn();
    render(<Cards onStandalone={onStandalone} onGroup={onGroup} />);
    for (const card of ['Standalone', 'Pro']) {
      const controls = [
        screen.getByRole('button', {name: `${card} details`}),
        screen.getByRole('link', {name: `${card} terms`}),
        screen.getByRole('textbox', {name: `${card} note`}),
        screen.getByRole('checkbox', {name: `${card} gift`}),
        screen.getByRole('textbox', {name: `${card} message`}),
      ];
      for (const control of controls) {
        control.focus();
        fireEvent.click(control);
        for (const key of [' ', 'Enter', 'ArrowRight', 'ArrowDown']) {
          fireEvent.keyDown(control, {key});
          fireEvent.keyUp(control, {key});
        }
      }
    }
    expect(onStandalone).not.toHaveBeenCalled();
    expect(onGroup).not.toHaveBeenCalled();
    expect(screen.getByRole('radio', {name: 'Basic'})).toBeChecked();
  });

  it("the card's own input still selects", () => {
    const onStandalone = vi.fn();
    const onGroup = vi.fn();
    render(<Cards onStandalone={onStandalone} onGroup={onGroup} />);
    fireEvent.click(screen.getByRole('checkbox', {name: 'Standalone'}));
    fireEvent.click(screen.getByRole('radio', {name: 'Pro'}));
    expect(onStandalone).toHaveBeenCalledWith(true);
    expect(onGroup).toHaveBeenCalledWith('pro');
  });
});

/** Draws an indicator from the card's props and its opt-in state. */
function withState(
  draw: (
    props: SelectableCardIndicatorProps &
      SelectableCardIndicatorDetails &
      SelectableCardIndicatorStateValue,
  ) => ReactNode,
) {
  return (
    props: SelectableCardIndicatorProps,
    details: SelectableCardIndicatorDetails,
  ) => (
    <SelectableCardIndicatorState>
      {(state): ReactNode => draw({...props, ...details, ...state})}
    </SelectableCardIndicatorState>
  );
}

/** The opt-in state attaches after the commit. */
async function settle() {
  await act(async () => {});
}

describe('the Indicator part (FR10)', () => {
  const indicatorOf = (input: HTMLElement) =>
    input
      .closest('.astryx-selectable-card')
      ?.querySelector('[aria-hidden="true"]') ?? null;

  it("Core's radio and checkbox indicators take renderIndicator's props by spread, with no mapping and nothing extra on their element", () => {
    // The props are the selection indicator props, in both families.
    const asProps = (props: SelectableCardIndicatorProps) => {
      const radio: IndicatorProps<'singleSelection'> = props;
      const checkbox: IndicatorProps<'multiSelection'> = props;
      return [radio, checkbox];
    };
    expect(asProps({state: 'checked', isDisabled: false})).toHaveLength(2);
    render(
      <>
        <SelectableCardGroup label="Plan" value="a" onChange={() => {}}>
          <SelectableCard
            value="a"
            label="A"
            renderIndicator={props => <RadioIndicator {...props} />}>
            A
          </SelectableCard>
        </SelectableCardGroup>
        <SelectableCardGroup
          label="Add-ons"
          type="multiple"
          value={[]}
          onChange={() => {}}
          isDisabled>
          <SelectableCard
            value="b"
            label="B"
            renderIndicator={props => <CheckboxIndicator {...props} />}>
            B
          </SelectableCard>
        </SelectableCardGroup>
      </>,
    );
    const radio = indicatorOf(
      screen.getByRole('radio', {name: 'A'}),
    )?.querySelector('.astryx-radio-indicator');
    const checkbox = indicatorOf(
      screen.getByRole('checkbox', {name: 'B'}),
    )?.querySelector('.astryx-checkbox-indicator');
    expect(radio).toHaveAttribute('data-checked', 'checked');
    expect(checkbox).toHaveAttribute('data-disabled', 'disabled');
    expect(checkbox).not.toHaveAttribute('data-checked');
    for (const part of [radio, checkbox]) {
      expect(part).not.toHaveAttribute('inputtype');
      expect(part).not.toHaveAttribute('defaultindicator');
    }
  });

  it('draws the theme checkbox for a standalone card and the radio in a single-choice group, hidden from assistive technology', () => {
    render(
      <>
        <SelectableCard label="Alone" isSelected onChange={() => {}}>
          Alone
        </SelectableCard>
        <SelectableCardGroup label="Plan" value="a" onChange={() => {}}>
          <SelectableCard value="a" label="A">
            A
          </SelectableCard>
        </SelectableCardGroup>
      </>,
    );
    const alone = indicatorOf(screen.getByRole('checkbox', {name: 'Alone'}));
    const member = indicatorOf(screen.getByRole('radio', {name: 'A'}));
    expect(alone?.querySelector('.astryx-checkbox-indicator')).toBeInstanceOf(
      HTMLElement,
    );
    expect(member?.querySelector('.astryx-radio-indicator')).toBeInstanceOf(
      HTMLElement,
    );
    expect(screen.getAllByRole('checkbox')).toHaveLength(1);
    expect(screen.getAllByRole('radio')).toHaveLength(1);
  });

  it('renderIndicator={() => null} draws no indicator and keeps the content where it was', () => {
    render(
      <SelectableCard
        label="Plain"
        isSelected={false}
        onChange={() => {}}
        renderIndicator={() => null}>
        <span>Plain content</span>
      </SelectableCard>,
    );
    const card = screen
      .getByRole('checkbox', {name: 'Plain'})
      .closest('.astryx-selectable-card');
    expect(card?.querySelector('[aria-hidden="true"]')).toBeNull();
    expect(screen.getByText('Plain content').parentElement).toBe(card);
  });

  it('a group without renderIndicator mounts in one commit and commits once per update', () => {
    let commits = 0;
    function Plans() {
      const [value, setValue] = useState<string | null>(null);
      return (
        <Profiler id="plans" onRender={() => (commits += 1)}>
          <SelectableCardGroup
            label="Plan"
            type="single"
            value={value}
            onChange={setValue}>
            {['a', 'b', 'c'].map(key => (
              <SelectableCard key={key} value={key} label={key}>
                {key}
              </SelectableCard>
            ))}
          </SelectableCardGroup>
        </Profiler>
      );
    }
    render(<Plans />);
    expect(commits).toBe(1);
    commits = 0;
    fireEvent.click(screen.getByRole('radio', {name: 'b'}));
    expect(commits).toBe(1);
  });

  it('updates each index when cards the parent keeps move without re-rendering', async () => {
    const cards = Object.fromEntries(
      ['a', 'b', 'c'].map(key => [
        key,
        <SelectableCard
          key={key}
          value={key}
          label={key}
          renderIndicator={withState(({index}) => (
            <span data-testid={`kept-${key}`}>{index}</span>
          ))}>
          {key}
        </SelectableCard>,
      ]),
    );
    // A stable onChange keeps the group's context the same, so the kept
    // cards do not re-render when they move.
    const onChange = () => {};
    function Kept({order}: {order: string[]}) {
      return (
        <SelectableCardGroup
          label="Plan"
          type="single"
          value={null}
          onChange={onChange}>
          {order.map(key => cards[key])}
        </SelectableCardGroup>
      );
    }
    const {rerender} = render(<Kept order={['a', 'b', 'c']} />);
    await settle();
    expect(screen.getByTestId('kept-c')).toHaveTextContent('2');
    rerender(<Kept order={['c', 'a', 'b']} />);
    await waitFor(() =>
      expect(screen.getByTestId('kept-c')).toHaveTextContent('0'),
    );
    expect(screen.getByTestId('kept-a')).toHaveTextContent('1');
    expect(screen.getByTestId('kept-b')).toHaveTextContent('2');
  });

  it('updates each index when kept cards move under an inline group ref', async () => {
    const cards = Object.fromEntries(
      ['a', 'b', 'c'].map(key => [
        key,
        <SelectableCard
          key={key}
          value={key}
          label={key}
          renderIndicator={withState(({index}) => (
            <span data-testid={`inline-${key}`}>{index}</span>
          ))}>
          {key}
        </SelectableCard>,
      ]),
    );
    // A stable onChange keeps the group's context the same, so the kept
    // cards do not re-render when they move.
    const onChange = () => {};
    function Kept({order}: {order: string[]}) {
      return (
        <SelectableCardGroup
          label="Plan"
          type="single"
          value={null}
          onChange={onChange}
          ref={element => {
            void element;
          }}>
          {order.map(key => cards[key])}
        </SelectableCardGroup>
      );
    }
    const {rerender} = render(<Kept order={['a', 'b', 'c']} />);
    await settle();
    expect(screen.getByTestId('inline-c')).toHaveTextContent('2');
    rerender(<Kept order={['c', 'a', 'b']} />);
    await waitFor(() =>
      expect(screen.getByTestId('inline-c')).toHaveTextContent('0'),
    );
    expect(screen.getByTestId('inline-a')).toHaveTextContent('1');
    expect(screen.getByTestId('inline-b')).toHaveTextContent('2');
  });

  it('another pointer leaving keeps a mouse hover; the state starts over when renderIndicator comes back, and reads focus the input already has', async () => {
    const draw = withState(({isHovered, isFocused}) => (
      <span data-testid="state">
        {isHovered ? 'hovered' : 'rest'} {isFocused ? 'focused' : 'blurred'}
      </span>
    ));
    function Toggle({hasIndicator}: {hasIndicator: boolean}) {
      return (
        <SelectableCard
          label="Toggle"
          isSelected={false}
          onChange={() => {}}
          renderIndicator={hasIndicator ? draw : undefined}>
          Toggle
        </SelectableCard>
      );
    }
    const {rerender} = render(<Toggle hasIndicator />);
    await settle();
    const input = screen.getByRole('checkbox', {name: 'Toggle'});
    const card = input.closest('.astryx-selectable-card');
    fireEvent.pointerEnter(card!, {pointerType: 'mouse', pointerId: 1});
    fireEvent.pointerLeave(card!, {pointerType: 'touch', pointerId: 2});
    fireEvent.pointerLeave(card!, {pointerType: 'pen', pointerId: 3});
    fireEvent.pointerLeave(card!, {pointerType: '', pointerId: 4});
    expect(screen.getByTestId('state')).toHaveTextContent('hovered blurred');
    act(() => input.focus());
    expect(screen.getByTestId('state')).toHaveTextContent('hovered focused');
    rerender(<Toggle hasIndicator={false} />);
    rerender(<Toggle hasIndicator />);
    await settle();
    // Hover is unknown until the pointer next enters; focus is read.
    expect(screen.getByTestId('state')).toHaveTextContent('rest focused');
    act(() => input.blur());
    expect(screen.getByTestId('state')).toHaveTextContent('rest blurred');
  });

  it('a hover on a card with renderIndicator commits once, and an unknown pointer sets no hover', async () => {
    let commits = 0;
    render(
      <Profiler id="hover" onRender={() => (commits += 1)}>
        <SelectableCardGroup
          label="Plan"
          type="single"
          value={null}
          onChange={() => {}}>
          {['a', 'b'].map(key => (
            <SelectableCard
              key={key}
              value={key}
              label={key}
              renderIndicator={withState(({isHovered}) => (
                <span data-testid={`hover-${key}`}>
                  {isHovered ? 'on' : 'off'}
                </span>
              ))}>
              {key}
            </SelectableCard>
          ))}
        </SelectableCardGroup>
      </Profiler>,
    );
    await settle();
    const card = screen
      .getByRole('radio', {name: 'a'})
      .closest('.astryx-selectable-card');
    fireEvent.pointerEnter(card!, {pointerType: ''});
    expect(screen.getByTestId('hover-a')).toHaveTextContent('off');
    commits = 0;
    fireEvent.pointerEnter(card!, {pointerType: 'mouse'});
    expect(screen.getByTestId('hover-a')).toHaveTextContent('on');
    expect(commits).toBe(1);
  });

  it("a hover that swaps one card's indicator element re-renders no other card and commits once", async () => {
    let commits = 0;
    const draws: Record<string, number> = {a: 0, b: 0};
    render(
      <Profiler id="swap" onRender={() => (commits += 1)}>
        <SelectableCardGroup
          label="Plan"
          type="single"
          value={null}
          onChange={() => {}}>
          {['a', 'b'].map(key => (
            <SelectableCard
              key={key}
              value={key}
              label={key}
              renderIndicator={withState(({isHovered, index}) => {
                draws[key] += 1;
                return isHovered ? (
                  <span data-testid={`radio-${key}`}>radio</span>
                ) : (
                  <b data-testid={`badge-${key}`}>{(index ?? 0) + 1}</b>
                );
              })}>
              {key}
            </SelectableCard>
          ))}
        </SelectableCardGroup>
      </Profiler>,
    );
    await settle();
    const card = screen
      .getByRole('radio', {name: 'a'})
      .closest('.astryx-selectable-card');
    commits = 0;
    draws.a = 0;
    draws.b = 0;
    fireEvent.pointerEnter(card!, {pointerType: 'mouse', pointerId: 1});
    await settle();
    expect(screen.getByTestId('radio-a')).toBeInTheDocument();
    expect(screen.getByTestId('badge-b')).toHaveTextContent('2');
    expect(draws.b).toBe(0);
    expect(commits).toBe(1);
  });

  it('updates each index when the members move, and sets isHovered for a mouse or pen but not touch', async () => {
    function Reorder({order}: {order: string[]}) {
      return (
        <SelectableCardGroup
          label="Plan"
          type="single"
          value={null}
          onChange={() => {}}>
          {order.map(key => (
            <SelectableCard
              key={key}
              value={key}
              label={key}
              renderIndicator={withState(({index, isHovered}) => (
                <span data-testid={`badge-${key}`}>
                  {index}
                  {isHovered ? ' hovered' : ''}
                </span>
              ))}>
              {key}
            </SelectableCard>
          ))}
        </SelectableCardGroup>
      );
    }
    const {rerender} = render(<Reorder order={['a', 'b', 'c']} />);
    await settle();
    expect(screen.getByTestId('badge-a')).toHaveTextContent('0');
    rerender(<Reorder order={['c', 'a', 'b']} />);
    await waitFor(() =>
      expect(screen.getByTestId('badge-c')).toHaveTextContent('0'),
    );
    expect(screen.getByTestId('badge-a')).toHaveTextContent('1');
    expect(screen.getByTestId('badge-b')).toHaveTextContent('2');
    const cardB = screen
      .getByRole('radio', {name: 'b'})
      .closest('.astryx-selectable-card');
    fireEvent.pointerEnter(cardB!, {pointerType: 'touch'});
    expect(screen.getByTestId('badge-b')).toHaveTextContent('2');
    fireEvent.pointerEnter(cardB!, {pointerType: 'pen'});
    expect(screen.getByTestId('badge-b')).toHaveTextContent('2 hovered');
    fireEvent.pointerLeave(cardB!, {pointerType: 'pen'});
    expect(screen.getByTestId('badge-b')).toHaveTextContent('2');
  });

  it('passes state, input type, disabled, the default indicator and each member index in DOM order', async () => {
    const seen: Record<string, unknown> = {};
    const record =
      (label: string) =>
      (props: {
        state: string;
        inputType: string;
        isDisabled: boolean;
        index: number | undefined;
        defaultIndicator: unknown;
      }) => {
        seen[label] = {
          state: props.state,
          inputType: props.inputType,
          isDisabled: props.isDisabled,
          index: props.index,
          hasDefault: props.defaultIndicator != null,
        };
        return <span>{label} badge</span>;
      };
    render(
      <>
        <SelectableCard
          label="Alone"
          isSelected={false}
          onChange={() => {}}
          renderIndicator={withState(record('Alone'))}>
          Alone
        </SelectableCard>
        <SelectableCardGroup
          label="Plan"
          type="multiple"
          value={['b']}
          onChange={() => {}}>
          <SelectableCard
            value="a"
            label="A"
            renderIndicator={withState(record('A'))}>
            A
          </SelectableCard>
          <div>
            <SelectableCard
              label="Not a member"
              isSelected={false}
              onChange={() => {}}>
              x
            </SelectableCard>
            <SelectableCard
              value="b"
              label="B"
              isDisabled
              renderIndicator={withState(record('B'))}>
              B
            </SelectableCard>
          </div>
        </SelectableCardGroup>
      </>,
    );
    await settle();
    expect(seen.Alone).toEqual({
      state: 'unchecked',
      inputType: 'checkbox',
      isDisabled: false,
      index: undefined,
      hasDefault: true,
    });
    expect(seen.A).toEqual({
      state: 'unchecked',
      inputType: 'checkbox',
      isDisabled: false,
      index: 0,
      hasDefault: true,
    });
    expect(seen.B).toEqual({
      state: 'checked',
      inputType: 'checkbox',
      isDisabled: true,
      index: 1,
      hasDefault: true,
    });
    expect(
      screen.getByText('A badge').closest('[aria-hidden="true"]'),
    ).not.toBeNull();
  });

  it('reports hover from a mouse and focus on the card input, and a press on the indicator selects the card', async () => {
    const calls: [boolean, boolean][] = [];
    const onChange = vi.fn();
    render(
      <SelectableCard
        label="Pro"
        isSelected={false}
        onChange={onChange}
        renderIndicator={withState(
          ({isHovered, isFocused, defaultIndicator}) => {
            calls.push([isHovered, isFocused]);
            return defaultIndicator;
          },
        )}>
        Pro
      </SelectableCard>,
    );
    await settle();
    const input = screen.getByRole('checkbox', {name: 'Pro'});
    const card = input.closest('.astryx-selectable-card') as HTMLElement;
    fireEvent.pointerEnter(card, {pointerType: 'touch'});
    expect(calls.at(-1)).toEqual([false, false]);
    fireEvent.pointerEnter(card, {pointerType: 'mouse'});
    expect(calls.at(-1)).toEqual([true, false]);
    fireEvent.pointerLeave(card, {pointerType: 'mouse'});
    expect(calls.at(-1)).toEqual([false, false]);
    fireEvent.focus(input);
    expect(calls.at(-1)).toEqual([false, true]);
    fireEvent.blur(input);
    expect(calls.at(-1)).toEqual([false, false]);
    fireEvent.click(indicatorOf(input) as HTMLElement);
    expect(onChange).toHaveBeenCalledWith(true);
  });
});
