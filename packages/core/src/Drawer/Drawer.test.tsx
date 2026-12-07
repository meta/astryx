// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Drawer.test.tsx
 * @input Uses vitest, @testing-library/react, Drawer component
 * @output Unit tests for Drawer component behavior
 * @position Core testing; validates Drawer.tsx implementation
 *
 * SYNC: When Drawer.tsx changes, update tests to match new behavior
 */

import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest';
import {
  render,
  screen,
  fireEvent,
  act,
  waitFor,
  cleanup,
  within,
} from '@testing-library/react';
import {
  StrictMode,
  Suspense,
  createContext,
  createElement,
  createRef,
  startTransition,
  use,
  useRef,
  useState,
} from 'react';
import {createPortal} from 'react-dom';
import * as stylex from '@stylexjs/stylex';
import {Drawer} from './Drawer';
import {DrawerHeader} from './DrawerHeader';
import {Button} from '../Button';
import {ButtonGroup} from '../ButtonGroup';
import {Tooltip} from '../Tooltip/Tooltip';
import {useCollapsible} from '../Collapsible/useCollapsible';
import {layerTextReset} from '../Layer/layerTextReset.stylex';
import {layerStructureReset} from '../Layer/layerStructureReset.stylex';

// Mock dialog methods since they're not fully implemented in jsdom
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = vi.fn(function (
    this: HTMLDialogElement,
  ) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.show = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  });
  HTMLElement.prototype.showPopover = vi.fn(function (this: HTMLElement) {
    this.setAttribute('open', '');
  });
  HTMLElement.prototype.hidePopover = vi.fn(function (this: HTMLElement) {
    this.removeAttribute('open');
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  });

  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockReturnValue({
      matches: false,
      media: '',
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** A page control that opens a Drawer portaled into `doc`: the page's or a frame's. */
function PageOpensDrawerIn({
  doc,
  focusTarget = 'field',
}: {
  doc: Document;
  focusTarget?: 'field' | 'button';
}) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setIsOpen(true)}>
        Open from the page
      </button>
      {createPortal(
        <Drawer isOpen={isOpen} onOpenChange={setIsOpen} label="Inspector">
          {isOpen && focusTarget === 'field' ? (
            <input aria-label="Search" autoFocus />
          ) : null}
          {isOpen && focusTarget === 'button' ? (
            <button type="button" autoFocus>
              Pick
            </button>
          ) : null}
          <button type="button" onClick={() => setIsOpen(false)}>
            Close inspector
          </button>
        </Drawer>,
        doc.body,
      )}
    </>
  );
}

/** A focusable SVG control that opens a Drawer. */
function DrawerSvgOpener() {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <svg
        tabIndex={0}
        role="button"
        aria-label="Open inspector"
        onClick={() => setIsOpen(true)}
      />
      <Drawer isOpen={isOpen} onOpenChange={setIsOpen} label="Inspector">
        <button type="button" onClick={() => setIsOpen(false)}>
          Close inspector
        </button>
      </Drawer>
    </>
  );
}

