// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useTooltip.clickTrigger.test.tsx
 * @input Uses vitest, @testing-library/react, react-dom/server, useTooltip
 * @output Tests of useTooltip's triggerProps and clickTrigger: without
 *   clickTrigger, or while the tooltip is disabled, the props carry only the
 *   ref and the description; with 'toggle' a primary click, a keyboard click,
 *   and a primary press on a hover preview pin the tooltip, a second click,
 *   Escape, hide() and a press outside close it, aria-expanded follows the
 *   pin, a secondary press pins nothing, no aria-controls is written, and a
 *   span trigger gets the button role, one Tab stop, and Enter and Space
 * @position Testing; validates the click-toggle path in tooltipTrigger.tsx
 *   (triggerProps) and useTooltip.tsx (the toggle)
 *
 * SYNC: When tooltipTrigger.tsx or useTooltip.tsx changes, update these tests.
 */

import {
  describe,
  it,
  expect,
  vi,
  beforeAll,
  afterAll,
  beforeEach,
  afterEach,
} from 'vitest';
import {render, screen, fireEvent, act} from '@testing-library/react';
import {renderToString} from 'react-dom/server';
import type {ReactElement} from 'react';
import {useTooltip} from './tooltipTrigger';
import type {TooltipOptions} from './useTooltip';
import type * as UseAnnounceModule from '../hooks/useAnnounce';
import {__resetInteractionModalityForTest} from '../utils/interactionModality';

const {announce} = vi.hoisted(() => ({announce: vi.fn()}));
vi.mock('../hooks/useAnnounce', async importOriginal => ({
  ...(await importOriginal<typeof UseAnnounceModule>()),
  announceMessage: vi.fn(() => null),
  useAnnounce: () => announce,
}));

const originalMatches = HTMLElement.prototype.matches;
const popoverOpenState = new WeakMap<HTMLElement, boolean>();

