// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file triggerValueAliases.test.tsx
 * @input Tooltip and HoverCard with each `focusTrigger` and `touchTrigger`
 *   value, the current ones and their deprecated aliases
 * @output Checks that `none` and `always` act as `never` and `tap` did, and
 *   that each deprecated alias still acts the same and warns once in
 *   development
 * @position Compatibility tests for packages/core/src/Tooltip and
 *   packages/core/src/HoverCard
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
import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactElement} from 'react';
import {Tooltip} from './Tooltip';
import {HoverCard} from '../HoverCard/HoverCard';
import {__resetInteractionModalityForTest} from '../utils/interactionModality';
import {__resetDevWarnings} from '../utils/devWarning';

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
    selector: string,
  ): boolean {
    if (selector === ':popover-open') {
      return popoverOpenState.get(this) ?? false;
    }
    if (selector === ':focus-visible') {
      return true;
    }
    return originalMatches.call(this, selector);
  };
});

afterAll(() => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (HTMLElement.prototype as any).matches = originalMatches;
});

let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  __resetInteractionModalityForTest();
  __resetDevWarnings();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  warn.mockRestore();
});

/** A finger's tap, in the order a browser dispatches it. */
function tap(element: HTMLElement): void {
  fireEvent.pointerEnter(element, {pointerType: 'touch'});
  fireEvent.pointerDown(element, {pointerType: 'touch'});
  fireEvent.pointerUp(element, {pointerType: 'touch'});
  fireEvent.mouseEnter(element);
  fireEvent.click(element);
}

/** Keyboard focus that arrives on the trigger. */
function keyboardFocus(element: HTMLElement): void {
  fireEvent.keyDown(document, {key: 'Tab'});
  fireEvent.focusIn(element);
}

function warnings(): string[] {
  return warn.mock.calls.map((call: unknown[]) => String(call[0]));
}

type Layer = 'Tooltip' | 'HoverCard';

function renderLayer(
  layer: Layer,
  props: Record<string, unknown>,
  onOpenChange: (isOpen: boolean) => void,
): void {
  const trigger = <button type="button">Details</button>;
  const element: ReactElement =
    layer === 'Tooltip' ? (
      <Tooltip
        content="Hint"
        onOpenChange={onOpenChange}
        delay={0}
        {...props}>
        {trigger}
      </Tooltip>
    ) : (
      <HoverCard
        content={<span>Card</span>}
        onOpenChange={onOpenChange}
        delay={0}
        {...props}>
        {trigger}
      </HoverCard>
    );
  render(element);
}

const details = () => screen.getByRole('button', {name: 'Details'});
const settle = () => new Promise(resolve => setTimeout(resolve, 50));

describe.each<Layer>(['Tooltip', 'HoverCard'])('%s trigger values', layer => {
  it('focusTrigger="none" opens on no focus, with no warning', async () => {
    const onOpenChange = vi.fn();
    renderLayer(layer, {focusTrigger: 'none'}, onOpenChange);
    keyboardFocus(details());
    await settle();
    expect(onOpenChange).not.toHaveBeenCalledWith(true);
    expect(warnings()).toEqual([]);
  });

  it('focusTrigger="never" still opens on no focus, and warns once that it is deprecated', async () => {
    const onOpenChange = vi.fn();
    renderLayer(layer, {focusTrigger: 'never'}, onOpenChange);
    keyboardFocus(details());
    await settle();
    expect(onOpenChange).not.toHaveBeenCalledWith(true);
    const deprecation = warnings().filter(message =>
      message.includes('focusTrigger="never"'),
    );
    expect(deprecation).toHaveLength(1);
    expect(deprecation[0]).toContain('focusTrigger="none"');
  });

  it('touchTrigger="always" opens on a tap of an action trigger, with no warning', async () => {
    const onOpenChange = vi.fn();
    renderLayer(layer, {touchTrigger: 'always'}, onOpenChange);
    tap(details());
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(true));
    expect(warnings()).toEqual([]);
  });

  it('touchTrigger="tap" still opens on a tap of an action trigger, and warns once that it is deprecated', async () => {
    const onOpenChange = vi.fn();
    renderLayer(layer, {touchTrigger: 'tap'}, onOpenChange);
    tap(details());
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(true));
    const deprecation = warnings().filter(message =>
      message.includes('touchTrigger="tap"'),
    );
    expect(deprecation).toHaveLength(1);
    expect(deprecation[0]).toContain('touchTrigger="always"');
  });
});
