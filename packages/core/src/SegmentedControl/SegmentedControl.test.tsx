// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file SegmentedControl.test.tsx
 * @input Uses vitest, @testing-library/react, SegmentedControl components
 * @output Component-specific callback, composition, layout, optional-key, and
 *   styling tests. Shared radio-group role, name, state, focus, and adopted
 *   interactions live in RadioList/__tests__/RadioGroup.a11y.*.
 * @position Component-owned regression tests that do not duplicate the reusable
 *   radio-group contract.
 *
 * SYNC: When SegmentedControl components change, update tests to match new behavior
 */

import {StrictMode, useState, type ComponentProps} from 'react';
import * as stylex from '@stylexjs/stylex';
import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest';
import {
  act,
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {hasPressedArm} from '../__tests__/pressState';
import {__resetInteractionModalityForTest} from '../utils/interactionModality';
import {SegmentedControl, type SegmentedControlProps} from './SegmentedControl';
import type {SegmentedControlContextValue} from './SegmentedControlContext';
import {SegmentedControlItem} from './SegmentedControlItem';
import {SizeProvider} from '../SizeContext/SizeContext';
import {Toolbar} from '../Toolbar/Toolbar';
import {colorVars, fontWeightVars} from '../theme/tokens.stylex';
import {stubMatchMedia} from '../__tests__/stubMatchMedia';

// Each property is also set by one of the segment's own styles: the base,
// the size, the fill layout, the icon-only segment, the selected state, the
// hover overlay, the disabled state and the touch presentation.
const callerStyles = stylex.create({
  segment: {
    justifyContent: 'flex-start',
    whiteSpace: 'normal',
    height: '40px',
    fontWeight: fontWeightVars['--font-weight-normal'],
    backgroundColor: colorVars['--color-background-muted'],
    color: colorVars['--color-text-accent'],
    transitionProperty: 'opacity',
    flexShrink: 1,
  },
});
import {
  getAllInjectedCss,
  getForcedColorsRules,
} from '../__tests__/forcedColors';
import {getTooltip, tooltipTextOnHover} from '../__tests__/tooltipDescription';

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
    return originalMatches.call(this, selector);
  };
});

describe('SegmentedControl', () => {
  it('gives a Latin label its own direction, so a cut label keeps its start, and gives a right-to-left label its own right-to-left direction', () => {
    render(
      <div dir="rtl">
        <SegmentedControl value="month" onChange={() => {}} label="Range">
          <SegmentedControlItem value="month" label="Monthly" />
          <SegmentedControlItem value="week" label="שבועי" />
          <SegmentedControlItem value="new" label="iPhone جديد" />
        </SegmentedControl>
      </div>,
    );
    expect(screen.getByText('Monthly')).toHaveAttribute('dir', 'ltr');
    expect(screen.getByText('שבועי')).toHaveAttribute('dir', 'rtl');
    expect(screen.getByText('iPhone جديد')).not.toHaveAttribute('dir');
    expect(screen.getByRole('radio', {name: 'Monthly'})).toBeTruthy();
  });

  it('calls onChange when an item is clicked', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();

    render(
      <SegmentedControl value="grid" onChange={handleChange} label="View mode">
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem value="list" label="List" />
      </SegmentedControl>,
    );

    await user.click(screen.getByRole('radio', {name: 'List'}));
    expect(handleChange).toHaveBeenCalledWith('list');
  });

  it('keeps a clicked later segment selected where nothing has layout, as in a unit test', async () => {
    const user = userEvent.setup();
    function View() {
      const [value, setValue] = useState('list');
      return (
        <SegmentedControl value={value} onChange={setValue} label="View mode">
          <SegmentedControlItem value="grid" label="Grid" />
          <SegmentedControlItem value="list" label="List" />
          <SegmentedControlItem value="board" label="Board" />
        </SegmentedControl>
      );
    }
    render(<View />);
    await user.click(screen.getByRole('radio', {name: 'Board'}));
    expect(screen.getByRole('radio', {name: 'Board'})).toHaveAttribute(
      'aria-checked',
      'true',
    );
    // Past the wait for the browser's own click.
    await act(async () => new Promise(resolve => setTimeout(resolve, 400)));
    expect(screen.getByRole('radio', {name: 'Board'})).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  it('does not call onChange when clicking the already-selected item', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();

    render(
      <SegmentedControl value="grid" onChange={handleChange} label="View mode">
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem value="list" label="List" />
      </SegmentedControl>,
    );

    await user.click(screen.getByRole('radio', {name: 'Grid'}));
    expect(handleChange).not.toHaveBeenCalled();
  });

  it('updates aria-checked when value changes', () => {
    const {rerender} = render(
      <SegmentedControl value="grid" onChange={() => {}} label="View mode">
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem value="list" label="List" />
      </SegmentedControl>,
    );

    expect(screen.getByRole('radio', {name: 'Grid'})).toHaveAttribute(
      'aria-checked',
      'true',
    );

    rerender(
      <SegmentedControl value="list" onChange={() => {}} label="View mode">
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem value="list" label="List" />
      </SegmentedControl>,
    );

    expect(screen.getByRole('radio', {name: 'Grid'})).toHaveAttribute(
      'aria-checked',
      'false',
    );
    expect(screen.getByRole('radio', {name: 'List'})).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  it('renders with different sizes', () => {
    const {rerender} = render(
      <SegmentedControl
        value="grid"
        onChange={() => {}}
        label="View mode"
        size="sm">
        <SegmentedControlItem value="grid" label="Grid" />
      </SegmentedControl>,
    );
    expect(screen.getByRole('radio', {name: 'Grid'})).toBeInTheDocument();

    rerender(
      <SegmentedControl
        value="grid"
        onChange={() => {}}
        label="View mode"
        size="lg">
        <SegmentedControlItem value="grid" label="Grid" />
      </SegmentedControl>,
    );
    expect(screen.getByRole('radio', {name: 'Grid'})).toBeInTheDocument();
  });

  it('renders item with icon', () => {
    render(
      <SegmentedControl value="grid" onChange={() => {}} label="View mode">
        <SegmentedControlItem
          value="grid"
          label="Grid"
          icon={<span data-testid="icon">G</span>}
        />
      </SegmentedControl>,
    );

    expect(screen.getByTestId('icon')).toBeInTheDocument();
  });

  it('renders icon-only item with aria-label from label prop', () => {
    render(
      <SegmentedControl value="grid" onChange={() => {}} label="View mode">
        <SegmentedControlItem
          value="grid"
          label="Grid view"
          isLabelHidden
          icon={<span data-testid="icon">G</span>}
        />
      </SegmentedControl>,
    );

    const radio = screen.getByRole('radio', {name: 'Grid view'});
    expect(radio).toBeInTheDocument();
    expect(radio).toHaveAttribute('aria-label', 'Grid view');
    // Label text should not be visible
    expect(screen.queryByText('Grid view')).not.toBeInTheDocument();
  });

  it('keeps hug layout content-sized inside a stretching flex parent', () => {
    render(
      <div style={{display: 'flex', flexDirection: 'column'}}>
        <SegmentedControl value="grid" onChange={() => {}} label="View mode">
          <SegmentedControlItem value="grid" label="Grid" />
          <SegmentedControlItem value="list" label="List" />
        </SegmentedControl>
      </div>,
    );

    expect(getComputedStyle(screen.getByRole('radiogroup')).width).toBe(
      'fit-content',
    );
  });

  it('fill layout overrides the intrinsic control width', () => {
    render(
      <SegmentedControl
        value="grid"
        onChange={() => {}}
        label="View mode"
        layout="fill">
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem value="list" label="List" />
      </SegmentedControl>,
    );

    expect(getComputedStyle(screen.getByRole('radiogroup')).width).toBe('100%');
  });

  it('fill items can shrink and truncate long labels', () => {
    render(
      <SegmentedControl
        value="grid"
        onChange={() => {}}
        label="View mode"
        layout="fill">
        <SegmentedControlItem
          value="grid"
          label="A very long segment label that should truncate"
        />
        <SegmentedControlItem value="list" label="List" />
        <SegmentedControlItem value="table" label="Table" />
      </SegmentedControl>,
    );

    const button = screen.getByRole('radio', {name: /very long/});
    const label = screen.getByText(
      'A very long segment label that should truncate',
    );

    // The button (flex child) must allow shrinking below content size
    const buttonStyle = getComputedStyle(button);
    expect(buttonStyle.minWidth).toBe('0');

    // The label span must set up text truncation
    const labelStyle = getComputedStyle(label);
    expect(labelStyle.overflow).toBe('hidden');
    expect(labelStyle.textOverflow).toBe('ellipsis');
  });

  it('caps the hug layout at its container and lets segments truncate', () => {
    render(
      <SegmentedControl value="grid" onChange={() => {}} label="View mode">
        <SegmentedControlItem
          value="grid"
          label="A very long segment label that should truncate"
        />
        <SegmentedControlItem value="list" label="List" />
        <SegmentedControlItem
          value="icon"
          label="Icon"
          icon={<span>*</span>}
          isLabelHidden
        />
      </SegmentedControl>,
    );

    const group = getComputedStyle(screen.getByRole('radiogroup'));
    expect(group.width).toBe('fit-content');
    expect(group.maxWidth).toBe('100%');
    expect(group.minWidth).toBe('0');

    const segment = screen.getByRole('radio', {name: /very long/});
    expect(getComputedStyle(segment).minWidth).toBe('0');
    expect(getComputedStyle(segment).flexShrink).not.toBe('0');

    // Icon-only segments have nothing to truncate and keep their size.
    const iconOnly = screen.getByRole('radio', {name: 'Icon'});
    expect(getComputedStyle(iconOnly).flexShrink).toBe('0');
  });

  it('keeps the content-sized hug layout from #6643 while adding the cap', () => {
    // #6643 stops a stretching column from widening hug; the cap must not
    // undo that. Both declarations coexist: fit-content sizes it, the cap
    // only applies when the container is narrower than the content.
    render(
      <div style={{display: 'flex', flexDirection: 'column'}}>
        <SegmentedControl value="grid" onChange={() => {}} label="View mode">
          <SegmentedControlItem value="grid" label="Grid" />
          <SegmentedControlItem value="list" label="List" />
        </SegmentedControl>
      </div>,
    );
    const group = getComputedStyle(screen.getByRole('radiogroup'));
    expect(group.width).toBe('fit-content');
    expect(group.maxWidth).toBe('100%');
    expect(group.display).toBe('inline-flex');
  });

  it('lets a fill control yield to a narrow row too', () => {
    render(
      <SegmentedControl
        value="grid"
        onChange={() => {}}
        label="View mode"
        layout="fill">
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem value="list" label="List" />
      </SegmentedControl>,
    );
    const group = getComputedStyle(screen.getByRole('radiogroup'));
    expect(group.width).toBe('100%');
    expect(group.minWidth).toBe('0');
    expect(group.maxWidth).toBe('100%');
  });

  it('truncates the label of an icon-and-label segment but keeps its icon', () => {
    render(
      <SegmentedControl value="grid" onChange={() => {}} label="View mode">
        <SegmentedControlItem
          value="grid"
          label="Grid with thumbnails and captions"
          icon={<span data-testid="grid-icon">#</span>}
        />
        <SegmentedControlItem value="list" label="List" />
      </SegmentedControl>,
    );
    const segment = screen.getByRole('radio', {name: /Grid with/});
    expect(getComputedStyle(segment).minWidth).toBe('0');
    // Icon + label is not icon-only: the segment itself still shrinks.
    expect(getComputedStyle(segment).flexShrink).not.toBe('0');
    const iconWrapper = screen.getByTestId('grid-icon').parentElement!;
    expect(getComputedStyle(iconWrapper).flexShrink).toBe('0');
    const label = screen.getByText('Grid with thumbnails and captions');
    expect(getComputedStyle(label).textOverflow).toBe('ellipsis');
  });

  it('does not cap a control whose segments are all icon-only', () => {
    // Nothing in it can shrink, so a cap would only leave the last segments
    // hanging outside the control's track in a too-narrow container.
    render(
      <SegmentedControl value="list" onChange={() => {}} label="View mode">
        <SegmentedControlItem
          value="list"
          label="List"
          icon={<span>=</span>}
          isLabelHidden
        />
        <SegmentedControlItem
          value="board"
          label="Board"
          icon={<span>#</span>}
          isLabelHidden
        />
      </SegmentedControl>,
    );
    const group = getComputedStyle(screen.getByRole('radiogroup'));
    expect(group.width).toBe('fit-content');
    expect(group.maxWidth).toBe('none');
    // No min-size reset either, so a flex row cannot squeeze it.
    expect(group.minWidth).toBe('auto');
    for (const radio of screen.getAllByRole('radio')) {
      expect(getComputedStyle(radio).flexShrink).toBe('0');
    }
  });

  it('promotes the first enabled item when the value matches no item and the first is disabled', () => {
    render(
      <SegmentedControl
        value="nonexistent"
        onChange={() => {}}
        label="View mode">
        <SegmentedControlItem value="grid" label="Grid" isDisabled />
        <SegmentedControlItem value="list" label="List" />
        <SegmentedControlItem value="table" label="Table" />
      </SegmentedControl>,
    );

    // The disabled first item is skipped; the first ENABLED radio is tabbable.
    expect(screen.getByRole('radio', {name: 'List'})).toHaveAttribute(
      'tabIndex',
      '0',
    );
  });
});

describe('SegmentedControl Tab stop (spec:AST-085 FR1)', () => {
  function tabStops() {
    return screen
      .getAllByRole('radio')
      .filter(radio => radio.tabIndex === 0)
      .map(radio => radio.textContent);
  }

  it('keeps one Tab stop on the selected segment of a control disabled without a reason', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <>
        <button type="button">Before</button>
        <SegmentedControl
          label="View"
          value="list"
          onChange={onChange}
          isDisabled>
          <SegmentedControlItem value="grid" label="Grid" />
          <SegmentedControlItem value="list" label="List" />
        </SegmentedControl>
      </>,
    );
    expect(tabStops()).toEqual(['List']);
    screen.getByRole('button', {name: 'Before'}).focus();
    await user.tab();
    const list = screen.getByRole('radio', {name: 'List'});
    expect(list).toHaveFocus();
    expect(list).toHaveAttribute('aria-disabled', 'true');
    await user.keyboard('{ArrowLeft}');
    await user.click(screen.getByRole('radio', {name: 'Grid'}));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('keeps the Tab stop on a selected segment that is disabled in an enabled control', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <>
        <button type="button">Before</button>
        <SegmentedControl label="View" value="list" onChange={onChange}>
          <SegmentedControlItem value="grid" label="Grid" />
          <SegmentedControlItem value="list" label="List" isDisabled />
          <SegmentedControlItem value="table" label="Table" />
        </SegmentedControl>
      </>,
    );
    expect(tabStops()).toEqual(['List']);
    screen.getByRole('button', {name: 'Before'}).focus();
    await user.tab();
    expect(screen.getByRole('radio', {name: 'List'})).toHaveFocus();
    expect(onChange).not.toHaveBeenCalled();
    // Arrows move from it to the enabled segment beside it and select it.
    await user.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenCalledWith('table');
    expect(screen.getByRole('radio', {name: 'Table'})).toHaveFocus();
    expect(tabStops()).toHaveLength(1);
  });

  it('moves left from a disabled selected segment to the enabled segment beside it', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SegmentedControl label="View" value="list" onChange={onChange}>
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem value="list" label="List" isDisabled />
        <SegmentedControlItem value="table" label="Table" />
      </SegmentedControl>,
    );
    screen.getByRole('radio', {name: 'List'}).focus();
    await user.keyboard('{ArrowLeft}');
    expect(onChange).toHaveBeenCalledWith('grid');
    expect(screen.getByRole('radio', {name: 'Grid'})).toHaveFocus();
  });

  it('moves a fallen-back Tab stop to the segment selected later', () => {
    const props = {label: 'View', onChange: () => {}};
    const items = [
      <SegmentedControlItem key="grid" value="grid" label="Grid" />,
      <SegmentedControlItem key="list" value="list" label="List" />,
      <SegmentedControlItem key="table" value="table" label="Table" />,
    ];
    const {rerender} = render(
      <SegmentedControl {...props} value="archived">
        {items}
      </SegmentedControl>,
    );
    expect(tabStops()).toEqual(['Grid']);
    rerender(
      <SegmentedControl {...props} value="table">
        {items}
      </SegmentedControl>,
    );
    expect(tabStops()).toEqual(['Table']);
  });
});

