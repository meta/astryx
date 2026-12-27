// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useTooltip.hoverGroup.test.tsx
 * @input Uses vitest, @testing-library/react, useTooltip hook
 * @output Unit tests for the hand-off between tooltips on one page
 * @position Testing; pins the hover group that the shared hover recognizer
 *   gives useTooltip: an entry on a trigger while another tooltip is open
 *   shows at once, and the open tooltip closes.
 */

import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {act, fireEvent, render, screen} from '@testing-library/react';
import {useTooltip} from './tooltipTrigger';
import type {TooltipOptions} from './useTooltip';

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
  (HTMLElement.prototype as any).matches = function (selector: string) {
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
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

function Trigger({label, ...options}: TooltipOptions & {label: string}) {
  const tooltip = useTooltip(options);
  return (
    <>
      <button
        type="button"
        ref={tooltip.ref}
        aria-describedby={tooltip.describedBy}>
        {label}
      </button>
      {tooltip.renderTooltip(`${label} help`)}
    </>
  );
}

function button(label: string) {
  return screen.getByRole('button', {name: label});
}

function tick(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

/** A mouse moves onto the trigger: the arrival, then a move over it. */
function moveOnto(element: HTMLElement) {
  fireEvent.pointerEnter(element, {pointerType: 'mouse'});
  fireEvent.mouseEnter(element);
  fireEvent.pointerMove(element, {pointerType: 'mouse'});
}

function moveOff(element: HTMLElement) {
  fireEvent.pointerLeave(element, {pointerType: 'mouse'});
  fireEvent.mouseLeave(element);
}

describe('useTooltip — hover group', () => {
  it('moving from an open tooltip to the next trigger shows the next at once and closes the first', () => {
    const showA = vi.fn();
    const hideA = vi.fn();
    const showB = vi.fn();
    render(
      <>
        <Trigger label="A" onShow={showA} onHide={hideA} />
        <Trigger label="B" onShow={showB} />
      </>,
    );
    moveOnto(button('A'));
    tick(200);
    expect(showA).toHaveBeenCalledTimes(1);

    moveOff(button('A'));
    moveOnto(button('B'));
    expect(showB).toHaveBeenCalledTimes(1);
    expect(hideA).toHaveBeenCalledTimes(1);
  });

  it('once no tooltip is open, the next entry waits the delay again', () => {
    const showB = vi.fn();
    render(
      <>
        <Trigger label="A" />
        <Trigger label="B" onShow={showB} />
      </>,
    );
    moveOnto(button('A'));
    tick(200);
    moveOff(button('A'));
    tick(1000);

    moveOnto(button('B'));
    tick(199);
    expect(showB).not.toHaveBeenCalled();
    tick(1);
    expect(showB).toHaveBeenCalledTimes(1);
  });

  it('a trigger that appears under a still pointer is not handed the group', () => {
    const showB = vi.fn();
    render(
      <>
        <Trigger label="A" />
        <Trigger label="B" onShow={showB} />
      </>,
    );
    moveOnto(button('A'));
    tick(200);
    fireEvent.pointerEnter(button('B'), {pointerType: 'mouse'});
    fireEvent.mouseEnter(button('B'));
    tick(50);
    expect(showB).not.toHaveBeenCalled();
  });

  it('the hand-off opens the next tooltip at once but leaves a pinned one open', () => {
    const hideA = vi.fn();
    const showB = vi.fn();
    let pinA = () => {};
    function Pinnable() {
      const tooltip = useTooltip({onHide: hideA});
      pinA = tooltip.show;
      return (
        <>
          <button
            type="button"
            ref={tooltip.ref}
            aria-describedby={tooltip.describedBy}>
            A
          </button>
          {tooltip.renderTooltip('A help')}
        </>
      );
    }
    render(
      <>
        <Pinnable />
        <Trigger label="B" onShow={showB} />
      </>,
    );
    moveOnto(button('A'));
    tick(200);
    act(() => pinA());

    moveOff(button('A'));
    moveOnto(button('B'));
    expect(showB).toHaveBeenCalledTimes(1);
    tick(1000);
    expect(hideA).not.toHaveBeenCalled();
  });

  it('a tooltip that Escape closed and keyboard focus reopened does not close for a hover elsewhere', () => {
    const hideA = vi.fn();
    const showB = vi.fn();
    render(
      <>
        <Trigger label="A" onHide={hideA} />
        <Trigger label="B" onShow={showB} />
      </>,
    );
    moveOnto(button('A'));
    tick(200);
    fireEvent.keyDown(button('A'), {key: 'Escape'});
    expect(hideA).toHaveBeenCalledTimes(1);

    const matches = button('A').matches.bind(button('A'));
    vi.spyOn(button('A'), 'matches').mockImplementation(
      selector => selector === ':focus-visible' || matches(selector),
    );
    act(() => button('A').focus());

    moveOnto(button('B'));
    expect(showB).not.toHaveBeenCalled();
    expect(hideA).toHaveBeenCalledTimes(1);
  });

  it('a tooltip whose trigger goes away during the exit guard still closes', () => {
    const hideA = vi.fn();
    function Page({hasTrigger}: {hasTrigger: boolean}) {
      const tooltip = useTooltip({onHide: hideA});
      return (
        <>
          {hasTrigger ? (
            <button
              type="button"
              ref={tooltip.ref}
              aria-describedby={tooltip.describedBy}>
              A
            </button>
          ) : null}
          {tooltip.renderTooltip('A help')}
        </>
      );
    }
    const {rerender} = render(<Page hasTrigger />);
    moveOnto(button('A'));
    tick(200);
    moveOff(button('A'));
    rerender(<Page hasTrigger={false} />);
    tick(1000);
    expect(hideA).toHaveBeenCalledTimes(1);
  });

  it('a tooltip that keyboard focus opened does not start a hand-off when the pointer rests on it', () => {
    const hideA = vi.fn();
    const showB = vi.fn();
    render(
      <>
        <Trigger label="A" onHide={hideA} />
        <Trigger label="B" onShow={showB} />
      </>,
    );
    const matches = button('A').matches.bind(button('A'));
    vi.spyOn(button('A'), 'matches').mockImplementation(
      selector => selector === ':focus-visible' || matches(selector),
    );
    act(() => button('A').focus());
    moveOnto(button('A'));
    tick(250);
    moveOff(button('A'));
    moveOnto(button('B'));
    expect(showB).not.toHaveBeenCalled();
    tick(200);
    expect(showB).toHaveBeenCalledTimes(1);
  });

  it('a tooltip open from isDefaultOpen does not start a hand-off when the pointer rests on it', () => {
    const showB = vi.fn();
    render(
      <>
        <Trigger label="A" isDefaultOpen />
        <Trigger label="B" onShow={showB} />
      </>,
    );
    moveOnto(button('A'));
    tick(250);
    moveOff(button('A'));
    moveOnto(button('B'));
    expect(showB).not.toHaveBeenCalled();
    tick(200);
    expect(showB).toHaveBeenCalledTimes(1);
  });

  it('a hover-opened tooltip that keyboard focus then reached does not hand off', () => {
    const showB = vi.fn();
    render(
      <>
        <Trigger label="A" />
        <Trigger label="B" onShow={showB} />
      </>,
    );
    moveOnto(button('A'));
    tick(200);
    const matches = button('A').matches.bind(button('A'));
    vi.spyOn(button('A'), 'matches').mockImplementation(
      selector => selector === ':focus-visible' || matches(selector),
    );
    act(() => button('A').focus());
    moveOff(button('A'));
    moveOnto(button('B'));
    expect(showB).not.toHaveBeenCalled();
    tick(200);
    expect(showB).toHaveBeenCalledTimes(1);
  });

  it('a tooltip that keyboard focus opened stays out of a hand-off that is still in progress', () => {
    const hideA = vi.fn();
    const showC = vi.fn();
    render(
      <>
        <Trigger label="A" onHide={hideA} />
        <Trigger label="B" />
        <Trigger label="C" onShow={showC} />
      </>,
    );
    moveOnto(button('B'));
    tick(200);
    const matches = button('A').matches.bind(button('A'));
    vi.spyOn(button('A'), 'matches').mockImplementation(
      selector => selector === ':focus-visible' || matches(selector),
    );
    act(() => button('A').focus());

    moveOff(button('B'));
    moveOnto(button('A'));
    moveOff(button('A'));
    moveOnto(button('C'));
    expect(showC).toHaveBeenCalledTimes(1);
    expect(hideA).not.toHaveBeenCalled();
  });
});