describe('Drawer', () => {
  it('clips its panel with `clip`, not `hidden`: the panel is no scroll container', () => {
    // `hidden` clips exactly as well, so it reads as a harmless tidy-up, but it
    // makes the panel a scroll container, and in Chromium its overscroll
    // containment then holds a drag on the page beside a non-modal drawer
    // (__tests__/DrawerNonModalPageScroll.a11y.chromium.spec.ts).
    render(
      <Drawer isOpen onOpenChange={() => {}} label="Details" hasScrim={false}>
        Content
      </Drawer>,
    );
    expect(getComputedStyle(screen.getByRole('dialog')).overflow).toBe('clip');
  });

  it('renders children when open', () => {
    render(
      <Drawer isOpen onOpenChange={() => {}} label="Host details">
        Drawer content
      </Drawer>,
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Drawer content')).toBeInTheDocument();
  });

  it("paints the theme's text color on its surface, not the browser's", () => {
    render(
      <Drawer isOpen onOpenChange={() => {}} label="Host details">
        Drawer content
      </Drawer>,
    );
    expect(getComputedStyle(screen.getByRole('dialog')).color).toBe(
      'var(--color-text-primary)',
    );
  });

  it('does not show when isOpen is false', () => {
    render(
      <Drawer isOpen={false} onOpenChange={() => {}} label="Host details">
        Hidden content
      </Drawer>,
    );
    const dialog = screen.getByRole('dialog', {hidden: true});
    expect(dialog).not.toHaveAttribute('open');
    expect(HTMLDialogElement.prototype.showModal).not.toHaveBeenCalled();
  });

  it("puts a caller id on the dialog, so a separate button's useCollapsible pointer names it", () => {
    function FilterPanel() {
      const filters = useCollapsible({isCollapsible: {defaultIsOpen: false}});
      return (
        <>
          <Button {...filters.triggerProps} label="Filters" />
          <Drawer
            {...filters.regionProps}
            label="Filters"
            isOpen={filters.isOpen}
            onOpenChange={filters.setIsOpen}>
            Filter form
          </Drawer>
        </>
      );
    }
    render(<FilterPanel />);
    const trigger = screen.getByRole('button', {name: 'Filters'});
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    const controlled = trigger.getAttribute('aria-controls');
    expect(controlled).not.toBeNull();
    // The pointer names the Drawer's root <dialog> while it is closed too.
    expect(screen.getByRole('dialog', {hidden: true})).toHaveAttribute(
      'id',
      controlled,
    );

    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('dialog')).toHaveAttribute('id', controlled);
  });

  it('applies the accessible label', () => {
    render(
      <Drawer isOpen onOpenChange={() => {}} label="Host details">
        Content
      </Drawer>,
    );
    expect(screen.getByRole('dialog')).toHaveAccessibleName('Host details');
  });

  describe('modal vs non-modal', () => {
    it('opens with showModal() and aria-modal by default (hasScrim)', () => {
      render(
        <Drawer isOpen onOpenChange={() => {}} label="Details">
          Content
        </Drawer>,
      );
      expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalled();
      expect(HTMLDialogElement.prototype.show).not.toHaveBeenCalled();
      expect(screen.getByRole('dialog')).toHaveAttribute('aria-modal', 'true');
    });

    it('opens with showPopover() and no aria-modal when hasScrim is false', () => {
      render(
        <Drawer isOpen onOpenChange={() => {}} label="Details" hasScrim={false}>
          Content
        </Drawer>,
      );
      expect(HTMLElement.prototype.showPopover).toHaveBeenCalled();
      expect(HTMLDialogElement.prototype.show).not.toHaveBeenCalled();
      expect(HTMLDialogElement.prototype.showModal).not.toHaveBeenCalled();
      expect(screen.getByRole('dialog')).toHaveAttribute('popover', 'manual');
      expect(screen.getByRole('dialog')).not.toHaveAttribute('aria-modal');
    });

    it('leaves the manual popover and preserves close listeners after exit', () => {
      const {rerender} = render(
        <Drawer isOpen onOpenChange={() => {}} label="Details" hasScrim={false}>
          Content
        </Drawer>,
      );
      const dialog = screen.getByRole('dialog', {hidden: true});
      const handleClose = vi.fn();
      dialog.addEventListener('close', handleClose);

      rerender(
        <Drawer
          isOpen={false}
          onOpenChange={() => {}}
          label="Details"
          hasScrim={false}>
          Content
        </Drawer>,
      );
      act(() => {
        fireEvent.transitionEnd(dialog, {propertyName: 'transform'});
      });

      expect(HTMLElement.prototype.hidePopover).toHaveBeenCalled();
      expect(handleClose).toHaveBeenCalledTimes(1);
      expect(dialog).not.toHaveAttribute('open');
    });

    it('dispatches the synthetic close after focus restore so a close listener owns final focus', () => {
      // Master-detail row switching: the consumer's close listener retargets
      // focus to the latest selected row. Native dialog.close() queues its
      // close event as a task, so such a listener always ran after the
      // drawer's own focus restore — the synthetic popover close must give
      // the consumer the same last word.
      function Fixture({isOpen}: {isOpen: boolean}) {
        return (
          <>
            <button type="button">Open row</button>
            <button type="button">Latest row</button>
            <Drawer
              isOpen={isOpen}
              onOpenChange={() => {}}
              label="Details"
              hasScrim={false}>
              Content
            </Drawer>
          </>
        );
      }
      const {rerender} = render(<Fixture isOpen={false} />);
      const openTrigger = screen.getByRole('button', {name: 'Open row'});
      const latestRow = screen.getByRole('button', {name: 'Latest row'});
      openTrigger.focus();
      rerender(<Fixture isOpen />);

      const dialog = screen.getByRole('dialog', {hidden: true});
      const handleClose = vi.fn(() => latestRow.focus());
      dialog.addEventListener('close', handleClose);

      rerender(<Fixture isOpen={false} />);
      act(() => {
        fireEvent.transitionEnd(dialog, {propertyName: 'transform'});
      });

      expect(handleClose).toHaveBeenCalledTimes(1);
      expect(latestRow).toHaveFocus();
    });

    it('dispatches exactly one close when an open non-modal drawer unmounts', () => {
      const {unmount} = render(
        <Drawer isOpen onOpenChange={() => {}} label="Details" hasScrim={false}>
          Content
        </Drawer>,
      );
      const dialog = screen.getByRole('dialog', {hidden: true});
      const handleClose = vi.fn();
      dialog.addEventListener('close', handleClose);

      unmount();

      expect(HTMLElement.prototype.hidePopover).toHaveBeenCalledTimes(1);
      expect(handleClose).toHaveBeenCalledTimes(1);
    });
  });

  describe('Escape key', () => {
    it('calls onOpenChange(false) on Escape keydown', () => {
      const handleOpenChange = vi.fn();
      render(
        <Drawer isOpen onOpenChange={handleOpenChange} label="Details">
          Content
        </Drawer>,
      );
      fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Escape'});
      expect(handleOpenChange).toHaveBeenCalledWith(false);
    });

    it('calls onOpenChange(false) on Escape in non-modal mode (no native cancel)', () => {
      const handleOpenChange = vi.fn();
      render(
        <Drawer
          isOpen
          onOpenChange={handleOpenChange}
          label="Details"
          hasScrim={false}>
          Content
        </Drawer>,
      );
      fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Escape'});
      expect(handleOpenChange).toHaveBeenCalledWith(false);
    });

    it('prevents the native cancel event and routes through onOpenChange(false)', () => {
      const handleOpenChange = vi.fn();
      render(
        <Drawer isOpen onOpenChange={handleOpenChange} label="Details">
          Content
        </Drawer>,
      );
      const cancelEvent = new Event('cancel', {cancelable: true});
      fireEvent(screen.getByRole('dialog'), cancelEvent);
      expect(handleOpenChange).toHaveBeenCalledWith(false);
      expect(cancelEvent.defaultPrevented).toBe(true);
    });

    // A file input fires a bubbling `cancel` at itself when its picker is
    // dismissed (Escape, or Cancel in the chooser). It reaches the <dialog>
    // like a close request but is not one.
    it('stays open when a file picker inside it is dismissed', () => {
      const handleOpenChange = vi.fn();
      render(
        <Drawer isOpen onOpenChange={handleOpenChange} label="Details">
          <input type="file" aria-label="Picture" />
        </Drawer>,
      );
      const fromPicker = new Event('cancel', {bubbles: true, cancelable: true});
      screen.getByLabelText('Picture').dispatchEvent(fromPicker);
      expect(handleOpenChange).not.toHaveBeenCalled();
      expect(fromPicker.defaultPrevented).toBe(false);
      // Its own close request still closes it.
      screen
        .getByRole('dialog')
        .dispatchEvent(new Event('cancel', {cancelable: true}));
      expect(handleOpenChange).toHaveBeenCalledTimes(1);
      expect(handleOpenChange).toHaveBeenCalledWith(false);
    });

    it('ignores other keys', () => {
      const handleOpenChange = vi.fn();
      render(
        <Drawer isOpen onOpenChange={handleOpenChange} label="Details">
          Content
        </Drawer>,
      );
      fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Enter'});
      expect(handleOpenChange).not.toHaveBeenCalled();
    });
  });

  describe('consumer event handlers', () => {
    it('composes a consumer onKeyDown with built-in Escape handling', () => {
      const handleKeyDown = vi.fn();
      const handleOpenChange = vi.fn();
      render(
        <Drawer
          isOpen
          onOpenChange={handleOpenChange}
          label="Details"
          onKeyDown={handleKeyDown}>
          Content
        </Drawer>,
      );
      fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Escape'});
      expect(handleKeyDown).toHaveBeenCalledTimes(1);
      expect(handleOpenChange).toHaveBeenCalledWith(false);
    });

    it('lets a consumer preventDefault opt out of built-in Escape handling', () => {
      const handleOpenChange = vi.fn();
      render(
        <Drawer
          isOpen
          onOpenChange={handleOpenChange}
          label="Details"
          onKeyDown={event => event.preventDefault()}>
          Content
        </Drawer>,
      );
      fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Escape'});
      expect(handleOpenChange).not.toHaveBeenCalled();
    });

    it('hands a consumer onKeyDown the Escape press ahead of the shared stack', () => {
      // The consumer handler sits on the dialog; the stack's one listener sits
      // on the document. The press must reach the consumer first so its
      // preventDefault (above) can still stand the stack down.
      const callOrder: string[] = [];
      render(
        <Drawer
          isOpen
          onOpenChange={() => callOrder.push('dismiss')}
          label="Details"
          onKeyDown={event => callOrder.push(`consumer:${event.key}`)}>
          Content
        </Drawer>,
      );
      fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Escape'});
      expect(callOrder).toEqual(['consumer:Escape', 'dismiss']);
    });
  });

  describe('API surface', () => {
    // FR11: the root filters `open`, merges `xstyle`/`className`/`style`,
    // forwards remaining unclaimed props, reaches the <dialog> through both
    // ref forms, and composes the consumer onClick with scrim dismissal.
    it('does not forward a native open prop to the dialog element', () => {
      render(
        <Drawer
          isOpen={false}
          onOpenChange={() => {}}
          label="Details"
          {...({open: true} as Record<string, unknown>)}>
          Content
        </Drawer>,
      );
      // isOpen controls the native state; a caller-passed `open` must not put
      // the closed dialog into the open state behind the presence hook's back.
      const dialog = screen.getByRole('dialog', {hidden: true});
      expect(dialog).not.toHaveAttribute('open');
    });

    it('merges a consumer className with the theme target and StyleX classes', () => {
      render(
        <Drawer
          isOpen
          onOpenChange={() => {}}
          label="Details"
          className="inspector-panel">
          Content
        </Drawer>,
      );
      const dialog = screen.getByRole('dialog');
      const classes = dialog.className.split(' ');
      expect(classes).toContain('astryx-drawer');
      expect(classes).toContain('inspector-panel');
      // Drawer's own StyleX styling survives the merge.
      expect(getComputedStyle(dialog).position).toBe('fixed');
    });

    it('merges a consumer xstyle after Drawer styles so the override wins', () => {
      const overrides = stylex.create({narrow: {maxWidth: '240px'}});
      render(
        <Drawer
          isOpen
          onOpenChange={() => {}}
          label="Details"
          xstyle={overrides.narrow}>
          Content
        </Drawer>,
      );
      const dialog = screen.getByRole('dialog');
      expect(getComputedStyle(dialog).maxWidth).toBe('240px');
      expect(getComputedStyle(dialog).position).toBe('fixed');
      expect(dialog.className).toContain('astryx-drawer');
    });

    it('merges a consumer style with Drawer inline styles, consumer last', () => {
      render(
        <Drawer
          isOpen
          onOpenChange={() => {}}
          label="Details"
          style={{zIndex: 30}}>
          Content
        </Drawer>,
      );
      const dialog = screen.getByRole('dialog');
      expect(dialog.style.zIndex).toBe('30');
      // The width budget travels as a StyleX dynamic inline variable and must
      // survive the merge rather than be replaced by the consumer style.
      expect(dialog.getAttribute('style')).toContain('400px');
    });

    it('forwards a data attribute and an ARIA attribute to the root dialog', () => {
      render(
        <Drawer
          isOpen
          onOpenChange={() => {}}
          label="Details"
          data-tracking-id="inspector"
          aria-describedby="drawer-hint">
          Content
        </Drawer>,
      );
      const dialog = screen.getByRole('dialog');
      expect(dialog).toHaveAttribute('data-tracking-id', 'inspector');
      expect(dialog).toHaveAttribute('aria-describedby', 'drawer-hint');
    });

    it('reaches the dialog element through an object ref', () => {
      const ref = createRef<HTMLDialogElement>();
      render(
        <Drawer isOpen onOpenChange={() => {}} label="Details" ref={ref}>
          Content
        </Drawer>,
      );
      expect(ref.current).toBe(screen.getByRole('dialog'));
    });

    it('reaches the dialog element through a callback ref', () => {
      let current: HTMLDialogElement | null = null;
      render(
        <Drawer
          isOpen
          onOpenChange={() => {}}
          label="Details"
          ref={node => {
            current = node;
          }}>
          Content
        </Drawer>,
      );
      expect(current).toBe(screen.getByRole('dialog'));
    });

    it('runs a consumer onClick before scrim dismissal on a backdrop click', () => {
      const callOrder: string[] = [];
      const handleClick = vi.fn(() => callOrder.push('consumer'));
      const handleOpenChange = vi.fn(() => callOrder.push('dismiss'));
      render(
        <Drawer
          isOpen
          onOpenChange={handleOpenChange}
          label="Details"
          onClick={handleClick}>
          Content
        </Drawer>,
      );
      fireEvent.pointerDown(screen.getByRole('dialog'));
      fireEvent.pointerUp(screen.getByRole('dialog'));
      fireEvent.click(screen.getByRole('dialog'));
      expect(handleClick).toHaveBeenCalledTimes(1);
      expect(handleOpenChange).toHaveBeenCalledWith(false);
      expect(callOrder).toEqual(['consumer', 'dismiss']);
    });

    it('lets a consumer onClick preventDefault cancel the scrim dismissal', () => {
      const handleOpenChange = vi.fn();
      render(
        <Drawer
          isOpen
          onOpenChange={handleOpenChange}
          label="Details"
          onClick={event => event.preventDefault()}>
          Content
        </Drawer>,
      );
      fireEvent.click(screen.getByRole('dialog'));
      expect(handleOpenChange).not.toHaveBeenCalled();
    });
  });

  describe('layer content boundary', () => {
    // Drawer's content root uses the private layer content boundary, like
    // Dialog's: surface-scoped ancestor membership stops at the drawer while
    // ordinary application contexts keep flowing (layerScopedContext.test.tsx
    // proves the same for the other content roots).
    it('ends ancestor group membership while explicit and inner-group state hold', () => {
      const press = vi.fn();
      render(
        <ButtonGroup label="Outer" isDisabled>
          <Button label="Outer member" />
          <Drawer isOpen onOpenChange={() => {}} label="Details">
            <Button label="Independent" onClick={press} />
            <Button label="Explicit disabled" isDisabled />
            <ButtonGroup label="Inner" isDisabled>
              <Button label="Inner member" />
            </ButtonGroup>
          </Drawer>
        </ButtonGroup>,
      );
      expect(
        screen.getByRole('button', {name: 'Outer member'}),
      ).toHaveAttribute('aria-disabled', 'true');
      const independent = screen.getByRole('button', {name: 'Independent'});
      expect(independent).not.toHaveAttribute('aria-disabled');
      fireEvent.click(independent);
      expect(press).toHaveBeenCalledOnce();
      expect(
        screen.getByRole('button', {name: 'Explicit disabled'}),
      ).toHaveAttribute('aria-disabled', 'true');
      expect(
        screen.getByRole('button', {name: 'Inner member'}),
      ).toHaveAttribute('aria-disabled', 'true');
    });

    it('keeps unrelated application contexts flowing into drawer content', () => {
      const ServiceContext = createContext('fallback');
      ServiceContext.displayName = 'ServiceContext';
      function ReadService() {
        return <output>{use(ServiceContext)}</output>;
      }
      render(
        <ServiceContext value="live service">
          <Drawer isOpen onOpenChange={() => {}} label="Details">
            <ReadService />
          </Drawer>
        </ServiceContext>,
      );
      expect(screen.getByText('live service')).toBeInTheDocument();
    });

    it('applies the shared text baseline and structural reset on the root dialog', () => {
      render(
        <Drawer isOpen onOpenChange={() => {}} label="Details">
          Content
        </Drawer>,
      );
      const dialog = screen.getByRole('dialog');
      const classes = dialog.className.split(' ');
      // The shared resets, not a local copy, supply the layer baseline.
      for (const cls of (stylex.props(layerTextReset.reset).className ?? '')
        .split(' ')
        .filter(Boolean)) {
        expect(classes).toContain(cls);
      }
      for (const cls of (
        stylex.props(layerStructureReset.reset).className ?? ''
      )
        .split(' ')
        .filter(Boolean)) {
        expect(classes).toContain(cls);
      }
      // The baseline resolves on the root itself, not from the page.
      expect(getComputedStyle(dialog).textAlign).toBe('start');
    });
  });

  describe('scrim click', () => {
    it('calls onOpenChange(false) when the ::backdrop (dialog element itself) is clicked', () => {
      const handleOpenChange = vi.fn();
      render(
        <Drawer isOpen onOpenChange={handleOpenChange} label="Details">
          Content
        </Drawer>,
      );
      fireEvent.pointerDown(screen.getByRole('dialog'));
      fireEvent.pointerUp(screen.getByRole('dialog'));
      fireEvent.click(screen.getByRole('dialog'));
      expect(handleOpenChange).toHaveBeenCalledWith(false);
    });

    it("forwards the caller's pointer handlers when a child prevents default", () => {
      const onPointerDown = vi.fn();
      const onPointerUp = vi.fn();
      const onPointerCancel = vi.fn();
      render(
        <Drawer
          isOpen
          onOpenChange={() => {}}
          label="Details"
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}>
          <button
            type="button"
            onPointerDown={event => event.preventDefault()}
            onPointerUp={event => event.preventDefault()}
            onPointerCancel={event => event.preventDefault()}>
            Clear
          </button>
        </Drawer>,
      );
      const child = screen.getByRole('button', {name: 'Clear'});
      fireEvent.pointerDown(child);
      fireEvent.pointerUp(child);
      fireEvent.pointerCancel(child);
      expect(onPointerDown).toHaveBeenCalledTimes(1);
      expect(onPointerUp).toHaveBeenCalledTimes(1);
      expect(onPointerCancel).toHaveBeenCalledTimes(1);
    });

    it('does not close when drawer content is clicked', () => {
      const handleOpenChange = vi.fn();
      render(
        <Drawer isOpen onOpenChange={handleOpenChange} label="Details">
          <button type="button">Inside</button>
        </Drawer>,
      );
      fireEvent.click(screen.getByRole('button', {name: 'Inside'}));
      expect(handleOpenChange).not.toHaveBeenCalled();
    });

    it('does not close on self-click when non-modal (no scrim to click)', () => {
      const handleOpenChange = vi.fn();
      render(
        <Drawer
          isOpen
          onOpenChange={handleOpenChange}
          label="Details"
          hasScrim={false}>
          Content
        </Drawer>,
      );
      fireEvent.click(screen.getByRole('dialog'));
      expect(handleOpenChange).not.toHaveBeenCalled();
    });
  });

  describe('close and focus restore', () => {
    function Harness() {
      const [isOpen, setIsOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setIsOpen(true)}>
            Open inspector
          </button>
          <Drawer isOpen={isOpen} onOpenChange={setIsOpen} label="Inspector">
            <button type="button" onClick={() => setIsOpen(false)}>
              Close inspector
            </button>
          </Drawer>
        </>
      );
    }

    it('delays dialog.close() so the exit transition can play', () => {
      vi.useFakeTimers();
      try {
        render(<Harness />);
        fireEvent.click(screen.getByRole('button', {name: 'Open inspector'}));
        const dialog = screen.getByRole('dialog', {hidden: true});
        expect(dialog).toHaveAttribute('open');

        fireEvent.click(screen.getByRole('button', {name: 'Close inspector'}));
        // Still open while the slide-out transition plays
        expect(dialog).toHaveAttribute('open');
        act(() => {
          vi.advanceTimersByTime(250);
        });
        expect(dialog).toHaveAttribute('open');
        act(() => {
          vi.advanceTimersByTime(300);
        });
        expect(dialog).not.toHaveAttribute('open');
      } finally {
        vi.useRealTimers();
      }
    });

    it('closes as soon as the slide-out transition ends', () => {
      vi.useFakeTimers();
      try {
        render(<Harness />);
        fireEvent.click(screen.getByRole('button', {name: 'Open inspector'}));
        const dialog = screen.getByRole('dialog', {hidden: true});

        fireEvent.click(screen.getByRole('button', {name: 'Close inspector'}));
        expect(dialog).toHaveAttribute('open');

        // The transition is authoritative — no need to wait out the backstop.
        act(() => {
          fireEvent.transitionEnd(dialog, {propertyName: 'transform'});
        });
        expect(dialog).not.toHaveAttribute('open');
      } finally {
        vi.useRealTimers();
      }
    });

    it('keeps sliding while a transitionend for another property arrives', () => {
      vi.useFakeTimers();
      try {
        render(<Harness />);
        fireEvent.click(screen.getByRole('button', {name: 'Open inspector'}));
        const dialog = screen.getByRole('dialog', {hidden: true});

        fireEvent.click(screen.getByRole('button', {name: 'Close inspector'}));
        act(() => {
          fireEvent.transitionEnd(dialog, {propertyName: 'opacity'});
        });
        expect(dialog).toHaveAttribute('open');
      } finally {
        vi.useRealTimers();
      }
    });

    it('restores focus to the trigger element on close', () => {
      vi.useFakeTimers();
      try {
        render(<Harness />);
        const trigger = screen.getByRole('button', {name: 'Open inspector'});
        trigger.focus();
        fireEvent.click(trigger);

        fireEvent.click(screen.getByRole('button', {name: 'Close inspector'}));
        act(() => {
          vi.advanceTimersByTime(300);
        });
        expect(trigger).toHaveFocus();
      } finally {
        vi.useRealTimers();
      }
    });

    describe('when focus moves during a non-modal drawer’s slide-out', () => {
      // The page behind a non-modal drawer stays live, so focus can leave the
      // drawer while it slides out: a person focuses a field, or a drawer
      // item closes the drawer and focuses a field itself.
      function Inspector() {
        const [isOpen, setIsOpen] = useState(false);
        const fieldRef = useRef<HTMLInputElement>(null);
        return (
          <>
            <button type="button" onClick={() => setIsOpen(true)}>
              Open inspector
            </button>
            <input aria-label="Filter" ref={fieldRef} />
            <Drawer
              isOpen={isOpen}
              onOpenChange={setIsOpen}
              label="Inspector"
              hasScrim={false}>
              <button type="button" onClick={() => setIsOpen(false)}>
                Close inspector
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  fieldRef.current?.focus();
                }}>
                Edit filter
              </button>
            </Drawer>
          </>
        );
      }

      function openThenPress(closeLabel: string) {
        render(<Inspector />);
        const trigger = screen.getByRole('button', {name: 'Open inspector'});
        trigger.focus();
        fireEvent.click(trigger);
        const close = screen.getByRole('button', {
          name: closeLabel,
          hidden: true,
        });
        close.focus();
        fireEvent.click(close);
        return {
          trigger,
          dialog: screen.getByRole('dialog', {hidden: true}),
          field: screen.getByRole('textbox', {name: 'Filter'}),
        };
      }

      function endSlideOut(dialog: HTMLElement) {
        act(() => {
          fireEvent.transitionEnd(dialog, {propertyName: 'transform'});
        });
      }

      it('returns focus to the opener when focus is still in the drawer as its slide-out ends', () => {
        const {trigger, dialog} = openThenPress('Close inspector');
        endSlideOut(dialog);
        expect(trigger).toHaveFocus();
      });

      it('leaves focus on nothing when focus never entered the drawer', () => {
        render(<Inspector />);
        const trigger = screen.getByRole('button', {name: 'Open inspector'});
        trigger.focus();
        fireEvent.click(trigger);
        // Nothing focuses the drawer: the close button is pressed without
        // taking focus, and focus then falls from the opener to the page.
        fireEvent.click(
          screen.getByRole('button', {name: 'Close inspector', hidden: true}),
        );
        act(() => {
          trigger.blur();
        });
        expect(document.activeElement).toBe(document.body);
        endSlideOut(screen.getByRole('dialog', {hidden: true}));
        expect(trigger).not.toHaveFocus();
        expect(document.activeElement).toBe(document.body);
      });

      it('leaves focus on a page field that a person focuses while the drawer slides out', () => {
        const {dialog, field} = openThenPress('Close inspector');
        act(() => {
          field.focus();
        });
        endSlideOut(dialog);
        expect(field).toHaveFocus();
      });

      it('leaves focus on the field that a drawer item focuses as it closes the drawer', () => {
        const {dialog, field} = openThenPress('Edit filter');
        expect(field).toHaveFocus();
        endSlideOut(dialog);
        expect(field).toHaveFocus();
      });

      describe('in a shadow root or a frame', () => {
        // A page can render a drawer into a web component's shadow root or
        // into a same-origin frame. The page's document then gives the shadow
        // host or the frame element as its focused element.
        function PortaledInspector({
          container,
          hasOpenerInside = false,
          hasScrim = false,
          inside = null,
        }: {
          container: Element | DocumentFragment;
          hasOpenerInside?: boolean;
          hasScrim?: boolean;
          inside?: React.ReactNode;
        }) {
          const [isOpen, setIsOpen] = useState(false);
          const opener = (
            <button type="button" onClick={() => setIsOpen(true)}>
              Open inspector
            </button>
          );
          return (
            <>
              {hasOpenerInside ? null : opener}
              <input aria-label="Search" />
              {createPortal(
                <>
                  {hasOpenerInside ? opener : null}
                  <Drawer
                    isOpen={isOpen}
                    onOpenChange={setIsOpen}
                    label="Inspector"
                    hasScrim={hasScrim}>
                    {inside}
                    <button type="button" onClick={() => setIsOpen(false)}>
                      Close inspector
                    </button>
                  </Drawer>
                </>,
                container,
              )}
            </>
          );
        }

        function buttonIn(root: ParentNode, name: string): HTMLButtonElement {
          const button = Array.from(
            root.querySelectorAll<HTMLButtonElement>('button'),
          ).find(candidate => candidate.textContent === name);
          if (button == null) {
            throw new Error(`No button named "${name}"`);
          }
          return button;
        }

        function dialogIn(root: ParentNode): HTMLDialogElement {
          const dialog = root.querySelector('dialog');
          if (dialog == null) {
            throw new Error('No dialog');
          }
          return dialog;
        }

        /** A same-origin frame in `doc` whose window has this file's stand-ins. */
        function appendFrame(doc: Document = document): HTMLIFrameElement {
          const frame = doc.createElement('iframe');
          doc.body.appendChild(frame);
          const frameWindow = frame.contentDocument!.defaultView!;
          const dialogPrototype = frameWindow.HTMLDialogElement.prototype;
          dialogPrototype.showModal = HTMLDialogElement.prototype.showModal;
          dialogPrototype.show = HTMLDialogElement.prototype.show;
          dialogPrototype.close = HTMLDialogElement.prototype.close;
          const elementPrototype = frameWindow.HTMLElement.prototype;
          elementPrototype.showPopover = HTMLElement.prototype.showPopover;
          elementPrototype.hidePopover = HTMLElement.prototype.hidePopover;
          frameWindow.matchMedia = window.matchMedia;
          return frame;
        }

        it('returns focus to the opener when focus is in a drawer inside a shadow root as its slide-out ends', () => {
          const host = document.createElement('div');
          document.body.appendChild(host);
          const shadowRoot = host.attachShadow({mode: 'open'});
          try {
            render(<PortaledInspector container={shadowRoot} />);
            const trigger = screen.getByRole('button', {
              name: 'Open inspector',
            });
            trigger.focus();
            fireEvent.click(trigger);
            const close = buttonIn(shadowRoot, 'Close inspector');
            close.focus();
            expect(document.activeElement).toBe(host);
            fireEvent.click(close);
            endSlideOut(dialogIn(shadowRoot));
            expect(trigger).toHaveFocus();
          } finally {
            // Unmount before the host goes.
            cleanup();
            host.remove();
          }
        });

        it('returns focus to the opener when focus is in a drawer inside a closed shadow root as its slide-out ends', () => {
          const host = document.createElement('div');
          document.body.appendChild(host);
          const shadowRoot = host.attachShadow({mode: 'closed'});
          try {
            render(<PortaledInspector container={shadowRoot} />);
            const trigger = screen.getByRole('button', {
              name: 'Open inspector',
            });
            trigger.focus();
            fireEvent.click(trigger);
            const close = buttonIn(shadowRoot, 'Close inspector');
            close.focus();
            expect(document.activeElement).toBe(host);
            fireEvent.click(close);
            endSlideOut(dialogIn(shadowRoot));
            expect(trigger).toHaveFocus();
          } finally {
            // Unmount before the host goes.
            cleanup();
            host.remove();
          }
        });

        it('returns focus to the opener when focus is on a control inside a web component in the drawer as its slide-out ends', () => {
          // A web component with its own shadow root that holds a button.
          if (customElements.get('drawer-test-control-box') == null) {
            customElements.define(
              'drawer-test-control-box',
              class extends HTMLElement {
                connectedCallback() {
                  if (this.shadowRoot == null) {
                    const button = document.createElement('button');
                    button.textContent = 'Inner control';
                    this.attachShadow({mode: 'open'}).append(button);
                  }
                }
              },
            );
          }
          render(
            <PortaledInspector
              container={document.body}
              inside={createElement('drawer-test-control-box')}
            />,
          );
          const trigger = screen.getByRole('button', {name: 'Open inspector'});
          trigger.focus();
          fireEvent.click(trigger);
          const box = document.querySelector('drawer-test-control-box')!;
          const inner = box.shadowRoot!.querySelector('button')!;
          inner.focus();
          expect(document.activeElement).toBe(box);
          // The close button is pressed without taking focus. Focus then
          // falls to the page, as a browser's hide of the drawer drops it.
          fireEvent.click(buttonIn(document.body, 'Close inspector'));
          act(() => {
            inner.blur();
          });
          expect(document.activeElement).toBe(document.body);
          endSlideOut(dialogIn(document.body));
          expect(trigger).toHaveFocus();
        });

        it('returns focus to the page’s opener when focus is still in a framed drawer as its slide-out ends', () => {
          const frame = appendFrame();
          try {
            const frameBody = frame.contentDocument!.body;
            render(<PortaledInspector container={frameBody} />);
            const trigger = screen.getByRole('button', {
              name: 'Open inspector',
            });
            trigger.focus();
            fireEvent.click(trigger);
            const close = buttonIn(frameBody, 'Close inspector');
            close.focus();
            expect(document.activeElement).toBe(frame);
            fireEvent.click(close);
            endSlideOut(dialogIn(frameBody));
            expect(trigger).toHaveFocus();
          } finally {
            // Unmount before the frame goes.
            cleanup();
            frame.remove();
          }
        });

        it('leaves focus on a field of the page that holds a framed drawer when a person focuses it during the slide-out', () => {
          const frame = appendFrame();
          try {
            const frameBody = frame.contentDocument!.body;
            render(<PortaledInspector container={frameBody} hasOpenerInside />);
            const trigger = buttonIn(frameBody, 'Open inspector');
            trigger.focus();
            fireEvent.click(trigger);
            const close = buttonIn(frameBody, 'Close inspector');
            close.focus();
            fireEvent.click(close);
            const field = screen.getByRole('textbox', {name: 'Search'});
            act(() => {
              field.focus();
            });
            endSlideOut(dialogIn(frameBody));
            expect(field).toHaveFocus();
          } finally {
            // Unmount before the frame goes.
            cleanup();
            frame.remove();
          }
        });

        it('gives focus back to a field of the page that holds a framed modal drawer after the close moves focus to the opener', () => {
          const frame = appendFrame();
          // A browser's close of a modal dialog focuses the element that had
          // focus when showModal() ran. In a frame, that takes focus from the
          // page that holds the frame. jsdom does not move a page's focus into
          // a frame, so the stand-in focuses the frame first.
          const dialogPrototype =
            frame.contentDocument!.defaultView!.HTMLDialogElement.prototype;
          const focusedAtShow = new WeakMap<HTMLDialogElement, Element>();
          dialogPrototype.showModal = vi.fn(function (this: HTMLDialogElement) {
            const focused = this.ownerDocument.activeElement;
            if (focused != null) {
              focusedAtShow.set(this, focused);
            }
            this.setAttribute('open', '');
          });
          dialogPrototype.close = vi.fn(function (this: HTMLDialogElement) {
            this.removeAttribute('open');
            const opener = focusedAtShow.get(this) as HTMLElement | undefined;
            if (opener != null) {
              frame.focus();
              opener.focus();
            }
          });
          try {
            const frameBody = frame.contentDocument!.body;
            render(
              <PortaledInspector
                container={frameBody}
                hasOpenerInside
                hasScrim
              />,
            );
            const trigger = buttonIn(frameBody, 'Open inspector');
            trigger.focus();
            fireEvent.click(trigger);
            const close = buttonIn(frameBody, 'Close inspector');
            close.focus();
            fireEvent.click(close);
            const field = screen.getByRole('textbox', {name: 'Search'});
            act(() => {
              field.focus();
            });
            endSlideOut(dialogIn(frameBody));
            expect(field).toHaveFocus();
          } finally {
            // Unmount before the frame goes.
            cleanup();
            frame.remove();
          }
        });

        it('leaves focus on a field of the top page when a person focuses it while a drawer two frames down slides out', () => {
          const outer = appendFrame();
          const inner = appendFrame(outer.contentDocument!);
          // jsdom carries focus up one frame only. A browser gives the outer
          // frame as the top page's focused element, so the drawer keeps that
          // frame as its opener.
          const pageFocus = vi
            .spyOn(document, 'activeElement', 'get')
            .mockReturnValue(outer);
          try {
            const innerBody = inner.contentDocument!.body;
            render(<PortaledInspector container={innerBody} hasOpenerInside />);
            const trigger = buttonIn(innerBody, 'Open inspector');
            trigger.focus();
            fireEvent.click(trigger);
            const close = buttonIn(innerBody, 'Close inspector');
            close.focus();
            fireEvent.click(close);
            pageFocus.mockRestore();
            const field = screen.getByRole('textbox', {name: 'Search'});
            act(() => {
              field.focus();
            });
            endSlideOut(dialogIn(innerBody));
            expect(field).toHaveFocus();
          } finally {
            pageFocus.mockRestore();
            // Unmount before the frames go.
            cleanup();
            inner.remove();
            outer.remove();
          }
        });
      });
    });

    it('returns focus to the control in the page that opened a drawer in a frame whose autoFocus field took focus', () => {
      // An app can render a Drawer into a same-origin iframe through a portal.
      // While focus is inside the frame, the page reports only the frame.
      const frame = document.createElement('iframe');
      document.body.appendChild(frame);
      const second = frame.contentDocument!;
      const view = second.defaultView!;
      const {prototype: dialogPrototype} = view.HTMLDialogElement;
      dialogPrototype.showModal = HTMLDialogElement.prototype.showModal;
      dialogPrototype.show = HTMLDialogElement.prototype.show;
      dialogPrototype.close = HTMLDialogElement.prototype.close;
      view.HTMLElement.prototype.showPopover =
        HTMLElement.prototype.showPopover;
      view.HTMLElement.prototype.hidePopover =
        HTMLElement.prototype.hidePopover;
      view.matchMedia = window.matchMedia;
      vi.useFakeTimers();
      try {
        const {unmount} = render(<PageOpensDrawerIn doc={second} />);
        const opener = screen.getByRole('button', {name: 'Open from the page'});
        act(() => opener.focus());
        fireEvent.click(opener);
        expect(second.activeElement).toBe(second.querySelector('input'));

        fireEvent.click(
          within(second.body).getByRole('button', {name: 'Close inspector'}),
        );
        act(() => {
          vi.advanceTimersByTime(300);
        });
        expect(opener).toHaveFocus();
        unmount();
      } finally {
        vi.useRealTimers();
        frame.remove();
      }
    });

    it("returns focus to the opener when the drawer's autoFocus field took focus as it opened", () => {
      vi.useFakeTimers();
      try {
        render(<PageOpensDrawerIn doc={document} />);
        const opener = screen.getByRole('button', {name: 'Open from the page'});
        act(() => opener.focus());
        fireEvent.click(opener);
        expect(screen.getByRole('textbox', {name: 'Search'})).toHaveFocus();

        fireEvent.click(screen.getByRole('button', {name: 'Close inspector'}));
        act(() => {
          vi.advanceTimersByTime(300);
        });
        expect(opener).toHaveFocus();
      } finally {
        vi.useRealTimers();
      }
    });

    it("returns focus to the opener when the drawer's autoFocus button took focus as it opened", () => {
      vi.useFakeTimers();
      try {
        render(<PageOpensDrawerIn doc={document} focusTarget="button" />);
        const opener = screen.getByRole('button', {name: 'Open from the page'});
        act(() => opener.focus());
        fireEvent.click(opener);
        expect(screen.getByRole('button', {name: 'Pick'})).toHaveFocus();

        fireEvent.click(screen.getByRole('button', {name: 'Close inspector'}));
        act(() => {
          vi.advanceTimersByTime(300);
        });
        expect(opener).toHaveFocus();
      } finally {
        vi.useRealTimers();
      }
    });

    it('restores focus to a focusable SVG control that opened the drawer (pins main)', () => {
      vi.useFakeTimers();
      try {
        render(<DrawerSvgOpener />);
        const opener = screen.getByRole('button', {name: 'Open inspector'});
        act(() => opener.focus());
        fireEvent.click(opener);

        fireEvent.click(screen.getByRole('button', {name: 'Close inspector'}));
        act(() => {
          vi.advanceTimersByTime(300);
        });
        expect(opener).toHaveFocus();
      } finally {
        vi.useRealTimers();
      }
    });

    it('can be re-opened after closing', () => {
      vi.useFakeTimers();
      try {
        render(<Harness />);
        const dialog = screen.getByRole('dialog', {hidden: true});

        fireEvent.click(screen.getByRole('button', {name: 'Open inspector'}));
        expect(dialog).toHaveAttribute('open');

        fireEvent.click(screen.getByRole('button', {name: 'Close inspector'}));
        act(() => {
          vi.advanceTimersByTime(300);
        });
        expect(dialog).not.toHaveAttribute('open');

        fireEvent.click(screen.getByRole('button', {name: 'Open inspector'}));
        act(() => {
          vi.advanceTimersByTime(300);
        });
        expect(dialog).toHaveAttribute('open');
      } finally {
        vi.useRealTimers();
      }
    });
  });

  it('traps Tab focus inside a modal drawer', () => {
    render(
      <Drawer isOpen onOpenChange={() => {}} label="Details">
        <button type="button">First action</button>
        <button type="button">Last action</button>
      </Drawer>,
    );
    screen.getByRole('button', {name: 'Last action'}).focus();

    fireEvent.keyDown(document, {key: 'Tab'});

    expect(screen.getByRole('button', {name: 'First action'})).toHaveFocus();
  });

  it('focuses the element with data-autofocus on open', () => {
    render(
      <Drawer isOpen onOpenChange={() => {}} label="Details">
        <button type="button">First</button>
        <button type="button" data-autofocus>
          Second
        </button>
      </Drawer>,
    );
    expect(screen.getByRole('button', {name: 'Second'})).toHaveFocus();
  });

  it('renders the side as a data attribute for theming', () => {
    render(
      <Drawer isOpen onOpenChange={() => {}} label="Details" side="start">
        Content
      </Drawer>,
    );
    expect(screen.getByRole('dialog')).toHaveAttribute('data-side', 'start');
  });

  describe('sides', () => {
    it.each(['start', 'end'] as const)(
      'renders side="%s" with the matching data attribute',
      side => {
        render(
          <Drawer isOpen onOpenChange={() => {}} label="Details" side={side}>
            Content
          </Drawer>,
        );
        expect(screen.getByRole('dialog')).toHaveAttribute('data-side', side);
      },
    );
  });

  describe('width', () => {
    it('applies the default 400px inline budget', () => {
      render(
        <Drawer isOpen onOpenChange={() => {}} label="Details">
          Content
        </Drawer>,
      );
      expect(screen.getByRole('dialog').getAttribute('style')).toContain(
        '400px',
      );
    });

    it('accepts a number of pixels', () => {
      render(
        <Drawer isOpen onOpenChange={() => {}} label="Details" width={320}>
          Content
        </Drawer>,
      );
      expect(screen.getByRole('dialog').getAttribute('style')).toContain(
        '320px',
      );
    });

    it('accepts any CSS length string', () => {
      render(
        <Drawer isOpen onOpenChange={() => {}} label="Details" width="50%">
          Content
        </Drawer>,
      );
      expect(screen.getByRole('dialog').getAttribute('style')).toContain('50%');
    });

    it('preserves a 56px page reveal without exceeding the width budget on mobile', () => {
      render(
        <Drawer isOpen onOpenChange={() => {}} label="Details">
          Content
        </Drawer>,
      );
      // Desktop budget and mobile cap are both emitted as custom properties;
      // the media query itself is compiled CSS that jsdom cannot evaluate,
      // so assert both values reach the element.
      const style = screen.getByRole('dialog').getAttribute('style') ?? '';
      expect(style).toContain('400px');
      expect(style).toContain('min(400px, calc(100dvw - 56px))');
    });

    it('covers the full viewport on mobile with experimental.isFullWidthOnMobile', () => {
      render(
        <Drawer
          isOpen
          onOpenChange={() => {}}
          label="Details"
          experimental={{isFullWidthOnMobile: true}}>
          Content
        </Drawer>,
      );
      const dialog = screen.getByRole('dialog');
      const style = dialog.getAttribute('style') ?? '';
      expect(style).toContain('100dvw');
      expect(style).not.toContain('100dvw - 56px');
      // The experimental object is a prop namespace, never a DOM attribute.
      expect(dialog).not.toHaveAttribute('experimental');
    });

    it('keeps the 56px page reveal when experimental omits the option', () => {
      render(
        <Drawer
          isOpen
          onOpenChange={() => {}}
          label="Details"
          experimental={{}}>
          Content
        </Drawer>,
      );
      const style = screen.getByRole('dialog').getAttribute('style') ?? '';
      expect(style).toContain('min(400px, calc(100dvw - 56px))');
    });
  });

  describe('close control', () => {
    it('renders no close button of its own, modal or non-modal', () => {
      const {rerender} = render(
        <Drawer isOpen onOpenChange={() => {}} label="Details">
          Content
        </Drawer>,
      );
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
      rerender(
        <Drawer isOpen onOpenChange={() => {}} label="Details" hasScrim={false}>
          Content
        </Drawer>,
      );
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });

    it('closes through a DrawerHeader given the same onOpenChange', () => {
      const handleOpenChange = vi.fn();
      render(
        <Drawer isOpen onOpenChange={handleOpenChange} label="Details">
          <DrawerHeader title="Details" onOpenChange={handleOpenChange} />
          Content
        </Drawer>,
      );
      fireEvent.click(screen.getByRole('button', {name: 'Close'}));
      expect(handleOpenChange).toHaveBeenCalledWith(false);
    });
  });

  describe('purpose', () => {
    it("defaults to 'info': Escape and a scrim click both request close", () => {
      const handleOpenChange = vi.fn();
      render(
        <Drawer isOpen onOpenChange={handleOpenChange} label="Details">
          Content
        </Drawer>,
      );
      const dialog = screen.getByRole('dialog');
      fireEvent.keyDown(dialog, {key: 'Escape'});
      fireEvent.pointerDown(dialog);
      fireEvent.pointerUp(dialog);
      fireEvent.click(dialog);
      expect(handleOpenChange).toHaveBeenCalledTimes(2);
      expect(handleOpenChange).toHaveBeenNthCalledWith(1, false);
      expect(handleOpenChange).toHaveBeenNthCalledWith(2, false);
    });

    it("'form' closes on Escape but ignores a scrim click", () => {
      const handleOpenChange = vi.fn();
      render(
        <Drawer
          isOpen
          onOpenChange={handleOpenChange}
          label="Details"
          purpose="form">
          Content
        </Drawer>,
      );
      const dialog = screen.getByRole('dialog');
      fireEvent.click(dialog);
      expect(handleOpenChange).not.toHaveBeenCalled();
      fireEvent.keyDown(dialog, {key: 'Escape'});
      expect(handleOpenChange).toHaveBeenCalledWith(false);
    });

    it("'required' ignores Escape, the native cancel event, and a scrim click", () => {
      const handleOpenChange = vi.fn();
      render(
        <Drawer
          isOpen
          onOpenChange={handleOpenChange}
          label="Accept terms"
          purpose="required">
          Content
        </Drawer>,
      );
      const dialog = screen.getByRole('alertdialog');
      fireEvent.keyDown(dialog, {key: 'Escape'});
      fireEvent.click(dialog);
      const cancelEvent = new Event('cancel', {cancelable: true});
      fireEvent(dialog, cancelEvent);
      expect(cancelEvent.defaultPrevented).toBe(true);
      expect(handleOpenChange).not.toHaveBeenCalled();
    });

    it("'required' consumes Escape so a drawer behind it stays open", () => {
      const closeOuter = vi.fn();
      const closeInner = vi.fn();
      function Harness() {
        const [isInnerOpen, setIsInnerOpen] = useState(false);
        return (
          <>
            <Drawer
              isOpen
              onOpenChange={closeOuter}
              label="Order"
              hasScrim={false}>
              <button type="button" onClick={() => setIsInnerOpen(true)}>
                Open terms
              </button>
            </Drawer>
            <Drawer
              isOpen={isInnerOpen}
              onOpenChange={closeInner}
              label="Accept terms"
              purpose="required">
              Terms
            </Drawer>
          </>
        );
      }
      render(<Harness />);
      fireEvent.click(screen.getByRole('button', {name: 'Open terms'}));
      fireEvent.keyDown(document, {key: 'Escape'});
      expect(closeInner).not.toHaveBeenCalled();
      expect(closeOuter).not.toHaveBeenCalled();
    });

    it("exposes a modal 'required' drawer as an alertdialog", () => {
      render(
        <Drawer
          isOpen
          onOpenChange={() => {}}
          label="Accept terms"
          purpose="required">
          Content
        </Drawer>,
      );
      expect(
        screen.getByRole('alertdialog', {name: 'Accept terms'}),
      ).toHaveAttribute('aria-modal', 'true');
    });

    it("keeps a non-modal 'required' drawer in the dialog role", () => {
      render(
        <Drawer
          isOpen
          onOpenChange={() => {}}
          label="Accept terms"
          purpose="required"
          hasScrim={false}>
          Content
        </Drawer>,
      );
      expect(
        screen.getByRole('dialog', {name: 'Accept terms'}),
      ).toBeInTheDocument();
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    });
  });

  describe('LIFO stacking', () => {
    it('Escape closes only the last-opened drawer, regardless of event target', () => {
      const closeFirst = vi.fn();
      const closeSecond = vi.fn();
      render(
        <>
          <Drawer
            isOpen
            onOpenChange={closeFirst}
            label="First"
            hasScrim={false}>
            First content
          </Drawer>
          <Drawer
            isOpen
            onOpenChange={closeSecond}
            label="Second"
            hasScrim={false}>
            Second content
          </Drawer>
        </>,
      );

      // The shared document-level owner routes Escape to the top layer even
      // when the event starts inside a lower sibling.
      fireEvent.keyDown(screen.getByRole('dialog', {name: 'First'}), {
        key: 'Escape',
      });
      expect(closeSecond).toHaveBeenCalledWith(false);
      expect(closeFirst).not.toHaveBeenCalled();
    });

    function StackHarness() {
      const [outerOpen, setOuterOpen] = useState(true);
      const [innerOpen, setInnerOpen] = useState(true);
      return (
        <>
          <Drawer
            isOpen={outerOpen}
            onOpenChange={setOuterOpen}
            label="Outer"
            hasScrim={false}>
            Outer content
          </Drawer>
          <Drawer
            isOpen={innerOpen}
            onOpenChange={setInnerOpen}
            label="Inner"
            hasScrim={false}>
            Inner content
          </Drawer>
        </>
      );
    }

    it('keeps a closing top drawer on the stack until its exit completes', () => {
      render(<StackHarness />);
      const outer = screen.getByRole('dialog', {name: 'Outer'});
      const inner = screen.getByRole('dialog', {name: 'Inner'});

      fireEvent.keyDown(inner, {key: 'Escape'});
      // The inner host is still top-layer present while it slides out. A second
      // Escape must be consumed by that closing surface, not reach the outer.
      fireEvent.keyDown(outer, {key: 'Escape'});
      expect(outer).toHaveAttribute('open');
      expect(inner).toHaveAttribute('open');

      act(() => {
        fireEvent.transitionEnd(inner, {propertyName: 'transform'});
      });
      expect(inner).not.toHaveAttribute('open');
      expect(outer).toHaveAttribute('open');

      fireEvent.keyDown(outer, {key: 'Escape'});
      act(() => {
        fireEvent.transitionEnd(outer, {propertyName: 'transform'});
      });
      expect(outer).not.toHaveAttribute('open');
    });

    function ReopenHarness() {
      const [firstOpen, setFirstOpen] = useState(true);
      const [secondOpen, setSecondOpen] = useState(true);
      return (
        <>
          <button type="button" onClick={() => setFirstOpen(false)}>
            Close first
          </button>
          <button type="button" onClick={() => setFirstOpen(true)}>
            Reopen first
          </button>
          <Drawer
            isOpen={firstOpen}
            onOpenChange={setFirstOpen}
            label="First"
            hasScrim={false}>
            First content
          </Drawer>
          <Drawer
            isOpen={secondOpen}
            onOpenChange={setSecondOpen}
            label="Second"
            hasScrim={false}>
            Second content
          </Drawer>
        </>
      );
    }

    it('moves a reopened sibling above a drawer that stayed open', () => {
      render(<ReopenHarness />);
      const first = screen.getByRole('dialog', {name: 'First'});
      const second = screen.getByRole('dialog', {name: 'Second'});

      fireEvent.click(screen.getByRole('button', {name: 'Close first'}));
      act(() => {
        fireEvent.transitionEnd(first, {propertyName: 'transform'});
      });
      expect(first).not.toHaveAttribute('open');
      expect(second).toHaveAttribute('open');

      fireEvent.click(screen.getByRole('button', {name: 'Reopen first'}));
      expect(first).toHaveAttribute('open');

      // Browser top-layer order now paints First above Second. The shared
      // dismissal stack must use the same reopened-last ordering even when the
      // key event starts in the lower sibling.
      fireEvent.keyDown(second, {key: 'Escape'});
      act(() => {
        fireEvent.transitionEnd(first, {propertyName: 'transform'});
      });
      expect(first).not.toHaveAttribute('open');
      expect(second).toHaveAttribute('open');
    });

    it('unregisters unmounted drawers so the remaining one becomes top', () => {
      const closeFirst = vi.fn();
      const {rerender} = render(
        <>
          <Drawer
            isOpen
            onOpenChange={closeFirst}
            label="First"
            hasScrim={false}>
            First content
          </Drawer>
          <Drawer
            isOpen
            onOpenChange={() => {}}
            label="Second"
            hasScrim={false}>
            Second content
          </Drawer>
        </>,
      );
      rerender(
        <Drawer isOpen onOpenChange={closeFirst} label="First" hasScrim={false}>
          First content
        </Drawer>,
      );
      fireEvent.keyDown(screen.getByRole('dialog', {name: 'First'}), {
        key: 'Escape',
      });
      expect(closeFirst).toHaveBeenCalledWith(false);
    });
  });

  describe('exit anchoring', () => {
    it('slides out to the side it opened from, even if the prop flips', () => {
      // The common consumer shape: `side` is derived from the same state that
      // drives isOpen, so it reverts to the default the moment the drawer
      // closes. The panel must still leave by the edge it came in from.
      function Harness() {
        const [side, setSide] = useState<'start' | 'end' | null>(null);
        return (
          <>
            <button type="button" onClick={() => setSide('start')}>
              Open from start
            </button>
            <Drawer
              isOpen={side != null}
              onOpenChange={isOpen => !isOpen && setSide(null)}
              label="Filters"
              side={side ?? 'end'}>
              Content
            </Drawer>
          </>
        );
      }
      render(<Harness />);
      fireEvent.click(screen.getByRole('button', {name: 'Open from start'}));
      const dialog = screen.getByRole('dialog', {hidden: true});
      expect(dialog).toHaveAttribute('data-side', 'start');

      fireEvent.keyDown(dialog, {key: 'Escape'});
      // Mid-exit: the live prop is now 'end', the anchor must still be 'start'.
      expect(dialog).toHaveAttribute('data-side', 'start');
    });

    it('slides out to the side it opened from when React discards a render on the other side', async () => {
      // A transition that suspends for good: React renders the open drawer on
      // the other side, then keeps the committed tree and never commits it.
      const pending = new Promise<never>(() => {});
      function Pending(): null {
        use(pending);
        return null;
      }
      function Screen({
        side,
        isOpen,
        isPending,
      }: {
        side: 'start' | 'end';
        isOpen: boolean;
        isPending: boolean;
      }) {
        return (
          <Suspense fallback={null}>
            <Drawer
              isOpen={isOpen}
              onOpenChange={() => {}}
              label="Filters"
              side={side}>
              Content
            </Drawer>
            {isPending ? <Pending /> : null}
          </Suspense>
        );
      }
      const {rerender} = render(
        <Screen side="start" isOpen isPending={false} />,
      );
      const dialog = screen.getByRole('dialog', {hidden: true});
      await act(async () => {
        startTransition(() => {
          rerender(<Screen side="end" isOpen isPending />);
        });
      });
      expect(dialog).toHaveAttribute('data-side', 'start');
      // It closes, and the consumer's side reverts to its default.
      rerender(<Screen side="end" isOpen={false} isPending={false} />);
      expect(dialog).toHaveAttribute('data-side', 'start');
    });
  });

  describe('container padding isolation', () => {
    it('resets container padding custom properties on the root dialog element', () => {
      render(
        <Drawer isOpen onOpenChange={() => {}} label="Details">
          Content
        </Drawer>,
      );
      const dialog = screen.getByRole('dialog');
      const computed = window.getComputedStyle(dialog);
      expect(
        computed.getPropertyValue('--container-padding-inline-start'),
      ).toBe('0px');
      expect(computed.getPropertyValue('--container-padding-inline-end')).toBe(
        '0px',
      );
      expect(computed.getPropertyValue('--container-padding-block-start')).toBe(
        '0px',
      );
      expect(computed.getPropertyValue('--container-padding-block-end')).toBe(
        '0px',
      );
    });
  });

  describe('container padding', () => {
    // StyleX lowers the block edges to their physical properties. block-end is
    // asserted separately: its applied edge composes the safe-area inset.
    const EDGES = [
      ['inline-start', 'padding-inline-start'],
      ['inline-end', 'padding-inline-end'],
      ['block-start', 'padding-top'],
    ] as const;
    // StyleX strips the space after the var() fallback comma.
    const SAFE_AREA_BLOCK_END =
      'calc(var(--container-padding-block-end,0px) + env(safe-area-inset-bottom,0px))';

    function renderWithPadding(padding?: 0 | 2) {
      render(
        <Drawer
          isOpen
          onOpenChange={() => {}}
          label="Details"
          padding={padding}>
          <span data-testid="drawer-child">Content</span>
        </Drawer>,
      );
      // The content area is the child's parent: the scrolling box inside the
      // panel, not the panel itself.
      return getComputedStyle(
        screen.getByTestId('drawer-child').parentElement!,
      );
    }

    it("defaults to Dialog's --spacing-4 inset and publishes the theme chain", () => {
      const computed = renderWithPadding();
      for (const [edge, property] of EDGES) {
        const published = computed
          .getPropertyValue(`--container-padding-${edge}`)
          .replace(/\s+/g, '');
        expect(published, edge).toContain(
          `var(--astryx-drawer-padding-${edge}`,
        );
        // No theme padding resolves to --spacing-4, as in Dialog.
        expect(published, edge).toContain(
          'var(--astryx-drawer-padding,var(--spacing-4))',
        );
        // Applied padding reads the published value, so bleed children
        // subtract exactly the inset they sit in.
        expect(computed.getPropertyValue(property), edge).toBe(
          `var(--container-padding-${edge})`,
        );
      }
      // block-end publishes the same chain, while the APPLIED edge adds the
      // home-indicator safe area on top of the container inset.
      const publishedEnd = computed
        .getPropertyValue('--container-padding-block-end')
        .replace(/\s+/g, '');
      expect(publishedEnd).toContain('var(--astryx-drawer-padding-block-end');
      expect(publishedEnd).toContain(
        'var(--astryx-drawer-padding,var(--spacing-4))',
      );
      expect(computed.getPropertyValue('padding-bottom')).toBe(
        SAFE_AREA_BLOCK_END,
      );
      // The Layout insets read the same chain, so a Layout inside the drawer
      // lines its regions up on the drawer's inset, as in Dialog.
      for (const name of [
        '--layout-padding-outer-x',
        '--layout-padding-outer-y',
        '--layout-padding-inner-x',
        '--layout-padding-inner-y',
      ]) {
        const value = computed.getPropertyValue(name).replace(/\s+/g, '');
        expect(value, name).toContain(
          'var(--astryx-drawer-padding,var(--spacing-4))',
        );
      }
    });

    it.each([0, 2] as const)(
      'applies and publishes an explicit padding step (%s)',
      padding => {
        const computed = renderWithPadding(padding);
        const expected = `var(--spacing-${padding})`;
        for (const [edge, property] of EDGES) {
          expect(
            computed.getPropertyValue(`--container-padding-${edge}`),
            edge,
          ).toBe(expected);
          expect(computed.getPropertyValue(property), edge).toBe(expected);
        }
        expect(computed.getPropertyValue('--container-padding-block-end')).toBe(
          expected,
        );
        expect(computed.getPropertyValue('padding-bottom')).toBe(
          SAFE_AREA_BLOCK_END,
        );
        expect(computed.getPropertyValue('--layout-padding-inner-x')).toBe(
          expected,
        );
      },
    );

    it('keeps the panel itself unpadded and free of a padding attribute', () => {
      renderWithPadding(2);
      const dialog = screen.getByRole('dialog');
      expect(dialog.hasAttribute('padding')).toBe(false);
      expect(
        getComputedStyle(dialog).getPropertyValue(
          '--container-padding-inline-start',
        ),
      ).toBe('0px');
    });
  });
});