describe('SegmentedControl keyboard navigation', () => {
  describe('tab-through is a pure focus move (#3597)', () => {
    it('does not fire onChange when tabbing in with an unmatched value', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(
        <>
          <button type="button">before</button>
          <SegmentedControl label="View" value="archived" onChange={onChange}>
            <SegmentedControlItem value="grid" label="Grid" />
            <SegmentedControlItem value="list" label="List" />
          </SegmentedControl>
        </>,
      );
      screen.getByText('before').focus();
      await user.tab();
      expect(onChange).not.toHaveBeenCalled();
    });

    it('does not fire onChange when tabbing in while the selected item is disabled', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(
        <>
          <button type="button">before</button>
          <SegmentedControl label="View" value="list" onChange={onChange}>
            <SegmentedControlItem value="grid" label="Grid" />
            <SegmentedControlItem value="list" label="List" isDisabled />
          </SegmentedControl>
        </>,
      );
      screen.getByText('before').focus();
      await user.tab();
      expect(onChange).not.toHaveBeenCalled();
    });

    it('still selects on arrow-key navigation within the group', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(
        <SegmentedControl label="View" value="grid" onChange={onChange}>
          <SegmentedControlItem value="grid" label="Grid" />
          <SegmentedControlItem value="list" label="List" />
        </SegmentedControl>,
      );
      screen.getByRole('radio', {name: 'Grid'}).focus();
      await user.keyboard('{ArrowRight}');
      expect(onChange).toHaveBeenCalledWith('list');
    });
  });

  it('navigates with ArrowRight and selects', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();

    render(
      <SegmentedControl value="grid" onChange={handleChange} label="View mode">
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem value="list" label="List" />
        <SegmentedControlItem value="table" label="Table" />
      </SegmentedControl>,
    );

    screen.getByRole('radio', {name: 'Grid'}).focus();
    await user.keyboard('{ArrowRight}');

    expect(handleChange).toHaveBeenCalledWith('list');
  });

  it('navigates with ArrowLeft and selects', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();

    render(
      <SegmentedControl value="list" onChange={handleChange} label="View mode">
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem value="list" label="List" />
        <SegmentedControlItem value="table" label="Table" />
      </SegmentedControl>,
    );

    screen.getByRole('radio', {name: 'List'}).focus();
    await user.keyboard('{ArrowLeft}');

    expect(handleChange).toHaveBeenCalledWith('grid');
  });

  it('wraps around from last to first with ArrowRight', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();

    render(
      <SegmentedControl value="table" onChange={handleChange} label="View mode">
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem value="list" label="List" />
        <SegmentedControlItem value="table" label="Table" />
      </SegmentedControl>,
    );

    screen.getByRole('radio', {name: 'Table'}).focus();
    await user.keyboard('{ArrowRight}');

    expect(handleChange).toHaveBeenCalledWith('grid');
  });

  it('wraps around from first to last with ArrowLeft', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();

    render(
      <SegmentedControl value="grid" onChange={handleChange} label="View mode">
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem value="list" label="List" />
        <SegmentedControlItem value="table" label="Table" />
      </SegmentedControl>,
    );

    screen.getByRole('radio', {name: 'Grid'}).focus();
    await user.keyboard('{ArrowLeft}');

    expect(handleChange).toHaveBeenCalledWith('table');
  });

  it('Home key focuses first item', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();

    render(
      <SegmentedControl value="table" onChange={handleChange} label="View mode">
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem value="list" label="List" />
        <SegmentedControlItem value="table" label="Table" />
      </SegmentedControl>,
    );

    screen.getByRole('radio', {name: 'Table'}).focus();
    await user.keyboard('{Home}');

    expect(handleChange).toHaveBeenCalledWith('grid');
    expect(screen.getByRole('radio', {name: 'Grid'})).toHaveFocus();
  });

  it('End key focuses last item', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();

    render(
      <SegmentedControl value="grid" onChange={handleChange} label="View mode">
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem value="list" label="List" />
        <SegmentedControlItem value="table" label="Table" />
      </SegmentedControl>,
    );

    screen.getByRole('radio', {name: 'Grid'}).focus();
    await user.keyboard('{End}');

    expect(handleChange).toHaveBeenCalledWith('table');
    expect(screen.getByRole('radio', {name: 'Table'})).toHaveFocus();
  });

  describe('ArrowDown and ArrowUp (WAI-ARIA radio group, #8990)', () => {
    function renderControl(value: string, handleChange = vi.fn()) {
      render(
        <SegmentedControl value={value} onChange={handleChange} label="View">
          <SegmentedControlItem value="grid" label="Grid" />
          <SegmentedControlItem value="list" label="List" isDisabled />
          <SegmentedControlItem value="table" label="Table" />
          <SegmentedControlItem value="board" label="Board" />
        </SegmentedControl>,
      );
      return handleChange;
    }

    it('ArrowDown moves to the next enabled segment and selects it', async () => {
      const user = userEvent.setup();
      const handleChange = renderControl('grid');

      screen.getByRole('radio', {name: 'Grid'}).focus();
      await user.keyboard('{ArrowDown}');

      expect(handleChange).toHaveBeenCalledWith('table');
      expect(screen.getByRole('radio', {name: 'Table'})).toHaveFocus();
    });

    it('ArrowUp moves to the previous enabled segment and selects it', async () => {
      const user = userEvent.setup();
      const handleChange = renderControl('table');

      screen.getByRole('radio', {name: 'Table'}).focus();
      await user.keyboard('{ArrowUp}');

      expect(handleChange).toHaveBeenCalledWith('grid');
      expect(screen.getByRole('radio', {name: 'Grid'})).toHaveFocus();
    });

    it('ArrowDown wraps from the last segment to the first', async () => {
      const user = userEvent.setup();
      const handleChange = renderControl('board');

      screen.getByRole('radio', {name: 'Board'}).focus();
      await user.keyboard('{ArrowDown}');

      expect(handleChange).toHaveBeenCalledWith('grid');
      expect(screen.getByRole('radio', {name: 'Grid'})).toHaveFocus();
    });

    it('ArrowUp wraps from the first segment to the last', async () => {
      const user = userEvent.setup();
      const handleChange = renderControl('grid');

      screen.getByRole('radio', {name: 'Grid'}).focus();
      await user.keyboard('{ArrowUp}');

      expect(handleChange).toHaveBeenCalledWith('board');
      expect(screen.getByRole('radio', {name: 'Board'})).toHaveFocus();
    });

    it('keeps document order in a right-to-left layout', async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      // The direction goes on the control itself: useListFocus reads it from
      // the radiogroup, and jsdom computes `dir` only on the element carrying it.
      render(
        <SegmentedControl
          value="list"
          onChange={handleChange}
          label="View"
          dir="rtl">
          <SegmentedControlItem value="grid" label="Grid" />
          <SegmentedControlItem value="list" label="List" />
          <SegmentedControlItem value="table" label="Table" />
        </SegmentedControl>,
      );
      const grid = screen.getByRole('radio', {name: 'Grid'});
      const list = screen.getByRole('radio', {name: 'List'});
      const table = screen.getByRole('radio', {name: 'Table'});

      // The layout is right-to-left: ArrowRight moves toward the start.
      list.focus();
      await user.keyboard('{ArrowRight}');
      expect(handleChange).toHaveBeenLastCalledWith('grid');
      expect(grid).toHaveFocus();

      // ArrowDown and ArrowUp still follow document order.
      list.focus();
      await user.keyboard('{ArrowDown}');
      expect(handleChange).toHaveBeenLastCalledWith('table');
      expect(table).toHaveFocus();

      list.focus();
      await user.keyboard('{ArrowUp}');
      expect(handleChange).toHaveBeenLastCalledWith('grid');
      expect(grid).toHaveFocus();
    });

    it('leaves ArrowDown and ArrowUp to an enclosing vertical toolbar', async () => {
      const user = userEvent.setup();
      render(
        <Toolbar
          label="Actions"
          orientation="vertical"
          startContent={
            <>
              <button type="button">Before</button>
              <SegmentedControl value="list" onChange={() => {}} label="View">
                <SegmentedControlItem value="list" label="List" />
                <SegmentedControlItem value="grid" label="Grid" />
              </SegmentedControl>
              <button type="button">After</button>
            </>
          }
        />,
      );
      const before = screen.getByRole('button', {name: 'Before'});
      const list = screen.getByRole('radio', {name: 'List'});
      const grid = screen.getByRole('radio', {name: 'Grid'});
      const after = screen.getByRole('button', {name: 'After'});

      before.focus();
      await user.keyboard('{ArrowDown}');
      expect(list).toHaveFocus();
      await user.keyboard('{ArrowDown}');
      expect(grid).toHaveFocus();
      // The toolbar moves on past the last segment instead of wrapping.
      await user.keyboard('{ArrowDown}');
      expect(after).toHaveFocus();
      await user.keyboard('{ArrowUp}');
      expect(grid).toHaveFocus();
    });
  });
});

