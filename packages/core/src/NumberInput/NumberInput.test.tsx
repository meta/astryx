// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file NumberInput.test.tsx
 * @input Uses vitest, @testing-library/react, NumberInput component
 * @output Unit tests for NumberInput component behavior
 * @position Testing; validates NumberInput.tsx implementation
 *
 * SYNC: When NumberInput.tsx changes, update tests to match new behavior
 */

import {
  describe,
  it,
  expect,
  vi,
  beforeAll,
  beforeEach,
  afterEach,
} from 'vitest';
import {act, useState} from 'react';
import {render, screen, fireEvent, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as stylex from '@stylexjs/stylex';
import {colorVars} from '../theme/tokens.stylex';
import {TestIcon} from '../__tests__/TestIcon';
import {InternationalizationProvider} from '../i18n';
import {registerIcons, resetIcons} from '../Icon';
import {InputGroup} from '../InputGroup';
import {NumberInput} from './NumberInput';
import {numberGroupingModule} from './useNumberGrouping';
import {defineTheme} from '../theme/defineTheme';
import {generateThemeCSS} from '../theme/generateThemeRules';
import {__resetLiveRegionsForTest} from '../hooks/useAnnounce';
import {getTooltip} from '../__tests__/tooltipDescription';

// jsdom cannot match `:focus-visible`: compare the ring's StyleX class hash.
const RING = stylex
  .props(
    stylex.create({
      ring: {
        boxShadow: {
          default: null,
          ':has(> [aria-disabled="true"]:focus-visible)': `inset 0px 0px 0px 2px ${colorVars['--color-accent-muted']}`,
        },
      },
    }).ring,
  )
  .className!.split(' ')
  .pop()!;

// FieldStatus announces status messages through the persistent useAnnounce
// singletons; remove them between tests so role/aria-live queries in this
// file never match a leftover region.
afterEach(() => {
  __resetLiveRegionsForTest();
  resetIcons();
});

// Mock showPopover/hidePopover since jsdom does not implement them. Used by the
// disabledMessage tooltip.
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
    return originalMatches.call(this, selector);
  };
});

// jsdom popover content is in the DOM but may not be "visible" in the
// accessibility tree. Use hidden: true to find it.
const h = {hidden: true} as const;