describe('Drawer without a scrim, opened from the keyboard', () => {
  it('lets a focused control open its tooltip after the show, with no error', async () => {
    // A <dialog>'s showPopover() runs the dialog focusing steps and focuses
    // its first control inside the show. After a key press that focus is
    // :focus-visible, so the control's tooltip asks to show while the
    // drawer's show is still running, which the browser refuses with an
    // InvalidStateError. This stand-in refuses the same way.
    let showing = 0;
    const tooltipShows: HTMLElement[] = [];
    HTMLElement.prototype.showPopover = vi.fn(function (this: HTMLElement) {
      if (showing > 0) {
        throw new DOMException(
          'Invalid to show a popover during another show operation',
          'InvalidStateError',
        );
      }
      showing++;
      try {
        this.setAttribute('open', '');
        if (this instanceof HTMLDialogElement) {
          this.querySelector<HTMLElement>('button')?.focus();
        } else {
          tooltipShows.push(this);
        }
      } finally {
        showing--;
      }
    });
    const matches = Element.prototype.matches;
    vi.spyOn(Element.prototype, 'matches').mockImplementation(function (
      this: Element,
      selector: string,
    ) {
      if (selector === ':focus-visible') {
        return true;
      }
      return matches.call(this, selector);
    });
    const errors: unknown[] = [];
    const onError = (event: ErrorEvent) => {
      errors.push(event.error);
      event.preventDefault();
    };
    window.addEventListener('error', onError);
    try {
      const {rerender} = render(
        <Drawer
          isOpen={false}
          onOpenChange={() => {}}
          label="Filters"
          hasScrim={false}>
          <Tooltip content="Close the filters">
            <button type="button">Close</button>
          </Tooltip>
        </Drawer>,
      );
      rerender(
        <Drawer isOpen onOpenChange={() => {}} label="Filters" hasScrim={false}>
          <Tooltip content="Close the filters">
            <button type="button">Close</button>
          </Tooltip>
        </Drawer>,
      );
      expect(document.activeElement).toBe(
        screen.getByRole('button', {name: 'Close', hidden: true}),
      );
      await waitFor(() => expect(tooltipShows.length).toBeGreaterThan(0));
      expect(errors).toEqual([]);
    } finally {
      window.removeEventListener('error', onError);
    }
  });
});