describe('SegmentedControl disabled state', () => {
  it('does not call onChange when group is disabled', async () => {
    const user = userEvent.setup({pointerEventsCheck: 0});
    const handleChange = vi.fn();

    render(
      <SegmentedControl
        value="grid"
        onChange={handleChange}
        label="View mode"
        isDisabled>
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem value="list" label="List" />
      </SegmentedControl>,
    );

    await user.click(screen.getByRole('radio', {name: 'List'}));
    expect(handleChange).not.toHaveBeenCalled();
  });

  it('never calls onChange while disabled, whatever the input', async () => {
    const user = userEvent.setup({pointerEventsCheck: 0});
    const handleChange = vi.fn();
    render(
      <SegmentedControl
        value="grid"
        onChange={handleChange}
        label="View mode"
        isDisabled>
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem value="list" label="List" />
        <SegmentedControlItem value="board" label="Board" />
      </SegmentedControl>,
    );
    const grid = screen.getByRole('radio', {name: 'Grid'});
    const list = screen.getByRole('radio', {name: 'List'});
    const board = screen.getByRole('radio', {name: 'Board'});

    // Keyboard: Tab in, then every navigation key.
    await user.tab();
    expect(grid).toHaveFocus();
    await user.keyboard('{ArrowRight}{ArrowLeft}{End}{Home}{ArrowDown}');
    // Mouse and touch taps on other segments.
    await user.click(list);
    fireEvent.pointerDown(board, {pointerType: 'touch'});
    fireEvent.pointerUp(board, {pointerType: 'touch'});
    fireEvent.click(board);

    expect(handleChange).not.toHaveBeenCalled();
    expect(grid).toHaveAttribute('aria-checked', 'true');
  });

  it('runs only a caller onFocus and onBlur on the radiogroup while disabled (spec:AST-085 FR2)', () => {
    const handlers = {
      onClick: vi.fn(),
      onKeyDown: vi.fn(),
      onKeyUp: vi.fn(),
      onPaste: vi.fn(),
      onPointerDown: vi.fn(),
      onFocus: vi.fn(),
      onBlur: vi.fn(),
    };
    render(
      <SegmentedControl
        value="grid"
        onChange={() => {}}
        label="View mode"
        isDisabled
        {...handlers}>
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem value="list" label="List" />
      </SegmentedControl>,
    );
    const grid = screen.getByRole('radio', {name: 'Grid'});
    fireEvent.focus(grid);
    fireEvent.pointerDown(grid);
    fireEvent.click(grid);
    fireEvent.keyDown(grid, {key: 'a'});
    fireEvent.keyUp(grid, {key: 'a'});
    fireEvent.paste(grid);
    fireEvent.blur(grid);
    expect(handlers.onClick).not.toHaveBeenCalled();
    expect(handlers.onKeyDown).not.toHaveBeenCalled();
    expect(handlers.onKeyUp).not.toHaveBeenCalled();
    expect(handlers.onPaste).not.toHaveBeenCalled();
    expect(handlers.onPointerDown).not.toHaveBeenCalled();
    expect(handlers.onFocus).toHaveBeenCalledOnce();
    expect(handlers.onBlur).toHaveBeenCalledOnce();
  });

  it('runs only a caller onFocus and onBlur on a segment of a disabled control (spec:AST-085 FR2)', () => {
    const handlers = {
      onClick: vi.fn(),
      onKeyDown: vi.fn(),
      onKeyUp: vi.fn(),
      onPaste: vi.fn(),
      onPointerDown: vi.fn(),
      onFocus: vi.fn(),
      onBlur: vi.fn(),
    };
    render(
      <SegmentedControl
        value="grid"
        onChange={() => {}}
        label="View mode"
        isDisabled>
        <SegmentedControlItem value="grid" label="Grid" {...handlers} />
        <SegmentedControlItem value="list" label="List" />
      </SegmentedControl>,
    );
    const grid = screen.getByRole('radio', {name: 'Grid'});
    fireEvent.focus(grid);
    fireEvent.pointerDown(grid);
    fireEvent.click(grid);
    fireEvent.keyDown(grid, {key: 'a'});
    fireEvent.keyUp(grid, {key: 'a'});
    fireEvent.paste(grid);
    fireEvent.blur(grid);
    expect(handlers.onClick).not.toHaveBeenCalled();
    expect(handlers.onKeyDown).not.toHaveBeenCalled();
    expect(handlers.onKeyUp).not.toHaveBeenCalled();
    expect(handlers.onPaste).not.toHaveBeenCalled();
    expect(handlers.onPointerDown).not.toHaveBeenCalled();
    expect(handlers.onFocus).toHaveBeenCalledOnce();
    expect(handlers.onBlur).toHaveBeenCalledOnce();
  });

  it('runs a caller onKeyDown, onPaste and onPointerDown on a segment of an enabled control', () => {
    const handlers = {
      onKeyDown: vi.fn(),
      onPaste: vi.fn(),
      onPointerDown: vi.fn(),
    };
    render(
      <SegmentedControl value="grid" onChange={() => {}} label="View mode">
        <SegmentedControlItem value="grid" label="Grid" {...handlers} />
        <SegmentedControlItem value="list" label="List" />
      </SegmentedControl>,
    );
    const grid = screen.getByRole('radio', {name: 'Grid'});
    fireEvent.pointerDown(grid);
    fireEvent.keyDown(grid, {key: 'a'});
    fireEvent.paste(grid);
    expect(handlers.onKeyDown).toHaveBeenCalledOnce();
    expect(handlers.onPaste).toHaveBeenCalledOnce();
    expect(handlers.onPointerDown).toHaveBeenCalledOnce();
  });

  it('keeps a caller className and style on a segment', () => {
    render(
      <SegmentedControl value="grid" onChange={() => {}} label="View mode">
        <SegmentedControlItem
          value="grid"
          label="Grid"
          className="caller-segment"
          style={{marginInlineStart: 3}}
        />
        <SegmentedControlItem value="list" label="List" />
      </SegmentedControl>,
    );
    const grid = screen.getByRole('radio', {name: 'Grid'});
    expect(grid).toHaveClass('caller-segment');
    expect(grid.style.marginInlineStart).toBe('3px');
  });

  it('applies a caller xstyle on a segment after all its own styles', () => {
    const properties = [
      'justifyContent',
      'whiteSpace',
      'height',
      'fontWeight',
      'backgroundColor',
      'color',
      'transitionProperty',
      'flexShrink',
    ] as const;
    const renderSegments = () =>
      render(
        <>
          <div data-testid="caller" {...stylex.props(callerStyles.segment)} />
          <SegmentedControl
            value="grid"
            onChange={() => {}}
            label="View mode"
            layout="fill">
            <SegmentedControlItem
              value="grid"
              label="Grid"
              xstyle={callerStyles.segment}
            />
            <SegmentedControlItem
              value="list"
              label="List"
              xstyle={callerStyles.segment}
            />
            <SegmentedControlItem
              value="tiles"
              label="Tiles"
              isDisabled
              xstyle={callerStyles.segment}
            />
            <SegmentedControlItem
              value="star"
              label="Star"
              icon={<span>*</span>}
              isLabelHidden
              xstyle={callerStyles.segment}
            />
            <SegmentedControlItem value="cards" label="Cards" />
          </SegmentedControl>
        </>,
      );
    const expectCallerStyles = (isTouch: boolean) => {
      const caller = getComputedStyle(screen.getByTestId('caller'));
      // Grid is selected, List takes the hover overlay, Tiles is disabled and
      // Star is icon-only. Every segment takes the fill layout.
      for (const name of ['Grid', 'List', 'Tiles', 'Star']) {
        const style = getComputedStyle(screen.getByRole('radio', {name}));
        for (const property of properties) {
          expect(style[property], `${name} ${property}`).toBe(caller[property]);
        }
      }
      const plain = getComputedStyle(
        screen.getByRole('radio', {name: 'Cards'}),
      );
      expect(plain.justifyContent).not.toBe(caller.justifyContent);
      expect(plain.height).not.toBe(caller.height);
      // The touch presentation turns the plain segment's transitions off,
      // which shows that it applied.
      if (isTouch) {
        expect(plain.transitionProperty).toBe('none');
      } else {
        expect(plain.transitionProperty).not.toBe('none');
      }
    };

    const {unmount} = renderSegments();
    expectCallerStyles(false);
    unmount();

    // The touch presentation adds its own style to every segment.
    stubMatchMedia({pointer: 'coarse'});
    try {
      renderSegments();
      expectCallerStyles(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('runs every caller handler on the radiogroup while enabled', () => {
    const handlers = {
      onClick: vi.fn(),
      onKeyDown: vi.fn(),
      onKeyUp: vi.fn(),
      onPaste: vi.fn(),
      onPointerDown: vi.fn(),
    };
    render(
      <SegmentedControl
        value="grid"
        onChange={() => {}}
        label="View mode"
        {...handlers}>
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem value="list" label="List" />
      </SegmentedControl>,
    );
    const grid = screen.getByRole('radio', {name: 'Grid'});
    fireEvent.pointerDown(grid);
    fireEvent.click(grid);
    fireEvent.keyDown(grid, {key: 'a'});
    fireEvent.keyUp(grid, {key: 'a'});
    fireEvent.paste(grid);
    expect(handlers.onClick).toHaveBeenCalledOnce();
    expect(handlers.onKeyDown).toHaveBeenCalledOnce();
    expect(handlers.onKeyUp).toHaveBeenCalledOnce();
    expect(handlers.onPaste).toHaveBeenCalledOnce();
    expect(handlers.onPointerDown).toHaveBeenCalledOnce();
  });

  it('disables individual items', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();

    render(
      <SegmentedControl value="grid" onChange={handleChange} label="View mode">
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem value="list" label="List" isDisabled />
      </SegmentedControl>,
    );

    await user.click(screen.getByRole('radio', {name: 'List'}));
    expect(handleChange).not.toHaveBeenCalled();
  });

  it("does not run a caller's onClick on a disabled segment", async () => {
    const user = userEvent.setup({pointerEventsCheck: 0});
    const handleClick = vi.fn();
    const handleChange = vi.fn();

    render(
      <SegmentedControl value="grid" onChange={handleChange} label="View mode">
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem
          value="list"
          label="List"
          isDisabled
          onClick={handleClick}
        />
      </SegmentedControl>,
    );

    await user.click(screen.getByRole('radio', {name: 'List'}));
    expect(handleClick).not.toHaveBeenCalled();
    expect(handleChange).not.toHaveBeenCalled();
  });

  it("does not run a caller's onClick when the whole group is disabled", async () => {
    const user = userEvent.setup({pointerEventsCheck: 0});
    const handleClick = vi.fn();

    render(
      <SegmentedControl
        value="grid"
        onChange={() => {}}
        label="View mode"
        isDisabled>
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem value="list" label="List" onClick={handleClick} />
      </SegmentedControl>,
    );

    await user.click(screen.getByRole('radio', {name: 'List'}));
    expect(handleClick).not.toHaveBeenCalled();
  });

  it("does not run a caller's onClick on a focusable disabled segment", async () => {
    // A group disabled with a reason keeps its selected segment in the tab
    // order, so Enter and Space can reach it and synthesize a click.
    const user = userEvent.setup({pointerEventsCheck: 0});
    const handleClick = vi.fn();

    render(
      <SegmentedControl
        value="grid"
        onChange={() => {}}
        label="View mode"
        isDisabled
        disabledMessage="Choose a project to switch views">
        <SegmentedControlItem value="grid" label="Grid" onClick={handleClick} />
        <SegmentedControlItem value="list" label="List" />
      </SegmentedControl>,
    );

    const selected = screen.getByRole('radio', {name: 'Grid'});
    selected.focus();
    expect(selected).toHaveFocus();
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(handleClick).not.toHaveBeenCalled();
  });

  it("still runs a caller's onClick on an enabled segment", async () => {
    const user = userEvent.setup({pointerEventsCheck: 0});
    const handleClick = vi.fn();
    const handleChange = vi.fn();

    render(
      <SegmentedControl value="grid" onChange={handleChange} label="View mode">
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem value="list" label="List" onClick={handleClick} />
      </SegmentedControl>,
    );

    await user.click(screen.getByRole('radio', {name: 'List'}));
    expect(handleClick).toHaveBeenCalledTimes(1);
    expect(handleChange).toHaveBeenCalledWith('list');
  });

  it('skips disabled items during keyboard navigation', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();

    render(
      <SegmentedControl value="grid" onChange={handleChange} label="View mode">
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem value="list" label="List" isDisabled />
        <SegmentedControlItem value="table" label="Table" />
      </SegmentedControl>,
    );

    screen.getByRole('radio', {name: 'Grid'}).focus();
    await user.keyboard('{ArrowRight}');

    // Should skip disabled "List" and go to "Table"
    expect(handleChange).toHaveBeenCalledWith('table');
    expect(screen.getByRole('radio', {name: 'Table'})).toHaveFocus();
  });

  describe('disabledMessage', () => {
    const h = {hidden: true} as const;

    // The input modality is document-global; each case starts without one.
    beforeEach(() => {
      __resetInteractionModalityForTest();
    });

    function renderControl(props?: {onChange?: (v: string) => void}) {
      return render(
        <SegmentedControl
          value="grid"
          onChange={props?.onChange ?? (() => {})}
          label="View mode"
          isDisabled
          disabledMessage="Choose a project to switch views">
          <SegmentedControlItem value="grid" label="Grid" />
          <SegmentedControlItem value="list" label="List" />
        </SegmentedControl>,
      );
    }

    it('shows the reason tooltip on hover when the control is disabled with a reason', async () => {
      renderControl();
      const tooltip = () => getTooltip();
      expect(tooltip()).toHaveTextContent('Choose a project to switch views');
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
      renderControl();
      const tooltip = () => getTooltip();
      await user.tab();
      await waitFor(() => expect(tooltip()).toHaveAttribute('popover-open'));
    });

    it('does not render a tooltip when not disabled', () => {
      render(
        <SegmentedControl
          value="grid"
          onChange={() => {}}
          label="View mode"
          disabledMessage="Choose a project to switch views">
          <SegmentedControlItem value="grid" label="Grid" />
        </SegmentedControl>,
      );
      expect(screen.queryByRole('tooltip', h)).not.toBeInTheDocument();
    });

    it('does not render a tooltip when disabled without a reason', () => {
      render(
        <SegmentedControl
          value="grid"
          onChange={() => {}}
          label="View mode"
          isDisabled>
          <SegmentedControlItem value="grid" label="Grid" />
        </SegmentedControl>,
      );
      expect(screen.queryByRole('tooltip', h)).not.toBeInTheDocument();
    });

    it('blocks selection while focusable-disabled', () => {
      const onChange = vi.fn();
      renderControl({onChange});
      const list = screen.getByRole('radio', {name: 'List', hidden: true});
      fireEvent.click(list);
      expect(onChange).not.toHaveBeenCalled();
    });

    // spec:AST-085 FR5: the reason describes the segment that has focus.
    it('describes the focused segment with the reason', async () => {
      const user = userEvent.setup();
      renderControl();
      await user.tab();
      const grid = screen.getByRole('radio', {name: 'Grid'});
      expect(grid).toHaveFocus();
      expect(grid).toHaveAccessibleDescription(
        'Choose a project to switch views',
      );
      expect(
        screen.getByRole('radio', {name: 'List'}),
      ).toHaveAccessibleDescription('Choose a project to switch views');
    });

    it('keeps a caller description ahead of the reason', () => {
      render(
        <>
          <span id="grid-hint">Shows thumbnails</span>
          <SegmentedControl
            value="grid"
            onChange={() => {}}
            label="View mode"
            isDisabled
            disabledMessage="Choose a project to switch views">
            <SegmentedControlItem
              value="grid"
              label="Grid"
              aria-describedby="grid-hint"
            />
          </SegmentedControl>
        </>,
      );
      expect(
        screen.getByRole('radio', {name: 'Grid'}),
      ).toHaveAccessibleDescription(
        'Shows thumbnails Choose a project to switch views',
      );
    });

    it('adds no reason to the segments of a control that is not disabled', () => {
      render(
        <SegmentedControl
          value="grid"
          onChange={() => {}}
          label="View mode"
          disabledMessage="Choose a project to switch views">
          <SegmentedControlItem value="grid" label="Grid" />
        </SegmentedControl>,
      );
      expect(screen.getByRole('radio', {name: 'Grid'})).not.toHaveAttribute(
        'aria-describedby',
      );
    });

    // FR7: the control keeps one Tab stop while disabled with a reason, even
    // when no enabled segment is selected.
    it.each([
      ['the value matches no segment', 'none', undefined, 'Grid'],
      ['the selected segment is itself disabled', 'grid', 'grid', 'Grid'],
      [
        'the value matches no segment and the first is itself disabled',
        'none',
        'grid',
        'List',
      ],
    ] as const)(
      'keeps one Tab stop when %s',
      async (_case, value, disabledSegment, expectedStop) => {
        const user = userEvent.setup();
        render(
          <>
            <button type="button">Before</button>
            <SegmentedControl
              value={value}
              onChange={() => {}}
              label="View mode"
              isDisabled
              disabledMessage="Choose a project to switch views">
              <SegmentedControlItem
                value="grid"
                label="Grid"
                isDisabled={disabledSegment === 'grid'}
              />
              <SegmentedControlItem value="list" label="List" />
            </SegmentedControl>
            <button type="button">After</button>
          </>,
        );
        const stops = screen
          .getAllByRole('radio')
          .filter(radio => radio.tabIndex === 0);
        expect(stops.map(radio => radio.textContent)).toEqual([expectedStop]);
        await user.tab();
        expect(screen.getByRole('button', {name: 'Before'})).toHaveFocus();
        await user.tab();
        const stop = screen.getByRole('radio', {name: expectedStop});
        expect(stop).toHaveFocus();
        expect(stop).toHaveAccessibleDescription(
          'Choose a project to switch views',
        );
        await user.tab();
        expect(screen.getByRole('button', {name: 'After'})).toHaveFocus();
      },
    );

    it('opens the reason on a tap and selects nothing', async () => {
      const onChange = vi.fn();
      renderControl({onChange});
      const tooltip = () => getTooltip();
      const list = screen.getByRole('radio', {name: 'List'});
      // A tap, in the order a browser dispatches it.
      fireEvent.pointerEnter(list, {pointerType: 'touch'});
      fireEvent.pointerDown(list, {pointerType: 'touch'});
      fireEvent.pointerUp(list, {pointerType: 'touch'});
      fireEvent.mouseEnter(list);
      fireEvent.click(list);
      await waitFor(() => expect(tooltip()).toHaveAttribute('popover-open'));
      expect(onChange).not.toHaveBeenCalled();
    });
  });
});

describe('SegmentedControl data-testid forwarding', () => {
  it('forwards data-testid to the radiogroup', () => {
    render(
      <SegmentedControl
        value="grid"
        onChange={() => {}}
        label="View mode"
        data-testid="view-toggle">
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem value="list" label="List" />
      </SegmentedControl>,
    );

    expect(screen.getByTestId('view-toggle')).toBe(
      screen.getByRole('radiogroup'),
    );
  });

  it('forwards data-testid to an individual item button', () => {
    render(
      <SegmentedControl value="grid" onChange={() => {}} label="View mode">
        <SegmentedControlItem
          value="grid"
          label="Grid"
          data-testid="opt-grid"
        />
        <SegmentedControlItem
          value="list"
          label="List"
          data-testid="opt-list"
        />
      </SegmentedControl>,
    );

    expect(screen.getByTestId('opt-grid')).toBe(
      screen.getByRole('radio', {name: 'Grid'}),
    );
    expect(screen.getByTestId('opt-list')).toBe(
      screen.getByRole('radio', {name: 'List'}),
    );
  });

  it('does not let a forwarded prop override the computed role', () => {
    render(
      // A consumer-supplied role must not clobber the component's own
      // radiogroup role (the computed role is applied after {...rest}).
      <SegmentedControl
        value="grid"
        onChange={() => {}}
        label="View mode"
        role="tablist"
        data-testid="view-toggle">
        <SegmentedControlItem value="grid" label="Grid" />
      </SegmentedControl>,
    );

    expect(screen.getByTestId('view-toggle')).toHaveAttribute(
      'role',
      'radiogroup',
    );
  });
});

describe('SegmentedControl resource budget (PR1)', () => {
  type Registration = [EventTarget, string, EventListenerOrEventListenerObject];

  /** The listeners currently attached to window and document. */
  function trackGlobalListeners(): {
    current: () => number;
    restore: () => void;
  } {
    const live: Registration[] = [];
    const spies = [window, document].flatMap(target => {
      const add = target.addEventListener.bind(target);
      const remove = target.removeEventListener.bind(target);
      return [
        vi
          .spyOn(target, 'addEventListener')
          .mockImplementation((type, listener, options) => {
            if (listener != null) {
              live.push([target, type, listener]);
            }
            add(type, listener, options);
          }),
        vi
          .spyOn(target, 'removeEventListener')
          .mockImplementation((type, listener, options) => {
            const index = live.findIndex(
              ([t, ty, l]) => t === target && ty === type && l === listener,
            );
            if (index !== -1) {
              live.splice(index, 1);
            }
            remove(type, listener, options);
          }),
      ];
    });
    return {
      current: () => live.length,
      restore: () => spies.forEach(spy => spy.mockRestore()),
    };
  }

  function Controls({
    count,
    disabledMessage,
  }: {
    count: number;
    disabledMessage?: string;
  }) {
    return (
      <>
        {Array.from({length: count}, (_, index) => (
          <SegmentedControl
            key={index}
            value="grid"
            onChange={() => {}}
            label={`View mode ${index}`}
            isDisabled={disabledMessage != null}
            disabledMessage={disabledMessage}>
            <SegmentedControlItem value="grid" label="Grid" />
            <SegmentedControlItem value="list" label="List" />
          </SegmentedControl>
        ))}
      </>
    );
  }

  it('adds no window or document listener per control', () => {
    const listeners = trackGlobalListeners();
    try {
      const {rerender} = render(<Controls count={1} />);
      const withOne = listeners.current();
      rerender(<Controls count={6} />);
      expect(listeners.current()).toBe(withOne);
    } finally {
      listeners.restore();
    }
  });

  it('adds no window or document listener per control disabled with a reason', async () => {
    const reason = 'Choose a project to switch views';
    const listeners = trackGlobalListeners();
    try {
      const {rerender} = render(
        <Controls count={1} disabledMessage={reason} />,
      );
      const withOne = listeners.current();
      rerender(<Controls count={6} disabledMessage={reason} />);
      expect(listeners.current()).toBe(withOne);
      // The first reason tooltip to mount may install the page's shared
      // listeners; the ones after it add none.
      const [first, ...rest] = screen.getAllByRole('radiogroup');
      expect(await tooltipTextOnHover(first)).toBe(reason);
      const shared = listeners.current();
      for (const group of rest) {
        expect(await tooltipTextOnHover(group)).toBe(reason);
      }
      expect(listeners.current()).toBe(shared);
    } finally {
      listeners.restore();
    }
  });

  it('leaves no window or document listener behind after a press', () => {
    const listeners = trackGlobalListeners();
    try {
      render(<Controls count={3} />);
      const press = (segment: HTMLElement) => {
        fireEvent.pointerDown(segment, {pointerType: 'mouse', button: 0});
        fireEvent.pointerUp(segment, {pointerType: 'mouse', button: 0});
        fireEvent.click(segment);
      };
      const segments = screen.getAllByRole('radio', {name: 'List'});
      // The first press installs the page's shared listeners, once.
      press(segments[0]);
      const shared = listeners.current();
      for (const segment of [...segments, segments[0]]) {
        press(segment);
      }
      expect(listeners.current()).toBe(shared);
    } finally {
      listeners.restore();
    }
  });
});

describe('SegmentedControlItem onClick composition', () => {
  it('calls a consumer onClick in addition to selecting the item', () => {
    const onChange = vi.fn();
    const onClick = vi.fn();
    render(
      <SegmentedControl value="grid" onChange={onChange} label="View mode">
        <SegmentedControlItem value="list" label="List" onClick={onClick} />
      </SegmentedControl>,
    );

    fireEvent.click(screen.getByRole('radio', {name: 'List'}));

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('list');
  });

  it('lets a consumer onClick opt out of selection via preventDefault', () => {
    const onChange = vi.fn();
    render(
      <SegmentedControl value="grid" onChange={onChange} label="View mode">
        <SegmentedControlItem
          value="list"
          label="List"
          onClick={e => e.preventDefault()}
        />
      </SegmentedControl>,
    );

    fireEvent.click(screen.getByRole('radio', {name: 'List'}));

    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('SegmentedControl container handler forwarding', () => {
  it('forwards a consumer onKeyDown while keeping arrow-key navigation', async () => {
    const user = userEvent.setup();
    const onKeyDown = vi.fn();
    const onChange = vi.fn();
    render(
      <SegmentedControl
        value="grid"
        onChange={onChange}
        label="View mode"
        onKeyDown={onKeyDown}>
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem value="list" label="List" />
      </SegmentedControl>,
    );

    screen.getByRole('radio', {name: 'Grid'}).focus();
    await user.keyboard('{ArrowRight}');

    expect(onKeyDown).toHaveBeenCalled();
    // Built-in navigation still ran.
    expect(onChange).toHaveBeenCalledWith('list');
  });

  it('lets a consumer onKeyDown opt out of built-in navigation via preventDefault', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SegmentedControl
        value="grid"
        onChange={onChange}
        label="View mode"
        onKeyDown={e => e.preventDefault()}>
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem value="list" label="List" />
      </SegmentedControl>,
    );

    screen.getByRole('radio', {name: 'Grid'}).focus();
    await user.keyboard('{ArrowRight}');

    expect(onChange).not.toHaveBeenCalled();
  });
});

// jsdom cannot emulate forced-colors rendering, so these assert that the
// compiled output includes the forced-colors rules; visual behavior needs
// manual verification under Windows High Contrast.
describe('forced colors (WCAG 1.4.11)', () => {
  it('compiles forced-colors overrides so the selected segment survives Windows High Contrast', () => {
    render(
      <SegmentedControl value="grid" onChange={() => {}} label="View mode">
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem value="list" label="List" />
      </SegmentedControl>,
    );
    const css = getForcedColorsRules();
    // The painted surface fill and shadow are stripped; Highlight/
    // HighlightText marks the selected segment.
    expect(css).toContain('background-color: highlight;');
    expect(css).toContain('color: highlighttext;');
    // The segment is a <button>; without opting out of UA remapping it keeps
    // the native ButtonFace surface and ignores the Highlight fill, leaving
    // HighlightText text on a white surface. forced-color-adjust: none makes
    // both render as authored.
    expect(getAllInjectedCss()).toContain('forced-color-adjust: none;');
  });
});

describe('pressed state', () => {
  it('paints the pressed overlay on a segment while it is pressed', () => {
    render(
      <SegmentedControl value="grid" onChange={() => {}} label="View mode">
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem value="list" label="List" />
      </SegmentedControl>,
    );
    // The unselected segment is the one a press can change; it carries the
    // system's hover and pressed overlay.
    expect(hasPressedArm(screen.getByRole('radio', {name: 'List'}))).toBe(true);
    // The selected segment keeps its raised surface as it is.
    expect(hasPressedArm(screen.getByRole('radio', {name: 'Grid'}))).toBe(
      false,
    );
  });

  it('does not press a disabled segment', () => {
    render(
      <SegmentedControl value="grid" onChange={() => {}} label="View mode">
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem value="list" label="List" isDisabled />
      </SegmentedControl>,
    );
    expect(hasPressedArm(screen.getByRole('radio', {name: 'List'}))).toBe(
      false,
    );
  });
});

describe('selection motion', () => {
  /** A finger is the primary pointer: a touch device. */
  function mockCoarsePointer() {
    return vi.spyOn(window, 'matchMedia').mockImplementation(
      (query: string) =>
        ({
          matches: query === '(pointer: coarse)',
          media: query,
          onchange: null,
          addListener: () => {},
          removeListener: () => {},
          addEventListener: () => {},
          removeEventListener: () => {},
          dispatchEvent: () => false,
        }) as MediaQueryList,
    );
  }

  function renderControl(onChange = vi.fn()) {
    return render(
      <SegmentedControl value="grid" onChange={onChange} label="View mode">
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem value="list" label="List" />
        <SegmentedControlItem
          value="icon"
          label="Icon"
          icon={<span>*</span>}
          isLabelHidden
        />
      </SegmentedControl>,
    );
  }

  it('keeps the pointer presentation as it was: no lens, the theme’s transitions', () => {
    renderControl();
    expect(
      screen
        .getByRole('radiogroup')
        .style.getPropertyValue('--_segmented-lens-visibility'),
    ).toBe('');
    expect(
      getComputedStyle(screen.getByRole('radio', {name: 'List'}))
        .transitionProperty,
    ).toContain('background-color');
  });

  it('one touch model: a finger on any engine (no iOS check) gets the touch presentation, and a tap still selects', async () => {
    const spy = mockCoarsePointer();
    try {
      const onChange = vi.fn();
      renderControl(onChange);
      // The lens is the radiogroup's own pseudo-elements, so the touch
      // presentation shows as its styles: no CSS transition on the segments.
      expect(
        getComputedStyle(screen.getByRole('radio', {name: 'List'}))
          .transitionProperty,
      ).toBe('none');
      await userEvent.setup().click(screen.getByRole('radio', {name: 'List'}));
      expect(onChange).toHaveBeenCalledWith('list');
    } finally {
      spy.mockRestore();
    }
  });

  it('touch presentation: as many elements as under a mouse; selection unchanged', async () => {
    // A fine pointer for the first render.
    expect(window.matchMedia('(pointer: coarse)').matches).toBe(false);
    const mouse = renderControl().container.querySelectorAll('*').length;
    cleanup();
    const spy = mockCoarsePointer();
    try {
      const onChange = vi.fn();
      const {container} = renderControl(onChange);
      expect(container.querySelectorAll('*').length).toBe(mouse);
      await userEvent.setup().click(screen.getByRole('radio', {name: 'List'}));
      expect(onChange).toHaveBeenCalledWith('list');
    } finally {
      spy.mockRestore();
    }
  });

  it('touch presentation: the segments a press can change keep the shared press paint, and nothing dims (the record owner’s decision)', () => {
    const spy = mockCoarsePointer();
    try {
      renderControl();
      for (const name of ['List', 'Icon']) {
        const segment = screen.getByRole('radio', {name});
        expect(segment).toHaveAttribute('data-astryx-pressable');
        expect(hasPressedArm(segment)).toBe(true);
      }
      // The selected segment never paints a press.
      expect(screen.getByRole('radio', {name: 'Grid'})).not.toHaveAttribute(
        'data-astryx-pressable',
      );
    } finally {
      spy.mockRestore();
    }
  });

  it('a mouse keeps the shared press paint on the segments a press can change', () => {
    expect(window.matchMedia('(pointer: coarse)').matches).toBe(false);
    renderControl();
    for (const name of ['List', 'Icon']) {
      expect(screen.getByRole('radio', {name})).toHaveAttribute(
        'data-astryx-pressable',
      );
    }
    // The selected segment never paints a press.
    expect(screen.getByRole('radio', {name: 'Grid'})).not.toHaveAttribute(
      'data-astryx-pressable',
    );
  });

  it('touch presentation: a value change starts the slide, StrictMode included', () => {
    const spy = mockCoarsePointer();
    const boxes: Record<string, [number, number]> = {
      grid: [2, 96],
      list: [102, 96],
    };
    const rects = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: HTMLElement) {
        const [left, width] =
          this.getAttribute('role') === 'radiogroup'
            ? [0, 200]
            : (boxes[this.dataset.value ?? ''] ?? [0, 0]);
        return {
          left,
          top: 2,
          width,
          height: 28,
          right: left + width,
          bottom: 30,
          x: left,
          y: 2,
          toJSON: () => ({}),
        };
      });
    try {
      const ui = (value: string) => (
        <StrictMode>
          <SegmentedControl value={value} onChange={() => {}} label="View">
            <SegmentedControlItem value="grid" label="Grid" />
            <SegmentedControlItem value="list" label="List" />
          </SegmentedControl>
        </StrictMode>
      );
      const {rerender} = render(ui('grid'));
      rerender(ui('list'));
      const group = screen.getByRole('radiogroup');
      // After StrictMode's extra unmount and remount, the lens (the
      // radiogroup's ::before) still takes the destination's box, painted
      // from the selected surface.
      expect(group.style.getPropertyValue('--_segmented-lens-visibility')).toBe(
        'visible',
      );
      expect(group.style.getPropertyValue('--_segmented-lens-width')).toBe(
        '96px',
      );
      // Laid out on the destination's box, where it lands centered.
      expect(group.style.getPropertyValue('--_segmented-lens-left')).toBe(
        '102px',
      );
    } finally {
      rects.mockRestore();
      spy.mockRestore();
    }
  });

  it('starts no animation in the commit that mounts it; the first change holds the leaving surface', () => {
    // jsdom has no Web Animations. This records each animation that starts.
    const started: {element: HTMLElement; pseudoElement?: string | null}[] = [];
    HTMLElement.prototype.animate = function (
      this: HTMLElement,
      _keyframes: Keyframe[] | PropertyIndexedKeyframes | null,
      options?: number | KeyframeAnimationOptions,
    ) {
      started.push({
        element: this,
        pseudoElement:
          typeof options === 'object' ? options.pseudoElement : undefined,
      });
      return {
        finished: new Promise<void>(() => {}),
        cancel: () => {},
        startTime: null,
      } as unknown as Animation;
    };
    try {
      const ui = (value: string) => (
        <SegmentedControl value={value} onChange={() => {}} label="View">
          <SegmentedControlItem value="grid" label="Grid" />
          <SegmentedControlItem value="list" label="List" />
        </SegmentedControl>
      );
      const {rerender} = render(ui('grid'));
      // A new animation resolves style, which the mount commit must not do.
      expect(started).toEqual([]);

      rerender(ui('list'));
      const group = screen.getByRole('radiogroup');
      expect(
        started.filter(
          ({element, pseudoElement}) =>
            element === group && pseudoElement === '::after',
        ),
      ).toHaveLength(1);
    } finally {
      Reflect.deleteProperty(HTMLElement.prototype, 'animate');
    }
  });
});

describe("SegmentedControl keeps a caller's aria-describedby", () => {
  it('describes the radiogroup by the caller ids', () => {
    render(
      <>
        <span id="caller-help">Applies to every board</span>
        <SegmentedControl
          value="grid"
          onChange={() => {}}
          label="View mode"
          aria-describedby="caller-help">
          <SegmentedControlItem value="grid" label="Grid" />
        </SegmentedControl>
      </>,
    );
    expect(screen.getByRole('radiogroup')).toHaveAccessibleDescription(
      'Applies to every board',
    );
  });

  it('describes the disabled radiogroup by the caller ids and then the reason', () => {
    render(
      <>
        <span id="caller-help">Applies to every board</span>
        <SegmentedControl
          value="grid"
          onChange={() => {}}
          label="View mode"
          isDisabled
          disabledMessage="Choose a project to switch views"
          aria-describedby="caller-help">
          <SegmentedControlItem value="grid" label="Grid" />
        </SegmentedControl>
      </>,
    );
    const ids = screen
      .getByRole('radiogroup')
      .getAttribute('aria-describedby')
      ?.split(' ');
    expect(ids).toHaveLength(2);
    expect(ids?.[0]).toBe('caller-help');
    expect(document.getElementById(ids?.[1] ?? '')).toHaveTextContent(
      'Choose a project to switch views',
    );
  });
});

describe('SegmentedControl target, size and ref (FR1, FR6, FR8)', () => {
  function Control(props: {size?: 'sm' | 'md' | 'lg'}) {
    return (
      <SegmentedControl
        value="grid"
        onChange={() => {}}
        label="View mode"
        {...props}>
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem value="list" label="List" />
      </SegmentedControl>
    );
  }

  function sizes() {
    return [
      screen.getByRole('radiogroup').getAttribute('data-size'),
      ...screen
        .getAllByRole('radio')
        .map(segment => segment.getAttribute('data-size')),
    ];
  }

  it('puts the segmented-control target and data-size on the radiogroup', () => {
    render(<Control />);
    const group = screen.getByRole('radiogroup', {name: 'View mode'});
    expect(group).toHaveClass('astryx-segmented-control');
    expect(group).toHaveAttribute('data-size', 'md');
  });

  it('resolves size from the prop, then the nearest provider, then md, and gives it to every segment', () => {
    const {rerender} = render(<Control />);
    expect(sizes()).toEqual(['md', 'md', 'md']);
    rerender(
      <SizeProvider value="lg">
        <Control />
      </SizeProvider>,
    );
    expect(sizes()).toEqual(['lg', 'lg', 'lg']);
    rerender(
      <SizeProvider value="lg">
        <Control size="sm" />
      </SizeProvider>,
    );
    expect(sizes()).toEqual(['sm', 'sm', 'sm']);
  });

  it('connects ref to the radiogroup', () => {
    const ref = {current: null as HTMLDivElement | null};
    render(
      <SegmentedControl
        ref={ref}
        value="grid"
        onChange={() => {}}
        label="View mode">
        <SegmentedControlItem value="grid" label="Grid" />
      </SegmentedControl>,
    );
    expect(ref.current).toBe(screen.getByRole('radiogroup'));
  });
});

describe('SegmentedControl focus handlers cannot cancel built-in focus behavior (FR4)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function treatFocusAsKeyboardFocus() {
    const matches = HTMLElement.prototype.matches;
    vi.spyOn(HTMLElement.prototype, 'matches').mockImplementation(function (
      this: HTMLElement,
      selector: string,
    ) {
      return selector === ':focus-visible'
        ? true
        : matches.call(this, selector);
    });
  }

  function hintIsOpen() {
    return document.querySelector('[popover="manual"][popover-open]') != null;
  }

  it('runs a caller onFocus before selection follows focus', async () => {
    const user = userEvent.setup();
    const calls: string[] = [];
    render(
      <SegmentedControl
        value="grid"
        onChange={value => calls.push(`change ${value}`)}
        label="View mode"
        onFocus={() => calls.push('focus')}>
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem value="list" label="List" />
      </SegmentedControl>,
    );
    screen.getByRole('radio', {name: 'Grid'}).focus();
    calls.length = 0;
    await user.keyboard('{ArrowRight}');
    expect(calls).toEqual(['focus', 'change list']);
  });

  it('keeps selection following focus when a caller onFocus calls preventDefault', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SegmentedControl
        value="grid"
        onChange={onChange}
        label="View mode"
        onFocus={e => e.preventDefault()}>
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem value="list" label="List" />
      </SegmentedControl>,
    );
    screen.getByRole('radio', {name: 'Grid'}).focus();
    await user.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenCalledWith('list');
  });

  it('keeps selection following focus when a segment onFocus calls preventDefault', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SegmentedControl value="grid" onChange={onChange} label="View mode">
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem
          value="list"
          label="List"
          onFocus={e => e.preventDefault()}
        />
      </SegmentedControl>,
    );
    screen.getByRole('radio', {name: 'Grid'}).focus();
    await user.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenCalledWith('list');
  });

  it('still shows the keyboard hint when a caller onFocus calls preventDefault', () => {
    treatFocusAsKeyboardFocus();
    render(
      <>
        <button type="button">before</button>
        <SegmentedControl
          value="grid"
          onChange={() => {}}
          label="View mode"
          onFocus={e => e.preventDefault()}>
          <SegmentedControlItem value="grid" label="Grid" />
          <SegmentedControlItem value="list" label="List" />
        </SegmentedControl>
      </>,
    );
    screen.getByText('before').focus();
    act(() => screen.getByRole('radio', {name: 'Grid'}).focus());
    expect(hintIsOpen()).toBe(true);
  });

  it('still closes the keyboard hint on blur when a caller onBlur calls preventDefault', () => {
    treatFocusAsKeyboardFocus();
    render(
      <>
        <button type="button">before</button>
        <SegmentedControl
          value="grid"
          onChange={() => {}}
          label="View mode"
          onBlur={e => e.preventDefault()}>
          <SegmentedControlItem value="grid" label="Grid" />
          <SegmentedControlItem value="list" label="List" />
        </SegmentedControl>
      </>,
    );
    screen.getByText('before').focus();
    act(() => screen.getByRole('radio', {name: 'Grid'}).focus());
    expect(hintIsOpen()).toBe(true);
    act(() => screen.getByText('before').focus());
    expect(hintIsOpen()).toBe(false);
  });

  function hintKeys() {
    const hint = document.querySelector('[popover="manual"][popover-open]');
    return [...(hint?.querySelectorAll('kbd') ?? [])].map(
      key => key.textContent,
    );
  }

  it('names all four arrows in the keyboard hint', async () => {
    treatFocusAsKeyboardFocus();
    const user = userEvent.setup();
    render(
      <>
        <button type="button">before</button>
        <SegmentedControl value="list" onChange={() => {}} label="View">
          <SegmentedControlItem value="list" label="List" />
          <SegmentedControlItem value="grid" label="Grid" />
        </SegmentedControl>
      </>,
    );
    screen.getByRole('button', {name: 'before'}).focus();
    await user.tab();
    expect(screen.getByRole('radio', {name: 'List'})).toHaveFocus();
    expect(hintKeys()).toEqual(['←', '→', '↑', '↓']);
  });

  it('names only ArrowLeft and ArrowRight in the hint inside a vertical toolbar', async () => {
    treatFocusAsKeyboardFocus();
    const user = userEvent.setup();
    render(
      <Toolbar
        label="Actions"
        orientation="vertical"
        startContent={
          <>
            <button type="button">Before</button>
            <SegmentedControl value="list" onChange={() => {}} label="View">
              <SegmentedControlItem value="list" label="List" />
              <SegmentedControlItem value="grid" label="Grid" />
            </SegmentedControl>
          </>
        }
      />,
    );
    screen.getByRole('button', {name: 'Before'}).focus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('radio', {name: 'List'})).toHaveFocus();
    expect(hintKeys()).toEqual(['←', '→']);
  });

  it('opens no hint wider than the hint of an enclosing horizontal toolbar', async () => {
    treatFocusAsKeyboardFocus();
    const user = userEvent.setup();
    render(
      <>
        <button type="button">before</button>
        <Toolbar
          label="Actions"
          startContent={
            <>
              <SegmentedControl value="list" onChange={() => {}} label="View">
                <SegmentedControlItem value="list" label="List" />
                <SegmentedControlItem value="grid" label="Grid" />
              </SegmentedControl>
              <button type="button">After</button>
            </>
          }
        />
      </>,
    );
    screen.getByRole('button', {name: 'before'}).focus();
    await user.tab();
    expect(screen.getByRole('radio', {name: 'List'})).toHaveFocus();
    const openHints = [
      ...document.querySelectorAll('[popover="manual"][popover-open]'),
    ].map(hint =>
      [...hint.querySelectorAll('kbd')].map(key => key.textContent),
    );
    // Only the innermost group's hint shows when keyboard groups nest.
    expect(openHints).toEqual([['←', '→']]);
  });

  it('closes the keyboard hint on an arrow press the enclosing vertical toolbar handles', async () => {
    treatFocusAsKeyboardFocus();
    const user = userEvent.setup();
    render(
      <Toolbar
        label="Actions"
        orientation="vertical"
        startContent={
          <>
            <button type="button">Before</button>
            <SegmentedControl value="list" onChange={() => {}} label="View">
              <SegmentedControlItem value="list" label="List" />
              <SegmentedControlItem value="grid" label="Grid" />
              <SegmentedControlItem value="table" label="Table" />
            </SegmentedControl>
            <button type="button">After</button>
          </>
        }
      />,
    );
    screen.getByRole('button', {name: 'Before'}).focus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('radio', {name: 'List'})).toHaveFocus();
    expect(hintIsOpen()).toBe(true);
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('radio', {name: 'Grid'})).toHaveFocus();
    expect(hintIsOpen()).toBe(false);
  });
});