beforeAll(() => {
  HTMLElement.prototype.showPopover = vi.fn(function (this: HTMLElement) {
    popoverOpenState.set(this, true);
  });
  HTMLElement.prototype.hidePopover = vi.fn(function (this: HTMLElement) {
    popoverOpenState.set(this, false);
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (HTMLElement.prototype as any).matches = function (
    this: HTMLElement,
    selector: string,
  ): boolean {
    if (selector === ':popover-open') {
      return popoverOpenState.get(this) ?? false;
    }
    return originalMatches.call(this, selector);
  };
});

afterAll(() => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (HTMLElement.prototype as any).matches = originalMatches;
});

beforeEach(() => {
  __resetInteractionModalityForTest();
  announce.mockClear();
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

const TIP = 'Billed monthly';

function shows(): boolean {
  const layer = screen.queryByText(TIP)?.closest<HTMLElement>('[popover]');
  return layer != null && layer.matches(':popover-open');
}

/** A mouse click: the press, then its click. */
function click(element: HTMLElement) {
  fireEvent.pointerDown(element, {pointerType: 'mouse'});
  fireEvent.pointerUp(element, {pointerType: 'mouse'});
  fireEvent.click(element, {detail: 1});
}

/** A button that spreads triggerProps and keeps its own name. */
function ClickTip(props: TooltipOptions): ReactElement {
  const tooltip = useTooltip(props);
  return (
    <>
      <button type="button" {...tooltip.triggerProps}>
        About billing
      </button>
      <button type="button">Next</button>
      {tooltip.renderTooltip(TIP)}
    </>
  );
}

/** A non-button trigger, a span, that spreads triggerProps. */
function SpanTip(props: TooltipOptions): ReactElement {
  const tooltip = useTooltip(props);
  return (
    <>
      <span aria-label="Status" {...tooltip.triggerProps}>
        ●
      </span>
      {tooltip.renderTooltip(TIP)}
    </>
  );
}

/** A plain trigger that reads triggerProps without spreading it. */
function PropsProbe(props: {
  options?: TooltipOptions;
  onProps: (keys: string[], describedBy: string, value: unknown) => void;
}): ReactElement {
  const tooltip = useTooltip(props.options);
  props.onProps(
    Object.keys(tooltip.triggerProps).sort(),
    tooltip.describedBy,
    tooltip.triggerProps['aria-describedby'],
  );
  return (
    <>
      <button type="button" {...tooltip.triggerProps}>
        About billing
      </button>
      {tooltip.renderTooltip(TIP)}
    </>
  );
}

const trigger = () => screen.getByRole('button', {name: 'About billing'});

function hover(element: HTMLElement) {
  fireEvent.pointerEnter(element, {pointerType: 'mouse'});
  fireEvent.mouseEnter(element);
  fireEvent.pointerMove(element, {pointerType: 'mouse'});
  act(() => {
    vi.advanceTimersByTime(250);
  });
}

describe('useTooltip triggerProps and clickTrigger (component:Tooltip FR14, FR15)', () => {
  it('without clickTrigger, triggerProps carries only the ref and the description', () => {
    const seen: string[][] = [];
    let described: unknown;
    let describedBy = '';
    render(
      <PropsProbe
        onProps={(keys, id, value) => {
          seen.push(keys);
          describedBy = id;
          described = value;
        }}
      />,
    );
    expect(seen.at(-1)).toEqual(['aria-describedby', 'ref']);
    expect(described).toBe(describedBy);
    expect(trigger()).toHaveAttribute('aria-describedby', describedBy);
    expect(trigger()).not.toHaveAttribute('aria-expanded');
  });

  it("with clickTrigger: 'toggle', triggerProps adds aria-expanded and onClick", () => {
    const seen: string[][] = [];
    render(
      <PropsProbe
        options={{clickTrigger: 'toggle'}}
        onProps={keys => seen.push(keys)}
      />,
    );
    expect(seen.at(-1)).toEqual([
      'aria-describedby',
      'aria-expanded',
      'onClick',
      'ref',
    ]);
    expect(trigger()).toHaveAttribute('aria-expanded', 'false');
    expect(trigger()).not.toHaveAttribute('aria-controls');
  });

  it('puts the description id on the trigger in server markup', () => {
    const html = renderToString(<ClickTip clickTrigger="toggle" />);
    expect(html).toMatch(/aria-describedby="[^"]+"/);
    expect(html).not.toContain('aria-controls');
  });

  it('a click pins the tooltip and a second click closes it', () => {
    const onShow = vi.fn();
    const onHide = vi.fn();
    render(<ClickTip clickTrigger="toggle" onShow={onShow} onHide={onHide} />);

    click(trigger());
    expect(shows()).toBe(true);
    expect(trigger()).toHaveAttribute('aria-expanded', 'true');
    expect(onShow).toHaveBeenCalledTimes(1);

    click(trigger());
    expect(shows()).toBe(false);
    expect(trigger()).toHaveAttribute('aria-expanded', 'false');
    expect(onHide).toHaveBeenCalled();
  });

  it('a keyboard click pins the tooltip and closes it', () => {
    render(<ClickTip clickTrigger="toggle" />);
    fireEvent.click(trigger(), {detail: 0});
    expect(shows()).toBe(true);
    expect(trigger()).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(trigger(), {detail: 0});
    expect(shows()).toBe(false);
    expect(trigger()).toHaveAttribute('aria-expanded', 'false');
  });

  it('a mouse press on a hover preview keeps it open and its click pins it', () => {
    render(<ClickTip clickTrigger="toggle" />);
    hover(trigger());
    expect(shows()).toBe(true);
    expect(trigger()).toHaveAttribute('aria-expanded', 'false');

    fireEvent.pointerDown(trigger(), {pointerType: 'mouse'});
    expect(shows()).toBe(true);
    fireEvent.pointerUp(trigger(), {pointerType: 'mouse'});
    fireEvent.click(trigger(), {detail: 1});
    expect(shows()).toBe(true);
    expect(trigger()).toHaveAttribute('aria-expanded', 'true');

    fireEvent.mouseLeave(trigger(), {relatedTarget: document.body});
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(shows()).toBe(true);
  });

  it('Escape closes a pinned tooltip and aria-expanded follows', () => {
    render(<ClickTip clickTrigger="toggle" />);
    click(trigger());
    fireEvent.keyDown(document, {key: 'Escape'});
    expect(shows()).toBe(false);
    expect(trigger()).toHaveAttribute('aria-expanded', 'false');
  });

  it('gives a span trigger the button role, one Tab stop, and Enter and Space as a click', () => {
    render(<SpanTip clickTrigger="toggle" />);
    const span = screen.getByRole('button', {name: 'Status'});
    expect(span).toHaveAttribute('tabindex', '0');
    expect(span).toHaveAttribute('aria-expanded', 'false');

    fireEvent.keyDown(span, {key: 'Enter'});
    expect(shows()).toBe(true);
    expect(span).toHaveAttribute('aria-expanded', 'true');
    fireEvent.keyDown(span, {key: 'Enter'});
    expect(shows()).toBe(false);

    // Space clicks on its release, as a button does.
    fireEvent.keyDown(span, {key: ' '});
    expect(shows()).toBe(false);
    fireEvent.keyUp(span, {key: ' '});
    expect(shows()).toBe(true);
    expect(span).toHaveAttribute('aria-expanded', 'true');
  });

  it('adds no role, Tab stop or keys to a native button', () => {
    render(<ClickTip clickTrigger="toggle" />);
    expect(trigger()).not.toHaveAttribute('role');
    expect(trigger()).not.toHaveAttribute('tabindex');
  });

  it('gives a span trigger nothing without clickTrigger', () => {
    render(<SpanTip />);
    const span = screen.getByLabelText('Status');
    expect(span).not.toHaveAttribute('role');
    expect(span).not.toHaveAttribute('tabindex');
  });

  it('puts only the description in server markup without the option', () => {
    const html = renderToString(<ClickTip />);
    expect(html).toMatch(/aria-describedby="[^"]+"/);
    expect(html).not.toContain('aria-expanded');
  });

  it('turns aria-expanded false when hide() or a press outside closes the pin', () => {
    let api: ReturnType<typeof useTooltip> | null = null;
    function Probe(): ReactElement {
      const tooltip = useTooltip({clickTrigger: 'toggle'});
      api = tooltip;
      return (
        <>
          <button type="button" {...tooltip.triggerProps}>
            About billing
          </button>
          {tooltip.renderTooltip(TIP)}
        </>
      );
    }
    render(<Probe />);
    click(trigger());
    expect(trigger()).toHaveAttribute('aria-expanded', 'true');
    act(() => api?.hide());
    expect(trigger()).toHaveAttribute('aria-expanded', 'false');
    click(trigger());
    expect(trigger()).toHaveAttribute('aria-expanded', 'true');
    fireEvent.pointerDown(document.body, {pointerType: 'mouse'});
    fireEvent.pointerUp(document.body, {pointerType: 'mouse'});
    expect(shows()).toBe(false);
    expect(trigger()).toHaveAttribute('aria-expanded', 'false');
  });

  it('pins nothing on a secondary or middle press', () => {
    render(<ClickTip clickTrigger="toggle" />);
    for (const button of [1, 2]) {
      fireEvent.pointerDown(trigger(), {pointerType: 'mouse', button});
      fireEvent.pointerUp(trigger(), {pointerType: 'mouse', button});
      expect(trigger()).toHaveAttribute('aria-expanded', 'false');
    }
  });

  it('leaves no button behind while the tooltip is disabled', () => {
    render(<SpanTip clickTrigger="toggle" isEnabled={false} />);
    const span = screen.getByLabelText('Status');
    expect(span).not.toHaveAttribute('role');
    expect(span).not.toHaveAttribute('tabindex');
    expect(span).not.toHaveAttribute('aria-expanded');
  });
  it('reports one onShow per click on a controlled tooltip', () => {
    const onShow = vi.fn();
    render(<ClickTip clickTrigger="toggle" isOpen={false} onShow={onShow} />);
    click(trigger());
    expect(onShow).toHaveBeenCalledTimes(1);
  });
  it('opens nothing at a press with no preview showing; the click pins it', () => {
    render(<ClickTip clickTrigger="toggle" />);
    fireEvent.pointerDown(trigger(), {pointerType: 'mouse'});
    expect(shows()).toBe(false);
    expect(trigger()).toHaveAttribute('aria-expanded', 'false');
    fireEvent.pointerUp(trigger(), {pointerType: 'mouse'});
    fireEvent.click(trigger(), {detail: 1});
    expect(shows()).toBe(true);
    expect(trigger()).toHaveAttribute('aria-expanded', 'true');
  });
});
