// Copyright (c) Meta Platforms, Inc. and affiliates.
// @vitest-environment jsdom

/**
 * The useLongPress example pairs touch press-and-hold with a pointer
 * contextmenu handler and an explicit Actions button: holding a finger past
 * 500ms opens the action menu at the touch point, lifting early or moving away
 * cancels it, right-click opens it at the pointer coordinates, and the fallback
 * button keeps every action reachable with a standard click.
 */

import {act, createElement, type ReactNode} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import UseLongPressHookUsage from '../../assets/templates/blocks/components/Hooks/useLongPressHookUsage';

// The node project does not compile StyleX. The stub merges a style list into
// one object on `data-style`, so a case reads the position the block applies.
const style = vi.hoisted(() => ({
  attribute: (...styles: unknown[]) => ({
    'data-style': JSON.stringify(
      Object.assign({}, ...styles.flat(Infinity).filter(Boolean)),
    ),
  }),
}));
vi.mock('@stylexjs/stylex', () => ({
  create: <T,>(styles: T) => styles,
  defineVars: <T,>(vars: T) => vars,
  props: style.attribute,
}));
// Card renders through its own compiled styles, which the stub above does not
// reach, so a plain stand-in shows the panel's style list on `data-style`.
vi.mock('@astryxdesign/core/Card', () => ({
  Card: ({
    xstyle,
    children,
    role,
    ref,
    'aria-label': ariaLabel,
  }: {
    xstyle?: unknown;
    children: ReactNode;
    role?: string;
    ref?: unknown;
    'aria-label'?: string;
  }) =>
    createElement(
      'div',
      {role, ref, 'aria-label': ariaLabel, ...style.attribute(xstyle)},
      children,
    ),
}));

// The node project loads Core's built bundle, which the StyleX stub does not
// reach either. A plain stand-in for VStack shows the surface's style list on
// `data-style`, so a case reads that the surface does not scroll.
vi.mock('@astryxdesign/core/Layout', async importOriginal => ({
  ...(await importOriginal<Record<string, unknown>>()),
  VStack: ({
    xstyle,
    children,
    gap: _gap,
    ...rest
  }: {
    xstyle?: unknown;
    children?: ReactNode;
    gap?: number;
    [prop: string]: unknown;
  }) => createElement('div', {...rest, ...style.attribute(xstyle)}, children),
}));

(globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT =
  true;

function panelPosition(menu: HTMLElement | null): {
  left?: string;
  top?: string;
  transform?: string;
} {
  return JSON.parse(menu?.getAttribute('data-style') ?? '{}');
}

let root: Root | null = null;
let container: HTMLElement;

function renderExample(): void {
  container = document.createElement('div');
  document.body.appendChild(container);
  act(() => {
    root = createRoot(container);
    root.render(<UseLongPressHookUsage />);
  });
}

function getSurface(): HTMLElement {
  const surface = container.querySelector<HTMLElement>(
    '[data-testid="long-press-surface"]',
  );
  if (!surface) {
    throw new Error('Expected long-press surface element');
  }
  return surface;
}

function dispatchTouch(
  target: HTMLElement,
  type: 'touchstart' | 'touchmove' | 'touchend' | 'touchcancel',
  touches: Array<{clientX: number; clientY: number}> = [],
  timeStamp?: number,
): Event {
  const event = new Event(type, {bubbles: true, cancelable: true});
  Object.defineProperty(event, 'touches', {value: touches});
  if (timeStamp != null) {
    Object.defineProperty(event, 'timeStamp', {value: timeStamp});
  }
  act(() => {
    target.dispatchEvent(event);
  });
  return event;
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  act(() => {
    root?.unmount();
  });
  // Cases mock geometry on element prototypes; none may leak into the next.
  vi.restoreAllMocks();
  root = null;
  container?.remove();
  vi.useRealTimers();
});