describe('NumberInput', () => {
  it('renders with label', () => {
    render(<NumberInput label="Quantity" value={null} onChange={() => {}} />);
    expect(screen.getByLabelText('Quantity')).toBeInTheDocument();
  });

  it('renders with placeholder', () => {
    render(
      <NumberInput
        label="Quantity"
        value={null}
        onChange={() => {}}
        placeholder="Enter number"
      />,
    );
    expect(screen.getByPlaceholderText('Enter number')).toBeInTheDocument();
  });

  it('displays the controlled value as editable text', () => {
    render(<NumberInput label="Quantity" value={456} onChange={() => {}} />);
    expect(screen.getByRole('spinbutton')).toHaveValue('456');
  });

  it('displays an empty string for a null value', () => {
    render(<NumberInput label="Quantity" value={null} onChange={() => {}} />);
    expect(screen.getByRole('spinbutton')).toHaveValue('');
  });

  it('displays an empty string for an undefined value', () => {
    render(
      <NumberInput label="Quantity" value={undefined} onChange={() => {}} />,
    );
    expect(screen.getByRole('spinbutton')).toHaveValue('');
  });

  it('forwards ref correctly', () => {
    const ref = vi.fn();
    render(
      <NumberInput
        ref={ref}
        label="Quantity"
        value={null}
        onChange={() => {}}
      />,
    );
    expect(ref).toHaveBeenCalledWith(expect.any(HTMLInputElement));
  });

  it('visually hides label when isLabelHidden is true', () => {
    render(
      <NumberInput
        label="Quantity"
        isLabelHidden
        value={null}
        onChange={() => {}}
      />,
    );
    const label = screen.getByText('Quantity');
    expect(label).toBeInTheDocument();
    expect(screen.getByLabelText('Quantity')).toBeInTheDocument();
  });

  it('shows label visually by default', () => {
    render(<NumberInput label="Amount" value={null} onChange={() => {}} />);
    const label = screen.getByText('Amount');
    expect(label).toBeVisible();
  });

  it('sets aria-required when isRequired is true', () => {
    render(
      <NumberInput
        label="Quantity"
        isRequired
        value={null}
        onChange={() => {}}
      />,
    );
    expect(screen.getByRole('spinbutton')).toHaveAttribute(
      'aria-required',
      'true',
    );
  });

  it('does not set aria-required when isRequired is false', () => {
    render(<NumberInput label="Quantity" value={null} onChange={() => {}} />);
    expect(screen.getByRole('spinbutton')).not.toHaveAttribute('aria-required');
  });

  it('exposes aria-disabled, not native disabled, when isDisabled is true (spec:AST-085)', () => {
    render(
      <NumberInput
        label="Quantity"
        isDisabled
        value={null}
        onChange={() => {}}
      />,
    );
    expect(screen.getByRole('spinbutton')).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('keeps a disabled input in the tab order and rings it (spec:AST-085 FR1, FR6)', async () => {
    const user = userEvent.setup();
    render(
      <>
        <NumberInput label="First" value={1} onChange={() => {}} />
        <NumberInput label="Second" value={2} onChange={() => {}} isDisabled />
      </>,
    );
    await user.tab();
    await user.tab();
    const input = screen.getByRole('spinbutton', {name: 'Second'});
    expect(input).toHaveFocus();
    expect(input.parentElement).toHaveClass(RING);
  });

  it('runs no caller handler, steps nothing and submits no form while disabled (spec:AST-085 FR2)', async () => {
    const user = userEvent.setup();
    const handlers = {
      onChange: vi.fn(),
      onEnter: vi.fn(),
      onKeyDown: vi.fn(),
      onPaste: vi.fn(),
    };
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <NumberInput
          label="Quantity"
          value={5}
          isDisabled
          hasNumberSteppers
          {...handlers}
        />
      </form>,
    );
    await user.click(screen.getByRole('spinbutton'));
    await user.keyboard('{ArrowUp}{ArrowDown}{Enter}');
    await user.paste('9');
    await user.click(screen.getByRole('button', {name: 'Increment Quantity'}));
    for (const handler of [...Object.values(handlers), onSubmit]) {
      expect(handler).not.toHaveBeenCalled();
    }
  });

  it('commits nothing when a field disabled mid-entry loses focus (spec:AST-085 FR2)', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const field = (isDisabled: boolean) => (
      <NumberInput
        label="Quantity"
        value={5}
        onChange={onChange}
        isDisabled={isDisabled}
      />
    );
    const {rerender} = render(field(false));
    const input = screen.getByRole('spinbutton');
    await user.clear(input);
    await user.type(input, '8');
    onChange.mockClear();
    rerender(field(true));
    await user.tab();
    expect(onChange).not.toHaveBeenCalled();
    expect(input).toHaveValue('5');
  });

  it('does not fire onChange when disabled', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    render(
      <NumberInput
        label="Quantity"
        isDisabled
        value={null}
        onChange={handleChange}
      />,
    );

    const input = screen.getByRole('spinbutton');
    await user.type(input, '123');
    expect(handleChange).not.toHaveBeenCalled();
  });

  it('is not disabled by default', () => {
    render(<NumberInput label="Quantity" value={null} onChange={() => {}} />);
    expect(screen.getByRole('spinbutton')).not.toBeDisabled();
  });

  it('renders with startIcon', () => {
    render(
      <NumberInput
        label="Count"
        value={null}
        onChange={() => {}}
        startIcon={TestIcon}
      />,
    );
    expect(screen.getByRole('spinbutton')).toBeInTheDocument();
    const svg = document.querySelector('svg');
    expect(svg).toBeInTheDocument();
  });

  it('renders without icon wrapper when startIcon is not provided', () => {
    const {container} = render(
      <NumberInput label="Quantity" value={null} onChange={() => {}} />,
    );
    expect(container.querySelector('svg')).not.toBeInTheDocument();
  });

  describe('text-backed spinbutton attributes', () => {
    it('uses a text input with decimal input mode by default', () => {
      render(<NumberInput label="Price" value={5} onChange={() => {}} />);
      const input = screen.getByRole('spinbutton');
      expect(input).toHaveAttribute('type', 'text');
      expect(input).toHaveAttribute('inputmode', 'decimal');
    });

    it('uses numeric input mode for integer-only values', () => {
      render(
        <NumberInput
          label="Count"
          value={5}
          onChange={() => {}}
          isIntegerOnly
        />,
      );
      expect(screen.getByRole('spinbutton')).toHaveAttribute(
        'inputmode',
        'numeric',
      );
    });

    it('exposes the minimum through spinbutton ARIA', () => {
      render(
        <NumberInput label="Age" value={null} onChange={() => {}} min={0} />,
      );
      expect(screen.getByRole('spinbutton')).toHaveAttribute(
        'aria-valuemin',
        '0',
      );
    });

    it('exposes the maximum through spinbutton ARIA', () => {
      render(
        <NumberInput label="Age" value={null} onChange={() => {}} max={120} />,
      );
      expect(screen.getByRole('spinbutton')).toHaveAttribute(
        'aria-valuemax',
        '120',
      );
    });

    it('exposes the current value through spinbutton ARIA', () => {
      render(<NumberInput label="Age" value={42} onChange={() => {}} />);
      expect(screen.getByRole('spinbutton')).toHaveAttribute(
        'aria-valuenow',
        '42',
      );
    });
  });

  describe('formatted display values', () => {
    it('shows the formatted value at rest and exposes it to assistive technology', () => {
      render(
        <NumberInput
          label="Revenue"
          value={1234}
          onChange={() => {}}
          formatValue={number => `$${number.toLocaleString('en-US')}`}
        />,
      );
      const input = screen.getByRole('spinbutton');
      expect(input).toHaveValue('$1,234');
      expect(input).toHaveAttribute('aria-valuetext', '$1,234');
      expect(input).toHaveAttribute('aria-valuenow', '1234');
    });

    it('keeps the whole text selected when focus arrives with it selected, as Tab does', () => {
      render(
        <NumberInput
          label="Amount"
          value={1500000}
          onChange={() => {}}
          formatValue={number => number.toLocaleString('en-US')}
        />,
      );
      const input = screen.getByRole<HTMLInputElement>('spinbutton');
      expect(input).toHaveValue('1,500,000');

      // Tab into a text field selects its text before the focus event.
      input.focus();
      input.setSelectionRange(0, input.value.length);
      fireEvent.focus(input);

      // The editable text replaces the formatted text, and stays selected.
      expect(input).toHaveValue('1500000');
      expect(input.selectionStart).toBe(0);
      expect(input.selectionEnd).toBe('1500000'.length);
    });

    it('selects the editable text when Tab moves focus into the field', async () => {
      const user = userEvent.setup();
      const onFocus = vi.fn();
      render(
        <>
          <button type="button">Before</button>
          <NumberInput
            label="Amount"
            value={1500000}
            onChange={() => {}}
            onFocus={onFocus}
            formatValue={number => number.toLocaleString('en-US')}
          />
        </>,
      );
      const input = screen.getByRole<HTMLInputElement>('spinbutton');
      await user.click(screen.getByRole('button', {name: 'Before'}));
      await user.tab();
      expect(input).toHaveFocus();
      expect(input).toHaveValue('1500000');
      expect(input.selectionStart).toBe(0);
      expect(input.selectionEnd).toBe('1500000'.length);
      expect(onFocus).toHaveBeenCalledTimes(1);
      // Typing replaces the whole number.
      await user.keyboard('42');
      expect(input).toHaveValue('42');
    });

    it('does not swallow keystrokes when focus swaps no text', async () => {
      const user = userEvent.setup();
      function Controlled() {
        const [value, setValue] = useState<number | null>(1);
        return <NumberInput label="Amount" value={value} onChange={setValue} />;
      }
      render(
        <>
          <button type="button">Before</button>
          <Controlled />
        </>,
      );
      const input = screen.getByRole<HTMLInputElement>('spinbutton');
      // Tab into the field with its text selected, as a browser does. The
      // text is the same at rest and focused, so nothing is swapped.
      input.focus();
      input.setSelectionRange(0, input.value.length);
      fireEvent.focus(input);
      await user.keyboard('75');
      expect(input).toHaveValue('75');
    });

    it('leaves the caret where a click put it', () => {
      render(
        <NumberInput
          label="Amount"
          value={1500000}
          onChange={() => {}}
          formatValue={number => number.toLocaleString('en-US')}
        />,
      );
      const input = screen.getByRole<HTMLInputElement>('spinbutton');
      input.focus();
      input.setSelectionRange(3, 3);
      fireEvent.focus(input);
      expect(input.selectionStart).toBe(input.selectionEnd);
    });

    it('keeps ARIA value text on the committed value while an edit is pending', () => {
      function ControlledNumberInput() {
        const [controlledValue, setControlledValue] = useState(1234);
        return (
          <NumberInput
            label="Revenue"
            value={controlledValue}
            onChange={setControlledValue}
            formatValue={number => `$${number.toLocaleString('en-US')}`}
          />
        );
      }
      render(<ControlledNumberInput />);
      const input = screen.getByRole('spinbutton');
      fireEvent.focus(input);
      fireEvent.input(input, {target: {value: '4200'}});

      expect(input).toHaveAttribute('aria-valuenow', '1234');
      expect(input).toHaveAttribute('aria-valuetext', '$1,234');

      fireEvent.blur(input);
      expect(input).toHaveAttribute('aria-valuenow', '4200');
      expect(input).toHaveAttribute('aria-valuetext', '$4,200');
    });

    it('shows the plain number while focused and restores formatting on blur', () => {
      render(
        <NumberInput
          label="Revenue"
          value={1234}
          onChange={() => {}}
          formatValue={number => `$${number.toLocaleString('en-US')}`}
        />,
      );
      const input = screen.getByRole('spinbutton');

      fireEvent.focus(input);
      expect(input).toHaveValue('1234');

      fireEvent.blur(input);
      expect(input).toHaveValue('$1,234');
    });

    it('keeps a rejected draft unformatted at blur, with its rejection', () => {
      const onChange = vi.fn();
      render(
        <NumberInput
          label="Quantity"
          value={3}
          onChange={onChange}
          isIntegerOnly
          formatValue={number => `${number} items`}
        />,
      );
      const input = screen.getByRole('spinbutton');

      fireEvent.focus(input);
      fireEvent.change(input, {target: {value: '3.5'}});
      expect(input).toHaveValue('3.5');
      expect(input).not.toHaveAttribute('aria-invalid');

      fireEvent.blur(input);
      expect(input).toHaveValue('3.5');
      expect(input).toHaveAttribute('aria-invalid', 'true');
      expect(onChange).not.toHaveBeenCalled();
    });

    it('does not call the formatter for an empty value', () => {
      const formatValue = vi.fn((number: number) => String(number));
      render(
        <NumberInput
          label="Quantity"
          value={null}
          onChange={() => {}}
          formatValue={formatValue}
        />,
      );
      expect(screen.getByRole('spinbutton')).toHaveValue('');
      expect(formatValue).not.toHaveBeenCalled();
    });
  });

  it('groups the focused value once the grouping code loads', async () => {
    render(
      <InternationalizationProvider locale="en-US">
        <NumberInput
          label="Amount"
          value={1500000}
          onChange={() => {}}
          isGroupedWhileEditing
        />
      </InternationalizationProvider>,
    );
    const input = screen.getByRole('spinbutton');
    fireEvent.focus(input);
    await waitFor(() => expect(input).toHaveValue('1,500,000'));
  });

  describe('isGroupedWhileEditing', () => {
    // The grouping code loads after the first render that sets the prop.
    // Load it first, so each test starts with it in place.
    beforeAll(async () => {
      await numberGroupingModule.load();
    });

    function ignoreChange(_value: number) {}

    function GroupedField({
      locale,
      value = 1500000,
      isGroupedWhileEditing = true,
      onChange = ignoreChange,
      formatValue,
    }: {
      locale: string;
      value?: number | null;
      isGroupedWhileEditing?: boolean;
      onChange?: (value: number) => void;
      formatValue?: (value: number) => string;
    }) {
      return (
        <InternationalizationProvider locale={locale}>
          <NumberInput
            label="Amount"
            value={value}
            onChange={onChange}
            isGroupedWhileEditing={isGroupedWhileEditing}
            formatValue={
              formatValue ?? (number => number.toLocaleString(locale))
            }
          />
        </InternationalizationProvider>
      );
    }

    it('shows grouped text on focus in en-US', () => {
      render(<GroupedField locale="en-US" />);
      const input = screen.getByRole('spinbutton');
      expect(input).toHaveValue('1,500,000');
      fireEvent.focus(input);
      expect(input).toHaveValue('1,500,000');
    });

    it('shows grouped text on focus in vi-VN', () => {
      render(<GroupedField locale="vi-VN" />);
      const input = screen.getByRole('spinbutton');
      expect(input).toHaveValue('1.500.000');
      fireEvent.focus(input);
      expect(input).toHaveValue('1.500.000');
    });

    it('keeps the default ungrouped focused value when the prop is off', () => {
      render(<GroupedField locale="en-US" isGroupedWhileEditing={false} />);
      const input = screen.getByRole('spinbutton');
      expect(input).toHaveValue('1,500,000');
      fireEvent.focus(input);
      expect(input).toHaveValue('1500000');
    });

    it('keeps the default ungrouped focused value when the prop is omitted', () => {
      render(
        <InternationalizationProvider locale="en-US">
          <NumberInput
            label="Amount"
            value={1500000}
            onChange={() => {}}
            formatValue={number => number.toLocaleString('en-US')}
          />
        </InternationalizationProvider>,
      );
      const input = screen.getByRole('spinbutton');
      fireEvent.focus(input);
      expect(input).toHaveValue('1500000');
    });

    it('regroups typed digits and keeps the caret before the same digits', () => {
      render(<GroupedField locale="en-US" />);
      const input = screen.getByRole<HTMLInputElement>('spinbutton');
      fireEvent.focus(input);
      input.setSelectionRange(3, 3);
      fireEvent.input(input, {
        target: {value: '1,5600,000', selectionStart: 4, selectionEnd: 4},
      });
      expect(input).toHaveValue('15,600,000');
      expect(input.selectionStart).toBe(4);
      expect(input.selectionEnd).toBe(4);
    });

    it('regroups typed digits in vi-VN, where the group separator is a full stop', () => {
      render(<GroupedField locale="vi-VN" />);
      const input = screen.getByRole<HTMLInputElement>('spinbutton');
      fireEvent.focus(input);
      input.setSelectionRange(3, 3);
      fireEvent.input(input, {
        target: {value: '1.5600.000', selectionStart: 4, selectionEnd: 4},
      });
      expect(input).toHaveValue('15.600.000');
      expect(input.selectionStart).toBe(4);
      expect(input.selectionEnd).toBe(4);
    });

    it('regroups a digit typed at the end of a grouped number', () => {
      render(<GroupedField locale="en-US" value={1500} />);
      const input = screen.getByRole<HTMLInputElement>('spinbutton');
      fireEvent.focus(input);
      expect(input).toHaveValue('1,500');
      fireEvent.input(input, {
        target: {value: '1,5000', selectionStart: 6, selectionEnd: 6},
      });
      expect(input).toHaveValue('15,000');
      expect(input.selectionStart).toBe(6);
    });

    it('regroups a digit typed at the end of a grouped number in vi-VN', () => {
      const onChange = vi.fn();
      render(<GroupedField locale="vi-VN" value={1500} onChange={onChange} />);
      const input = screen.getByRole<HTMLInputElement>('spinbutton');
      fireEvent.focus(input);
      expect(input).toHaveValue('1.500');
      fireEvent.input(input, {
        target: {value: '1.5000', selectionStart: 6, selectionEnd: 6},
      });
      expect(input).toHaveValue('15.000');
      fireEvent.blur(input);
      expect(onChange).toHaveBeenCalledWith(15000);
    });

    it('regroups an Arabic-Indic digit typed onto a grouped ar-EG value', () => {
      const onChange = vi.fn();
      render(
        <GroupedField locale="ar-EG" value={1500000} onChange={onChange} />,
      );
      const input = screen.getByRole<HTMLInputElement>('spinbutton');
      fireEvent.focus(input);
      // ar-EG groups with U+066C. The typed five is Arabic-Indic U+0665, not
      // an IME composition.
      expect(input).toHaveValue('1\u066C500\u066C000');
      fireEvent.input(input, {
        target: {
          value: '1\u066C500\u066C000\u0665',
          selectionStart: 10,
          selectionEnd: 10,
        },
      });
      expect(input).toHaveValue('15\u066C000\u066C005');
      expect(input.selectionStart).toBe(10);
      expect(input.selectionEnd).toBe(10);
      fireEvent.blur(input);
      expect(onChange).toHaveBeenCalledWith(15000005);
    });

    it('regroups after Backspace in the last digit group', () => {
      render(<GroupedField locale="en-US" />);
      const input = screen.getByRole<HTMLInputElement>('spinbutton');
      fireEvent.focus(input);
      fireEvent.input(input, {
        target: {value: '1,500,00', selectionStart: 8, selectionEnd: 8},
      });
      expect(input).toHaveValue('150,000');
      expect(input.selectionStart).toBe(7);
    });

    it('regroups after Delete in the last digit group', () => {
      render(<GroupedField locale="en-US" />);
      const input = screen.getByRole<HTMLInputElement>('spinbutton');
      fireEvent.focus(input);
      fireEvent.input(input, {
        target: {value: '1,500,00', selectionStart: 7, selectionEnd: 7},
      });
      expect(input).toHaveValue('150,000');
      expect(input.selectionStart).toBe(6);
    });

    it('keeps a typed vi-VN decimal as typed', () => {
      const onChange = vi.fn();
      render(<GroupedField locale="vi-VN" value={null} onChange={onChange} />);
      const input = screen.getByRole('spinbutton');
      fireEvent.focus(input);
      fireEvent.input(input, {target: {value: '1'}});
      fireEvent.input(input, {target: {value: '1.5'}});
      expect(input).toHaveValue('1.5');
      fireEvent.blur(input);
      expect(onChange).toHaveBeenCalledWith(1.5);
    });

    it('keeps a vi-VN decimal typed after a grouped number as typed', () => {
      const onChange = vi.fn();
      render(<GroupedField locale="vi-VN" value={1500} onChange={onChange} />);
      const input = screen.getByRole('spinbutton');
      fireEvent.focus(input);
      expect(input).toHaveValue('1.500');
      fireEvent.input(input, {target: {value: '1.500.'}});
      expect(input).toHaveValue('1.500.');
      fireEvent.input(input, {target: {value: '1.500.5'}});
      expect(input).toHaveValue('1.500.5');
      fireEvent.blur(input);
      expect(onChange).not.toHaveBeenCalled();
    });

    it('keeps an en-US group character typed after a grouped number as typed', () => {
      const onChange = vi.fn();
      render(<GroupedField locale="en-US" value={1500} onChange={onChange} />);
      const input = screen.getByRole('spinbutton');
      fireEvent.focus(input);
      expect(input).toHaveValue('1,500');
      fireEvent.input(input, {target: {value: '1,500,'}});
      expect(input).toHaveValue('1,500,');
      fireEvent.input(input, {target: {value: '1,500,5'}});
      expect(input).toHaveValue('1,500,5');
      fireEvent.blur(input);
      expect(onChange).not.toHaveBeenCalled();
    });

    it('keeps a vi-VN draft with a typed decimal as typed after Backspace', () => {
      const onChange = vi.fn();
      render(<GroupedField locale="vi-VN" value={1500} onChange={onChange} />);
      const input = screen.getByRole('spinbutton');
      fireEvent.focus(input);
      fireEvent.input(input, {target: {value: '1.500.'}});
      fireEvent.input(input, {target: {value: '1.500.5'}});
      fireEvent.input(input, {
        target: {value: '1.500.', selectionStart: 6, selectionEnd: 6},
      });
      expect(input).toHaveValue('1.500.');
      fireEvent.input(input, {
        target: {value: '1.500.7', selectionStart: 7, selectionEnd: 7},
      });
      expect(input).toHaveValue('1.500.7');
      fireEvent.blur(input);
      expect(onChange).not.toHaveBeenCalledWith(15007);
    });

    it('keeps an en-US draft with a typed group character as typed after Backspace', () => {
      const onChange = vi.fn();
      render(<GroupedField locale="en-US" value={1500} onChange={onChange} />);
      const input = screen.getByRole('spinbutton');
      fireEvent.focus(input);
      fireEvent.input(input, {target: {value: '1,500,'}});
      fireEvent.input(input, {target: {value: '1,500,5'}});
      fireEvent.input(input, {
        target: {value: '1,500,', selectionStart: 6, selectionEnd: 6},
      });
      expect(input).toHaveValue('1,500,');
      fireEvent.blur(input);
      expect(onChange).not.toHaveBeenCalledWith(1500);
    });

    it('keeps an en-US group character typed key by key as typed', () => {
      const onChange = vi.fn();
      render(<GroupedField locale="en-US" value={null} onChange={onChange} />);
      const input = screen.getByRole('spinbutton');
      fireEvent.focus(input);
      for (const draft of ['1', '1,', '1,2', '1,23', '1,234', '1,2345']) {
        fireEvent.input(input, {target: {value: draft}});
        expect(input).toHaveValue(draft);
      }
      fireEvent.blur(input);
      expect(onChange).not.toHaveBeenCalled();
    });

    it('keeps a de-DE decimal typed key by key as typed', () => {
      const onChange = vi.fn();
      render(<GroupedField locale="de-DE" value={null} onChange={onChange} />);
      const input = screen.getByRole('spinbutton');
      fireEvent.focus(input);
      for (const draft of ['3', '3.', '3.1', '3.14', '3.141', '3.1415']) {
        fireEvent.input(input, {target: {value: draft}});
        expect(input).toHaveValue(draft);
      }
      fireEvent.input(input, {target: {value: '3.14159'}});
      expect(input).toHaveValue('3.14159');
      fireEvent.blur(input);
      expect(onChange).toHaveBeenCalledWith(3.14159);
    });

    it('regroups again once the typed group character is deleted', () => {
      render(<GroupedField locale="en-US" value={null} />);
      const input = screen.getByRole('spinbutton');
      fireEvent.focus(input);
      for (const draft of ['1', '1,', '1,2', '1,23', '1,234', '1,2345']) {
        fireEvent.input(input, {target: {value: draft}});
      }
      fireEvent.input(input, {
        target: {value: '12345', selectionStart: 1, selectionEnd: 1},
      });
      expect(input).toHaveValue('12345');
      fireEvent.input(input, {target: {value: '123456'}});
      expect(input).toHaveValue('123,456');
    });

    it('regroups once a typed vi-VN group character is deleted again', () => {
      const onChange = vi.fn();
      render(<GroupedField locale="vi-VN" value={null} onChange={onChange} />);
      const input = screen.getByRole('spinbutton');
      fireEvent.focus(input);
      for (const draft of ['1', '15', '150', '1500']) {
        fireEvent.input(input, {target: {value: draft}});
      }
      expect(input).toHaveValue('1.500');
      for (const draft of ['1.500.', '1.500']) {
        fireEvent.input(input, {target: {value: draft}});
        expect(input).toHaveValue(draft);
      }
      fireEvent.input(input, {target: {value: '1.5005'}});
      expect(input).toHaveValue('15.005');
      fireEvent.blur(input);
      expect(onChange).toHaveBeenCalledWith(15005);
    });

    it('regroups once a typed en-US group character is deleted again', () => {
      const onChange = vi.fn();
      render(<GroupedField locale="en-US" value={null} onChange={onChange} />);
      const input = screen.getByRole('spinbutton');
      fireEvent.focus(input);
      for (const draft of ['1', '12', '123', '1234']) {
        fireEvent.input(input, {target: {value: draft}});
      }
      expect(input).toHaveValue('1,234');
      for (const draft of ['1,234,', '1,234']) {
        fireEvent.input(input, {target: {value: draft}});
        expect(input).toHaveValue(draft);
      }
      fireEvent.input(input, {target: {value: '1,2345'}});
      expect(input).toHaveValue('12,345');
      fireEvent.blur(input);
      expect(onChange).toHaveBeenCalledWith(12345);
    });

    it('deletes the digit beyond a separator on Backspace', () => {
      render(<GroupedField locale="en-US" />);
      const input = screen.getByRole<HTMLInputElement>('spinbutton');
      fireEvent.focus(input);
      input.setSelectionRange(2, 2);
      fireEvent.keyDown(input, {key: 'Backspace'});
      expect(input).toHaveValue('500,000');
      expect(input.selectionStart).toBe(0);
    });

    it('deletes the digit beyond a separator on Delete', () => {
      render(<GroupedField locale="en-US" />);
      const input = screen.getByRole<HTMLInputElement>('spinbutton');
      fireEvent.focus(input);
      input.setSelectionRange(1, 1);
      fireEvent.keyDown(input, {key: 'Delete'});
      expect(input).toHaveValue('100,000');
      expect(input.selectionStart).toBe(1);
    });

    it('leaves composing text ungrouped until compositionend', () => {
      render(<GroupedField locale="en-US" />);
      const input = screen.getByRole('spinbutton');
      fireEvent.focus(input);
      fireEvent.compositionStart(input);
      fireEvent.input(input, {target: {value: '1500000'}});
      expect(input).toHaveValue('1500000');
      fireEvent.compositionEnd(input);
      expect(input).toHaveValue('1,500,000');
    });

    it('regroups a composed digit in the last group from the draft before it', () => {
      render(<GroupedField locale="en-US" value={1500} />);
      const input = screen.getByRole('spinbutton');
      fireEvent.focus(input);
      expect(input).toHaveValue('1,500');
      fireEvent.compositionStart(input);
      fireEvent.input(input, {target: {value: '1,5000'}});
      expect(input).toHaveValue('1,5000');
      fireEvent.compositionEnd(input);
      expect(input).toHaveValue('15,000');
    });

    it('regroups a composed digit in the last vi-VN group', () => {
      render(<GroupedField locale="vi-VN" value={1500} />);
      const input = screen.getByRole('spinbutton');
      fireEvent.focus(input);
      expect(input).toHaveValue('1.500');
      fireEvent.compositionStart(input);
      fireEvent.input(input, {target: {value: '1.5000'}});
      fireEvent.compositionEnd(input);
      expect(input).toHaveValue('15.000');
    });

    it('folds a composed full-width digit to ASCII before regrouping', () => {
      const onChange = vi.fn();
      render(<GroupedField locale="en-US" value={1500} onChange={onChange} />);
      const input = screen.getByRole('spinbutton');
      fireEvent.focus(input);
      fireEvent.compositionStart(input);
      fireEvent.input(input, {target: {value: '1,500\uFF10'}});
      fireEvent.compositionEnd(input);
      expect(input).toHaveValue('15,000');

      fireEvent.blur(input);
      expect(onChange).toHaveBeenCalledWith(15000);
    });

    it('runs caller composition handlers', () => {
      const onCompositionStart = vi.fn();
      const onCompositionEnd = vi.fn();
      render(
        <InternationalizationProvider locale="en-US">
          <NumberInput
            label="Amount"
            value={1500}
            onChange={ignoreChange}
            isGroupedWhileEditing
            onCompositionStart={onCompositionStart}
            onCompositionEnd={onCompositionEnd}
          />
        </InternationalizationProvider>,
      );
      const input = screen.getByRole('spinbutton');
      fireEvent.focus(input);
      fireEvent.compositionStart(input);
      fireEvent.input(input, {target: {value: '1,5000'}});
      fireEvent.compositionEnd(input);
      expect(onCompositionStart).toHaveBeenCalledTimes(1);
      expect(onCompositionEnd).toHaveBeenCalledTimes(1);
      expect(input).toHaveValue('15,000');
    });

    it('runs caller composition handlers without grouping', () => {
      const onCompositionStart = vi.fn();
      const onCompositionEnd = vi.fn();
      render(
        <NumberInput
          label="Amount"
          value={1500}
          onChange={ignoreChange}
          onCompositionStart={onCompositionStart}
          onCompositionEnd={onCompositionEnd}
        />,
      );
      const input = screen.getByRole('spinbutton');
      fireEvent.compositionStart(input);
      fireEvent.compositionEnd(input);
      expect(onCompositionStart).toHaveBeenCalledTimes(1);
      expect(onCompositionEnd).toHaveBeenCalledTimes(1);
    });

    it('withholds caller composition handlers while disabled', () => {
      const onCompositionStart = vi.fn();
      const onCompositionEnd = vi.fn();
      render(
        <NumberInput
          label="Amount"
          value={1500}
          onChange={ignoreChange}
          isDisabled
          onCompositionStart={onCompositionStart}
          onCompositionEnd={onCompositionEnd}
        />,
      );
      const input = screen.getByRole('spinbutton');
      fireEvent.compositionStart(input);
      fireEvent.compositionEnd(input);
      expect(onCompositionStart).not.toHaveBeenCalled();
      expect(onCompositionEnd).not.toHaveBeenCalled();
    });

    it('does not regroup a composing candidate that is not only digits', () => {
      render(<GroupedField locale="en-US" />);
      const input = screen.getByRole('spinbutton');
      fireEvent.focus(input);
      fireEvent.compositionStart(input);
      fireEvent.input(input, {target: {value: '1,500,000n'}});
      expect(input).toHaveValue('1,500,000n');
      fireEvent.compositionEnd(input);
      expect(input).toHaveValue('1,500,000n');
    });

    it('leaves a typed decimal mark in place and regroups the integer run', () => {
      render(<GroupedField locale="en-US" value={1500} />);
      const input = screen.getByRole('spinbutton');
      fireEvent.focus(input);
      fireEvent.input(input, {target: {value: '1500.5'}});
      expect(input).toHaveValue('1,500.5');
    });

    it('rejects a malformed en-US group instead of folding it into digits', () => {
      const onChange = vi.fn();
      render(<GroupedField locale="en-US" value={null} onChange={onChange} />);
      const input = screen.getByRole('spinbutton');
      fireEvent.focus(input);
      fireEvent.input(input, {target: {value: '1,23'}});
      expect(input).toHaveValue('1,23');

      fireEvent.blur(input);
      expect(input).toHaveValue('1,23');
      expect(onChange).not.toHaveBeenCalled();
      expect(screen.getByText('Invalid number')).toBeInTheDocument();
    });

    it('selects the grouped editable text when Tab swaps a currency format', async () => {
      const user = userEvent.setup();
      render(
        <>
          <button type="button">Before</button>
          <GroupedField
            locale="en-US"
            formatValue={number => `$${number.toLocaleString('en-US')}`}
          />
        </>,
      );
      const input = screen.getByRole<HTMLInputElement>('spinbutton');
      expect(input).toHaveValue('$1,500,000');
      await user.click(screen.getByRole('button', {name: 'Before'}));
      await user.tab();
      expect(input).toHaveFocus();
      expect(input).toHaveValue('1,500,000');
      expect(input.selectionStart).toBe(0);
      expect(input.selectionEnd).toBe('1,500,000'.length);
    });
  });

  describe('onChange validation', () => {
    it('commits a valid number on blur', async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(
        <NumberInput label="Quantity" value={null} onChange={handleChange} />,
      );

      const input = screen.getByRole('spinbutton');
      await user.click(input);
      await user.type(input, '42');
      expect(handleChange).not.toHaveBeenCalled();

      await user.tab();
      expect(handleChange).toHaveBeenCalledTimes(1);
      expect(handleChange).toHaveBeenCalledWith(42);
    });

    it('does not call onChange when value exceeds max', async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(
        <NumberInput
          label="Rating"
          value={null}
          onChange={handleChange}
          max={5}
        />,
      );

      const input = screen.getByRole('spinbutton');
      await user.click(input);
      await user.type(input, '10');

      expect(handleChange).not.toHaveBeenCalled();
    });

    it('does not call onChange when value is below min', async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(
        <NumberInput
          label="Age"
          value={null}
          onChange={handleChange}
          min={0}
        />,
      );

      const input = screen.getByRole('spinbutton');
      await user.click(input);
      await user.type(input, '-5');

      // Neither -5 nor any partial input is valid with min=0
      expect(handleChange).not.toHaveBeenCalled();
    });

    it('does not call onChange for decimal when isIntegerOnly is true', async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(
        <NumberInput
          label="Count"
          value={null}
          onChange={handleChange}
          isIntegerOnly
        />,
      );

      const input = screen.getByRole('spinbutton');
      await user.click(input);
      await user.type(input, '3.5');

      expect(handleChange).not.toHaveBeenCalled();
    });

    it('calls onChange for decimal when isIntegerOnly is false', async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(
        <NumberInput label="Price" value={null} onChange={handleChange} />,
      );

      const input = screen.getByRole('spinbutton');
      await user.click(input);
      await user.type(input, '3.5');
      expect(handleChange).not.toHaveBeenCalled();

      await user.tab();
      expect(handleChange).toHaveBeenCalledWith(3.5);
    });
  });

  describe('invalid draft commit policy', () => {
    function ControlledNumberInput({
      initialValue = 7,
      locale = 'en-US',
    }: {
      initialValue?: number | null;
      locale?: 'en-US' | 'de-DE';
    }) {
      const [controlledValue, setControlledValue] = useState<number | null>(
        initialValue,
      );
      return (
        <InternationalizationProvider locale={locale}>
          <NumberInput
            label="Quantity"
            value={controlledValue}
            onChange={setControlledValue}
          />
          <output data-testid="committed">{String(controlledValue)}</output>
        </InternationalizationProvider>
      );
    }

    async function exerciseInvalidDraft(
      entry: 'typing' | 'input',
      commit: 'blur' | 'Enter',
    ) {
      const user = userEvent.setup();
      render(<ControlledNumberInput />);
      const input = screen.getByRole('spinbutton');
      await user.click(input);
      await user.clear(input);
      if (entry === 'typing') {
        await user.type(input, '1·234·567');
      } else {
        fireEvent.input(input, {target: {value: '1·234·567'}});
      }

      expect(input).toHaveValue('1·234·567');
      expect(input).not.toHaveAttribute('aria-invalid');
      expect(screen.getByTestId('committed')).toHaveTextContent('7');

      if (commit === 'blur') {
        await user.tab();
      } else {
        await user.keyboard('{Enter}');
      }
      expect(input).toHaveValue('1·234·567');
      expect(input).toHaveAttribute('aria-invalid', 'true');
      expect(screen.getByTestId('committed')).toHaveTextContent('7');
    }

    it('rejects a sequentially typed invalid draft on blur', async () => {
      await exerciseInvalidDraft('typing', 'blur');
    });

    it('rejects a one-shot invalid draft on blur', async () => {
      await exerciseInvalidDraft('input', 'blur');
    });

    it('rejects a sequentially typed invalid draft on Enter', async () => {
      await exerciseInvalidDraft('typing', 'Enter');
    });

    it('rejects a one-shot invalid draft on Enter', async () => {
      await exerciseInvalidDraft('input', 'Enter');
    });

    it('commits a valid localized grouped number as one edit', async () => {
      const user = userEvent.setup();
      render(<ControlledNumberInput locale="de-DE" />);
      const input = screen.getByRole('spinbutton');
      await user.click(input);
      await user.clear(input);
      await user.type(input, '1.234.567');

      expect(screen.getByTestId('committed')).toHaveTextContent('7');
      await user.tab();
      expect(screen.getByTestId('committed')).toHaveTextContent('1234567');
      expect(input).toHaveValue('1234567');
    });

    it('keeps a controlled update behind an invalid focused draft', () => {
      const onChange = vi.fn();
      const {rerender} = render(
        <NumberInput label="Quantity" value={7} onChange={onChange} />,
      );
      const input = screen.getByRole('spinbutton');
      fireEvent.focus(input);
      fireEvent.input(input, {target: {value: '1·234·567'}});

      rerender(<NumberInput label="Quantity" value={9} onChange={onChange} />);
      expect(input).toHaveValue('1·234·567');
      fireEvent.blur(input);

      expect(onChange).not.toHaveBeenCalled();
      expect(input).toHaveValue('1·234·567');
      expect(input).toHaveAttribute('aria-valuenow', '9');
    });

    it('waits for IME composition to finish before committing', () => {
      const onChange = vi.fn();
      render(<NumberInput label="Quantity" value={7} onChange={onChange} />);
      const input = screen.getByRole('spinbutton');
      fireEvent.focus(input);
      fireEvent.input(input, {target: {value: '42'}});
      fireEvent.keyDown(input, {key: 'Enter', isComposing: true});
      expect(onChange).not.toHaveBeenCalled();

      fireEvent.keyDown(input, {key: 'Enter'});
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange).toHaveBeenCalledWith(42);
    });

    it('steps from the committed value when the draft is invalid', () => {
      const onChange = vi.fn();
      render(<NumberInput label="Quantity" value={7} onChange={onChange} />);
      const input = screen.getByRole('spinbutton');
      fireEvent.focus(input);
      fireEvent.input(input, {target: {value: '1·234·567'}});
      fireEvent.keyDown(input, {key: 'ArrowUp'});

      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange).toHaveBeenCalledWith(8);
      expect(input).toHaveValue('7');
    });
  });

  describe('units prop', () => {
    it('renders units text when provided', () => {
      render(
        <NumberInput
          label="Discount"
          value={10}
          onChange={() => {}}
          units="%"
        />,
      );
      expect(screen.getByText('%')).toBeInTheDocument();
    });

    it('does not render units when not provided', () => {
      render(<NumberInput label="Amount" value={100} onChange={() => {}} />);
      expect(screen.queryByText('%')).not.toBeInTheDocument();
      expect(screen.queryByText('GB')).not.toBeInTheDocument();
    });

    it('includes the units text in the accessible description (WCAG 1.3.1)', () => {
      render(
        <NumberInput
          label="Storage"
          value={50}
          onChange={() => {}}
          units="GB"
        />,
      );
      expect(screen.getByRole('spinbutton')).toHaveAccessibleDescription(/GB/);
    });

    it('combines units with the description in the accessible description', () => {
      render(
        <NumberInput
          label="Discount"
          value={10}
          onChange={() => {}}
          description="Applied at checkout"
          units="%"
        />,
      );
      const input = screen.getByRole('spinbutton');
      expect(input).toHaveAccessibleDescription(/Applied at checkout/);
      expect(input).toHaveAccessibleDescription(/%/);
    });
  });

  describe('event callbacks', () => {
    it('calls onFocus when input receives focus', async () => {
      const user = userEvent.setup();
      const handleFocus = vi.fn();
      render(
        <NumberInput
          label="Quantity"
          value={null}
          onChange={() => {}}
          onFocus={handleFocus}
        />,
      );

      await user.click(screen.getByRole('spinbutton'));
      expect(handleFocus).toHaveBeenCalledTimes(1);
    });

    it('calls onBlur when input loses focus', async () => {
      const user = userEvent.setup();
      const handleBlur = vi.fn();
      render(
        <NumberInput
          label="Quantity"
          value={null}
          onChange={() => {}}
          onBlur={handleBlur}
        />,
      );

      const input = screen.getByRole('spinbutton');
      await user.click(input);
      await user.tab();
      expect(handleBlur).toHaveBeenCalledTimes(1);
    });

    it('calls onEnter when Enter key is pressed', async () => {
      const user = userEvent.setup();
      const handleEnter = vi.fn();
      render(
        <NumberInput
          label="Quantity"
          value={null}
          onChange={() => {}}
          onEnter={handleEnter}
        />,
      );

      const input = screen.getByRole('spinbutton');
      await user.click(input);
      await user.keyboard('{Enter}');
      expect(handleEnter).toHaveBeenCalledTimes(1);
    });

    it('commits valid value on Enter key', async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      const handleEnter = vi.fn();
      render(
        <NumberInput
          label="Quantity"
          value={null}
          onChange={handleChange}
          onEnter={handleEnter}
        />,
      );

      const input = screen.getByRole('spinbutton');
      await user.click(input);
      await user.type(input, '42');
      handleChange.mockClear();
      await user.keyboard('{Enter}');

      expect(handleEnter).toHaveBeenCalledTimes(1);
    });
  });

  describe('range clamping on commit', () => {
    it('commits an over-max entry at max on blur', async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(
        <NumberInput
          label="Page"
          value={null}
          onChange={handleChange}
          min={1}
          max={2}
          isIntegerOnly
        />,
      );

      const input = screen.getByRole('spinbutton');
      await user.click(input);
      await user.type(input, '100');
      handleChange.mockClear();
      await user.tab();

      expect(handleChange).toHaveBeenCalledWith(2);
    });

    it('commits an over-max entry at max on Enter', async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(
        <NumberInput
          label="Rating"
          value={null}
          onChange={handleChange}
          max={5}
        />,
      );

      const input = screen.getByRole('spinbutton');
      await user.click(input);
      await user.type(input, '10');
      handleChange.mockClear();
      await user.keyboard('{Enter}');

      expect(handleChange).toHaveBeenCalledWith(5);
    });

    it('commits a below-min entry at min', async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(
        <NumberInput
          label="Age"
          value={null}
          onChange={handleChange}
          min={0}
        />,
      );

      const input = screen.getByRole('spinbutton');
      await user.click(input);
      await user.type(input, '-5');
      await user.tab();

      expect(handleChange).toHaveBeenCalledWith(0);
    });

    it('does not clamp while typing', async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(
        <NumberInput
          label="Rating"
          value={null}
          onChange={handleChange}
          max={5}
        />,
      );

      const input = screen.getByRole('spinbutton');
      await user.click(input);
      await user.type(input, '10');

      // The entry stays exactly as typed until it is committed.
      expect(input).toHaveValue('10');
      expect(handleChange).not.toHaveBeenCalledWith(5);
    });

    it('displays the clamped value after commit', async () => {
      const user = userEvent.setup();
      function ControlledNumberInput() {
        const [value, setValue] = useState<number>(1);
        return (
          <NumberInput
            label="Page"
            value={value}
            onChange={setValue}
            min={1}
            max={2}
            isIntegerOnly
          />
        );
      }
      render(<ControlledNumberInput />);

      const input = screen.getByRole('spinbutton');
      await user.click(input);
      await user.clear(input);
      await user.type(input, '100');
      await user.tab();

      expect(input).toHaveValue('2');
    });

    it('shows the clamped value in the field after Enter', async () => {
      const user = userEvent.setup();
      function ControlledNumberInput() {
        const [value, setValue] = useState<number | null>(null);
        return (
          <NumberInput
            label="Rating"
            value={value}
            onChange={setValue}
            min={1}
            max={5}
          />
        );
      }
      render(<ControlledNumberInput />);

      const input = screen.getByRole('spinbutton');
      await user.click(input);
      await user.type(input, '10{Enter}');

      // Still focused: the field must not keep showing the rejected entry.
      expect(input).toHaveValue('5');
    });

    it('keeps an entry that is not a usable number', async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(
        <NumberInput
          label="Count"
          value={null}
          onChange={handleChange}
          max={10}
          isIntegerOnly
        />,
      );

      const input = screen.getByRole('spinbutton');
      await user.click(input);
      await user.type(input, '12.5');
      handleChange.mockClear();
      await user.tab();

      expect(handleChange).not.toHaveBeenCalled();
      expect(input).toHaveValue('12.5');
      expect(input).toHaveAttribute('aria-invalid', 'true');
    });

    it('rounds a fractional max inwards for an integer-only field', async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(
        <NumberInput
          label="Count"
          value={null}
          onChange={handleChange}
          max={9.5}
          isIntegerOnly
        />,
      );

      const input = screen.getByRole('spinbutton');
      await user.click(input);
      await user.type(input, '20');
      handleChange.mockClear();
      await user.tab();

      expect(handleChange).toHaveBeenCalledWith(9);
    });

    it('rounds a fractional min inwards for an integer-only field', async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(
        <NumberInput
          label="Count"
          value={null}
          onChange={handleChange}
          min={0.5}
          isIntegerOnly
        />,
      );

      const input = screen.getByRole('spinbutton');
      await user.click(input);
      await user.type(input, '0');
      handleChange.mockClear();
      await user.tab();

      expect(handleChange).toHaveBeenCalledWith(1);
    });

    it('does not clamp when no value can satisfy both bounds', async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(
        <NumberInput
          label="Count"
          value={null}
          onChange={handleChange}
          min={5}
          max={2}
        />,
      );

      const input = screen.getByRole('spinbutton');
      await user.click(input);
      await user.type(input, '10');
      handleChange.mockClear();
      await user.tab();

      expect(handleChange).not.toHaveBeenCalled();
      expect(input).toHaveValue('10');
      expect(input).toHaveAttribute('aria-invalid', 'true');
    });
  });

  describe('status prop', () => {
    it('renders with error status icon', () => {
      const {container} = render(
        <NumberInput
          label="Amount"
          value={null}
          onChange={() => {}}
          status={{type: 'error'}}
        />,
      );
      expect(container.querySelector('svg')).toBeInTheDocument();
    });

    it('renders with warning status icon', () => {
      const {container} = render(
        <NumberInput
          label="Amount"
          value={null}
          onChange={() => {}}
          status={{type: 'warning'}}
        />,
      );
      expect(container.querySelector('svg')).toBeInTheDocument();
    });

    it('renders with success status icon', () => {
      const {container} = render(
        <NumberInput
          label="Amount"
          value={null}
          onChange={() => {}}
          status={{type: 'success'}}
        />,
      );
      expect(container.querySelector('svg')).toBeInTheDocument();
    });

    it('renders status message when provided', () => {
      render(
        <NumberInput
          label="Amount"
          value={null}
          onChange={() => {}}
          status={{type: 'error', message: 'Value must be positive'}}
        />,
      );
      expect(screen.getByText('Value must be positive')).toBeInTheDocument();
    });

    it('has no dangling aria-describedby ids inside InputGroup (WCAG 1.3.1)', () => {
      // Inside an InputGroup no Field renders, so the status message element
      // does not exist; aria-describedby must not reference its id.
      render(
        <InputGroup label="Price">
          <NumberInput
            label="Amount"
            value={null}
            onChange={() => {}}
            status={{type: 'error', message: 'Value must be positive'}}
          />
        </InputGroup>,
      );
      const input = screen.getByRole('spinbutton');
      const describedBy = input.getAttribute('aria-describedby') ?? '';
      for (const idToken of describedBy.split(/\s+/).filter(Boolean)) {
        expect(document.getElementById(idToken)).not.toBeNull();
      }
    });

    it('names the input by its label and a caller aria-labelledby', () => {
      render(
        <>
          <span id="shipping-heading">Shipping</span>
          <NumberInput
            label="Amount"
            value={null}
            onChange={() => {}}
            aria-labelledby="shipping-heading"
          />
        </>,
      );
      const input = screen.getByRole('spinbutton', {name: 'Amount Shipping'});
      expect(input.getAttribute('aria-labelledby')?.split(' ')).toContain(
        'shipping-heading',
      );
    });

    it('names a grouped input by the group, its label, and a caller aria-labelledby', () => {
      render(
        <>
          <span id="shipping-heading">Shipping</span>
          <InputGroup label="Price">
            <NumberInput
              label="Amount"
              value={null}
              onChange={() => {}}
              aria-labelledby="shipping-heading"
            />
          </InputGroup>
        </>,
      );
      expect(
        screen.getByRole('spinbutton', {name: 'Price Amount Shipping'}),
      ).toBeInTheDocument();
    });

    it('leaves a standalone input named by its label element without a caller aria-labelledby', () => {
      render(<NumberInput label="Amount" value={null} onChange={() => {}} />);
      const input = screen.getByRole('spinbutton', {name: 'Amount'});
      expect(input).not.toHaveAttribute('aria-labelledby');
    });

    it('does not render status message when not provided', () => {
      render(
        <NumberInput
          label="Amount"
          value={null}
          onChange={() => {}}
          status={{type: 'error'}}
        />,
      );
      expect(screen.queryByText(/positive/i)).not.toBeInTheDocument();
    });

    it('sets aria-invalid when status type is error', () => {
      render(
        <NumberInput
          label="Amount"
          value={null}
          onChange={() => {}}
          status={{type: 'error'}}
        />,
      );
      expect(screen.getByRole('spinbutton')).toHaveAttribute(
        'aria-invalid',
        'true',
      );
    });

    it('does not set aria-invalid for warning status', () => {
      render(
        <NumberInput
          label="Amount"
          value={null}
          onChange={() => {}}
          status={{type: 'warning'}}
        />,
      );
      expect(screen.getByRole('spinbutton')).not.toHaveAttribute(
        'aria-invalid',
      );
    });

    it('does not set aria-invalid for success status', () => {
      render(
        <NumberInput
          label="Amount"
          value={null}
          onChange={() => {}}
          status={{type: 'success'}}
        />,
      );
      expect(screen.getByRole('spinbutton')).not.toHaveAttribute(
        'aria-invalid',
      );
    });
  });

  describe('invalid typed input feedback (WCAG 3.3.1)', () => {
    it('marks a fractional integer-only draft invalid at blur, not while typing', async () => {
      const user = userEvent.setup();
      render(
        <NumberInput
          label="Count"
          value={null}
          onChange={() => {}}
          isIntegerOnly
        />,
      );

      const input = screen.getByRole('spinbutton');
      await user.click(input);
      await user.type(input, '3.5');
      expect(input).not.toHaveAttribute('aria-invalid');

      await user.tab();
      expect(input).toHaveAttribute('aria-invalid', 'true');
    });

    it('does not set aria-invalid when typed input is valid', async () => {
      const user = userEvent.setup();
      render(<NumberInput label="Count" value={null} onChange={() => {}} />);

      const input = screen.getByRole('spinbutton');
      await user.click(input);
      await user.type(input, '42');
      await user.tab();

      expect(input).not.toHaveAttribute('aria-invalid');
    });

    it('shows the invalid-number message as the field status at commit', async () => {
      const user = userEvent.setup();
      render(
        <NumberInput
          label="Count"
          value={null}
          onChange={() => {}}
          isIntegerOnly
        />,
      );

      const input = screen.getByRole('spinbutton');
      await user.click(input);
      await user.type(input, '3.5');
      expect(screen.queryByText('Invalid number')).not.toBeInTheDocument();

      await user.keyboard('{Enter}');
      const message = screen.getByText('Invalid number');
      expect(input.getAttribute('aria-describedby')).toContain(
        message.closest('[id]')!.id,
      );
    });

    it('resolves the invalid-number message from the i18n catalog', async () => {
      const user = userEvent.setup();
      render(
        <InternationalizationProvider
          locale="ar-SA"
          overrides={{
            'ar-SA': {'@astryx.numberInput.invalidNumber': 'رقم غير صالح'},
          }}>
          <NumberInput
            label="Count"
            value={null}
            onChange={() => {}}
            isIntegerOnly
          />
        </InternationalizationProvider>,
      );

      const input = screen.getByRole('spinbutton');
      await user.click(input);
      await user.type(input, '3.5');
      await user.tab();

      expect(screen.getByText('رقم غير صالح')).toBeInTheDocument();
    });

    it('does not announce an alert message when input is valid', async () => {
      const user = userEvent.setup();
      const {container} = render(
        <NumberInput label="Count" value={null} onChange={() => {}} />,
      );

      const input = screen.getByRole('spinbutton');
      await user.click(input);
      await user.type(input, '42');
      await user.tab();

      expect(container.querySelector('[role="alert"]')).toHaveTextContent('');
      expect(screen.queryByText('Invalid number')).not.toBeInTheDocument();
    });
  });

  it('renders tooltip info icon when labelTooltip is provided', () => {
    render(
      <NumberInput
        label="Help"
        value={null}
        onChange={() => {}}
        labelTooltip="Helpful info"
      />,
    );
    expect(document.querySelector('svg')).toBeInTheDocument();
  });

  it('does not render tooltip icon when labelTooltip is not provided', () => {
    render(<NumberInput label="Quantity" value={null} onChange={() => {}} />);
    expect(document.querySelector('svg')).not.toBeInTheDocument();
  });

  describe('hasAutoFocus prop', () => {
    it('focuses the input when hasAutoFocus is true', () => {
      render(
        <NumberInput
          label="Quantity"
          value={null}
          onChange={() => {}}
          hasAutoFocus
        />,
      );
      expect(screen.getByRole('spinbutton')).toHaveFocus();
    });

    it('does not focus when hasAutoFocus is false', () => {
      render(<NumberInput label="Quantity" value={null} onChange={() => {}} />);
      expect(screen.getByRole('spinbutton')).not.toHaveFocus();
    });
  });

  describe('htmlName prop', () => {
    it('sets name attribute when htmlName is provided', () => {
      render(
        <NumberInput
          label="Quantity"
          value={null}
          onChange={() => {}}
          htmlName="quantity"
        />,
      );
      expect(screen.getByRole('spinbutton')).toHaveAttribute(
        'name',
        'quantity',
      );
    });

    it('does not set name attribute when htmlName is not provided', () => {
      render(<NumberInput label="Quantity" value={null} onChange={() => {}} />);
      expect(screen.getByRole('spinbutton')).not.toHaveAttribute('name');
    });
  });

  describe('form participation', () => {
    it('submits the value under htmlName', () => {
      const {container} = render(
        <form>
          <NumberInput
            label="Quantity"
            htmlName="quantity"
            value={42}
            onChange={() => {}}
          />
        </form>,
      );
      const data = new FormData(container.querySelector('form')!);
      expect(data.get('quantity')).toBe('42');
    });

    it('submits the raw number instead of the formatted display value', () => {
      const {container} = render(
        <form>
          <NumberInput
            label="Revenue"
            htmlName="revenue"
            value={1234}
            onChange={() => {}}
            formatValue={number => `$${number.toLocaleString('en-US')}`}
          />
        </form>,
      );
      const data = new FormData(container.querySelector('form')!);
      expect(data.get('revenue')).toBe('1234');
    });

    it('submits the committed value in formatted mode until an edit commits', () => {
      function ControlledForm() {
        const [controlledValue, setControlledValue] = useState(7);
        return (
          <form>
            <NumberInput
              label="Quantity"
              htmlName="quantity"
              value={controlledValue}
              onChange={setControlledValue}
              formatValue={String}
            />
          </form>
        );
      }
      const {container} = render(<ControlledForm />);
      const form = container.querySelector('form')!;
      const input = screen.getByRole('spinbutton');
      fireEvent.focus(input);
      fireEvent.input(input, {target: {value: '42'}});

      expect(new FormData(form).get('quantity')).toBe('7');
      fireEvent.blur(input);
      expect(new FormData(form).get('quantity')).toBe('42');
    });

    it('is excluded from form data when disabled', () => {
      const {container} = render(
        <form>
          <NumberInput
            label="Quantity"
            htmlName="quantity"
            value={42}
            onChange={() => {}}
            isDisabled
          />
        </form>,
      );
      expect([
        ...new FormData(container.querySelector('form')!).keys(),
      ]).toEqual([]);
    });

    // Regression: a disabledMessage swaps the native `disabled` attribute for
    // aria-disabled + readOnly so the reason stays focus-discoverable, but
    // read-only fields still submit — the name has to be withheld too.
    it('is excluded from form data when disabled, even with a disabledMessage', () => {
      const {container} = render(
        <form>
          <NumberInput
            label="Quantity"
            htmlName="quantity"
            value={42}
            onChange={() => {}}
            isDisabled
            disabledMessage="Quantity is fixed by the contract"
          />
        </form>,
      );
      expect([
        ...new FormData(container.querySelector('form')!).keys(),
      ]).toEqual([]);
    });
  });

  describe('isReadOnly', () => {
    it('marks the input read-only', () => {
      render(
        <NumberInput
          label="Quantity"
          value={42}
          onChange={() => {}}
          isReadOnly
        />,
      );
      expect(screen.getByRole('spinbutton')).toHaveAttribute('readonly');
    });

    it('still submits its value with the form', () => {
      const {container} = render(
        <form>
          <NumberInput
            label="Quantity"
            htmlName="quantity"
            value={42}
            onChange={() => {}}
            isReadOnly
          />
        </form>,
      );
      expect(
        new FormData(container.querySelector('form')!).get('quantity'),
      ).toBe('42');
    });

    it('does not call onChange when the user types', async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(
        <NumberInput
          label="Quantity"
          value={42}
          onChange={handleChange}
          isReadOnly
        />,
      );
      await user.type(screen.getByRole('spinbutton'), '7');
      expect(handleChange).not.toHaveBeenCalled();
    });

    it('stays focusable and is not disabled', async () => {
      const user = userEvent.setup();
      render(
        <NumberInput
          label="Quantity"
          value={42}
          onChange={() => {}}
          isReadOnly
        />,
      );
      const input = screen.getByRole('spinbutton');
      expect(input).not.toBeDisabled();
      await user.tab();
      expect(input).toHaveFocus();
    });

    it('hides the clear button', () => {
      render(
        <NumberInput
          label="Quantity"
          value={42}
          onChange={() => {}}
          hasClear
          isReadOnly
        />,
      );
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });

    it('does not step on ArrowUp or ArrowDown', async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(
        <NumberInput
          label="Quantity"
          value={42}
          onChange={handleChange}
          isReadOnly
        />,
      );
      const input = screen.getByRole<HTMLInputElement>('spinbutton');
      input.focus();
      await user.keyboard('{ArrowUp}{ArrowDown}');
      expect(handleChange).not.toHaveBeenCalled();
      expect(input).toHaveValue('42');
    });

    it('leaves wheel scrolling to the page instead of stepping', () => {
      const onScrollableWheel = vi.fn();
      const handleChange = vi.fn();
      render(
        <div onWheel={onScrollableWheel}>
          <NumberInput
            label="Quantity"
            value={42}
            onChange={handleChange}
            isReadOnly
          />
        </div>,
      );
      const input = screen.getByRole<HTMLInputElement>('spinbutton');
      input.focus();
      const event = new WheelEvent('wheel', {
        bubbles: true,
        cancelable: true,
        deltaY: -100,
      });
      fireEvent(input, event);

      expect(handleChange).not.toHaveBeenCalled();
      expect(event.defaultPrevented).toBe(false);
      expect(onScrollableWheel).toHaveBeenCalledTimes(1);
    });

    it('disables both number steppers', () => {
      const handleChange = vi.fn();
      render(
        <NumberInput
          label="Quantity"
          value={42}
          onChange={handleChange}
          hasNumberSteppers
          isReadOnly
        />,
      );
      const increment = screen.getByRole('button', {
        name: 'Increment Quantity',
      });
      expect(increment).toHaveAttribute('aria-disabled', 'true');
      expect(
        screen.getByRole('button', {name: 'Decrement Quantity'}),
      ).toHaveAttribute('aria-disabled', 'true');

      fireEvent.click(increment);
      expect(handleChange).not.toHaveBeenCalled();
    });

    it('lets isDisabled win when both are set', () => {
      const {container} = render(
        <form>
          <NumberInput
            label="Quantity"
            htmlName="quantity"
            value={42}
            onChange={() => {}}
            isReadOnly
            isDisabled
          />
        </form>,
      );
      expect(screen.getByRole('spinbutton')).toHaveAttribute(
        'aria-disabled',
        'true',
      );
      expect([
        ...new FormData(container.querySelector('form')!).keys(),
      ]).toEqual([]);
    });
  });

  describe('autoComplete prop', () => {
    it('sets autocomplete attribute when autoComplete is provided', () => {
      render(
        <NumberInput
          label="Age"
          value={null}
          onChange={() => {}}
          autoComplete="off"
        />,
      );
      expect(screen.getByRole('spinbutton')).toHaveAttribute(
        'autocomplete',
        'off',
      );
    });
  });

  describe('hasClear', () => {
    it('shows clear button when hasClear is true and value exists', () => {
      render(
        <NumberInput label="Qty" value={5} onChange={() => {}} hasClear />,
      );
      expect(
        screen.getByRole('button', {name: 'Clear Qty'}),
      ).toBeInTheDocument();
    });

    it('focuses the field inside the tap that clears it, without scrolling', () => {
      // iOS Safari brings up its keyboard only for a focus made while
      // handling the touch.
      const onChange = vi.fn();
      const focusSpy = vi.spyOn(HTMLElement.prototype, 'focus');
      render(
        <NumberInput label="Qty" value={5} onChange={onChange} hasClear />,
      );
      const input = screen.getByRole('spinbutton');
      fireEvent.click(screen.getByRole('button', {name: 'Clear Qty'}), {
        detail: 1,
      });
      expect(onChange).toHaveBeenCalledWith(null);
      expect(document.activeElement).toBe(input);
      expect(focusSpy).toHaveBeenLastCalledWith({preventScroll: true});
      focusSpy.mockRestore();
    });

    it('does not show clear button when value is null', () => {
      render(
        <NumberInput label="Qty" value={null} onChange={() => {}} hasClear />,
      );
      expect(
        screen.queryByRole('button', {name: 'Clear Qty'}),
      ).not.toBeInTheDocument();
    });

    it('keeps Tab moving forward when an empty field has an invalid draft', async () => {
      const user = userEvent.setup();
      render(
        <>
          <NumberInput label="Qty" value={null} onChange={() => {}} hasClear />
          <button type="button">Next field</button>
        </>,
      );
      const input = screen.getByRole('spinbutton');
      await user.click(input);
      await user.type(input, 'invalid');
      expect(
        screen.queryByRole('button', {name: 'Clear Qty'}),
      ).not.toBeInTheDocument();

      await user.tab();
      expect(screen.getByRole('button', {name: 'Next field'})).toHaveFocus();
    });

    it('does not show clear button when hasClear is false', () => {
      render(<NumberInput label="Qty" value={5} onChange={() => {}} />);
      expect(
        screen.queryByRole('button', {name: 'Clear Qty'}),
      ).not.toBeInTheDocument();
    });

    it('does not show clear button when disabled', () => {
      render(
        <NumberInput
          label="Qty"
          value={5}
          onChange={() => {}}
          hasClear
          isDisabled
        />,
      );
      expect(
        screen.queryByRole('button', {name: 'Clear Qty'}),
      ).not.toBeInTheDocument();
    });

    it('calls onChange with null when clear is clicked', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(
        <NumberInput label="Qty" value={5} onChange={onChange} hasClear />,
      );
      await user.click(screen.getByRole('button', {name: 'Clear Qty'}));
      expect(onChange).toHaveBeenCalledWith(null);
    });
  });

  describe('click-to-focus', () => {
    it('focuses input when clicking the start icon', () => {
      render(
        <NumberInput
          label="Qty"
          value={0}
          onChange={() => {}}
          startIcon={<TestIcon />}
        />,
      );

      const input = screen.getByRole('spinbutton');
      const wrapper = input.parentElement!;
      const iconElement = wrapper.querySelector('svg')!;

      fireEvent.click(iconElement);
      expect(input).toHaveFocus();
    });

    it('focuses input when clicking the wrapper padding', () => {
      render(<NumberInput label="Qty" value={0} onChange={() => {}} />);

      const input = screen.getByRole('spinbutton');
      const wrapper = input.parentElement!;

      fireEvent.click(wrapper);
      expect(input).toHaveFocus();
    });
  });

  describe('disabledMessage', () => {
    it('shows the reason tooltip on hover when disabled with a reason', async () => {
      render(
        <NumberInput
          label="Quantity"
          value={5}
          onChange={() => {}}
          isDisabled
          disabledMessage="You need the Editor role"
        />,
      );

      const input = screen.getByRole('spinbutton');
      const container = input.parentElement as HTMLElement;
      const tooltip = () => getTooltip();
      expect(tooltip()).toHaveTextContent('You need the Editor role');

      fireEvent.mouseEnter(container);
      fireEvent.pointerMove(container);
      await waitFor(() => {
        expect(tooltip()).toHaveAttribute('popover-open');
      });

      fireEvent.mouseLeave(container);
      await waitFor(() => {
        expect(tooltip()).not.toHaveAttribute('popover-open');
      });
    });

    it('shows the reason tooltip on keyboard focus', async () => {
      const user = userEvent.setup();
      render(
        <NumberInput
          label="Quantity"
          value={5}
          onChange={() => {}}
          isDisabled
          disabledMessage="You need the Editor role"
        />,
      );

      const tooltip = () => getTooltip();
      await user.tab();
      expect(screen.getByRole('spinbutton')).toHaveFocus();
      await waitFor(() => {
        expect(tooltip()).toHaveAttribute('popover-open');
      });
    });

    it('does not render a tooltip when not disabled', () => {
      render(
        <NumberInput
          label="Quantity"
          value={5}
          onChange={() => {}}
          disabledMessage="You need the Editor role"
        />,
      );
      expect(screen.queryByRole('tooltip', h)).not.toBeInTheDocument();
    });

    it('does not render a tooltip when disabled without a reason', () => {
      render(
        <NumberInput
          label="Quantity"
          value={5}
          onChange={() => {}}
          isDisabled
        />,
      );
      expect(screen.queryByRole('tooltip', h)).not.toBeInTheDocument();
    });

    it('keeps the input focusable via aria-disabled when a reason is provided', () => {
      render(
        <NumberInput
          label="Quantity"
          value={5}
          onChange={() => {}}
          isDisabled
          disabledMessage="You need the Editor role"
        />,
      );
      const input = screen.getByRole('spinbutton');
      expect(input).not.toBeDisabled();
      expect(input).toHaveAttribute('aria-disabled', 'true');
      expect(input).toHaveAttribute('readonly');
    });

    it('links the reason tooltip from the input via aria-describedby', () => {
      render(
        <NumberInput
          label="Quantity"
          value={5}
          onChange={() => {}}
          isDisabled
          disabledMessage="You need the Editor role"
        />,
      );
      const input = screen.getByRole('spinbutton');
      const tooltip = getTooltip();
      expect(input.getAttribute('aria-describedby')).toContain(tooltip.id);
    });

    it('blocks value changes while focusable-disabled', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(
        <NumberInput
          label="Quantity"
          value={5}
          onChange={onChange}
          isDisabled
          disabledMessage="You need the Editor role"
        />,
      );

      const input = screen.getByRole('spinbutton');
      await user.click(input);
      await user.keyboard('9');
      expect(onChange).not.toHaveBeenCalled();
    });

    it('stays focusable when disabled without a reason', () => {
      render(
        <NumberInput
          label="Quantity"
          value={5}
          onChange={() => {}}
          isDisabled
        />,
      );
      const input = screen.getByRole('spinbutton');
      expect(input).not.toBeDisabled();
      expect(input).toHaveAttribute('aria-disabled', 'true');
    });
  });
});

