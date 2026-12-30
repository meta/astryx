// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useTooltip.firstLoad.test.tsx
 * @input Uses vitest, @testing-library/react, and fresh copies of useTooltip
 * @output Tests of a tooltip's first load: the trigger's description before
 *   the layer code loads, and the first hover, focus, tap, show() and open
 *   request that load it and are then answered
 * @position Testing. The shared test setup loads the layer code before each
 *   file; this file imports fresh modules so the code starts unloaded. Tap
 *   cases use `touchTrigger="tap"`: a tap on an action button runs its action
 *   and opens no tooltip by default.
 */

import {useLayoutEffect, useRef} from 'react';
import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest';
import type * as RtlModule from '@testing-library/react';
import type {TooltipOptions, TooltipReturn} from './useTooltip';

type Rtl = typeof RtlModule;
let rtl: Rtl;
let useTooltip: (options?: TooltipOptions) => TooltipReturn;
let isTooltipLayerLoaded: () => boolean;
let loadTooltipLayer: () => Promise<boolean>;

// jsdom implements neither the Popover API nor `:popover-open`.
const originalMatches = HTMLElement.prototype.matches;
const popoverOpenState = new WeakMap<HTMLElement, boolean>();

beforeEach(async () => {
  HTMLElement.prototype.showPopover = vi.fn(function (this: HTMLElement) {
    popoverOpenState.set(this, true);
  });
  HTMLElement.prototype.hidePopover = vi.fn(function (this: HTMLElement) {
    popoverOpenState.set(this, false);
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (HTMLElement.prototype as any).matches = function (selector: string) {
    if (selector === ':popover-open') {
      return popoverOpenState.get(this) ?? false;
    }
    return originalMatches.call(this, selector);
  };
  // jsdom has no layout, so nothing is at a point unless a case says so.
  document.elementFromPoint = vi.fn(() => null);
  vi.resetModules();
  rtl = await import('@testing-library/react');
  ({useTooltip, isTooltipLayerLoaded, loadTooltipLayer} =
    await import('./tooltipTrigger'));
  // Focus counts as keyboard focus only after a key press.
  const {__startInteractionModalityTrackingForTest} =
    await import('../utils/interactionModality');
  __startInteractionModalityTrackingForTest();
  rtl.fireEvent.keyDown(document.body, {key: 'Tab'});
  vi.useFakeTimers();
});

afterEach(() => {
  rtl.cleanup();
  setPageScroll(0, 0);
  vi.useRealTimers();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (HTMLElement.prototype as any).matches = originalMatches;
});

function Harness({
  onReady,
  ...options
}: TooltipOptions & {onReady?: (tooltip: TooltipReturn) => void}) {
  const tooltip = useTooltip(options);
  onReady?.(tooltip);
  return (
    <div>
      <button
        type="button"
        ref={tooltip.ref}
        aria-describedby={tooltip.describedBy || undefined}>
        Trigger
      </button>
      {tooltip.renderTooltip('Helpful text')}
    </div>
  );
}

function trigger(): HTMLElement {
  return rtl.screen.getByRole('button', {name: 'Trigger'});
}

/** The open tooltip layer, or null. */
function openTooltip(): HTMLElement | null {
  const layer = rtl.screen.queryByRole('tooltip', {hidden: true});
  return layer != null && popoverOpenState.get(layer) === true ? layer : null;
}

/** Lets the layer code load and the tooltip mount from it. */
async function settleLoad(): Promise<void> {
  await rtl.act(async () => {
    await vi.dynamicImportSettled();
  });
}

/**
 * Runs the next animation frame. It runs outside `act`, so the pending
 * layer load stays pending.
 */
function nextFrame(): void {
  vi.advanceTimersToNextFrame();
}

/** Makes focus on `button` read as keyboard focus, which jsdom lacks. */
function markFocusVisible(button: HTMLElement): void {
  vi.spyOn(button, 'matches').mockImplementation((selector: string) =>
    selector === ':focus-visible'
      ? true
      : HTMLElement.prototype.matches.call(button, selector),
  );
}

/** Sets whether `button` reads as under the pointer. */
function markHovered(button: HTMLElement, isHovered: boolean): void {
  vi.spyOn(button, 'matches').mockImplementation((selector: string) =>
    selector === ':hover'
      ? isHovered
      : HTMLElement.prototype.matches.call(button, selector),
  );
}

function GroupTrigger({label, ...options}: TooltipOptions & {label: string}) {
  const tooltip = useTooltip(options);
  return (
    <>
      <button
        type="button"
        ref={tooltip.ref}
        aria-describedby={tooltip.describedBy || undefined}>
        {label}
      </button>
      {tooltip.renderTooltip(`${label} help`)}
    </>
  );
}

function groupButton(label: string): HTMLElement {
  return rtl.screen.getByRole('button', {name: label});
}

/** The text of each open tooltip layer. */
function openTooltips(): string[] {
  return rtl.screen
    .queryAllByRole('tooltip', {hidden: true})
    .filter(layer => popoverOpenState.get(layer) === true)
    .map(layer => layer.textContent ?? '');
}

/** A mouse moves onto the trigger: the arrival, then a move over it. */
function moveOnto(element: HTMLElement): void {
  rtl.fireEvent.pointerEnter(element, {pointerType: 'mouse'});
  rtl.fireEvent.mouseEnter(element);
  rtl.fireEvent.pointerMove(element, {pointerType: 'mouse'});
}

function moveOff(element: HTMLElement): void {
  rtl.fireEvent.pointerLeave(element, {pointerType: 'mouse'});
  rtl.fireEvent.mouseLeave(element);
}

/** Makes `el` read as in view: it is at every point of the page. */
function markInView(el: HTMLElement): void {
  vi.mocked(document.elementFromPoint).mockReturnValue(el);
}

/** Sets the page's scroll offsets, which jsdom keeps at zero. */
function setPageScroll(x: number, y: number): void {
  Object.defineProperty(window, 'scrollX', {configurable: true, value: x});
  Object.defineProperty(window, 'scrollY', {configurable: true, value: y});
}

function tick(ms: number): void {
  rtl.act(() => {
    vi.advanceTimersByTime(ms);
  });
}

describe('useTooltip — first load', () => {
  it('describes its trigger and loads no layer code until a tooltip is wanted', async () => {
    rtl.render(<Harness />);
    await settleLoad();
    expect(isTooltipLayerLoaded()).toBe(false);
    expect(rtl.screen.queryByRole('tooltip', {hidden: true})).toBeNull();
    // The hidden copy describes the trigger before the layer code loads
    // (component:Tooltip AR1).
    expect(trigger()).toHaveAccessibleDescription('Helpful text');
  });

  it('loads on the first hover and shows after the delay, keeping the description', async () => {
    const onShow = vi.fn();
    rtl.render(<Harness onShow={onShow} />);
    rtl.fireEvent.pointerEnter(trigger(), {pointerType: 'mouse'});
    rtl.fireEvent.mouseEnter(trigger());
    rtl.fireEvent.pointerMove(trigger(), {pointerType: 'mouse'});
    await settleLoad();
    expect(isTooltipLayerLoaded()).toBe(true);
    expect(openTooltip()).toBeNull();
    tick(200);
    expect(onShow).toHaveBeenCalledTimes(1);
    expect(openTooltip()).toHaveTextContent('Helpful text');
    expect(trigger()).toHaveAccessibleDescription('Helpful text');
  });

  it('counts the show delay from the first move, not from the load', async () => {
    vi.useFakeTimers({
      toFake: [
        'setTimeout',
        'clearTimeout',
        'setInterval',
        'clearInterval',
        'Date',
        'performance',
      ],
    });
    const onShow = vi.fn();
    rtl.render(<Harness onShow={onShow} />);
    rtl.fireEvent.mouseEnter(trigger());
    rtl.fireEvent.pointerMove(trigger(), {pointerType: 'mouse'});
    // The layer module takes 150 ms to arrive.
    tick(150);
    await settleLoad();
    tick(49);
    expect(onShow).not.toHaveBeenCalled();
    tick(1);
    expect(onShow).toHaveBeenCalledTimes(1);
  });

  it('drops a held hover when a scroll before the layer loads moves the trigger from under the pointer', async () => {
    const onShow = vi.fn();
    rtl.render(<Harness onShow={onShow} />);
    rtl.fireEvent.mouseEnter(trigger());
    rtl.fireEvent.pointerMove(trigger(), {pointerType: 'mouse'});
    nextFrame();
    markHovered(trigger(), false);
    rtl.fireEvent.scroll(window);
    await settleLoad();
    tick(1000);
    expect(onShow).not.toHaveBeenCalled();
    expect(openTooltip()).toBeNull();
  });

  it('drops a held hover when a scroll before the layer loads leaves the trigger under the pointer', async () => {
    const onShow = vi.fn();
    rtl.render(<Harness onShow={onShow} />);
    rtl.fireEvent.mouseEnter(trigger());
    rtl.fireEvent.pointerMove(trigger(), {pointerType: 'mouse'});
    nextFrame();
    markHovered(trigger(), true);
    rtl.fireEvent.scroll(window);
    await settleLoad();
    tick(1000);
    expect(onShow).not.toHaveBeenCalled();
    expect(openTooltip()).toBeNull();
  });

  it('drops a held keyboard focus when the page scrolls before the layer loads', async () => {
    rtl.render(<Harness />);
    const button = trigger();
    markFocusVisible(button);
    rtl.act(() => {
      button.focus();
    });
    nextFrame();
    rtl.fireEvent.scroll(window);
    await settleLoad();
    expect(openTooltip()).toBeNull();
  });

  it('keeps a held focus when an early scroll event reports a scroll from before the focus', async () => {
    // A browser sends a scroll event in the frame after its scroll, so the
    // event of a scroll just before the intent, or of the scroll that brings
    // a focused trigger into view, comes after the intent.
    rtl.render(<Harness />);
    const button = trigger();
    markFocusVisible(button);
    markInView(button);
    rtl.act(() => {
      button.focus();
    });
    rtl.fireEvent.scroll(window);
    await settleLoad();
    expect(openTooltip()).toHaveTextContent('Helpful text');
  });

  it('drops a held keyboard focus when the page scrolls in the frame of the focus', async () => {
    // The scroll's event comes before the focus's first animation frame.
    rtl.render(<Harness />);
    const button = trigger();
    markFocusVisible(button);
    markInView(button);
    rtl.act(() => {
      button.focus();
    });
    setPageScroll(0, 40);
    rtl.fireEvent.scroll(document);
    await settleLoad();
    expect(openTooltip()).toBeNull();
  });

  it('drops a held keyboard focus when a container around the trigger scrolls in the frame of the focus', async () => {
    rtl.render(<Harness />);
    const button = trigger();
    const container = button.parentElement as HTMLElement;
    markFocusVisible(button);
    markInView(button);
    rtl.act(() => {
      button.focus();
    });
    // The container's scroll moves the trigger up.
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, -40, 80, 24),
    );
    rtl.fireEvent.scroll(container);
    await settleLoad();
    expect(openTooltip()).toBeNull();
  });

  it('drops a held keyboard focus on a rounded trigger when the page scrolls in the frame of the focus', async () => {
    // A rounded corner is outside the trigger's hit area: the points at its
    // corners hit the element behind it, and only its centre hits it.
    rtl.render(<Harness />);
    const button = trigger();
    const parent = button.parentElement as HTMLElement;
    markFocusVisible(button);
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(10, 10, 80, 24),
    );
    vi.mocked(document.elementFromPoint).mockImplementation((x, y) =>
      x === 50 && y === 22 ? button : parent,
    );
    rtl.act(() => {
      button.focus();
    });
    setPageScroll(0, 40);
    rtl.fireEvent.scroll(document);
    await settleLoad();
    expect(openTooltip()).toBeNull();
  });

  it('drops a held hover when the page scrolls in the frame of its first move', async () => {
    const onShow = vi.fn();
    rtl.render(<Harness onShow={onShow} />);
    markInView(trigger());
    rtl.fireEvent.mouseEnter(trigger());
    rtl.fireEvent.pointerMove(trigger(), {pointerType: 'mouse'});
    setPageScroll(0, 40);
    rtl.fireEvent.scroll(document);
    await settleLoad();
    tick(1000);
    expect(onShow).not.toHaveBeenCalled();
    expect(openTooltip()).toBeNull();
  });

  it('keeps a held hover when an early scroll event reports a scroll from before its first move', async () => {
    const onShow = vi.fn();
    rtl.render(<Harness onShow={onShow} />);
    markInView(trigger());
    setPageScroll(0, 40);
    rtl.fireEvent.mouseEnter(trigger());
    rtl.fireEvent.pointerMove(trigger(), {pointerType: 'mouse'});
    rtl.fireEvent.scroll(document);
    await settleLoad();
    tick(1000);
    expect(onShow).toHaveBeenCalledTimes(1);
    expect(openTooltip()).toHaveTextContent('Helpful text');
  });

  it('keeps a held keyboard focus through the scroll that brings its trigger into view', async () => {
    rtl.render(<Harness />);
    const button = trigger();
    markFocusVisible(button);
    // Nothing of the trigger is at a point on the page: it is out of view.
    rtl.act(() => {
      button.focus();
    });
    setPageScroll(0, 260);
    rtl.fireEvent.scroll(document);
    await settleLoad();
    expect(openTooltip()).toHaveTextContent('Helpful text');
  });

  it("keeps the trigger's siblings the same when the layer loads", async () => {
    // Styles that read sibling order, such as an end area's `:last-child`
    // edge rule, must match the trigger the same before and after the load.
    rtl.render(<Harness />);
    const siblings = () =>
      [...(trigger().parentElement as HTMLElement).children].map(el =>
        el.hasAttribute('data-astryx-tooltip-description')
          ? 'description'
          : el.tagName.toLowerCase(),
      );
    const beforeLoad = siblings();
    expect(beforeLoad).toEqual(['button', 'description', 'template']);
    await rtl.act(async () => {
      await loadTooltipLayer();
    });
    expect(isTooltipLayerLoaded()).toBe(true);
    expect(siblings()).toEqual(beforeLoad);
  });

  it('hands the group from the first tooltip to the next at once once the layer has loaded', async () => {
    const hideA = vi.fn();
    const showB = vi.fn();
    rtl.render(
      <>
        <GroupTrigger label="A" onHide={hideA} />
        <GroupTrigger label="B" onShow={showB} />
      </>,
    );
    moveOnto(groupButton('A'));
    await settleLoad();
    tick(1000);
    expect(openTooltips()).toEqual(['A help']);

    moveOff(groupButton('A'));
    moveOnto(groupButton('B'));
    expect(showB).toHaveBeenCalledTimes(1);
    expect(hideA).toHaveBeenCalledTimes(1);
    expect(openTooltips()).toEqual(['B help']);
  });

  it('shows only the last trigger of a sweep made before the layer loads, after its own delay', async () => {
    const showA = vi.fn();
    const showB = vi.fn();
    const showC = vi.fn();
    rtl.render(
      <>
        <GroupTrigger label="A" onShow={showA} />
        <GroupTrigger label="B" onShow={showB} />
        <GroupTrigger label="C" onShow={showC} delay={300} />
      </>,
    );
    moveOnto(groupButton('A'));
    moveOff(groupButton('A'));
    moveOnto(groupButton('B'));
    moveOff(groupButton('B'));
    moveOnto(groupButton('C'));
    await settleLoad();
    tick(299);
    expect(showC).not.toHaveBeenCalled();
    tick(1);
    expect(showC).toHaveBeenCalledTimes(1);
    expect(showA).not.toHaveBeenCalled();
    expect(showB).not.toHaveBeenCalled();
    expect(openTooltips()).toEqual(['C help']);
  });

  it('shows for keyboard focus that returned while a caller had unmounted the layer and removed the wiring', async () => {
    // DropdownMenu's Button drops its tooltip, layer and wiring included,
    // while its menu is open, and the menu returns focus as it closes.
    function Suppressible({isEnabled}: {isEnabled: boolean}) {
      const tooltip = useTooltip({isEnabled});
      return (
        <div>
          <button type="button" ref={isEnabled ? tooltip.ref : undefined}>
            Trigger
          </button>
          <button type="button">Elsewhere</button>
          {isEnabled ? tooltip.renderTooltip('Helpful text') : null}
        </div>
      );
    }
    const view = rtl.render(<Suppressible isEnabled />);
    const button = trigger();
    markFocusVisible(button);
    rtl.act(() => {
      button.focus();
    });
    await settleLoad();
    expect(openTooltip()).toHaveTextContent('Helpful text');
    view.rerender(<Suppressible isEnabled={false} />);
    await rtl.act(async () => {
      rtl.screen.getByRole('button', {name: 'Elsewhere'}).focus();
      await Promise.resolve();
    });
    expect(openTooltip()).toBeNull();
    rtl.act(() => {
      button.focus();
    });
    view.rerender(<Suppressible isEnabled />);
    expect(openTooltip()).toHaveTextContent('Helpful text');
  });

  it('shows nothing when the pointer leaves before the layer code loads', async () => {
    const onShow = vi.fn();
    rtl.render(<Harness onShow={onShow} />);
    rtl.fireEvent.mouseEnter(trigger());
    rtl.fireEvent.pointerMove(trigger(), {pointerType: 'mouse'});
    rtl.fireEvent.mouseLeave(trigger());
    await settleLoad();
    tick(1000);
    expect(onShow).not.toHaveBeenCalled();
    expect(openTooltip()).toBeNull();
  });

  it("starts the load at a pointer's arrival and shows only after a move over the trigger", async () => {
    const onShow = vi.fn();
    rtl.render(<Harness onShow={onShow} />);
    rtl.fireEvent.pointerEnter(trigger(), {pointerType: 'mouse'});
    rtl.fireEvent.mouseEnter(trigger());
    await settleLoad();
    // The arrival loads the layer code (architecture:component-import-boundaries
    // INV2), but a pointer that has not moved over the trigger opens nothing.
    expect(isTooltipLayerLoaded()).toBe(true);
    tick(1000);
    expect(onShow).not.toHaveBeenCalled();
    rtl.fireEvent.pointerMove(trigger(), {pointerType: 'mouse'});
    tick(199);
    expect(onShow).not.toHaveBeenCalled();
    tick(1);
    expect(onShow).toHaveBeenCalledTimes(1);
  });

  it('loads on the first keyboard focus and shows in answer to it', async () => {
    rtl.render(<Harness />);
    const button = trigger();
    vi.spyOn(button, 'matches').mockImplementation((selector: string) =>
      selector === ':focus-visible'
        ? true
        : HTMLElement.prototype.matches.call(button, selector),
    );
    rtl.act(() => {
      button.focus();
    });
    await settleLoad();
    expect(openTooltip()).toHaveTextContent('Helpful text');
    expect(button).toHaveAccessibleDescription('Helpful text');
  });

  it.each(['none', 'never'] as const)(
    'loads no layer code for keyboard focus under focusTrigger="%s"',
    async focusTrigger => {
      rtl.render(<Harness focusTrigger={focusTrigger} />);
      const button = trigger();
      vi.spyOn(button, 'matches').mockImplementation((selector: string) =>
        selector === ':focus-visible'
          ? true
          : HTMLElement.prototype.matches.call(button, selector),
      );
      rtl.act(() => {
        button.focus();
      });
      await settleLoad();
      expect(isTooltipLayerLoaded()).toBe(false);
      expect(openTooltip()).toBeNull();
    },
  );

  it('loads on the first tap and shows in answer to it', async () => {
    rtl.render(<Harness touchTrigger="tap" />);
    rtl.fireEvent.pointerDown(trigger(), {pointerType: 'touch'});
    rtl.fireEvent.pointerUp(trigger(), {pointerType: 'touch'});
    rtl.fireEvent.click(trigger());
    await settleLoad();
    expect(openTooltip()).toHaveTextContent('Helpful text');
  });

  it('answers a tap whose press came before the layer mounted', async () => {
    rtl.render(<Harness touchTrigger="tap" />);
    rtl.fireEvent.pointerDown(trigger(), {pointerType: 'touch'});
    await settleLoad();
    expect(isTooltipLayerLoaded()).toBe(true);
    expect(openTooltip()).toBeNull();
    rtl.fireEvent.pointerUp(trigger(), {pointerType: 'touch'});
    rtl.fireEvent.click(trigger());
    expect(openTooltip()).toHaveTextContent('Helpful text');
  });

  it('runs a show() called before the layer code loads once it has loaded', async () => {
    let tooltip: TooltipReturn | null = null;
    rtl.render(<Harness onReady={t => (tooltip = t)} />);
    rtl.act(() => {
      tooltip?.show();
    });
    await settleLoad();
    expect(openTooltip()).toHaveTextContent('Helpful text');
    rtl.act(() => {
      tooltip?.hide();
    });
    expect(openTooltip()).toBeNull();
  });

  it.each([
    ['Enter', 'keyDown'],
    [' ', 'keyUp'],
  ] as const)(
    'pins on %j on a span toggle trigger before the layer code loads',
    async (key, phase) => {
      function SpanToggle() {
        const tooltip = useTooltip({
          clickTrigger: 'toggle',
          focusTrigger: 'never',
        });
        return (
          <div>
            <span {...tooltip.triggerProps} aria-label="Help">
              ?
            </span>
            {tooltip.renderTooltip('Helpful text')}
          </div>
        );
      }
      rtl.render(<SpanToggle />);
      const span = rtl.screen.getByRole('button', {name: 'Help'});
      expect(isTooltipLayerLoaded()).toBe(false);
      const event = rtl.createEvent[phase](span, {key});
      rtl.fireEvent(span, event);
      // A pressed key never scrolls the page or is lost to a missing layer.
      expect(event.defaultPrevented).toBe(true);
      await settleLoad();
      expect(openTooltip()).toHaveTextContent('Helpful text');
      expect(span).toHaveAttribute('aria-expanded', 'true');
    },
  );

  it('loads at once for isDefaultOpen and for a controlled open', async () => {
    rtl.render(<Harness isDefaultOpen />);
    await settleLoad();
    expect(openTooltip()).toHaveTextContent('Helpful text');
    rtl.cleanup();
    rtl.render(<Harness isOpen />);
    await settleLoad();
    expect(openTooltip()).toHaveTextContent('Helpful text');
  });

  it('keeps the description and opens nothing when the layer fails to load, and tries again at the next intent', async () => {
    vi.resetModules();
    vi.doMock('./useTooltip', () => {
      throw new Error('network');
    });
    rtl = await import('@testing-library/react');
    ({useTooltip, isTooltipLayerLoaded} = await import('./tooltipTrigger'));
    const onShow = vi.fn();
    rtl.render(<Harness onShow={onShow} />);
    rtl.fireEvent.mouseEnter(trigger());
    rtl.fireEvent.pointerMove(trigger(), {pointerType: 'mouse'});
    await settleLoad();
    tick(1000);
    expect(isTooltipLayerLoaded()).toBe(false);
    expect(onShow).not.toHaveBeenCalled();
    expect(openTooltip()).toBeNull();
    expect(trigger()).toHaveAccessibleDescription('Helpful text');
    // The failure dropped the held hover: a load with no new intent opens
    // nothing.
    vi.doUnmock('./useTooltip');
    const {loadTooltipLayer} = await import('./tooltipTrigger');
    await rtl.act(async () => {
      await loadTooltipLayer();
    });
    tick(1000);
    expect(onShow).not.toHaveBeenCalled();
    // The next intent asks for the layer again.
    rtl.fireEvent.mouseLeave(trigger());
    rtl.fireEvent.mouseEnter(trigger());
    rtl.fireEvent.pointerMove(trigger(), {pointerType: 'mouse'});
    await settleLoad();
    expect(isTooltipLayerLoaded()).toBe(true);
    tick(200);
    expect(onShow).toHaveBeenCalledTimes(1);
  });

  it('a Tooltip around an element toggles on each tap after its layer loads', async () => {
    const {Tooltip} = await import('./Tooltip');
    rtl.render(
      <Tooltip content="Helpful text" touchTrigger="tap">
        <button type="button">Trigger</button>
      </Tooltip>,
    );
    const tap = () => {
      rtl.fireEvent.pointerDown(trigger(), {pointerType: 'touch'});
      rtl.fireEvent.pointerUp(trigger(), {pointerType: 'touch'});
      rtl.fireEvent.click(trigger());
    };
    tap();
    await settleLoad();
    expect(openTooltip()).toHaveTextContent('Helpful text');
    tap();
    expect(openTooltip()).toBeNull();
    tap();
    expect(openTooltip()).toHaveTextContent('Helpful text');
    tap();
    expect(openTooltip()).toBeNull();
  });

  it('attaching the same trigger by hand on each render keeps one set of listeners', async () => {
    const onShow = vi.fn();
    function ByHand({tick: renderTick}: {tick: number}) {
      const tooltip = useTooltip({onShow});
      const buttonRef = useRef<HTMLButtonElement>(null);
      useLayoutEffect(() => {
        tooltip.interactionRef(buttonRef.current);
        tooltip.positionRef(buttonRef.current);
      });
      const {interactionRef, positionRef} = tooltip;
      useLayoutEffect(
        () => () => {
          interactionRef(null);
          positionRef(null);
        },
        [interactionRef, positionRef],
      );
      return (
        <div data-tick={renderTick}>
          <button type="button" ref={buttonRef}>
            Trigger
          </button>
          {tooltip.renderTooltip('Helpful text')}
        </div>
      );
    }
    const addListener = vi.spyOn(HTMLElement.prototype, 'addEventListener');
    const {rerender} = rtl.render(<ByHand tick={0} />);
    rerender(<ByHand tick={1} />);
    rerender(<ByHand tick={2} />);
    const pressListeners = addListener.mock.calls.filter(
      ([type], index) =>
        type === 'pointerdown' &&
        addListener.mock.contexts[index] === trigger(),
    );
    expect(pressListeners).toHaveLength(1);
    addListener.mockRestore();
    rtl.fireEvent.mouseEnter(trigger());
    rtl.fireEvent.pointerMove(trigger(), {pointerType: 'mouse'});
    await settleLoad();
    // After the load the layer holds the trigger; re-renders keep it attached.
    const removeListener = vi.spyOn(
      HTMLElement.prototype,
      'removeEventListener',
    );
    rerender(<ByHand tick={3} />);
    rerender(<ByHand tick={4} />);
    rerender(<ByHand tick={5} />);
    expect(
      removeListener.mock.calls.filter(
        ([type], index) =>
          type === 'pointerdown' &&
          removeListener.mock.contexts[index] === trigger(),
      ),
    ).toHaveLength(0);
    removeListener.mockRestore();
    tick(200);
    expect(onShow).toHaveBeenCalledTimes(1);
    expect(openTooltip()).toHaveTextContent('Helpful text');
  });

  it('records nothing while disabled', async () => {
    rtl.render(<Harness isEnabled={false} />);
    rtl.fireEvent.mouseEnter(trigger());
    rtl.fireEvent.pointerMove(trigger(), {pointerType: 'mouse'});
    rtl.fireEvent.pointerDown(trigger(), {pointerType: 'touch'});
    rtl.fireEvent.click(trigger());
    await settleLoad();
    expect(isTooltipLayerLoaded()).toBe(false);
  });

  it('mounts every tooltip on the page from the loaded code, so later tooltips answer their own events', async () => {
    rtl.render(
      <>
        <Harness />
        <Harness />
      </>,
    );
    const [first, second] = rtl.screen.getAllByRole('button', {
      name: 'Trigger',
    });
    rtl.fireEvent.mouseEnter(first);
    rtl.fireEvent.pointerMove(first, {pointerType: 'mouse'});
    await settleLoad();
    rtl.fireEvent.mouseLeave(first);
    tick(1000);
    rtl.fireEvent.mouseEnter(second);
    rtl.fireEvent.pointerMove(second, {pointerType: 'mouse'});
    tick(200);
    expect(isTooltipLayerLoaded()).toBe(true);
    expect(second).toHaveAccessibleDescription('Helpful text');
    expect(openTooltip()).toHaveTextContent('Helpful text');
  });

  it("reads a tap's pointer kind from its pointer events, so the tap's mouse events start no hover", async () => {
    rtl.render(<Harness touchTrigger="none" />);
    rtl.fireEvent.pointerEnter(trigger(), {pointerType: 'touch'});
    rtl.fireEvent.pointerDown(trigger(), {pointerType: 'touch'});
    rtl.fireEvent.pointerUp(trigger(), {pointerType: 'touch'});
    // The tap's compatibility mouse events come after its pointer events.
    rtl.fireEvent.mouseEnter(trigger());
    await settleLoad();
    rtl.fireEvent.mouseMove(trigger(), {clientX: 5, clientY: 5});
    rtl.fireEvent.click(trigger());
    tick(1000);
    expect(openTooltip()).toBeNull();
  });
});