// A same-name native radio group is one Tab stop: its checked radio, or its
// first when none is checked. Medium is checked and is neither first nor last.
function SizeRadios({name}: {name: string}) {
  return (
    <fieldset>
      <legend>Size</legend>
      <input type="radio" name={name} value="s" aria-label="Small" />
      <input
        type="radio"
        name={name}
        value="m"
        aria-label="Medium"
        defaultChecked
      />
      <input type="radio" name={name} value="l" aria-label="Large" />
    </fieldset>
  );
}

function expectRadioGroupEndsTheCycle() {
  const medium = screen.getByRole('radio', {name: 'Medium', hidden: true});
  const first = screen.getByRole('button', {name: 'First', hidden: true});
  medium.focus();
  expect(fireEvent.keyDown(medium, {key: 'Tab'})).toBe(false);
  expect(first).toHaveFocus();
  expect(fireEvent.keyDown(first, {key: 'Tab', shiftKey: true})).toBe(false);
  expect(medium).toHaveFocus();
}

function expectRadioGroupStartsTheCycle() {
  const medium = screen.getByRole('radio', {name: 'Medium', hidden: true});
  const last = screen.getByRole('button', {name: 'Last', hidden: true});
  medium.focus();
  expect(fireEvent.keyDown(medium, {key: 'Tab', shiftKey: true})).toBe(false);
  expect(last).toHaveFocus();
  expect(fireEvent.keyDown(last, {key: 'Tab'})).toBe(false);
  expect(medium).toHaveFocus();
}

