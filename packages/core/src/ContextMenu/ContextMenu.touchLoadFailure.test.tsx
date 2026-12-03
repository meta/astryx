// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ContextMenu.touchLoadFailure.test.tsx
 * @input Uses vitest, Testing Library and ContextMenu, with the touch layer's
 *   import failing until a case lets it load
 * @output Checks a finger on a ContextMenu whose touch layer failed to load:
 *   one development warning, the 500 ms long press and the browser's own
 *   long-press menu open the menu, and the next touch loads the layer again
 * @position Testing; the loaded touch layer is in ContextMenu.test.tsx
 */

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import {createPortal} from 'react-dom';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {contextMenu} from '../motion/uikit/contextMenu';
import {__resetDevWarnings} from '../utils/devWarning';
import {ContextMenu} from './ContextMenu';
import {__resetContextMenuTouchLayerForTest} from './contextMenuTouchLoader';

/** The touch layer's import fails while `attempts` is at most `failUntil`. */
const layerImport = vi.hoisted(() => ({
  attempts: 0,
  failUntil: Number.POSITIVE_INFINITY,
}));

vi.mock('./ContextMenuTouchLayer', async importOriginal => {
  layerImport.attempts += 1;
  if (layerImport.attempts <= layerImport.failUntil) {
    throw new Error('Failed to fetch dynamically imported module');
  }
  return importOriginal();
});

interface Contact {
  id: number;
  x: number;
  y: number;
}

function dispatchTouch(
  type: 'touchstart' | 'touchend',
  target: EventTarget,
  changed: Contact[],
  all: Contact[],
): void {
  const event = new Event(type, {bubbles: true, cancelable: true});
  const toTouch = (contact: Contact) => ({
    identifier: contact.id,
    clientX: contact.x,
    clientY: contact.y,
    target,
  });
  Object.defineProperty(event, 'changedTouches', {value: changed.map(toTouch)});
  Object.defineProperty(event, 'touches', {value: all.map(toTouch)});
  Object.defineProperty(event, 'timeStamp', {value: performance.now()});
  target.dispatchEvent(event);
}

function finger(target: EventTarget) {
  const contact = {id: 1, x: 20, y: 20};
  return {
    down: () => dispatchTouch('touchstart', target, [contact], [contact]),
    up: () => dispatchTouch('touchend', target, [contact], []),
  };
}

const advance = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });

/** Runs a load a touch started, and what it starts, to its end. */
async function settleLoad(): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(100);
  });
}

/** A touch on the trigger asks for the layer, and that load fails. */
async function failLoad(trigger: HTMLElement): Promise<void> {
  const press = finger(trigger);
  press.down();
  await settleLoad();
  press.up();
}

// The gesture host remembers the latest event time, and each install of fake
// timers restarts the faked clock. So every case moves it past the ones
// before it.
let clockEpoch = 0;