describe('useLongPressHookUsage example', () => {
  it('opens the action menu at the touch point after a 500ms hold', () => {
    renderExample();
    const surface = getSurface();

    expect(container.querySelector('[role="group"]')).toBeNull();

    dispatchTouch(surface, 'touchstart', [{clientX: 120, clientY: 64}]);
    act(() => {
      vi.advanceTimersByTime(499);
    });
    expect(container.querySelector('[role="group"]')).toBeNull();

    act(() => {
      vi.advanceTimersByTime(1);
    });

    const menu = container.querySelector<HTMLElement>('[role="group"]');
    expect(menu).not.toBeNull();
    expect(menu?.getAttribute('aria-label')).toBe('Document actions');
    expect(menu?.textContent).toContain('Opened by long press at (120, 64)');
    // The panel's top-left corner is the touch point.
    expect(panelPosition(menu)).toMatchObject({
      left: 'clamp(0px, 120px, calc(100% - 180px))',
      top: '64px',
    });

    // Chromium fires a synthetic contextmenu with pointerType 'touch' after long press.
    const syntheticTouchContext = new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      clientX: 120,
      clientY: 64,
    });
    Object.defineProperty(syntheticTouchContext, 'pointerType', {
      value: 'touch',
    });
    act(() => {
      surface.dispatchEvent(syntheticTouchContext);
    });
    expect(syntheticTouchContext.defaultPrevented).toBe(true);
    expect(
      container.querySelector<HTMLElement>('[role="group"]')?.textContent,
    ).toContain('Opened by long press at (120, 64)');
  });

  it('follows the press down the surface and keeps the panel inside it', () => {
    renderExample();
    const surface = getSurface();
    // A narrow surface, as in a phone-width docs preview.
    vi.spyOn(surface, 'getBoundingClientRect').mockReturnValue(
      DOMRect.fromRect({x: 0, y: 0, width: 300, height: 200}),
    );

    const openAt = (clientX: number, clientY: number) => {
      dispatchTouch(surface, 'touchstart', [{clientX, clientY}]);
      act(() => {
        vi.advanceTimersByTime(500);
      });
      dispatchTouch(surface, 'touchend');
      return container.querySelector<HTMLElement>('[role="group"]');
    };

    const high = openAt(40, 20);
    expect(panelPosition(high).top).toBe('20px');
    act(() => {
      surface.dispatchEvent(
        new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}),
      );
    });

    const low = openAt(290, 190);
    expect(low?.textContent).toContain('Opened by long press at (290, 190)');
    // The corner follows the press; CSS keeps the width inside the surface and
    // moves the panel up by no more than it needs to fit the 200px surface.
    expect(panelPosition(low)).toMatchObject({
      left: 'clamp(0px, 290px, calc(100% - 180px))',
      top: '190px',
      transform: 'translateY(min(0px, max(-190px, calc(10px - 100%))))',
    });
  });

  it('cancels a lift that reports the long press late, as on a busy page', () => {
    renderExample();
    const surface = getSurface();
    const start = Date.now();

    dispatchTouch(surface, 'touchstart', [{clientX: 120, clientY: 64}], start);
    // The timer has not run, but the lift is stamped past the 500ms hold.
    const lift = dispatchTouch(surface, 'touchend', [], start + 600);
    expect(container.querySelector('[role="group"]')).not.toBeNull();
    expect(lift.defaultPrevented).toBe(true);
  });

  it('cancels the lift after a long press, so the release clicks nothing under the finger', () => {
    renderExample();
    const surface = getSurface();

    dispatchTouch(surface, 'touchstart', [{clientX: 290, clientY: 190}]);
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(container.querySelector('[role="group"]')).not.toBeNull();
    // A canceled touchend stops the browser's click on what is under the finger.
    expect(dispatchTouch(surface, 'touchend').defaultPrevented).toBe(true);
    expect(container.querySelector('[role="group"]')).not.toBeNull();

    // A tap that is not a long press lifts as usual.
    dispatchTouch(surface, 'touchstart', [{clientX: 40, clientY: 50}]);
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(dispatchTouch(surface, 'touchend').defaultPrevented).toBe(false);
  });

  it('cancels the pending long press on early lift or movement beyond 10px', () => {
    renderExample();
    const surface = getSurface();

    // Lifting before the 500ms threshold cancels the press.
    dispatchTouch(surface, 'touchstart', [{clientX: 40, clientY: 50}]);
    act(() => {
      vi.advanceTimersByTime(200);
    });
    dispatchTouch(surface, 'touchend');
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(container.querySelector('[role="group"]')).toBeNull();

    // Moving further than 10px treats the gesture as a scroll/drag and cancels.
    dispatchTouch(surface, 'touchstart', [{clientX: 40, clientY: 50}]);
    dispatchTouch(surface, 'touchmove', [{clientX: 60, clientY: 50}]);
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(container.querySelector('[role="group"]')).toBeNull();
  });

  it('opens at pointer coordinates on contextmenu and triggers actions via menu buttons', () => {
    renderExample();
    const surface = getSurface();

    const contextEvent = new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      clientX: 88,
      clientY: 36,
    });
    act(() => {
      surface.dispatchEvent(contextEvent);
    });

    expect(contextEvent.defaultPrevented).toBe(true);
    const menu = container.querySelector<HTMLElement>('[role="group"]');
    expect(menu?.textContent).toContain('Opened by right-click at (88, 36)');

    const pinButton = Array.from(
      container.querySelectorAll<HTMLButtonElement>('button'),
    ).find(button => button.textContent === 'Pin draft');
    expect(pinButton).toBeDefined();
    act(() => {
      pinButton?.click();
    });

    expect(container.querySelector('[role="group"]')).toBeNull();
    expect(container.textContent).toContain('Pinned');
    expect(container.textContent).toContain('Pinned via right-click (88, 36).');
  });

  it('reaches every action from the Actions menu without a hold', () => {
    renderExample();
    const findButton = (label: string) =>
      Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
        button => button.textContent?.trim() === label,
      );
    const findItem = (label: string) =>
      Array.from(
        document.querySelectorAll<HTMLElement>('[role="menuitem"]'),
      ).find(item => item.textContent?.includes(label));

    const actionsButton = findButton('Actions');
    expect(actionsButton).toBeDefined();
    expect(actionsButton?.getAttribute('aria-expanded')).toBe('false');

    act(() => {
      actionsButton?.click();
    });
    expect(actionsButton?.getAttribute('aria-expanded')).toBe('true');
    // The Actions path opens Core's menu, not the at-point panel.
    expect(container.querySelector('[role="group"]')).toBeNull();

    act(() => {
      findItem('Copy link')?.click();
    });
    expect(container.textContent).toContain(
      'Copied link via the Actions menu.',
    );

    act(() => {
      actionsButton?.click();
    });
    act(() => {
      findItem('Pin draft')?.click();
    });
    expect(container.textContent).toContain('Pinned via the Actions menu.');
  });

  it('closes the at-point panel when the Actions menu opens', () => {
    renderExample();
    const surface = getSurface();
    act(() => {
      surface.dispatchEvent(
        new MouseEvent('contextmenu', {
          bubbles: true,
          cancelable: true,
          clientX: 40,
          clientY: 40,
        }),
      );
    });
    expect(container.querySelector('[role="group"]')).not.toBeNull();

    const actionsButton = Array.from(
      container.querySelectorAll<HTMLButtonElement>('button'),
    ).find(button => button.textContent?.trim() === 'Actions');
    act(() => {
      actionsButton?.click();
    });
    expect(actionsButton?.getAttribute('aria-expanded')).toBe('true');
    expect(container.querySelector('[role="group"]')).toBeNull();
  });

  it('closes the Actions menu when the at-point panel opens', () => {
    renderExample();
    const surface = getSurface();
    const actionsButton = Array.from(
      container.querySelectorAll<HTMLButtonElement>('button'),
    ).find(button => button.textContent?.trim() === 'Actions');
    act(() => {
      actionsButton?.click();
    });
    expect(actionsButton?.getAttribute('aria-expanded')).toBe('true');

    act(() => {
      surface.dispatchEvent(
        new MouseEvent('contextmenu', {
          bubbles: true,
          cancelable: true,
          clientX: 40,
          clientY: 40,
        }),
      );
    });
    expect(container.querySelector('[role="group"]')).not.toBeNull();
    // The popover stays mounted while closed; the trigger reports its state.
    expect(actionsButton?.getAttribute('aria-expanded')).toBe('false');
  });

  it('returns focus to Actions when the at-point panel closes', () => {
    renderExample();
    const surface = getSurface();
    const findButton = (label: string) =>
      Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
        button => button.textContent?.trim() === label,
      );
    const actionsButton = findButton('Actions');
    const openAtPointer = () => {
      act(() => {
        surface.dispatchEvent(
          new MouseEvent('contextmenu', {
            bubbles: true,
            cancelable: true,
            clientX: 40,
            clientY: 40,
          }),
        );
      });
    };

    openAtPointer();
    const copyButton = findButton('Copy link');
    copyButton?.focus();
    act(() => {
      copyButton?.click();
    });
    expect(container.querySelector('[role="group"]')).toBeNull();
    expect(document.activeElement).toBe(actionsButton);

    openAtPointer();
    const dismissButton = findButton('Dismiss');
    dismissButton?.focus();
    act(() => {
      dismissButton?.dispatchEvent(
        new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}),
      );
    });
    expect(container.querySelector('[role="group"]')).toBeNull();
    expect(document.activeElement).toBe(actionsButton);

    openAtPointer();
    act(() => {
      findButton('Dismiss')?.click();
    });
    expect(container.querySelector('[role="group"]')).toBeNull();
    expect(document.activeElement).toBe(actionsButton);
  });
});