describe('isClearable (FR15)', () => {
  function Clearable({
    initial = 'list',
    onChange,
    onItemClick,
  }: {
    initial?: string | null;
    onChange?: (value: string | null) => void;
    onItemClick?: () => void;
  }) {
    const [value, setValue] = useState<string | null>(initial);
    return (
      <SegmentedControl
        label="View"
        isClearable
        value={value}
        onChange={next => {
          onChange?.(next);
          setValue(next);
        }}>
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem value="list" label="List" onClick={onItemClick} />
        <SegmentedControlItem value="table" label="Table" />
      </SegmentedControl>
    );
  }

  it('a click on the selected segment clears it once, after the caller onClick', () => {
    const calls: string[] = [];
    render(
      <Clearable
        onChange={value => calls.push(`change:${value}`)}
        onItemClick={() => calls.push('click')}
      />,
    );
    const list = screen.getByRole('radio', {name: 'List'});
    fireEvent.click(list, {detail: 1});
    expect(calls).toEqual(['click', 'change:null']);
    expect(list).toHaveAttribute('aria-checked', 'false');
    expect(screen.queryByRole('radio', {checked: true})).toBeNull();
  });

  it('Space on the selected segment clears it; Enter does not', () => {
    const onChange = vi.fn();
    render(<Clearable onChange={onChange} />);
    const list = screen.getByRole('radio', {name: 'List'});
    // Cancelling Enter's keydown cancels the click the button would make.
    expect(fireEvent.keyDown(list, {key: 'Enter'})).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.keyDown(list, {key: ' '});
    fireEvent.click(list, {detail: 0});
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it('Enter is cancelled only on the selected segment of a clearable control; a click with no pointer clears', () => {
    const onChange = vi.fn();
    render(<Clearable onChange={onChange} />);
    expect(
      fireEvent.keyDown(screen.getByRole('radio', {name: 'Grid'}), {
        key: 'Enter',
      }),
    ).toBe(true);
    // A screen reader's browse-mode activation, or element.click().
    fireEvent.click(screen.getByRole('radio', {name: 'List'}), {detail: 0});
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it('a segment valued an empty string is not selected after a clear', () => {
    function EmptyValued() {
      const [value, setValue] = useState<string | null>('');
      return (
        <SegmentedControl
          label="Filter"
          isClearable
          value={value}
          onChange={setValue}>
          <SegmentedControlItem value="" label="All" />
          <SegmentedControlItem value="open" label="Open" />
        </SegmentedControl>
      );
    }
    render(<EmptyValued />);
    const all = screen.getByRole('radio', {name: 'All'});
    expect(all).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(all, {detail: 1});
    expect(all).toHaveAttribute('aria-checked', 'false');
    expect(screen.queryByRole('radio', {checked: true})).toBeNull();
  });

  it('after a clear, a click picks a segment again, and the first segment is the Tab stop', () => {
    const onChange = vi.fn();
    render(<Clearable initial={null} onChange={onChange} />);
    expect(screen.getByRole('radio', {name: 'Grid'})).toHaveAttribute(
      'tabindex',
      '0',
    );
    fireEvent.click(screen.getByRole('radio', {name: 'Table'}), {detail: 1});
    expect(onChange).toHaveBeenLastCalledWith('table');
  });

  it('only a clearable control keeps the stop on a focused segment while nothing is selected', () => {
    const {rerender} = render(
      <SegmentedControl label="View" value="none" onChange={() => {}}>
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem value="list" label="List" />
      </SegmentedControl>,
    );
    const grid = screen.getByRole('radio', {name: 'Grid'});
    const list = screen.getByRole('radio', {name: 'List'});
    act(() => list.focus());
    expect(grid).toHaveAttribute('tabindex', '0');
    expect(list).toHaveAttribute('tabindex', '-1');
    rerender(
      <SegmentedControl
        label="View"
        isClearable
        value={null}
        onChange={() => {}}>
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem value="list" label="List" />
      </SegmentedControl>,
    );
    act(() => list.focus());
    expect(list).toHaveAttribute('tabindex', '0');
    expect(grid).toHaveAttribute('tabindex', '-1');
  });

  it('a disabled control never clears', () => {
    const onChange = vi.fn();
    render(
      <SegmentedControl
        label="View"
        isClearable
        isDisabled
        value="list"
        onChange={onChange}>
        <SegmentedControlItem value="grid" label="Grid" />
        <SegmentedControlItem value="list" label="List" />
      </SegmentedControl>,
    );
    fireEvent.click(screen.getByRole('radio', {name: 'List'}), {detail: 1});
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('SegmentedControl types without isClearable', () => {
  it('keeps the string-only props and context a caller already uses', () => {
    interface Wrapped extends SegmentedControlProps {
      hint?: string;
    }
    const handler: (value: string) => void = vi.fn();
    const props: Wrapped = {
      label: 'View',
      value: 'grid',
      onChange: handler,
      children: null,
    };
    const context: Pick<SegmentedControlContextValue, 'value' | 'onChange'> = {
      value: 'grid',
      onChange: handler,
    };
    expect(props.onChange).toBe(context.onChange);
    // ComponentProps of the component keeps the string-only shape too.
    const inferred: Omit<
      ComponentProps<typeof SegmentedControl>,
      'children'
    > = {label: 'View', value: 'grid', onChange: handler};
    expect(inferred.value).toBe('grid');
  });
});
