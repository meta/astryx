// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Toolbar.test.tsx
 * @input Uses vitest, @testing-library/react, user-event, Toolbar, MoreMenu,
 *   and the controls with arrow keys of their own that a toolbar can hold
 * @output Unit tests for Toolbar component and nested popover focus ownership
 * @position Testing; validates Toolbar implementation and post-dismissal tab stops
 *
 * SYNC: When Toolbar component changes, update tests to match new behavior
 */

import {useState} from 'react';
import {describe, it, expect, vi} from 'vitest';
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as stylex from '@stylexjs/stylex';
import {Toolbar} from './Toolbar';
import {Button} from '../Button/Button';
import {Selector} from '../Selector/Selector';
import {MoreMenu} from '../MoreMenu';
import {Pagination} from '../Pagination/Pagination';
import {SegmentedControl} from '../SegmentedControl/SegmentedControl';
import {SegmentedControlItem} from '../SegmentedControl/SegmentedControlItem';
import {Slider} from '../Slider/Slider';
import {Avatar} from '../Avatar/Avatar';
import {AvatarGroup} from '../AvatarGroup/AvatarGroup';
import {Tab} from '../TabList/Tab';
import {TabList} from '../TabList/TabList';
import {TabMenu} from '../TabList/TabMenu';
import {
  paddingBlockStyles,
  paddingInlineStyles,
} from '../Layout/padding.stylex';

