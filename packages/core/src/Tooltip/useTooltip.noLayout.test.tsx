// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useTooltip.noLayout.test.tsx
 * @input Uses vitest, @testing-library/react, and fresh copies of Tooltip and
 *   Button
 * @output Tests that the first hover or keyboard focus on a tooltip trigger
 *   throws nothing in a DOM without layout, such as jsdom, before the
 *   tooltip's layer code has loaded
 * @position Testing. The shared test setup loads the layer code before each
 *   file; this file imports fresh modules so the code starts unloaded. It
 *   leaves jsdom as an app's own tests get it: no `elementFromPoint` and no
 *   other layout stub.
 */

import type {ComponentType, ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import type * as RtlModule from '@testing-library/react';

let rtl: typeof RtlModule;
let Tooltip: ComponentType<{
  content: ReactNode;
  delay?: number;
  children: ReactNode;
}>;
let Button: ComponentType<{label: string; tooltip?: string}>;
let isTooltipLayerLoaded: () => boolean;
let errors: unknown[];
const onError = (event: ErrorEvent) => {
  errors.push(event.error ?? event.message);
};

beforeEach(async () => {
  vi.resetModules();
  rtl = await import('@testing-library/react');
  ({Tooltip} = await import('./Tooltip'));
  ({Button} = await import('../Button/Button'));
  ({isTooltipLayerLoaded} = await import('./tooltipTrigger'));
  errors = [];
  // jsdom reports an error that a listener throws as an `error` event.
  window.addEventListener('error', onError);
});

afterEach(() => {
  window.removeEventListener('error', onError);
  rtl.cleanup();
});

async function settle(): Promise<void> {
  await rtl.act(async () => {
    await vi.dynamicImportSettled();
    await new Promise(resolve => setTimeout(resolve, 50));
  });
}

describe('a tooltip trigger in a DOM without layout', () => {
  it('throws nothing on the first keyboard focus, before the layer code loads', async () => {
    // A key press makes the next focus keyboard focus.
    rtl.fireEvent.keyDown(document.body, {key: 'Tab'});
    rtl.render(
      <Tooltip content="Saves your draft" delay={0}>
        <button type="button">Save</button>
      </Tooltip>,
    );
    expect(isTooltipLayerLoaded()).toBe(false);
    rtl.act(() => {
      rtl.screen.getByRole('button', {name: 'Save'}).focus();
    });
    await settle();
    expect(errors).toEqual([]);
  });

  it('throws nothing on the first keyboard focus in a window with no animation frames', async () => {
    // A plain jsdom window, without `pretendToBeVisual`, has none.
    const raf = window.requestAnimationFrame;
    const caf = window.cancelAnimationFrame;
    // @ts-expect-error -- the window under test has no animation frames
    window.requestAnimationFrame = undefined;
    // @ts-expect-error -- the window under test has no animation frames
    window.cancelAnimationFrame = undefined;
    try {
      rtl.fireEvent.keyDown(document.body, {key: 'Tab'});
      rtl.render(
        <Tooltip content="Saves your draft" delay={0}>
          <button type="button">Save</button>
        </Tooltip>,
      );
      rtl.act(() => {
        rtl.screen.getByRole('button', {name: 'Save'}).focus();
      });
      rtl.fireEvent.scroll(document);
      rtl.cleanup();
    } finally {
      window.requestAnimationFrame = raf;
      window.cancelAnimationFrame = caf;
    }
    expect(errors).toEqual([]);
  });

  it('throws nothing on the first hover, before the layer code loads', async () => {
    rtl.render(<Button label="Save" tooltip="Saves your draft" />);
    expect(isTooltipLayerLoaded()).toBe(false);
    const button = rtl.screen.getByRole('button', {name: 'Save'});
    rtl.fireEvent.pointerEnter(button, {pointerType: 'mouse'});
    rtl.fireEvent.mouseEnter(button);
    rtl.fireEvent.pointerMove(button, {pointerType: 'mouse'});
    await settle();
    expect(errors).toEqual([]);
  });
});