describe('ContextMenu under a finger when its touch layer fails to load', () => {
  let warn: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockImplementation((query: string) => ({
        matches: query === '(pointer: coarse)',
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    );
    HTMLElement.prototype.showPopover = vi.fn(function (this: HTMLElement) {
      this.setAttribute('popover-open', '');
    });
    HTMLElement.prototype.hidePopover = vi.fn(function (this: HTMLElement) {
      this.removeAttribute('popover-open');
    });
    vi.useFakeTimers({
      toFake: [
        'setTimeout',
        'clearTimeout',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'performance',
        'Date',
      ],
    });
    clockEpoch += 100_000;
    vi.advanceTimersByTime(clockEpoch);
    __resetContextMenuTouchLayerForTest();
    __resetDevWarnings();
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    cleanup();
    warn.mockRestore();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  function renderMenu(): HTMLElement {
    render(
      <ContextMenu items={[{label: 'Item 1'}]} data-testid="ctx">
        <div>Long-press me</div>
      </ContextMenu>,
    );
    return screen.getByTestId('ctx');
  }

  it('starts no load as it mounts, after a frame or when idle: the first touch on a trigger does', async () => {
    const attempts = layerImport.attempts;
    const trigger = renderMenu();
    await settleLoad();
    expect(layerImport.attempts).toBe(attempts);
    const press = finger(trigger);
    press.down();
    await settleLoad();
    press.up();
    expect(layerImport.attempts).toBe(attempts + 1);
  });

  it('warns once in development, however many loads fail', async () => {
    const trigger = renderMenu();
    await failLoad(trigger);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain('ContextMenu');
    const attempts = layerImport.attempts;
    // The next touch asks again, and that load fails too.
    const press = finger(trigger);
    press.down();
    await settleLoad();
    press.up();
    expect(layerImport.attempts).toBe(attempts + 1);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('gives a held finger the 500 ms long press after a failed load', async () => {
    const trigger = renderMenu();
    await failLoad(trigger);
    const press = finger(trigger);
    press.down();
    advance(499);
    expect(HTMLElement.prototype.showPopover).not.toHaveBeenCalled();
    advance(1);
    expect(HTMLElement.prototype.showPopover).toHaveBeenCalledTimes(1);
    press.up();
  });

  it('lets the browser’s own long-press menu open it after a failed load', async () => {
    const trigger = renderMenu();
    await failLoad(trigger);
    const press = finger(trigger);
    press.down();
    advance(300);
    fireEvent(
      trigger,
      new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        clientX: 20,
        clientY: 20,
      }),
    );
    expect(HTMLElement.prototype.showPopover).toHaveBeenCalledTimes(1);
    press.up();
  });

  it('lets the browser’s own long-press menu open it for a finger held through the failed load', async () => {
    const trigger = renderMenu();
    // The finger lands while the load runs, and that load fails.
    const press = finger(trigger);
    press.down();
    await settleLoad();
    fireEvent(
      trigger,
      new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        clientX: 20,
        clientY: 20,
      }),
    );
    expect(HTMLElement.prototype.showPopover).toHaveBeenCalledTimes(1);
    press.up();
  });

  it('starts no load when a trigger mounts after a failed load, until a touch asks', async () => {
    await failLoad(renderMenu());
    const attempts = layerImport.attempts;
    // A second menu mounts after the failure. Mounting is no intent.
    render(
      <ContextMenu items={[{label: 'Item 2'}]} data-testid="ctx-2">
        <div>Long-press me too</div>
      </ContextMenu>,
    );
    await settleLoad();
    expect(layerImport.attempts).toBe(attempts);
    // A touch on it is the intent that asks again.
    const press = finger(screen.getByTestId('ctx-2'));
    press.down();
    await settleLoad();
    press.up();
    expect(layerImport.attempts).toBe(attempts + 1);
  });

  it('starts no load when a trigger mounts in another document after a failed load, until a touch asks', async () => {
    await failLoad(renderMenu());
    const attempts = layerImport.attempts;
    const frame = document.createElement('iframe');
    document.body.appendChild(frame);
    const otherDocument = frame.contentDocument!;
    const view = otherDocument.defaultView as Window & typeof globalThis;
    // The other window paints and idles at once, so a load it scheduled
    // would start at once.
    Object.defineProperty(view, 'requestAnimationFrame', {
      value: (callback: FrameRequestCallback) => {
        callback(0);
        return 1;
      },
      configurable: true,
    });
    Object.defineProperty(view, 'setTimeout', {
      value: (callback: () => void) => {
        callback();
        return 1;
      },
      configurable: true,
    });
    Object.defineProperty(view, 'matchMedia', {
      value: window.matchMedia,
      configurable: true,
    });
    try {
      render(
        createPortal(
          <ContextMenu items={[{label: 'Item 2'}]} data-testid="ctx-2">
            <div>Long-press me too</div>
          </ContextMenu>,
          otherDocument.body,
        ),
      );
      await settleLoad();
      expect(layerImport.attempts).toBe(attempts);
      // A touch on it is the intent that asks again.
      const trigger = within(otherDocument.body).getByTestId('ctx-2');
      const send = (type: 'touchstart' | 'touchend') => {
        const event = new view.Event(type, {bubbles: true, cancelable: true});
        const contact = {
          identifier: 1,
          clientX: 20,
          clientY: 20,
          target: trigger,
        };
        Object.defineProperty(event, 'changedTouches', {value: [contact]});
        Object.defineProperty(event, 'touches', {
          value: type === 'touchstart' ? [contact] : [],
        });
        Object.defineProperty(event, 'timeStamp', {value: performance.now()});
        trigger.dispatchEvent(event);
      };
      send('touchstart');
      await settleLoad();
      send('touchend');
      expect(layerImport.attempts).toBe(attempts + 1);
    } finally {
      // Unmount before the frame goes, or React removes nodes from a
      // document that no longer exists.
      cleanup();
      frame.remove();
    }
  });

  // Last: once the layer has loaded, the page keeps it.
  it('loads the layer again at the next touch, and a later finger gets the hold', async () => {
    const trigger = renderMenu();
    await failLoad(trigger);
    // The next load succeeds. The module loads here first, outside the fake
    // timers, so the trigger's new load ends inside this case.
    layerImport.failUntil = layerImport.attempts;
    await import('./ContextMenuTouchLayer');
    const first = finger(trigger);
    first.down();
    await settleLoad();
    first.up();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(contextMenu.press.menuDisplayMs * 2);
    });
    vi.mocked(HTMLElement.prototype.showPopover).mockClear();
    const second = finger(trigger);
    second.down();
    advance(contextMenu.press.menuDisplayMs - 1);
    expect(HTMLElement.prototype.showPopover).not.toHaveBeenCalled();
    advance(1);
    expect(HTMLElement.prototype.showPopover).toHaveBeenCalledTimes(1);
    second.up();
  });
});