describe('Toolbar', () => {
  it('renders with toolbar role', () => {
    render(<Toolbar label="Actions" />);
    expect(screen.getByRole('toolbar')).toBeInTheDocument();
  });

  it('renders aria-label from label prop', () => {
    render(<Toolbar label="Formatting actions" />);
    expect(screen.getByRole('toolbar')).toHaveAttribute(
      'aria-label',
      'Formatting actions',
    );
  });

  it('renders startContent slot', () => {
    render(
      <Toolbar
        label="Actions"
        startContent={<span data-testid="start">Start</span>}
      />,
    );
    expect(screen.getByTestId('start')).toBeInTheDocument();
  });

  it('renders endContent slot', () => {
    render(
      <Toolbar
        label="Actions"
        endContent={<span data-testid="end">End</span>}
      />,
    );
    expect(screen.getByTestId('end')).toBeInTheDocument();
  });

  it('renders centerContent slot', () => {
    render(
      <Toolbar
        label="Actions"
        centerContent={<span data-testid="center">Center</span>}
      />,
    );
    expect(screen.getByTestId('center')).toBeInTheDocument();
  });

  it('renders all three slots together', () => {
    render(
      <Toolbar
        label="Actions"
        startContent={<span data-testid="start">Start</span>}
        centerContent={<span data-testid="center">Center</span>}
        endContent={<span data-testid="end">End</span>}
      />,
    );
    expect(screen.getByTestId('start')).toBeInTheDocument();
    expect(screen.getByTestId('center')).toBeInTheDocument();
    expect(screen.getByTestId('end')).toBeInTheDocument();

    // Three-slot layout produces 3 child divs (plus the aria-hidden
    // keyboard-hint layer infrastructure, excluded as an implementation detail)
    const toolbar = screen.getByRole('toolbar');
    expect(
      toolbar.querySelectorAll(
        ':scope > :not([popover]):not(template):not([data-astryx-tooltip-description])',
      ),
    ).toHaveLength(3);
  });

  it('renders two-slot layout without centerContent', () => {
    render(
      <Toolbar
        label="Actions"
        startContent={<span data-testid="start">Start</span>}
        endContent={<span data-testid="end">End</span>}
      />,
    );
    expect(screen.getByTestId('start')).toBeInTheDocument();
    expect(screen.getByTestId('end')).toBeInTheDocument();

    // Two-slot layout produces 2 child divs (plus the aria-hidden
    // keyboard-hint layer infrastructure, excluded here)
    const toolbar = screen.getByRole('toolbar');
    expect(
      toolbar.querySelectorAll(
        ':scope > :not([popover]):not(template):not([data-astryx-tooltip-description])',
      ),
    ).toHaveLength(2);
  });

  it('renders start-only layout', () => {
    render(
      <Toolbar
        label="Actions"
        startContent={<span data-testid="start">Start</span>}
      />,
    );
    expect(screen.getByTestId('start')).toBeInTheDocument();
    const toolbar = screen.getByRole('toolbar');
    expect(
      toolbar.querySelectorAll(
        ':scope > :not([popover]):not(template):not([data-astryx-tooltip-description])',
      ),
    ).toHaveLength(1);
  });

  it('renders end-only layout', () => {
    render(
      <Toolbar
        label="Actions"
        endContent={<span data-testid="end">End</span>}
      />,
    );
    expect(screen.getByTestId('end')).toBeInTheDocument();
    const toolbar = screen.getByRole('toolbar');
    expect(
      toolbar.querySelectorAll(
        ':scope > :not([popover]):not(template):not([data-astryx-tooltip-description])',
      ),
    ).toHaveLength(1);
  });

  it('sets aria-orientation to horizontal by default', () => {
    render(<Toolbar label="Actions" />);
    expect(screen.getByRole('toolbar')).toHaveAttribute(
      'aria-orientation',
      'horizontal',
    );
  });

  it('reflects the size', () => {
    render(<Toolbar label="Actions" size="sm" />);
    const toolbar = screen.getByRole('toolbar');
    expect(toolbar).toHaveAttribute('data-size', 'sm');
  });

  it.each([
    ['sm', 2],
    ['md', 2],
  ] as const)(
    'uses the %s block inset without overriding container inline padding',
    (size, blockPadding) => {
      const {container} = render(<Toolbar label="Actions" size={size} />);
      const sectionInner = container.querySelector('.astryx-section');
      const expectedBlockClasses = stylex
        .props(paddingBlockStyles[blockPadding])
        .className?.split(' ')
        .filter(Boolean);
      const compactInlineClasses = stylex
        .props(paddingInlineStyles[1])
        .className?.split(' ')
        .filter(Boolean);

      expect(sectionInner).toBeInTheDocument();
      expect(expectedBlockClasses).not.toHaveLength(0);
      expect(sectionInner).toHaveClass(...(expectedBlockClasses ?? []));
      expect(sectionInner).not.toHaveClass(...(compactInlineClasses ?? []));
    },
  );

  it('defaults to md size', () => {
    render(<Toolbar label="Actions" />);
    const toolbar = screen.getByRole('toolbar');
    expect(toolbar).toHaveAttribute('data-size', 'md');
  });

  it('reflects lg size', () => {
    render(<Toolbar label="Actions" size="lg" />);
    const toolbar = screen.getByRole('toolbar');
    expect(toolbar).toHaveAttribute('data-size', 'lg');
  });

  it('forwards ref to root element', () => {
    const ref = vi.fn();
    render(<Toolbar label="Actions" ref={ref} />);
    expect(ref).toHaveBeenCalledWith(expect.any(HTMLElement));
  });

  it('passes variant to Section', () => {
    const {container} = render(<Toolbar label="Actions" variant="muted" />);
    // Section renders with astryx-section class containing the variant
    const sectionInner = container.querySelector('.astryx-section');
    expect(sectionInner).toBeInTheDocument();
    expect(sectionInner).toHaveAttribute('data-variant', 'muted');
  });

  it('defaults to transparent variant', () => {
    const {container} = render(<Toolbar label="Actions" />);
    const sectionInner = container.querySelector('.astryx-section');
    expect(sectionInner).toBeInTheDocument();
    expect(sectionInner).toHaveAttribute('data-variant', 'transparent');
  });

  describe('slot clipping', () => {
    // The slot wrappers are the direct parents of the caller's content. A slot
    // that clips its overflow cuts off anything its children paint outside
    // their own box (box-shadow, focus rings, hover halos).
    function slotOf(testId: string): HTMLElement {
      const slot = screen.getByTestId(testId).parentElement;
      if (slot == null) {
        throw new Error(`expected "${testId}" to sit inside a slot`);
      }
      return slot;
    }

    function clipsOverflow(el: HTMLElement): boolean {
      const style = getComputedStyle(el);
      return [style.overflow, style.overflowX, style.overflowY].some(value =>
        ['hidden', 'clip', 'auto', 'scroll'].includes(value),
      );
    }

    it('does not clip any slot in the three-slot layout', () => {
      render(
        <Toolbar
          label="Actions"
          startContent={<span data-testid="start">Start</span>}
          centerContent={<span data-testid="center">Center</span>}
          endContent={<span data-testid="end">End</span>}
        />,
      );
      expect(clipsOverflow(slotOf('start'))).toBe(false);
      expect(clipsOverflow(slotOf('center'))).toBe(false);
      expect(clipsOverflow(slotOf('end'))).toBe(false);
    });

    it('does not clip any slot in the two-slot layout', () => {
      render(
        <Toolbar
          label="Actions"
          startContent={<span data-testid="start">Start</span>}
          endContent={<span data-testid="end">End</span>}
        />,
      );
      expect(clipsOverflow(slotOf('start'))).toBe(false);
      expect(clipsOverflow(slotOf('end'))).toBe(false);
    });

    it('sizes the center slot from its minimum width and wraps the row instead', () => {
      render(
        <Toolbar
          label="Actions"
          startContent={<span data-testid="start">Start</span>}
          centerContent={<span data-testid="center">Center</span>}
          endContent={<span data-testid="end">End</span>}
        />,
      );
      // The center lane claims its content's minimum width when the row
      // decides where to wrap, so its text never spills over the lanes beside
      // it; a row that does not fit wraps.
      expect(getComputedStyle(slotOf('center')).flexBasis).toBe('min-content');
      expect(getComputedStyle(screen.getByRole('toolbar')).flexWrap).toBe(
        'wrap',
      );
    });
  });

  it('navigates with ArrowRight/ArrowLeft in horizontal orientation', async () => {
    const user = userEvent.setup();
    render(
      <Toolbar
        label="Actions"
        startContent={
          <>
            <button type="button">Cut</button>
            <button type="button">Copy</button>
            <button type="button">Paste</button>
          </>
        }
      />,
    );

    const buttons = screen.getAllByRole('button');
    buttons[0].focus();
    expect(document.activeElement).toBe(buttons[0]);

    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(buttons[1]);

    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(buttons[2]);

    await user.keyboard('{ArrowLeft}');
    expect(document.activeElement).toBe(buttons[1]);
  });

  it('navigates with ArrowDown/ArrowUp in vertical orientation', async () => {
    const user = userEvent.setup();
    render(
      <Toolbar
        label="Actions"
        orientation="vertical"
        startContent={
          <>
            <button type="button">Cut</button>
            <button type="button">Copy</button>
            <button type="button">Paste</button>
          </>
        }
      />,
    );

    const buttons = screen.getAllByRole('button');
    buttons[0].focus();
    expect(document.activeElement).toBe(buttons[0]);

    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(buttons[1]);

    await user.keyboard('{ArrowUp}');
    expect(document.activeElement).toBe(buttons[0]);
  });

  it('supports Home and End keys', async () => {
    const user = userEvent.setup();
    render(
      <Toolbar
        label="Actions"
        startContent={
          <>
            <button type="button">Cut</button>
            <button type="button">Copy</button>
            <button type="button">Paste</button>
          </>
        }
      />,
    );

    const buttons = screen.getAllByRole('button');
    buttons[1].focus();

    await user.keyboard('{End}');
    expect(document.activeElement).toBe(buttons[2]);

    await user.keyboard('{Home}');
    expect(document.activeElement).toBe(buttons[0]);
  });

  it('spreads additional HTML attributes to toolbar element', () => {
    render(<Toolbar label="Actions" data-testid="my-toolbar" />);
    expect(screen.getByTestId('my-toolbar')).toBe(screen.getByRole('toolbar'));
  });

  it('is a single tab stop — only one item is tabbable (navigation-3)', () => {
    render(
      <Toolbar
        label="Actions"
        startContent={
          <>
            <button type="button">Cut</button>
            <button type="button">Copy</button>
            <button type="button">Paste</button>
          </>
        }
      />,
    );
    const buttons = screen.getAllByRole('button');
    const tabbable = buttons.filter(b => b.getAttribute('tabindex') === '0');
    expect(tabbable).toHaveLength(1);
    expect(buttons[0]).toHaveAttribute('tabindex', '0');
    expect(buttons[1]).toHaveAttribute('tabindex', '-1');
    expect(buttons[2]).toHaveAttribute('tabindex', '-1');
  });

  it('moves its tab stop to a control a click focuses, so Shift+Tab leaves the row', async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">Before</button>
        <Toolbar
          label="Actions"
          startContent={
            <>
              <button type="button">Cut</button>
              <button type="button">Copy</button>
              <button type="button">Paste</button>
            </>
          }
        />
      </>,
    );
    const paste = screen.getByRole('button', {name: 'Paste'});
    await user.click(paste);
    expect(paste).toHaveFocus();
    expect(paste).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('button', {name: 'Cut'})).toHaveAttribute(
      'tabindex',
      '-1',
    );
    await user.tab({shift: true});
    expect(screen.getByRole('button', {name: 'Before'})).toHaveFocus();
  });

  it('gives its tab stop to a disabled control a click focuses, so Shift+Tab leaves the row', async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">Before</button>
        <Toolbar
          label="Actions"
          startContent={
            <>
              <Button label="Cut" />
              <Button label="Paste" isDisabled />
            </>
          }
        />
      </>,
    );
    const paste = screen.getByRole('button', {name: 'Paste'});
    await user.click(paste);
    expect(paste).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('button', {name: 'Cut'})).toHaveAttribute(
      'tabindex',
      '-1',
    );
    await user.tab({shift: true});
    expect(screen.getByRole('button', {name: 'Before'})).toHaveFocus();
  });

  it('leaves a TabList it holds on its selected tab when a disabled tab takes focus', () => {
    render(
      <Toolbar
        label="Actions"
        startContent={
          <>
            <Button label="Back" />
            <TabList value="beta" onChange={() => {}}>
              <Tab value="alpha" label="Alpha" />
              <Tab value="beta" label="Beta" />
              <Tab value="gamma" label="Gamma" aria-disabled />
            </TabList>
          </>
        }
      />,
    );
    const beta = screen.getByRole('button', {name: 'Beta'});
    const gamma = screen.getByRole('button', {name: 'Gamma'});
    act(() => gamma.focus());
    expect(beta).toHaveAttribute('tabindex', '0');
    expect(gamma).toHaveAttribute('tabindex', '-1');
    act(() => screen.getByRole('button', {name: 'Alpha'}).focus());
    expect(beta).toHaveAttribute('tabindex', '0');
  });

  it('stays a single tab stop when every control is a disabled Button', async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">before</button>
        <Toolbar
          label="Formatting"
          startContent={
            <>
              <Button label="Bold" isDisabled />
              <Button label="Italic" isDisabled />
              <Button label="Underline" isDisabled />
            </>
          }
        />
        <button type="button">after</button>
      </>,
    );
    const bold = screen.getByRole('button', {name: 'Bold'});
    expect(screen.getByRole('button', {name: 'Italic'})).toHaveAttribute(
      'tabindex',
      '-1',
    );
    expect(screen.getByRole('button', {name: 'Underline'})).toHaveAttribute(
      'tabindex',
      '-1',
    );

    await user.tab();
    await user.tab();
    expect(bold).toHaveFocus();
    expect(bold).toHaveAttribute('aria-disabled', 'true');
    await user.tab();
    expect(screen.getByRole('button', {name: 'after'})).toHaveFocus();
  });

  it('arrow keys reach a disabled Button, which stays inert', async () => {
    const user = userEvent.setup();
    const onCut = vi.fn();
    render(
      <Toolbar
        label="Edit"
        startContent={
          <>
            <Button label="Copy" />
            <Button
              label="Cut"
              isDisabled
              tooltip="Select text to cut"
              onClick={onCut}
            />
            <Button label="Paste" />
          </>
        }
      />,
    );
    const copy = screen.getByRole('button', {name: 'Copy'});
    const cut = screen.getByRole('button', {name: 'Cut'});
    const paste = screen.getByRole('button', {name: 'Paste'});
    expect(cut).toHaveAttribute('aria-disabled', 'true');

    copy.focus();
    await user.keyboard('{ArrowRight}');
    expect(cut).toHaveFocus();

    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(onCut).not.toHaveBeenCalled();
    expect(cut).toHaveFocus();

    await user.keyboard('{ArrowRight}');
    expect(paste).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(cut).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(copy).toHaveFocus();
  });

  it('keeps one Tab stop on a disabled Button the arrows reach, so Shift+Tab leaves', async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">before</button>
        <Toolbar
          label="Edit"
          startContent={
            <>
              <Button label="Copy" />
              <Button label="Cut" isDisabled tooltip="Select text to cut" />
              <Button label="Paste" />
            </>
          }
        />
      </>,
    );
    const copy = screen.getByRole('button', {name: 'Copy'});
    const cut = screen.getByRole('button', {name: 'Cut'});
    copy.focus();
    await user.keyboard('{ArrowRight}');
    expect(cut).toHaveFocus();
    expect(cut).toHaveAttribute('tabindex', '0');
    expect(copy).toHaveAttribute('tabindex', '-1');
    await user.tab({shift: true});
    expect(screen.getByRole('button', {name: 'before'})).toHaveFocus();
  });

  it('enters on the first enabled control, not on a disabled Selector that renders its own tab stop', async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">before</button>
        <Toolbar
          label="Format"
          startContent={
            <>
              <Button label="Bold" />
              <Button label="Italic" />
              <Selector
                label="Font"
                isLabelHidden
                isDisabled
                options={['Sans', 'Serif']}
                value="Sans"
                onChange={() => {}}
              />
            </>
          }
        />
      </>,
    );
    screen.getByRole('button', {name: 'before'}).focus();
    await user.tab();
    expect(screen.getByRole('button', {name: 'Bold'})).toHaveFocus();
  });

  it('passes over a natively disabled button, which cannot take focus', async () => {
    const user = userEvent.setup();
    render(
      <Toolbar
        label="Edit"
        startContent={
          <>
            <Button label="Copy" />
            <button type="button" disabled>
              Native
            </button>
            <Button label="Paste" />
          </>
        }
      />,
    );
    const copy = screen.getByRole('button', {name: 'Copy'});
    copy.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('button', {name: 'Paste'})).toHaveFocus();
    expect(screen.getByRole('button', {name: 'Native'})).toHaveAttribute(
      'tabindex',
      '-1',
    );
  });

  it('keeps a link member in the arrow order and off the tab order', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Toolbar
          label="Actions"
          startContent={
            <>
              <button type="button">Cut</button>
              <a href="https://example.com">Docs</a>
              <button type="button">Paste</button>
            </>
          }
        />
        <button type="button">After</button>
      </>,
    );

    const cut = screen.getByRole('button', {name: 'Cut'});
    cut.focus();
    await user.tab();
    expect(screen.getByRole('button', {name: 'After'})).toHaveFocus();

    cut.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('link', {name: 'Docs'})).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('button', {name: 'Paste'})).toHaveFocus();
  });

  it('keeps its tab stop after outside dismissal of MoreMenu', async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">Before</button>
        <Toolbar
          label="Actions"
          startContent={<button type="button">Copy</button>}
          endContent={
            <MoreMenu
              label="More actions"
              items={[{label: 'Duplicate'}, {label: 'Delete'}]}
            />
          }
        />
        <button type="button">After</button>
      </>,
    );

    const trigger = screen.getByRole('button', {name: 'More actions'});
    // Seed the trigger's tab stop with keyboard navigation so this tests
    // boundary ownership independently of pointer-focus synchronization.
    act(() => screen.getByRole('button', {name: 'Copy'}).focus());
    await user.keyboard('{ArrowRight}');
    expect(trigger).toHaveFocus();
    await user.click(trigger);
    await waitFor(() =>
      expect(screen.getByRole('menu', {hidden: true})).toHaveFocus(),
    );

    const item = screen.getByRole('menuitem', {
      name: 'Duplicate',
      hidden: true,
    });
    act(() => item.focus());
    expect(item).toHaveFocus();
    expect(trigger.getAttribute('tabindex')).toBe('0');
    expect(
      screen.getByRole('button', {name: 'Copy'}).getAttribute('tabindex'),
    ).toBe('-1');
    expect(
      screen.getByRole('menu', {hidden: true}).getAttribute('tabindex'),
    ).not.toBe('0');

    await user.click(screen.getByRole('button', {name: 'After'}));
    // jsdom has no native light dismiss. Deliver the browser's close event
    // after focus has moved outside, without restoring it to the trigger.
    const popover = item.closest('[popover]');
    fireEvent(
      popover!,
      Object.assign(new Event('toggle'), {newState: 'closed'}),
    );
    await waitFor(() =>
      expect(trigger).toHaveAttribute('aria-expanded', 'false'),
    );
    expect(screen.getByRole('button', {name: 'After'})).toHaveFocus();
    await user.tab({shift: true});
    expect(trigger).toHaveFocus();
    await user.tab({shift: true});
    expect(screen.getByRole('button', {name: 'Before'})).toHaveFocus();
  });

  it('leaves navigation inside an open MoreMenu to the menu', async () => {
    const user = userEvent.setup();
    render(
      <Toolbar
        label="Actions"
        startContent={<button type="button">Copy</button>}
        endContent={
          <MoreMenu
            label="More actions"
            items={[{label: 'Duplicate'}, {label: 'Delete'}]}
          />
        }
      />,
    );
    const trigger = screen.getByRole('button', {name: 'More actions'});
    act(() => screen.getByRole('button', {name: 'Copy'}).focus());
    await user.keyboard('{ArrowRight}');
    expect(trigger).toHaveFocus();
    await user.click(trigger);
    await waitFor(() =>
      expect(screen.getByRole('menu', {hidden: true})).toHaveFocus(),
    );

    const first = screen.getByRole('menuitem', {
      name: 'Duplicate',
      hidden: true,
    });
    const last = screen.getByRole('menuitem', {name: 'Delete', hidden: true});
    act(() => first.focus());
    await user.keyboard('{ArrowLeft}');
    expect(first).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(first).toHaveFocus();

    await user.keyboard('{ArrowDown}');
    expect(last).toHaveFocus();

    expect(trigger).toHaveAttribute('tabindex', '0');
  });

  it('keeps its own arrow navigation when rendered inside a popover', async () => {
    const user = userEvent.setup();
    render(
      <div popover="manual">
        <Toolbar
          label="Actions"
          startContent={
            <>
              <button type="button">Copy</button>
              <button type="button">Paste</button>
            </>
          }
        />
      </div>,
    );
    // jsdom does not open native popovers; the ancestor still tests ownership.
    const copy = screen.getByRole('button', {name: 'Copy', hidden: true});
    const paste = screen.getByRole('button', {name: 'Paste', hidden: true});
    act(() => copy.focus());
    await user.keyboard('{ArrowRight}');
    expect(paste).toHaveFocus();
    expect(paste.getAttribute('tabindex')).toBe('0');
  });

  it('does not steal caret keys from a text input mid-line (navigation-4)', async () => {
    const user = userEvent.setup();
    render(
      <Toolbar
        label="Search"
        startContent={
          <>
            <input type="text" aria-label="Query" defaultValue="hello" />
            <button type="button">Go</button>
          </>
        }
      />,
    );
    const inputEl = screen.getByLabelText('Query');
    if (!(inputEl instanceof HTMLInputElement)) {
      throw new Error('expected an input');
    }
    inputEl.focus();
    inputEl.setSelectionRange(1, 1); // caret mid-line
    await user.keyboard('{ArrowRight}');
    // Caret movement stays in the input; focus is not stolen by the toolbar.
    expect(document.activeElement).toBe(inputEl);
  });

  it('composes consumer onKeyDown with internal arrow navigation', async () => {
    const user = userEvent.setup();
    const onKeyDown = vi.fn();

    render(
      <Toolbar
        label="Actions"
        onKeyDown={onKeyDown}
        startContent={
          <>
            <button type="button">Cut</button>
            <button type="button">Copy</button>
          </>
        }
      />,
    );

    const buttons = screen.getAllByRole('button');
    buttons[0].focus();
    await user.keyboard('{ArrowRight}');

    expect(onKeyDown).toHaveBeenCalled();
    expect(buttons[1]).toHaveFocus();
  });

  it('respects preventDefault from consumer onKeyDown', async () => {
    const user = userEvent.setup();

    render(
      <Toolbar
        label="Actions"
        onKeyDown={e => e.preventDefault()}
        startContent={
          <>
            <button type="button">Cut</button>
            <button type="button">Copy</button>
          </>
        }
      />,
    );

    const buttons = screen.getAllByRole('button');
    buttons[0].focus();
    await user.keyboard('{ArrowRight}');

    expect(buttons[0]).toHaveFocus();
  });
  describe('a control with arrow keys of its own inside the toolbar', () => {
    function View({
      onChange,
      dir,
    }: {
      onChange?: (value: string) => void;
      dir?: 'rtl';
    }) {
      const [value, setValue] = useState('list');
      return (
        <SegmentedControl
          label="View"
          dir={dir}
          value={value}
          onChange={next => {
            onChange?.(next);
            setValue(next);
          }}>
          <SegmentedControlItem label="List" value="list" />
          <SegmentedControlItem label="Grid" value="grid" />
          <SegmentedControlItem label="Board" value="board" />
        </SegmentedControl>
      );
    }
    function Sections({onChange}: {onChange?: (value: string) => void}) {
      const [value, setValue] = useState('overview');
      return (
        <TabList
          value={value}
          onChange={next => {
            onChange?.(next);
            setValue(next);
          }}>
          <Tab label="Overview" value="overview" />
          <Tab label="Activity" value="activity" />
        </TabList>
      );
    }
    function Pages({onChange}: {onChange?: (page: number) => void}) {
      const [page, setPage] = useState(2);
      return (
        <Pagination
          page={page}
          totalPages={3}
          variant="dots"
          onChange={next => {
            onChange?.(next);
            setPage(next);
          }}
        />
      );
    }

    async function pressUntilFocused(
      user: ReturnType<typeof userEvent.setup>,
      key: string,
      target: HTMLElement,
    ) {
      for (
        let press = 0;
        press < 12 && document.activeElement !== target;
        press++
      ) {
        await user.keyboard(key);
      }
    }

    const NESTED = [
      ['SegmentedControl', View],
      ['TabList', Sections],
      ['dots Pagination', Pages],
    ] as const;

    it.each(NESTED)(
      'the arrow keys pass through a %s to the controls on both sides, selecting nothing',
      async (_name, Nested) => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(
          <Toolbar
            label="Actions"
            startContent={
              <>
                <Button label="Back" />
                <Nested onChange={onChange} />
                <Button label="Share" />
              </>
            }
            endContent={<Button label="Settings" />}
          />,
        );
        const back = screen.getByRole('button', {name: 'Back'});
        const share = screen.getByRole('button', {name: 'Share'});
        const settings = screen.getByRole('button', {name: 'Settings'});

        back.focus();
        await pressUntilFocused(user, '{ArrowRight}', share);
        expect(share).toHaveFocus();
        await user.keyboard('{ArrowRight}');
        expect(settings).toHaveFocus();
        await user.keyboard('{ArrowRight}');
        expect(back).toHaveFocus();

        share.focus();
        await pressUntilFocused(user, '{ArrowLeft}', back);
        expect(back).toHaveFocus();
        expect(onChange).not.toHaveBeenCalled();
      },
    );

    it.each(NESTED)(
      'a click on a control beside a %s takes the tab stop, the arrow keys still pass through, and Shift+Tab leaves the row',
      async (_name, Nested) => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(
          <>
            <button type="button">Before</button>
            <Toolbar
              label="Actions"
              startContent={
                <>
                  <Button label="Back" />
                  <Nested onChange={onChange} />
                  <Button label="Share" />
                </>
              }
            />
          </>,
        );
        const back = screen.getByRole('button', {name: 'Back'});
        const share = screen.getByRole('button', {name: 'Share'});

        await user.click(share);
        expect(share).toHaveFocus();
        expect(share).toHaveAttribute('tabindex', '0');
        expect(back).toHaveAttribute('tabindex', '-1');

        await pressUntilFocused(user, '{ArrowLeft}', back);
        expect(back).toHaveFocus();
        expect(back).toHaveAttribute('tabindex', '0');
        expect(share).toHaveAttribute('tabindex', '-1');
        expect(onChange).not.toHaveBeenCalled();

        await user.tab({shift: true});
        expect(screen.getByRole('button', {name: 'Before'})).toHaveFocus();
      },
    );

    function Strip() {
      const [value, setValue] = useState('beta');
      return (
        <TabList value={value} onChange={setValue}>
          <Tab label="Alpha" value="alpha" />
          <Tab label="Beta" value="beta" />
          <Tab label="Gamma" value="gamma" />
        </TabList>
      );
    }
    function Avatars() {
      return (
        <AvatarGroup>
          <Avatar name="Alice" href="#alice" />
          <Avatar name="Bob" href="#bob" />
          <Avatar name="Carol" href="#carol" />
        </AvatarGroup>
      );
    }
    const CLICKS_AFTER_BACK = [
      // Inside a toolbar, a tab renders as a button.
      ['an unselected tab', Strip, 'button', 'Gamma', 'Gamma', true],
      ['the selected tab', Strip, 'button', 'Beta', 'Beta', true],
      ['an unchecked segment', View, 'radio', 'Board', 'Board', true],
      ['a page dot', Pages, 'radio', 'Page 3', 'Page 3', true],
      // AvatarGroup keeps its stop on its first avatar.
      ['an avatar', Avatars, 'link', 'Carol', 'Alice', false],
    ] as const;

    it.each(CLICKS_AFTER_BACK)(
      'after a click on Back, a click on %s leaves the row one tab stop, the nested control’s own',
      async (_name, Nested, role, clickedName, stopName, leavesOnShiftTab) => {
        const user = userEvent.setup();
        render(
          <>
            <button type="button">Before</button>
            <Toolbar
              label="Actions"
              startContent={
                <>
                  <Button label="Back" />
                  <Nested />
                  <Button label="Share" />
                </>
              }
            />
          </>,
        );
        await user.click(screen.getByRole('button', {name: 'Back'}));
        const clicked = screen.getByRole(role, {name: clickedName});
        await user.click(clicked);
        expect(clicked).toHaveFocus();
        const stops = Array.from(
          screen.getByRole('toolbar').querySelectorAll('[tabindex="0"]'),
        );
        expect(stops).toEqual([screen.getByRole(role, {name: stopName})]);
        if (leavesOnShiftTab) {
          await user.tab({shift: true});
          expect(screen.getByRole('button', {name: 'Before'})).toHaveFocus();
        }
      },
    );

    function rowStops() {
      return Array.from(
        screen.getByRole('toolbar').querySelectorAll('[tabindex="0"]'),
      ).filter(el => el.closest('[popover]') == null);
    }

    it('keeps the row’s tab stop on a TabMenu trigger while its menu has focus, after Escape and after an outside dismissal', async () => {
      const user = userEvent.setup();
      function StripWithMenu() {
        const [value, setValue] = useState('home');
        return (
          <TabList value={value} onChange={setValue}>
            <Tab label="Home" value="home" />
            <Tab label="Settings" value="settings" />
            <TabMenu
              label="More"
              options={[
                {value: 'analytics', label: 'Analytics'},
                {value: 'reports', label: 'Reports'},
              ]}
            />
          </TabList>
        );
      }
      render(
        <>
          <button type="button">Before</button>
          <Toolbar
            label="Actions"
            startContent={
              <>
                <Button label="Back" />
                <StripWithMenu />
                <Button label="Share" />
              </>
            }
          />
          <button type="button">After</button>
        </>,
      );
      const more = screen.getByRole('button', {name: /More/});
      const menuItem = () =>
        screen.getByRole('menuitemradio', {name: 'Analytics', hidden: true});
      act(() => screen.getByRole('button', {name: 'Back'}).focus());
      await pressUntilFocused(user, '{ArrowRight}', more);
      expect(more).toHaveFocus();
      expect(rowStops()).toEqual([more]);

      // Open the menu from the trigger; focus moves into it.
      await user.keyboard('{Enter}');
      await waitFor(() =>
        expect(more).toHaveAttribute('aria-expanded', 'true'),
      );
      await waitFor(() =>
        expect(menuItem().closest('[popover]')).toContainElement(
          document.activeElement as HTMLElement,
        ),
      );
      await pressUntilFocused(user, '{ArrowDown}', menuItem());
      expect(menuItem()).toHaveFocus();
      expect(rowStops()).toEqual([more]);

      // Escape closes the menu and returns focus to the trigger.
      await user.keyboard('{Escape}');
      await waitFor(() =>
        expect(more).toHaveAttribute('aria-expanded', 'false'),
      );
      expect(more).toHaveFocus();
      expect(rowStops()).toEqual([more]);
      await user.tab({shift: true});
      expect(screen.getByRole('button', {name: 'Before'})).toHaveFocus();

      // Reopen, then dismiss from outside: focus stays where it went.
      act(() => more.focus());
      await user.keyboard('{Enter}');
      await waitFor(() =>
        expect(more).toHaveAttribute('aria-expanded', 'true'),
      );
      await waitFor(() =>
        expect(menuItem().closest('[popover]')).toContainElement(
          document.activeElement as HTMLElement,
        ),
      );
      expect(rowStops()).toEqual([more]);
      await user.click(screen.getByRole('button', {name: 'After'}));
      // jsdom has no native light dismiss. Deliver the browser's close event
      // after focus has moved outside, without restoring it to the trigger.
      fireEvent(
        menuItem().closest('[popover]')!,
        Object.assign(new Event('toggle'), {newState: 'closed'}),
      );
      await waitFor(() =>
        expect(more).toHaveAttribute('aria-expanded', 'false'),
      );
      expect(screen.getByRole('button', {name: 'After'})).toHaveFocus();
      expect(rowStops()).toEqual([more]);
      await user.tab({shift: true});
      expect(more).toHaveFocus();
    });

    it('after a click on Share, a nested TabList that renders again puts its own stop back, a second stop in the row', async () => {
      const user = userEvent.setup();
      let renderStripAgain = () => {};
      function Strip() {
        const [value, setValue] = useState('beta');
        const [, setRenders] = useState(0);
        renderStripAgain = () => setRenders(count => count + 1);
        return (
          <TabList value={value} onChange={setValue}>
            <Tab label="Alpha" value="alpha" />
            <Tab label="Beta" value="beta" />
            <Tab label="Gamma" value="gamma" />
          </TabList>
        );
      }
      render(
        <Toolbar
          label="Actions"
          startContent={
            <>
              <Button label="Back" />
              <Strip />
              <Button label="Share" />
            </>
          }
        />,
      );
      const share = screen.getByRole('button', {name: 'Share'});
      await user.click(share);
      expect(rowStops()).toEqual([share]);

      // The documented gap (component:Toolbar FR4): the strip's own repair
      // puts its stop back on its selected tab.
      act(() => renderStripAgain());
      const beta = screen.getByRole('button', {name: 'Beta'});
      expect(rowStops()).toEqual([beta, share]);
      await user.tab({shift: true});
      expect(beta).toHaveFocus();
    });

    it('under right-to-left ArrowLeft moves through a SegmentedControl to the next control and back, selecting nothing', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(
        <Toolbar
          dir="rtl"
          label="Actions"
          startContent={
            <>
              <Button label="Back" />
              <View dir="rtl" onChange={onChange} />
              <Button label="Share" />
            </>
          }
        />,
      );
      const order = ['Back', 'List', 'Grid', 'Board', 'Share'].map(name =>
        name === 'Back' || name === 'Share'
          ? screen.getByRole('button', {name})
          : screen.getByRole('radio', {name}),
      );

      order[0].focus();
      for (const next of order.slice(1)) {
        await user.keyboard('{ArrowLeft}');
        expect(next).toHaveFocus();
      }
      for (const previous of order.slice(0, -1).reverse()) {
        await user.keyboard('{ArrowRight}');
        expect(previous).toHaveFocus();
      }
      expect(onChange).not.toHaveBeenCalled();
    });

    it('the dots keep their Tab stop on the current page while the arrows pass through them', async () => {
      const user = userEvent.setup();
      render(
        <>
          <button type="button">Before</button>
          <Toolbar label="Actions" startContent={<Pages />} />
        </>,
      );
      const current = screen.getByRole('radio', {name: 'Page 2'});
      current.focus();
      await user.keyboard('{ArrowRight}');
      expect(screen.getByRole('radio', {name: 'Page 3'})).toHaveFocus();
      expect(current).toHaveAttribute('tabindex', '0');
      expect(screen.getByRole('radio', {name: 'Page 3'})).toHaveAttribute(
        'tabindex',
        '-1',
      );
    });

    it.each(NESTED)(
      'in a vertical toolbar ArrowDown and ArrowUp pass through a %s both ways, selecting nothing',
      async (_name, Nested) => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(
          <Toolbar
            label="Actions"
            orientation="vertical"
            startContent={
              <>
                <Button label="Back" />
                <Nested onChange={onChange} />
                <Button label="Share" />
              </>
            }
          />,
        );
        const back = screen.getByRole('button', {name: 'Back'});
        const share = screen.getByRole('button', {name: 'Share'});

        back.focus();
        await pressUntilFocused(user, '{ArrowDown}', share);
        expect(share).toHaveFocus();
        await pressUntilFocused(user, '{ArrowUp}', back);
        expect(back).toHaveFocus();
        expect(onChange).not.toHaveBeenCalled();
      },
    );

    it('Home and End stay in a SegmentedControl, which owns them, and select nothing', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(
        <Toolbar
          label="Actions"
          startContent={
            <>
              <Button label="Back" />
              <View onChange={onChange} />
            </>
          }
          endContent={<Button label="Settings" />}
        />,
      );

      screen.getByRole('radio', {name: 'Grid'}).focus();
      await user.keyboard('{End}');
      expect(screen.getByRole('radio', {name: 'Board'})).toHaveFocus();

      await user.keyboard('{Home}');
      expect(screen.getByRole('radio', {name: 'List'})).toHaveFocus();
      expect(onChange).not.toHaveBeenCalled();
    });

    it('Home and End in dots Pagination select no page', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(
        <Toolbar
          label="Actions"
          startContent={<Pages onChange={onChange} />}
        />,
      );

      screen.getByRole('radio', {name: 'Page 2'}).focus();
      await user.keyboard('{End}');
      expect(screen.getByRole('radio', {name: 'Page 3'})).toHaveFocus();
      await user.keyboard('{Home}');
      expect(screen.getByRole('radio', {name: 'Page 1'})).toHaveFocus();
      expect(onChange).not.toHaveBeenCalled();
    });

    it('a Slider keeps the arrow keys that change its value', async () => {
      const user = userEvent.setup();
      function Zoom() {
        const [value, setValue] = useState(50);
        return (
          <Slider
            label="Zoom"
            value={value}
            onChange={setValue}
            min={0}
            max={100}
          />
        );
      }
      render(
        <Toolbar
          label="Actions"
          startContent={
            <>
              <Zoom />
              <Button label="Share" />
            </>
          }
        />,
      );

      const slider = screen.getByRole('slider');
      slider.focus();
      await user.keyboard('{ArrowRight}');

      expect(slider).toHaveFocus();
      expect(slider).toHaveAttribute('aria-valuenow', '51');
    });

    it.each(['{ }', '{Enter}'])(
      'in a SegmentedControl an arrow moves focus without selecting, and %s selects',
      async key => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(
          <Toolbar
            label="Actions"
            startContent={<View onChange={onChange} />}
          />,
        );

        screen.getByRole('radio', {name: 'List'}).focus();
        await user.keyboard('{ArrowRight}');
        const grid = screen.getByRole('radio', {name: 'Grid'});
        expect(grid).toHaveFocus();
        expect(grid).not.toBeChecked();
        expect(onChange).not.toHaveBeenCalled();

        await user.keyboard(key);
        expect(grid).toBeChecked();
        expect(onChange).toHaveBeenCalledExactlyOnceWith('grid');
      },
    );

    it.each(['{ }', '{Enter}'])(
      'in dots Pagination an arrow moves focus without choosing a page, and %s chooses it',
      async key => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(
          <Toolbar
            label="Actions"
            startContent={<Pages onChange={onChange} />}
          />,
        );

        screen.getByRole('radio', {name: 'Page 2'}).focus();
        await user.keyboard('{ArrowRight}');
        const third = screen.getByRole('radio', {name: 'Page 3'});
        expect(third).toHaveFocus();
        expect(third).not.toBeChecked();
        expect(onChange).not.toHaveBeenCalled();

        await user.keyboard(key);
        expect(third).toBeChecked();
        expect(onChange).toHaveBeenCalledExactlyOnceWith(3);
      },
    );

    it('a click selects a segment and a page dot in a toolbar', async () => {
      const user = userEvent.setup();
      const onView = vi.fn();
      const onPage = vi.fn();
      render(
        <Toolbar
          label="Actions"
          startContent={
            <>
              <View onChange={onView} />
              <Pages onChange={onPage} />
            </>
          }
        />,
      );

      await user.click(screen.getByRole('radio', {name: 'Board'}));
      expect(onView).toHaveBeenCalledExactlyOnceWith('board');
      await user.click(screen.getByRole('radio', {name: 'Page 1'}));
      expect(onPage).toHaveBeenCalledExactlyOnceWith(1);
    });

    it.each([
      ['a popover', {popover: 'manual'}],
      ['a dialog', null],
    ] as const)(
      'in %s the toolbar opened, the arrows still wrap and select',
      async (_where, popoverProps) => {
        const user = userEvent.setup();
        const onView = vi.fn();
        const onPage = vi.fn();
        const content = (
          <>
            <View onChange={onView} />
            <Pages onChange={onPage} />
          </>
        );
        render(
          <Toolbar
            label="Actions"
            startContent={
              <>
                <Button label="Back" />
                {popoverProps != null ? (
                  <div {...popoverProps}>{content}</div>
                ) : (
                  <dialog open>{content}</dialog>
                )}
              </>
            }
          />,
        );

        screen.getByRole('radio', {name: 'Grid', hidden: true}).focus();
        await user.keyboard('{ArrowRight}');
        expect(onView).toHaveBeenLastCalledWith('board');
        await user.keyboard('{ArrowRight}');
        expect(
          screen.getByRole('radio', {name: 'List', hidden: true}),
        ).toHaveFocus();
        expect(onView).toHaveBeenLastCalledWith('list');

        screen.getByRole('radio', {name: 'Page 3', hidden: true}).focus();
        await user.keyboard('{ArrowRight}');
        expect(
          screen.getByRole('radio', {name: 'Page 1', hidden: true}),
        ).toHaveFocus();
        expect(onPage).toHaveBeenLastCalledWith(1);
      },
    );
  });
});
