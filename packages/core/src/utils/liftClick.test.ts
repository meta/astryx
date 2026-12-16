// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file liftClick.test.ts
 * @input clickOnceForLift on a button in jsdom, with clicks named as the
 *   browser's own and fake timers
 * @output Checks that the stand-in click runs once, that the browser's late
 *   click for the same lift is swallowed, and that a new press, the window's
 *   end, a click elsewhere, a keyboard's click and a page's own click pass
 * @position Unit test of utils/liftClick.ts
 */

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type Mock,
} from 'vitest';
import {__setEventTrustForTest, clickOnceForLift} from './liftClick';

const browserClicks = new WeakSet<Event>();

function browserClick(target: Element): MouseEvent {
  const click = new MouseEvent('click', {
    bubbles: true,
    cancelable: true,
    detail: 1,
  });
  browserClicks.add(click);
  target.dispatchEvent(click);
  return click;
}

let button: HTMLButtonElement;
let onClick: Mock<(event: Event) => void>;

beforeEach(() => {
  vi.useFakeTimers();
  __setEventTrustForTest(event => browserClicks.has(event));
  button = document.createElement('button');
  onClick = vi.fn<(event: Event) => void>();
  button.addEventListener('click', onClick);
  document.body.append(button);
});

afterEach(() => {
  __setEventTrustForTest(null);
  vi.useRealTimers();
  document.body.replaceChildren();
});

describe('clickOnceForLift', () => {
  it("clicks once, and swallows the browser's late click for the same lift", () => {
    clickOnceForLift(button);
    expect(onClick).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(100);
    expect(browserClick(button).defaultPrevented).toBe(true);
    expect(onClick).toHaveBeenCalledTimes(1);
    // One late click only: the next one acts.
    browserClick(button);
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('lets the browser click through after a new press or once the window ends', () => {
    clickOnceForLift(button);
    window.dispatchEvent(new Event('pointerdown'));
    browserClick(button);
    expect(onClick).toHaveBeenCalledTimes(2);
    clickOnceForLift(button);
    vi.advanceTimersByTime(400);
    browserClick(button);
    expect(onClick).toHaveBeenCalledTimes(4);
  });

  it("lets a keyboard's or a screen reader's click through, whose detail is 0", () => {
    clickOnceForLift(button);
    const keyClick = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      detail: 0,
    });
    browserClicks.add(keyClick);
    button.dispatchEvent(keyClick);
    expect(keyClick.defaultPrevented).toBe(false);
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it("lets a page's own click and a click elsewhere through", () => {
    const other = document.createElement('button');
    const onOther = vi.fn();
    other.addEventListener('click', onOther);
    document.body.append(other);
    clickOnceForLift(button);
    browserClick(other);
    expect(onOther).toHaveBeenCalledTimes(1);
    button.click();
    expect(onClick).toHaveBeenCalledTimes(2);
  });
});