describe('keyboard clearing with hasClear (#3599)', () => {
  it('commits null when the input is emptied and blurred', () => {
    const onChange = vi.fn();
    render(<NumberInput label="Qty" hasClear value={42} onChange={onChange} />);
    const input = screen.getByLabelText('Qty');
    fireEvent.change(input, {target: {value: ''}});
    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it('commits null when the input is emptied and Enter is pressed', () => {
    const onChange = vi.fn();
    render(<NumberInput label="Qty" hasClear value={42} onChange={onChange} />);
    const input = screen.getByLabelText('Qty');
    fireEvent.change(input, {target: {value: ''}});
    fireEvent.keyDown(input, {key: 'Enter'});
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it('does not fire when emptied and blurred with no prior value', () => {
    const onChange = vi.fn();
    render(
      <NumberInput label="Qty" hasClear value={null} onChange={onChange} />,
    );
    const input = screen.getByLabelText('Qty');
    fireEvent.change(input, {target: {value: ''}});
    fireEvent.blur(input);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('still reverts on blur when hasClear is not set', () => {
    const onChange = vi.fn();
    render(<NumberInput label="Qty" value={42} onChange={onChange} />);
    const input = screen.getByLabelText('Qty');
    fireEvent.change(input, {target: {value: ''}});
    fireEvent.blur(input);
    expect(onChange).not.toHaveBeenCalled();
    expect((input as HTMLInputElement).value).toBe('42');
  });
});

describe('NumberInput statusVariant forwarding', () => {
  it('defaults to attached (status renders with data-variant="attached")', () => {
    const {container} = render(
      <NumberInput
        label="Amount"
        value={null}
        onChange={() => {}}
        status={{type: 'error', message: 'Must be positive'}}
      />,
    );
    expect(container.querySelector('.astryx-field-status')).toHaveAttribute(
      'data-variant',
      'attached',
    );
  });

  it('forwards statusVariant="detached" to the underlying Field status', () => {
    const {container} = render(
      <NumberInput
        label="Amount"
        value={null}
        onChange={() => {}}
        status={{type: 'error', message: 'Must be positive'}}
        statusVariant="detached"
      />,
    );
    expect(container.querySelector('.astryx-field-status')).toHaveAttribute(
      'data-variant',
      'detached',
    );
  });
});

describe('NumberInput stepping', () => {
  const stepInteractions = [
    [
      'keyboard',
      (input: HTMLElement, direction: 'up' | 'down') =>
        fireEvent.keyDown(input, {
          key: direction === 'up' ? 'ArrowUp' : 'ArrowDown',
        }),
    ],
    [
      'wheel',
      (input: HTMLElement, direction: 'up' | 'down') => {
        input.focus();
        act(() => {
          fireEvent.wheel(input, {deltaY: direction === 'up' ? -100 : 100});
        });
      },
    ],
    [
      'number stepper',
      (_input: HTMLElement, direction: 'up' | 'down') =>
        fireEvent.click(
          screen.getByRole('button', {
            name: direction === 'up' ? 'Increment Amount' : 'Decrement Amount',
          }),
        ),
    ],
  ] as const;

  it('increments with ArrowUp and decrements with ArrowDown', () => {
    const onChange = vi.fn();
    render(<NumberInput label="Amount" value={5} onChange={onChange} />);
    const input = screen.getByRole('spinbutton');

    fireEvent.keyDown(input, {key: 'ArrowUp'});
    expect(onChange).toHaveBeenLastCalledWith(6);

    fireEvent.keyDown(input, {key: 'ArrowDown'});
    expect(onChange).toHaveBeenLastCalledWith(4);
  });

  it('does not step or commit on a composing keydown (IME)', () => {
    const onChange = vi.fn();
    render(<NumberInput label="Amount" value={5} onChange={onChange} />);
    const input = screen.getByRole('spinbutton');

    // The field is type="text", so an IME composes into it. Enter commits the
    // candidate and the arrows walk the candidate window; neither should reach
    // the stepping or commit paths. Both signals a browser may report.
    fireEvent.keyDown(input, {key: 'ArrowUp', isComposing: true});
    fireEvent.keyDown(input, {key: 'ArrowDown', keyCode: 229});
    fireEvent.keyDown(input, {key: 'Enter', isComposing: true});
    expect(onChange).not.toHaveBeenCalled();

    // A real, non-composing ArrowUp still steps.
    fireEvent.keyDown(input, {key: 'ArrowUp'});
    expect(onChange).toHaveBeenLastCalledWith(6);
  });

  it('lets onKeyDown cancel keyboard stepping', () => {
    const onChange = vi.fn();
    const onKeyDown = vi.fn((event: React.KeyboardEvent<HTMLInputElement>) =>
      event.preventDefault(),
    );
    render(
      <NumberInput
        label="Amount"
        value={5}
        onChange={onChange}
        onKeyDown={onKeyDown}
      />,
    );
    fireEvent.keyDown(screen.getByRole('spinbutton'), {key: 'ArrowUp'});

    expect(onKeyDown).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('uses decimal-safe step arithmetic', () => {
    const onChange = vi.fn();
    render(
      <NumberInput label="Amount" value={0.2} onChange={onChange} step={0.1} />,
    );
    fireEvent.keyDown(screen.getByRole('spinbutton'), {key: 'ArrowUp'});
    expect(onChange).toHaveBeenCalledWith(0.3);
  });

  it('aligns an off-step value in the requested direction', () => {
    const onChange = vi.fn();
    render(
      <NumberInput
        label="Amount"
        value={0.25}
        onChange={onChange}
        step={0.1}
      />,
    );
    const input = screen.getByRole('spinbutton');

    fireEvent.keyDown(input, {key: 'ArrowUp'});
    expect(onChange).toHaveBeenLastCalledWith(0.3);

    fireEvent.keyDown(input, {key: 'ArrowDown'});
    expect(onChange).toHaveBeenLastCalledWith(0.2);
  });

  describe('on a decimal grid that starts at min', () => {
    it.each(stepInteractions.filter(([name]) => name !== 'keyboard'))(
      'moves one point via the %s',
      (_name, interact) => {
        const onChange = vi.fn();
        render(
          <NumberInput
            label="Amount"
            value={5.1}
            onChange={onChange}
            min={5}
            step={0.1}
            hasNumberSteppers
          />,
        );

        interact(screen.getByRole('spinbutton'), 'up');

        expect(onChange.mock.calls).toEqual([[5.2]]);
      },
    );

    it.each([
      {min: 0, step: 0.1, decimals: 1},
      {min: 5, step: 0.1, decimals: 1},
      {min: 10, step: 0.01, decimals: 2},
      {min: 100, step: 0.25, decimals: 2},
      {min: -5, step: 0.1, decimals: 1},
      {min: 1000, step: 0.001, decimals: 3},
      {min: 1e6, step: 0.1, decimals: 1},
    ])(
      'visits every point up from min $min and back with step $step',
      ({min, step, decimals}) => {
        const visited: number[] = [];
        function ControlledNumberInput() {
          const [value, setValue] = useState(min);
          return (
            <NumberInput
              label="Amount"
              value={value}
              onChange={next => {
                visited.push(next);
                setValue(next);
              }}
              min={min}
              step={step}
              hasNumberSteppers
            />
          );
        }
        render(<ControlledNumberInput />);
        const input = screen.getByRole('spinbutton');
        const increment = screen.getByRole('button', {
          name: 'Increment Amount',
        });
        const decrement = screen.getByRole('button', {
          name: 'Decrement Amount',
        });
        const points = Array.from({length: 13}, (_, index) =>
          Number((min + index * step).toFixed(decimals)),
        );

        for (let press = 0; press < 12; press++) {
          expect(increment).not.toHaveAttribute('aria-disabled');
          fireEvent.keyDown(input, {key: 'ArrowUp'});
        }
        for (let press = 0; press < 12; press++) {
          expect(decrement).not.toHaveAttribute('aria-disabled');
          fireEvent.keyDown(input, {key: 'ArrowDown'});
        }

        expect(visited).toEqual([
          ...points.slice(1),
          ...points.slice(0, -1).reverse(),
        ]);
        expect(decrement).toHaveAttribute('aria-disabled', 'true');
      },
    );

    it.each([
      {min: 5, step: 0.1, value: 5.15, up: 5.2, down: 5.1},
      {min: 1e6, step: 0.1, value: 1000000.19, up: 1000000.2, down: 1000000.1},
    ])(
      'aligns off-grid $value to the neighboring point with min $min and step $step',
      ({min, step, value, up, down}) => {
        const onChange = vi.fn();
        render(
          <NumberInput
            label="Amount"
            value={value}
            onChange={onChange}
            min={min}
            step={step}
          />,
        );
        const input = screen.getByRole('spinbutton');

        fireEvent.keyDown(input, {key: 'ArrowUp'});
        fireEvent.keyDown(input, {key: 'ArrowDown'});

        expect(onChange.mock.calls).toEqual([[up], [down]]);
      },
    );
  });

  it('steps from a value that carries floating-point noise as from its grid point', () => {
    const onChange = vi.fn();
    render(
      <NumberInput
        label="Amount"
        value={0.1 + 0.2}
        onChange={onChange}
        step={0.1}
      />,
    );
    const input = screen.getByRole('spinbutton');

    fireEvent.keyDown(input, {key: 'ArrowUp'});
    fireEvent.keyDown(input, {key: 'ArrowDown'});

    expect(onChange.mock.calls).toEqual([[0.4], [0.2]]);
  });

  it('starts an empty value at the relevant boundary', () => {
    const onChange = vi.fn();
    const {rerender} = render(
      <NumberInput label="Amount" value={null} onChange={onChange} min={2} />,
    );
    fireEvent.keyDown(screen.getByRole('spinbutton'), {key: 'ArrowUp'});
    expect(onChange).toHaveBeenLastCalledWith(2);

    rerender(
      <NumberInput label="Amount" value={null} onChange={onChange} max={8} />,
    );
    fireEvent.keyDown(screen.getByRole('spinbutton'), {key: 'ArrowDown'});
    expect(onChange).toHaveBeenLastCalledWith(8);
  });

  it('steps an emptied draft from empty, not from the committed value', () => {
    const onChange = vi.fn();
    const {rerender} = render(
      <NumberInput label="Amount" value={5} onChange={onChange} min={2} />,
    );
    const input = screen.getByRole('spinbutton');
    fireEvent.change(input, {target: {value: ''}});
    fireEvent.keyDown(input, {key: 'ArrowUp'});
    expect(onChange).toHaveBeenLastCalledWith(2);

    rerender(
      <NumberInput label="Amount" value={5} onChange={onChange} max={8} />,
    );
    fireEvent.change(input, {target: {value: ''}});
    fireEvent.keyDown(input, {key: 'ArrowDown'});
    expect(onChange).toHaveBeenLastCalledWith(8);

    rerender(<NumberInput label="Amount" value={5} onChange={onChange} />);
    fireEvent.change(input, {target: {value: ''}});
    fireEvent.keyDown(input, {key: 'ArrowUp'});
    expect(onChange).toHaveBeenLastCalledWith(0);
  });

  it('keeps generated values integral when isIntegerOnly is set', () => {
    const onChange = vi.fn();
    render(
      <NumberInput
        label="Amount"
        value={null}
        onChange={onChange}
        min={2.5}
        isIntegerOnly
      />,
    );
    fireEvent.keyDown(screen.getByRole('spinbutton'), {key: 'ArrowUp'});
    expect(onChange).toHaveBeenCalledWith(3);
  });

  it('does not step past min or max', () => {
    const onChange = vi.fn();
    const {rerender} = render(
      <NumberInput
        label="Amount"
        value={10}
        onChange={onChange}
        min={0}
        max={10}
      />,
    );
    fireEvent.keyDown(screen.getByRole('spinbutton'), {key: 'ArrowUp'});
    expect(onChange).not.toHaveBeenCalled();

    rerender(
      <NumberInput
        label="Amount"
        value={0}
        onChange={onChange}
        min={0}
        max={10}
      />,
    );
    fireEvent.keyDown(screen.getByRole('spinbutton'), {key: 'ArrowDown'});
    expect(onChange).not.toHaveBeenCalled();
  });

  it.each(stepInteractions)(
    'clamps at a fractional max after rounding via the %s',
    (_name, interact) => {
      const onChange = vi.fn();
      render(
        <NumberInput
          label="Amount"
          value={99}
          onChange={onChange}
          max={99.99}
          hasNumberSteppers
        />,
      );

      interact(screen.getByRole('spinbutton'), 'up');

      expect(onChange).toHaveBeenCalledWith(99.99);
      expect(onChange).not.toHaveBeenCalledWith(100);
    },
  );

  it.each(stepInteractions)(
    'clamps at a fractional min after rounding via the %s',
    (_name, interact) => {
      const onChange = vi.fn();
      const min = 4e-13;
      render(
        <NumberInput
          label="Amount"
          value={0.5}
          onChange={onChange}
          min={min}
          hasNumberSteppers
        />,
      );

      interact(screen.getByRole('spinbutton'), 'down');

      expect(onChange).toHaveBeenCalledWith(min);
      expect(onChange).not.toHaveBeenCalledWith(0);
    },
  );

  it('reflects a reached fractional max in the spinbutton and stepper state', () => {
    function ControlledNumberInput() {
      const [value, setValue] = useState(99);
      return (
        <NumberInput
          label="Amount"
          value={value}
          onChange={setValue}
          max={99.99}
          hasNumberSteppers
        />
      );
    }
    render(<ControlledNumberInput />);

    const input = screen.getByRole('spinbutton');
    const increment = screen.getByRole('button', {name: 'Increment Amount'});
    expect(increment).not.toHaveAttribute('aria-disabled');

    fireEvent.click(increment);

    expect(input).toHaveValue('99.99');
    expect(input).toHaveAttribute('aria-valuenow', '99.99');
    expect(input).not.toHaveAttribute('aria-invalid');
    expect(increment).toHaveAttribute('aria-disabled', 'true');
  });

  it('allows wheel stepping by default and consumes the focused gesture', () => {
    const onScrollableWheel = vi.fn();
    const onChange = vi.fn();
    render(
      <div onWheel={onScrollableWheel}>
        <NumberInput label="Amount" value={5} onChange={onChange} />
      </div>,
    );
    const input = screen.getByRole<HTMLInputElement>('spinbutton');
    input.focus();
    const event = new WheelEvent('wheel', {
      bubbles: true,
      cancelable: true,
      deltaY: -100,
    });
    fireEvent(input, event);

    expect(onChange).toHaveBeenCalledWith(6);
    expect(event.defaultPrevented).toBe(true);
    expect(onScrollableWheel).not.toHaveBeenCalled();
  });

  it('leaves wheel scrolling alone when isWheelEnabled is false', () => {
    const onScrollableWheel = vi.fn();
    const onChange = vi.fn();
    render(
      <div onWheel={onScrollableWheel}>
        <NumberInput
          label="Amount"
          value={5}
          onChange={onChange}
          isWheelEnabled={false}
        />
      </div>,
    );
    const input = screen.getByRole<HTMLInputElement>('spinbutton');
    input.focus();
    const event = new WheelEvent('wheel', {
      bubbles: true,
      cancelable: true,
      deltaY: -100,
    });
    fireEvent(input, event);

    expect(onChange).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
    expect(onScrollableWheel).toHaveBeenCalledTimes(1);
  });

  it('updates the wheel listener when isWheelEnabled changes', () => {
    const onScrollableWheel = vi.fn();
    const onChange = vi.fn();
    const {rerender} = render(
      <div onWheel={onScrollableWheel}>
        <NumberInput
          label="Amount"
          value={5}
          onChange={onChange}
          isWheelEnabled={false}
        />
      </div>,
    );
    const input = screen.getByRole<HTMLInputElement>('spinbutton');
    input.focus();

    rerender(
      <div onWheel={onScrollableWheel}>
        <NumberInput
          label="Amount"
          value={5}
          onChange={onChange}
          isWheelEnabled
        />
      </div>,
    );
    fireEvent.wheel(input, {deltaY: -100});
    expect(onChange).toHaveBeenCalledWith(6);
    expect(onScrollableWheel).not.toHaveBeenCalled();

    onChange.mockClear();
    rerender(
      <div onWheel={onScrollableWheel}>
        <NumberInput
          label="Amount"
          value={5}
          onChange={onChange}
          isWheelEnabled={false}
        />
      </div>,
    );
    fireEvent.wheel(input, {deltaY: -100});
    expect(onChange).not.toHaveBeenCalled();
    expect(onScrollableWheel).toHaveBeenCalledTimes(1);
  });

  it('leaves wheel scrolling alone when the input is not focused', () => {
    const onScrollableWheel = vi.fn();
    const onChange = vi.fn();
    render(
      <div onWheel={onScrollableWheel}>
        <NumberInput label="Amount" value={5} onChange={onChange} />
      </div>,
    );
    const input = screen.getByRole('spinbutton');
    const event = new WheelEvent('wheel', {
      bubbles: true,
      cancelable: true,
      deltaY: 100,
    });
    fireEvent(input, event);

    expect(onChange).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
    expect(onScrollableWheel).toHaveBeenCalledTimes(1);
  });

  it('leaves modified wheel gestures alone', () => {
    const onScrollableWheel = vi.fn();
    const onChange = vi.fn();
    render(
      <div onWheel={onScrollableWheel}>
        <NumberInput label="Amount" value={5} onChange={onChange} />
      </div>,
    );
    const input = screen.getByRole<HTMLInputElement>('spinbutton');
    input.focus();
    fireEvent.wheel(input, {deltaY: -100, ctrlKey: true});

    expect(onChange).not.toHaveBeenCalled();
    expect(onScrollableWheel).toHaveBeenCalledTimes(1);
  });

  it('leaves wheel scrolling alone when the input is aria-disabled', () => {
    const onScrollableWheel = vi.fn();
    const onChange = vi.fn();
    render(
      <div onWheel={onScrollableWheel}>
        <NumberInput
          label="Amount"
          value={5}
          onChange={onChange}
          isDisabled
          disabledMessage="This value is locked"
        />
      </div>,
    );
    const input = screen.getByRole<HTMLInputElement>('spinbutton');
    input.focus();
    fireEvent.wheel(input, {deltaY: -100});

    expect(onChange).not.toHaveBeenCalled();
    expect(onScrollableWheel).toHaveBeenCalledTimes(1);
  });

  describe('hasNumberSteppers', () => {
    it('does not show stepper buttons by default', () => {
      render(<NumberInput label="Quantity" value={5} onChange={() => {}} />);
      expect(
        screen.queryByRole('button', {name: 'Increment Quantity'}),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole('button', {name: 'Decrement Quantity'}),
      ).not.toBeInTheDocument();
    });

    it('shows localized increment and decrement buttons when enabled', () => {
      render(
        <NumberInput
          label="Quantity"
          value={5}
          onChange={() => {}}
          hasNumberSteppers
        />,
      );
      expect(
        screen.getByRole('button', {name: 'Increment Quantity'}),
      ).toHaveAttribute('tabindex', '-1');
      expect(
        screen.getByRole('button', {name: 'Decrement Quantity'}),
      ).toHaveAttribute('tabindex', '-1');
    });

    it('uses the NumberInput extension icon for both stepper buttons', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      registerIcons({
        chevronDown: <svg data-testid="generic-chevron-down" />,
        'numberInput:stepperDown': <svg data-testid="number-stepper-down" />,
      });

      render(
        <NumberInput
          label="Quantity"
          value={5}
          onChange={() => {}}
          hasNumberSteppers
        />,
      );

      const stepperIcons = screen.getAllByTestId('number-stepper-down');
      expect(stepperIcons).toHaveLength(2);
      for (const icon of stepperIcons) {
        expect(icon.parentElement).toHaveAttribute('data-size', 'xsm');
      }
      expect(
        screen.queryByTestId('generic-chevron-down'),
      ).not.toBeInTheDocument();
      warnSpy.mockRestore();
    });

    it('steps the value and returns focus to the input', () => {
      const onChange = vi.fn();
      render(
        <NumberInput
          label="Quantity"
          value={5}
          onChange={onChange}
          hasNumberSteppers
        />,
      );
      const input = screen.getByRole('spinbutton');

      fireEvent.click(screen.getByRole('button', {name: 'Increment Quantity'}));
      expect(onChange).toHaveBeenLastCalledWith(6);
      expect(input).toHaveFocus();

      fireEvent.click(screen.getByRole('button', {name: 'Decrement Quantity'}));
      expect(onChange).toHaveBeenLastCalledWith(4);
      expect(input).toHaveFocus();
    });

    it('disables only the stepper at the reached boundary', () => {
      render(
        <NumberInput
          label="Quantity"
          value={10}
          onChange={() => {}}
          min={0}
          max={10}
          hasNumberSteppers
        />,
      );
      expect(
        screen.getByRole('button', {name: 'Increment Quantity'}),
      ).toHaveAttribute('aria-disabled', 'true');
      expect(
        screen.getByRole('button', {name: 'Decrement Quantity'}),
      ).not.toHaveAttribute('aria-disabled');
    });

    it('commits nothing from a click on the stepper at the reached boundary (spec:AST-085 FR2)', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(
        <NumberInput
          label="Quantity"
          value={5}
          onChange={onChange}
          min={0}
          max={10}
          hasNumberSteppers
        />,
      );
      const input = screen.getByRole('spinbutton');
      await user.clear(input);
      await user.type(input, '10');
      onChange.mockClear();
      await user.click(
        screen.getByRole('button', {name: 'Increment Quantity'}),
      );
      expect(onChange).not.toHaveBeenCalled();
    });

    describe('a held stepper', () => {
      const mousePress = {button: 0, pointerId: 1, pointerType: 'mouse'};

      beforeEach(() => {
        vi.useFakeTimers();
      });

      afterEach(() => {
        vi.useRealTimers();
      });

      function Controlled({
        onChange,
        initial = 5,
        isReadOnly,
        isDisabled,
        hasNumberSteppers = true,
      }: {
        onChange: (value: number | null) => void;
        initial?: number;
        isReadOnly?: boolean;
        isDisabled?: boolean;
        hasNumberSteppers?: boolean;
      }) {
        const [value, setValue] = useState<number | null>(initial);
        return (
          <NumberInput
            label="Quantity"
            value={value}
            max={10}
            isReadOnly={isReadOnly}
            isDisabled={isDisabled}
            hasNumberSteppers={hasNumberSteppers}
            onChange={next => {
              onChange(next);
              setValue(next);
            }}
          />
        );
      }

      it('repeats into the draft and commits once, on release', () => {
        const onChange = vi.fn();
        render(<Controlled onChange={onChange} />);
        const input = screen.getByRole('spinbutton');
        const increment = screen.getByRole('button', {
          name: 'Increment Quantity',
        });

        fireEvent.pointerDown(increment, mousePress);
        act(() => {
          vi.advanceTimersByTime(499);
        });
        expect(input).toHaveValue('5');
        // The first repeat comes at 0.5 s, the next two 250 ms and 225 ms
        // later.
        act(() => {
          vi.advanceTimersByTime(1 + 250 + 225);
        });
        expect(input).toHaveValue('8');
        expect(onChange).not.toHaveBeenCalled();

        fireEvent.pointerUp(increment, mousePress);
        fireEvent.click(increment, {detail: 1});
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenCalledWith(8);
        expect(input).toHaveValue('8');
        expect(input).toHaveFocus();
      });

      it('commits once when the pointer is canceled', () => {
        const onChange = vi.fn();
        render(<Controlled onChange={onChange} />);
        const decrement = screen.getByRole('button', {
          name: 'Decrement Quantity',
        });

        fireEvent.pointerDown(decrement, mousePress);
        act(() => {
          vi.advanceTimersByTime(500 + 250);
        });
        fireEvent.pointerCancel(decrement, mousePress);
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenCalledWith(3);
        expect(screen.getByRole('spinbutton')).toHaveValue('3');
      });

      it('stops repeating at a bound and commits the bound once', () => {
        const onChange = vi.fn();
        render(<Controlled onChange={onChange} initial={9} />);
        const increment = screen.getByRole('button', {
          name: 'Increment Quantity',
        });

        fireEvent.pointerDown(increment, mousePress);
        act(() => {
          vi.advanceTimersByTime(3000);
        });
        expect(screen.getByRole('spinbutton')).toHaveValue('10');
        fireEvent.pointerUp(increment, mousePress);
        fireEvent.click(increment, {detail: 1});
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenCalledWith(10);
      });

      it('steps and commits at once for each click', () => {
        const onChange = vi.fn();
        render(<Controlled onChange={onChange} />);
        const increment = screen.getByRole('button', {
          name: 'Increment Quantity',
        });

        for (const expected of [6, 7]) {
          fireEvent.pointerDown(increment, mousePress);
          act(() => {
            vi.advanceTimersByTime(100);
          });
          fireEvent.pointerUp(increment, mousePress);
          fireEvent.click(increment, {detail: 1});
          expect(onChange).toHaveBeenLastCalledWith(expected);
        }
        expect(onChange).toHaveBeenCalledTimes(2);
        act(() => {
          vi.advanceTimersByTime(3000);
        });
        expect(onChange).toHaveBeenCalledTimes(2);
        expect(screen.getByRole('spinbutton')).toHaveValue('7');
      });

      it('steps for a click with no pointer after a hold, such as a screen reader activation', () => {
        const onChange = vi.fn();
        render(<Controlled onChange={onChange} />);
        const increment = screen.getByRole('button', {
          name: 'Increment Quantity',
        });

        fireEvent.pointerDown(increment, mousePress);
        act(() => {
          vi.advanceTimersByTime(500);
        });
        // The release's click lands elsewhere, so the button gets none.
        fireEvent.pointerUp(increment, mousePress);
        expect(onChange).toHaveBeenLastCalledWith(6);
        fireEvent.click(increment, {detail: 0});
        expect(onChange).toHaveBeenLastCalledWith(7);
        expect(onChange).toHaveBeenCalledTimes(2);
      });

      it.each([
        ['read-only', {isReadOnly: true}],
        ['disabled', {isDisabled: true}],
      ])(
        'commits nothing when the field becomes %s during the hold',
        (_state, props) => {
          const onChange = vi.fn();
          const {rerender} = render(<Controlled onChange={onChange} />);
          const increment = screen.getByRole('button', {
            name: 'Increment Quantity',
          });

          fireEvent.pointerDown(increment, mousePress);
          act(() => {
            vi.advanceTimersByTime(500 + 250);
          });
          expect(screen.getByRole('spinbutton')).toHaveValue('7');
          rerender(<Controlled onChange={onChange} {...props} />);
          // The hold ends at once: the draft drops and stops moving.
          expect(screen.getByRole('spinbutton')).toHaveValue('5');
          act(() => {
            vi.advanceTimersByTime(2000);
          });
          expect(screen.getByRole('spinbutton')).toHaveValue('5');
          fireEvent.pointerUp(increment, mousePress);
          fireEvent.click(increment, {detail: 1});
          expect(onChange).not.toHaveBeenCalled();
          expect(screen.getByRole('spinbutton')).toHaveValue('5');
        },
      );

      it('ends the hold with no commit when the steppers go away', () => {
        const onChange = vi.fn();
        const {rerender} = render(<Controlled onChange={onChange} />);
        const increment = screen.getByRole('button', {
          name: 'Increment Quantity',
        });
        const input = screen.getByRole('spinbutton');

        fireEvent.pointerDown(increment, mousePress);
        act(() => {
          vi.advanceTimersByTime(500 + 250);
        });
        expect(input).toHaveValue('7');
        rerender(<Controlled onChange={onChange} hasNumberSteppers={false} />);
        expect(input).toHaveValue('5');
        act(() => {
          vi.advanceTimersByTime(10_000);
        });
        expect(input).toHaveValue('5');
        fireEvent.blur(input);
        expect(onChange).not.toHaveBeenCalled();
      });

      it('holds a pen press with no text selection or callout, until it ends', () => {
        const onChange = vi.fn();
        render(<Controlled onChange={onChange} />);
        const increment = screen.getByRole('button', {
          name: 'Increment Quantity',
        });
        const penPress = {...mousePress, pointerType: 'pen'};
        const refused = (type: string) =>
          !increment.dispatchEvent(
            new Event(type, {bubbles: true, cancelable: true}),
          );

        fireEvent.pointerDown(increment, penPress);
        act(() => {
          vi.advanceTimersByTime(500 + 250);
        });
        expect(screen.getByRole('spinbutton')).toHaveValue('7');
        expect(refused('selectstart')).toBe(true);
        expect(refused('contextmenu')).toBe(true);
        fireEvent.pointerUp(increment, penPress);
        fireEvent.click(increment, {detail: 1});
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenCalledWith(7);
        expect(refused('selectstart')).toBe(false);
        expect(refused('contextmenu')).toBe(false);
      });

      it("lets a second pointer's press replace a running hold", () => {
        const onChange = vi.fn();
        render(<Controlled onChange={onChange} />);
        const increment = screen.getByRole('button', {
          name: 'Increment Quantity',
        });
        const decrement = screen.getByRole('button', {
          name: 'Decrement Quantity',
        });
        const penPress = {...mousePress, pointerId: 2, pointerType: 'pen'};

        fireEvent.pointerDown(increment, mousePress);
        act(() => {
          vi.advanceTimersByTime(500 + 250);
        });
        fireEvent.pointerDown(decrement, penPress);
        fireEvent.pointerUp(decrement, penPress);
        fireEvent.click(decrement, {detail: 1});
        fireEvent.pointerUp(increment, mousePress);
        fireEvent.click(increment, {detail: 1});
        const shown = screen.getByRole<HTMLInputElement>('spinbutton').value;
        act(() => {
          vi.advanceTimersByTime(5000);
        });
        // Nothing keeps stepping once both pointers are up.
        expect(screen.getByRole('spinbutton')).toHaveValue(shown);
      });

      it('lets only the holding pointer end a replaced hold', () => {
        const onChange = vi.fn();
        render(<Controlled onChange={onChange} />);
        const increment = screen.getByRole('button', {
          name: 'Increment Quantity',
        });
        const decrement = screen.getByRole('button', {
          name: 'Decrement Quantity',
        });
        const input = screen.getByRole('spinbutton');
        const penPress = {...mousePress, pointerId: 2, pointerType: 'pen'};

        fireEvent.pointerDown(increment, mousePress);
        act(() => {
          vi.advanceTimersByTime(500 + 250);
        });
        fireEvent.pointerDown(decrement, penPress);
        // The mouse lifts first; the pen's hold goes on.
        fireEvent.pointerUp(increment, mousePress);
        fireEvent.click(increment, {detail: 1});
        act(() => {
          vi.advanceTimersByTime(500 + 250);
        });
        expect(input).toHaveValue('3');
        fireEvent.pointerUp(decrement, penPress);
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenLastCalledWith(3);
        act(() => {
          vi.advanceTimersByTime(5000);
        });
        expect(input).toHaveValue('3');
      });

      it('ends a mouse hold with no commit when a finger taps a stepper', () => {
        const onChange = vi.fn();
        render(<Controlled onChange={onChange} />);
        const increment = screen.getByRole('button', {
          name: 'Increment Quantity',
        });
        const decrement = screen.getByRole('button', {
          name: 'Decrement Quantity',
        });
        const fingerPress = {...mousePress, pointerId: 3, pointerType: 'touch'};

        fireEvent.pointerDown(increment, mousePress);
        act(() => {
          vi.advanceTimersByTime(500 + 250);
        });
        expect(screen.getByRole('spinbutton')).toHaveValue('7');
        fireEvent.pointerDown(decrement, fingerPress);
        fireEvent.pointerUp(decrement, fingerPress);
        fireEvent.click(decrement, {detail: 1});
        // The tap steps from the committed value; the hold's line is gone.
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenLastCalledWith(4);
        fireEvent.pointerUp(increment, mousePress);
        fireEvent.click(increment, {detail: 1});
        act(() => {
          vi.advanceTimersByTime(5000);
        });
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(screen.getByRole('spinbutton')).toHaveValue('4');
      });

      it('shows no held value again when the field turns editable mid-hold', () => {
        const onChange = vi.fn();
        const {rerender} = render(<Controlled onChange={onChange} />);
        const increment = screen.getByRole('button', {
          name: 'Increment Quantity',
        });
        const input = screen.getByRole('spinbutton');

        fireEvent.pointerDown(increment, mousePress);
        act(() => {
          vi.advanceTimersByTime(500 + 250);
        });
        expect(input).toHaveValue('7');
        rerender(<Controlled onChange={onChange} isReadOnly />);
        rerender(<Controlled onChange={onChange} />);
        expect(input).toHaveValue('5');
        fireEvent.pointerUp(increment, mousePress);
        fireEvent.click(increment, {detail: 1});
        expect(onChange).not.toHaveBeenCalled();
        expect(input).toHaveValue('5');
      });

      it('keeps a typed draft when the field turns read-only mid-hold', () => {
        const onChange = vi.fn();
        const {rerender} = render(<Controlled onChange={onChange} />);
        const increment = screen.getByRole('button', {
          name: 'Increment Quantity',
        });
        const input = screen.getByRole('spinbutton');

        fireEvent.change(input, {target: {value: '6'}});
        fireEvent.pointerDown(increment, mousePress);
        act(() => {
          vi.advanceTimersByTime(500 + 250);
        });
        expect(input).toHaveValue('8');
        rerender(<Controlled onChange={onChange} isReadOnly />);
        fireEvent.pointerUp(increment, mousePress);
        fireEvent.click(increment, {detail: 1});
        expect(onChange).not.toHaveBeenCalled();
        expect(input).toHaveValue('6');
      });

      it('ends a mouse hold with no commit at a context request, and opens the menu', () => {
        const onChange = vi.fn();
        render(<Controlled onChange={onChange} />);
        const decrement = screen.getByRole('button', {
          name: 'Decrement Quantity',
        });
        const input = screen.getByRole('spinbutton');

        // A macOS Control-click is a primary-button press.
        fireEvent.pointerDown(decrement, mousePress);
        act(() => {
          vi.advanceTimersByTime(500 + 250);
        });
        expect(input).toHaveValue('3');
        // fireEvent returns false when a handler refuses the event.
        expect(fireEvent.contextMenu(decrement)).toBe(true);
        expect(input).toHaveValue('5');
        act(() => {
          vi.advanceTimersByTime(5000);
        });
        fireEvent.pointerUp(decrement, mousePress);
        fireEvent.click(decrement, {detail: 1});
        expect(onChange).not.toHaveBeenCalled();
        expect(input).toHaveValue('5');
      });

      it('steps nothing on a click after a context request ends a hold', () => {
        const onChange = vi.fn();
        render(<Controlled onChange={onChange} />);
        const decrement = screen.getByRole('button', {
          name: 'Decrement Quantity',
        });

        fireEvent.pointerDown(decrement, mousePress);
        expect(fireEvent.contextMenu(decrement)).toBe(true);
        fireEvent.click(decrement, {detail: 1});
        fireEvent.pointerUp(decrement, mousePress);
        fireEvent.click(decrement, {detail: 1});
        // The menu may take the pointer's capture before its click.
        fireEvent.pointerDown(decrement, mousePress);
        expect(fireEvent.contextMenu(decrement)).toBe(true);
        fireEvent.lostPointerCapture(decrement, mousePress);
        fireEvent.click(decrement, {detail: 1});
        act(() => {
          vi.advanceTimersByTime(5000);
        });
        expect(onChange).not.toHaveBeenCalled();
        expect(screen.getByRole('spinbutton')).toHaveValue('5');
      });

      it('shows a held value as valid after an invalid typed draft', () => {
        const onChange = vi.fn();
        render(<Controlled onChange={onChange} />);
        const increment = screen.getByRole('button', {
          name: 'Increment Quantity',
        });
        const input = screen.getByRole('spinbutton');

        fireEvent.change(input, {target: {value: 'abc'}});
        fireEvent.keyDown(input, {key: 'Enter'});
        expect(input).toHaveAttribute('aria-invalid', 'true');
        fireEvent.pointerDown(increment, mousePress);
        act(() => {
          vi.advanceTimersByTime(500);
        });
        expect(input).toHaveValue('6');
        expect(input).not.toHaveAttribute('aria-invalid');
        fireEvent.pointerUp(increment, mousePress);
        expect(onChange).toHaveBeenCalledWith(6);
      });

      it('enables the other stepper as a hold leaves a bound', () => {
        const onChange = vi.fn();
        render(<Controlled onChange={onChange} initial={10} />);
        const increment = screen.getByRole('button', {
          name: 'Increment Quantity',
        });
        const decrement = screen.getByRole('button', {
          name: 'Decrement Quantity',
        });

        expect(increment).toHaveAttribute('aria-disabled', 'true');
        fireEvent.pointerDown(decrement, mousePress);
        act(() => {
          vi.advanceTimersByTime(500 + 250);
        });
        expect(screen.getByRole('spinbutton')).toHaveValue('8');
        expect(increment).not.toHaveAttribute('aria-disabled');
        fireEvent.pointerUp(decrement, mousePress);
        expect(onChange).toHaveBeenCalledWith(8);
      });

      it('keeps the single step of a finger press', () => {
        const onChange = vi.fn();
        render(<Controlled onChange={onChange} />);
        const increment = screen.getByRole('button', {
          name: 'Increment Quantity',
        });
        const fingerPress = {...mousePress, pointerType: 'touch'};

        fireEvent.pointerDown(increment, fingerPress);
        act(() => {
          vi.advanceTimersByTime(3000);
        });
        expect(screen.getByRole('spinbutton')).toHaveValue('5');
        fireEvent.pointerUp(increment, fingerPress);
        fireEvent.click(increment, {detail: 1});
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenCalledWith(6);
      });
    });

    it('disables both steppers with the input', () => {
      render(
        <NumberInput
          label="Quantity"
          value={5}
          onChange={() => {}}
          hasNumberSteppers
          isDisabled
        />,
      );
      expect(
        screen.getByRole('button', {name: 'Increment Quantity'}),
      ).toHaveAttribute('aria-disabled', 'true');
      expect(
        screen.getByRole('button', {name: 'Decrement Quantity'}),
      ).toHaveAttribute('aria-disabled', 'true');
    });
  });
});

describe('NumberInput disabled theme state', () => {
  it('reflects disabled on the root target so themes can gate paint on it', () => {
    const {container} = render(
      <NumberInput
        label="Quantity"
        value={null}
        onChange={() => {}}
        isDisabled
      />,
    );
    const root = container.querySelector('.astryx-number-input');
    expect(root).toHaveAttribute('data-disabled', 'disabled');
  });

  it('omits data-disabled when enabled, like status does', () => {
    const {container} = render(
      <NumberInput label="Quantity" value={null} onChange={() => {}} />,
    );
    const root = container.querySelector('.astryx-number-input');
    expect(root).not.toHaveAttribute('data-disabled');
  });
});

describe('NumberInput readonly theme state', () => {
  it('reflects readonly on the root target so themes can gate paint on it', () => {
    const {container} = render(
      <NumberInput label="Qty" value={1} onChange={() => {}} isReadOnly />,
    );
    const root = container.querySelector('.astryx-number-input');
    expect(root).toHaveAttribute('data-readonly', 'readonly');
  });

  it('omits data-readonly when editable', () => {
    const {container} = render(
      <NumberInput label="Qty" value={1} onChange={() => {}} />,
    );
    const root = container.querySelector('.astryx-number-input');
    expect(root).not.toHaveAttribute('data-readonly');
  });
});

describe('NumberInput stepper padding coupling', () => {
  function generateThemeTestCSS(theme: Parameters<typeof generateThemeCSS>[0]) {
    const {prose, component} = generateThemeCSS(theme);
    return [prose, component].filter(Boolean).join('\n\n');
  }

  // The chains the wrapper and the stepper column both read. Spelled out here
  // rather than imported so the test pins the actual token names a theme sets:
  // if the chain is renamed or a level is dropped, this fails.
  const BLOCK_START =
    'var(--astryx-number-input-padding-block-start, var(--astryx-number-input-padding, var(--spacing-1)))';
  const BLOCK_END =
    'var(--astryx-number-input-padding-block-end, var(--astryx-number-input-padding, var(--spacing-1)))';

  // jsdom re-serializes a var() chain without the spaces after its commas.
  const noSpace = (value: string) => value.replace(/\s+/g, '');

  it('reads its padding from the public number-input padding tokens', () => {
    const {container} = render(
      <NumberInput
        label="Quantity"
        value={5}
        onChange={() => {}}
        hasNumberSteppers
      />,
    );
    const root = container.querySelector('.astryx-number-input') as HTMLElement;
    // Read as physical properties: StyleX compiles the block-axis logical
    // properties to `padding-top`/`padding-bottom` (identical in every
    // horizontal writing mode). Per side, not through the shared field base's
    // `paddingBlock` shorthand, so each edge can be cancelled on its own.
    const wrapper = getComputedStyle(root);
    expect(noSpace(wrapper.paddingTop)).toBe(noSpace(BLOCK_START));
    expect(noSpace(wrapper.paddingBottom)).toBe(noSpace(BLOCK_END));

    // The column cancels the wrapper's block padding by reading the same
    // tokens — not a hardcoded default — so it stays flush when a theme
    // changes the padding. The column is the stepper buttons' direct parent.
    const steppers = container.querySelector(
      'button[aria-label="Increment Quantity"]',
    )?.parentElement as HTMLElement;
    const column = getComputedStyle(steppers);
    expect(noSpace(column.marginTop)).toBe(
      noSpace(`calc(-1 * ${BLOCK_START})`),
    );
    expect(noSpace(column.marginBottom)).toBe(
      noSpace(`calc(-1 * ${BLOCK_END})`),
    );
  });

  // jsdom cannot resolve the @layer cascade, so the generated CSS is the
  // proof. Each case is a spelling of the SAME declaration: the column has to
  // track all of them, not just the one the component happened to name.
  describe('a themed padding reaches the steppers in every spelling', () => {
    it.each([
      [
        'the padding shorthand, two values',
        {padding: '14px 20px'},
        [
          '--astryx-number-input-padding-block-start: 14px',
          '--astryx-number-input-padding-block-end: 14px',
          '--astryx-number-input-padding-inline: 20px',
        ],
      ],
      [
        'the padding shorthand, one value',
        {padding: '10px'},
        ['--astryx-number-input-padding: 10px'],
      ],
      [
        'the block/inline longhands',
        {paddingBlock: '10px', paddingInline: '20px'},
        [
          '--astryx-number-input-padding-block-start: 10px',
          '--astryx-number-input-padding-block-end: 10px',
          '--astryx-number-input-padding-inline: 20px',
        ],
      ],
      [
        'a single edge longhand',
        {paddingBlockStart: '12px'},
        ['--astryx-number-input-padding-block-start: 12px'],
      ],
      [
        // A single var carrying "4px 12px" would make the column's
        // calc(-1 * …) invalid and drop the margin outright; the expansion
        // splits the two values into their own edges instead.
        'an asymmetric block padding',
        {paddingBlock: '4px 12px'},
        [
          '--astryx-number-input-padding-block-start: 4px',
          '--astryx-number-input-padding-block-end: 12px',
        ],
      ],
      [
        // `paddingTop` is `paddingBlockStart` in every horizontal writing
        // mode, so it normalizes onto the same tokens. The physical inline
        // pair is deliberately not mapped — see generateThemeRules.
        'the physical block longhands',
        {paddingTop: '14px', paddingBottom: '6px'},
        [
          '--astryx-number-input-padding-block-start: 14px',
          '--astryx-number-input-padding-block-end: 6px',
        ],
      ],
    ])('%s', (_label, base, expected) => {
      const theme = defineTheme({
        name: 'number-input-padding-spelling-test',
        components: {'number-input': {base}},
      });
      const css = generateThemeTestCSS(theme);
      for (const declaration of expected) {
        expect(css).toContain(declaration);
      }
      // The expansion consumes the padding: a raw declaration left on the
      // wrapper is padding the column cannot see, which is the gap itself.
      expect(css).not.toMatch(
        /^\s*padding(-block|-inline|-top|-bottom)?(-start|-end)?:/m,
      );
    });
  });

  it('carries a themed border radius to the stepper column corners', () => {
    // The column's outer corners read --_field-radius. Emitting only
    // `border-radius` on the wrapper rounds the field and leaves the steppers
    // at the default radius, which is visible wherever the two differ.
    const theme = defineTheme({
      name: 'number-input-radius-test',
      components: {'number-input': {base: {borderRadius: '2px'}}},
    });
    const css = generateThemeTestCSS(theme);
    expect(css).toContain('--_field-radius: 2px');
    expect(css).toContain('border-radius: 2px');
  });
});

// =============================================================================
// Family-aligned isLoading + changeAction (input-field family FR5/FR6)
// =============================================================================

describe('NumberInput changeAction and isLoading', () => {
  function createDeferred() {
    let resolve!: () => void;
    const promise = new Promise<void>(r => {
      resolve = r;
    });
    return {promise, resolve};
  }

  function DeferredOwner({
    initialValue,
    onSave,
    hasClear,
  }: {
    initialValue: number | null;
    onSave: (value: number | null) => Promise<void>;
    hasClear?: true;
  }) {
    const [value, setValue] = useState<number | null>(initialValue);
    const handleSave = async (next: number | null) => {
      await onSave(next);
      setValue(next);
    };
    if (hasClear) {
      return (
        <NumberInput
          label="Seats"
          value={value}
          hasClear
          hasNumberSteppers
          onChange={() => {}}
          changeAction={handleSave}
        />
      );
    }
    return (
      <NumberInput
        label="Seats"
        value={value ?? 0}
        hasNumberSteppers
        onChange={() => {}}
        changeAction={handleSave}
      />
    );
  }

  it('shows a spinner and aria-busy when isLoading is true', () => {
    render(
      <NumberInput label="Amount" value={42} onChange={vi.fn()} isLoading />,
    );
    const input = screen.getByRole('spinbutton');
    expect(input).toHaveAttribute('aria-busy', 'true');
    expect(document.querySelector('.astryx-spinner')).toBeInTheDocument();
  });

  it('does not show spinner or aria-busy when value is NaN at rest', () => {
    render(<NumberInput label="Amount" value={NaN} onChange={vi.fn()} />);
    const input = screen.getByRole('spinbutton');
    expect(input).not.toHaveAttribute('aria-busy');
    expect(document.querySelector('.astryx-spinner')).toBeNull();
  });

  it('runs changeAction after onChange for typed input on blur', async () => {
    const calls: string[] = [];
    const onChange = vi.fn(() => calls.push('onChange'));
    const changeAction = vi.fn(async () => {
      calls.push('changeAction');
    });

    render(
      <NumberInput
        label="Amount"
        value={1}
        onChange={onChange}
        changeAction={changeAction}
      />,
    );

    const input = screen.getByRole<HTMLInputElement>('spinbutton');
    fireEvent.change(input, {target: {value: '15'}});
    fireEvent.blur(input);

    expect(onChange).toHaveBeenCalledExactlyOnceWith(15);
    expect(changeAction).toHaveBeenCalledExactlyOnceWith(15);
    expect(calls).toEqual(['onChange', 'changeAction']);
  });

  it('runs changeAction after onChange for typed input on Enter', async () => {
    const calls: string[] = [];
    const onChange = vi.fn(() => calls.push('onChange'));
    const changeAction = vi.fn(async () => {
      calls.push('changeAction');
    });

    render(
      <NumberInput
        label="Amount"
        value={1}
        onChange={onChange}
        changeAction={changeAction}
      />,
    );

    const input = screen.getByRole<HTMLInputElement>('spinbutton');
    fireEvent.change(input, {target: {value: '25'}});
    fireEvent.keyDown(input, {key: 'Enter'});

    expect(onChange).toHaveBeenCalledExactlyOnceWith(25);
    expect(changeAction).toHaveBeenCalledExactlyOnceWith(25);
    expect(calls).toEqual(['onChange', 'changeAction']);
  });

  it('runs changeAction after onChange on stepper buttons', async () => {
    const calls: string[] = [];
    const onChange = vi.fn(() => calls.push('onChange'));
    const changeAction = vi.fn(async () => {
      calls.push('changeAction');
    });

    render(
      <NumberInput
        label="Amount"
        value={5}
        hasNumberSteppers
        onChange={onChange}
        changeAction={changeAction}
      />,
    );

    const incrementButton = screen.getByLabelText(/increment/i);
    fireEvent.click(incrementButton);

    expect(onChange).toHaveBeenCalledExactlyOnceWith(6);
    expect(changeAction).toHaveBeenCalledExactlyOnceWith(6);
    expect(calls).toEqual(['onChange', 'changeAction']);
  });

  it('runs changeAction after onChange on clear button with null', async () => {
    const calls: string[] = [];
    const onChange = vi.fn(() => calls.push('onChange'));
    const changeAction = vi.fn(async () => {
      calls.push('changeAction');
    });

    render(
      <NumberInput
        label="Amount"
        value={5}
        hasClear
        onChange={onChange}
        changeAction={changeAction}
      />,
    );

    const clearButton = screen.getByLabelText(/clear/i);
    fireEvent.click(clearButton);

    expect(onChange).toHaveBeenCalledExactlyOnceWith(null);
    expect(changeAction).toHaveBeenCalledExactlyOnceWith(null);
    expect(calls).toEqual(['onChange', 'changeAction']);
  });

  it('runs changeAction after onChange when held stepper is released', async () => {
    vi.useFakeTimers();
    try {
      const calls: string[] = [];
      const onChange = vi.fn(() => calls.push('onChange'));
      const changeAction = vi.fn(async () => {
        calls.push('changeAction');
      });

      render(
        <NumberInput
          label="Amount"
          value={5}
          hasNumberSteppers
          onChange={onChange}
          changeAction={changeAction}
        />,
      );

      const increment = screen.getByLabelText(/increment/i);
      const mousePress = {button: 0, pointerId: 1, pointerType: 'mouse'};

      fireEvent.pointerDown(increment, mousePress);
      act(() => {
        vi.advanceTimersByTime(500 + 250);
      });
      fireEvent.pointerUp(increment, mousePress);

      expect(onChange).toHaveBeenCalledExactlyOnceWith(7);
      expect(changeAction).toHaveBeenCalledExactlyOnceWith(7);
      expect(calls).toEqual(['onChange', 'changeAction']);
    } finally {
      vi.useRealTimers();
    }
  });

  it('runs changeAction after onChange when draft is emptied on blur and Enter', async () => {
    // 1. Emptied on blur
    const blurCalls: string[] = [];
    const onBlurChange = vi.fn(() => blurCalls.push('onChange'));
    const onBlurAction = vi.fn(async () => {
      blurCalls.push('changeAction');
    });

    const {unmount} = render(
      <NumberInput
        label="Amount"
        value={10}
        hasClear
        onChange={onBlurChange}
        changeAction={onBlurAction}
      />,
    );

    const blurInput = screen.getByRole<HTMLInputElement>('spinbutton');
    fireEvent.change(blurInput, {target: {value: ''}});
    fireEvent.blur(blurInput);

    expect(onBlurChange).toHaveBeenCalledExactlyOnceWith(null);
    expect(onBlurAction).toHaveBeenCalledExactlyOnceWith(null);
    expect(blurCalls).toEqual(['onChange', 'changeAction']);

    unmount();

    // 2. Emptied on Enter
    const enterCalls: string[] = [];
    const onEnterChange = vi.fn(() => enterCalls.push('onChange'));
    const onEnterAction = vi.fn(async () => {
      enterCalls.push('changeAction');
    });

    render(
      <NumberInput
        label="Amount"
        value={10}
        hasClear
        onChange={onEnterChange}
        changeAction={onEnterAction}
      />,
    );

    const enterInput = screen.getByRole<HTMLInputElement>('spinbutton');
    fireEvent.change(enterInput, {target: {value: ''}});
    fireEvent.keyDown(enterInput, {key: 'Enter'});

    expect(onEnterChange).toHaveBeenCalledExactlyOnceWith(null);
    expect(onEnterAction).toHaveBeenCalledExactlyOnceWith(null);
    expect(enterCalls).toEqual(['onChange', 'changeAction']);
  });

  it('presents proposed value optimistically while changeAction is pending', async () => {
    const deferred = createDeferred();
    const onSave = vi.fn(async () => deferred.promise);

    render(<DeferredOwner initialValue={2} onSave={onSave} />);

    const input = screen.getByRole<HTMLInputElement>('spinbutton');
    const increment = screen.getByLabelText(/increment/i);

    expect(input.value).toBe('2');
    expect(input).toHaveAttribute('aria-valuenow', '2');
    expect(input).not.toHaveAttribute('aria-busy');

    // Step 1: 2 -> 3
    fireEvent.click(increment);

    expect(input.value).toBe('3');
    expect(input).toHaveAttribute('aria-valuenow', '3');
    expect(input).toHaveAttribute('aria-busy', 'true');
    expect(onSave).toHaveBeenCalledWith(3);

    // Step 2 during in-flight action: advances from 3 -> 4
    fireEvent.click(increment);
    expect(input.value).toBe('4');
    expect(input).toHaveAttribute('aria-valuenow', '4');

    // Settle async save
    await act(async () => {
      deferred.resolve();
    });

    expect(input).not.toHaveAttribute('aria-busy');
  });

  it.each([
    ['without formatValue', undefined, undefined],
    ['with formatValue', (value: number) => `${value} seats`, '3 seats'],
  ] as const)(
    'submits the proposed number while a save is pending, %s',
    async (_name, formatValue, valueText) => {
      const deferred = createDeferred();
      const submitted: (FormDataEntryValue | null)[] = [];
      function PendingForm() {
        const [value, setValue] = useState(2);
        return (
          <form
            data-testid="form"
            onSubmit={event => {
              event.preventDefault();
              submitted.push(new FormData(event.currentTarget).get('seats'));
            }}>
            <NumberInput
              label="Seats"
              htmlName="seats"
              value={value}
              formatValue={formatValue}
              hasNumberSteppers
              onChange={() => {}}
              changeAction={async next => {
                await deferred.promise;
                setValue(next);
              }}
            />
          </form>
        );
      }
      render(<PendingForm />);
      const input = screen.getByRole<HTMLInputElement>('spinbutton');

      fireEvent.click(screen.getByLabelText(/increment/i));
      expect(input).toHaveAttribute('aria-busy', 'true');
      expect(input).toHaveAttribute('aria-valuenow', '3');
      if (valueText == null) {
        expect(input).not.toHaveAttribute('aria-valuetext');
      } else {
        expect(input).toHaveAttribute('aria-valuetext', valueText);
      }
      fireEvent.submit(screen.getByTestId('form'));
      expect(submitted).toEqual(['3']);

      await act(async () => {
        deferred.resolve();
      });
      expect(input).not.toHaveAttribute('aria-busy');
      fireEvent.submit(screen.getByTestId('form'));
      expect(submitted).toEqual(['3', '3']);
    },
  );

  it('does not show duplicate spinners when both isLoading and changeAction are active', () => {
    const deferred = createDeferred();
    render(
      <NumberInput
        label="Amount"
        value={2}
        isLoading
        hasNumberSteppers
        onChange={vi.fn()}
        changeAction={async () => deferred.promise}
      />,
    );

    const increment = screen.getByLabelText(/increment/i);
    fireEvent.click(increment);

    const spinners = document.querySelectorAll('.astryx-spinner');
    expect(spinners).toHaveLength(1);
  });
});