describe('Drawer focus region: a radio group is one Tab stop', () => {
  it('wraps Tab from the checked radio of a group that ends the drawer', () => {
    render(
      <Drawer isOpen onOpenChange={() => {}} label="Details">
        <button type="button">First</button>
        <SizeRadios name="size" />
      </Drawer>,
    );
    expectRadioGroupEndsTheCycle();
  });

  it('wraps Shift+Tab from the checked radio of a group that starts the drawer', () => {
    render(
      <Drawer isOpen onOpenChange={() => {}} label="Details">
        <SizeRadios name="size" />
        <button type="button">Last</button>
      </Drawer>,
    );
    expectRadioGroupStartsTheCycle();
  });
});

// FR8: a drawer that unmounts while open (rendered only while open, or
// removed with the rest of a view) returns focus to the element focused before
// it opened, as a close does.
describe('Drawer unmounting while open', () => {
  // Read at collection, before any test replaces `matches`, so the stand-in
  // below never calls itself.
  const nativeMatches = Element.prototype.matches;

  // A browser hides a popover host when it leaves the document, and a
  // non-modal drawer sets no `open` attribute. The file's stand-ins set
  // `open`, which jsdom keeps after removal.
  beforeEach(() => {
    const showing = new WeakSet<HTMLElement>();
    HTMLElement.prototype.showPopover = vi.fn(function (this: HTMLElement) {
      showing.add(this);
    });
    HTMLElement.prototype.hidePopover = vi.fn(function (this: HTMLElement) {
      showing.delete(this);
    });
    vi.spyOn(HTMLElement.prototype, 'matches').mockImplementation(function (
      this: HTMLElement,
      selector: string,
    ) {
      return selector === ':popover-open'
        ? showing.has(this) && this.isConnected
        : nativeMatches.call(this, selector);
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function Inspector({
    unmountWith,
    hasScrim,
  }: {
    unmountWith: 'save' | 'view';
    hasScrim: boolean;
  }) {
    const [isEditing, setIsEditing] = useState(false);
    const [showView, setShowView] = useState(true);
    return (
      <>
        <button type="button" onClick={() => setIsEditing(true)}>
          Edit
        </button>
        <button type="button">Elsewhere</button>
        {showView && isEditing ? (
          <Drawer
            isOpen
            onOpenChange={setIsEditing}
            label="Edit row"
            hasScrim={hasScrim}>
            <button
              type="button"
              onClick={() =>
                unmountWith === 'save'
                  ? setIsEditing(false)
                  : setShowView(false)
              }>
              Save
            </button>
          </Drawer>
        ) : null}
      </>
    );
  }

  function openAndFocusSave(): HTMLElement {
    const edit = screen.getByRole('button', {name: 'Edit'});
    edit.focus();
    fireEvent.click(edit);
    const save = screen.getByRole('button', {name: 'Save'});
    save.focus();
    return edit;
  }

  for (const hasScrim of [false, true]) {
    for (const unmountWith of ['save', 'view'] as const) {
      it(`returns focus to the opener (${hasScrim ? 'modal' : 'non-modal'}, ${unmountWith})`, async () => {
        render(<Inspector unmountWith={unmountWith} hasScrim={hasScrim} />);
        const edit = openAndFocusSave();

        fireEvent.click(screen.getByRole('button', {name: 'Save'}));
        await Promise.resolve();

        expect(screen.queryByRole('button', {name: 'Save'})).toBeNull();
        expect(edit).toHaveFocus();
      });
    }
  }

  it('leaves focus where the user moved it before the unmount', async () => {
    render(<Inspector unmountWith="save" hasScrim={false} />);
    openAndFocusSave();
    const save = screen.getByRole('button', {name: 'Save'});
    const elsewhere = screen.getByRole('button', {name: 'Elsewhere'});
    elsewhere.focus();

    // The drawer's own control unmounts it while focus is outside.
    fireEvent.click(save);
    await Promise.resolve();

    expect(elsewhere).toHaveFocus();
  });

  it('a StrictMode remount leaves focus inside the open drawer', async () => {
    render(
      <StrictMode>
        <Inspector unmountWith="save" hasScrim={false} />
      </StrictMode>,
    );
    openAndFocusSave();
    await Promise.resolve();

    expect(screen.getByRole('button', {name: 'Save'})).toHaveFocus();
  });
});
