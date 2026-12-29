// Copyright (c) Meta Platforms, Inc. and affiliates.

import {act, render, screen} from '@testing-library/react';
import {expect, it, vi} from 'vitest';
import type * as PopoverModule from '../Popover/usePopover';
import {WidthAdaptivePowerSearch} from './WidthAdaptive';

it.each([undefined, null, false, true, ''])(
  'uses the default funnel when startIcon is %p',
  startIcon => {
    const clientWidth = vi
      .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
      .mockReturnValue(390);
    try {
      const {rerender} = render(
        <WidthAdaptivePowerSearch
          label="Find records"
          config={{name: 'Records', fields: []}}
          filters={[]}
          onChange={() => {}}
        />,
      );
      const trigger = () =>
        screen.getByRole('button', {name: 'Find records Filters'});
      const defaultIcon = trigger().querySelector('svg');
      expect(defaultIcon).not.toBeNull();
      rerender(
        <WidthAdaptivePowerSearch
          label="Find records"
          config={{name: 'Records', fields: []}}
          filters={[]}
          onChange={() => {}}
          startIcon={startIcon}
        />,
      );
      expect(trigger().querySelector('svg')).toEqual(defaultIcon);
    } finally {
      clientWidth.mockRestore();
    }
  },
);

const hooks = vi.hoisted(() => ({
  onHide: undefined as (() => void) | undefined,
}));
vi.mock('../Popover/usePopover', async importOriginal => {
  const actual = await importOriginal<typeof PopoverModule>();
  return {
    ...actual,
    usePopoverInternal(...args: Parameters<typeof actual.usePopoverInternal>) {
      hooks.onHide = args[0]?.onHide;
      return actual.usePopoverInternal(...args);
    },
  };
});

it('cancels a pending compact close frame on unmount and does not schedule another', () => {
  const clientWidth = vi
    .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
    .mockReturnValue(390);
  const request = vi.spyOn(window, 'requestAnimationFrame');
  const cancel = vi.spyOn(window, 'cancelAnimationFrame');
  try {
    const {unmount} = render(
      <WidthAdaptivePowerSearch
        config={{name: 'Records', fields: []}}
        filters={[]}
        onChange={() => {}}
      />,
    );
    request.mockClear();
    act(() => hooks.onHide?.());
    expect(request).toHaveBeenCalled();
    const frame = request.mock.results.at(-1)?.value;
    unmount();
    expect(cancel).toHaveBeenCalledWith(frame);
    request.mockClear();
    act(() => hooks.onHide?.());
    expect(request).not.toHaveBeenCalled();
  } finally {
    clientWidth.mockRestore();
    request.mockRestore();
    cancel.mockRestore();
  }
});

it('keeps one focus visit across both width swaps and reports actual exits and entries', () => {
  let notifyResize: ((entries: ResizeObserverEntry[]) => void) | undefined;
  class ResizeObserverMock {
    constructor(callback: ResizeObserverCallback) {
      notifyResize = entries => callback(entries, this);
    }
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  vi.stubGlobal('ResizeObserver', ResizeObserverMock);
  const clientWidth = vi
    .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
    .mockReturnValue(860);
  const onFocus = vi.fn();
  const onBlur = vi.fn();
  try {
    const {getByTestId, unmount} = render(
      <>
        <button type="button">Outside</button>
        <WidthAdaptivePowerSearch
          label="Find records"
          config={{name: 'Records', fields: []}}
          filters={[]}
          onChange={() => {}}
          onFocus={onFocus}
          onBlur={onBlur}
          data-testid="adaptive"
        />
      </>,
    );
    try {
      const target = getByTestId('adaptive').firstElementChild;
      if (target == null) {
        throw new Error(
          'Expected the adaptive field to have an allocation element',
        );
      }
      const resize = (inlineSize: number) => {
        const size = {inlineSize, blockSize: 40};
        const entry: ResizeObserverEntry = {
          target,
          contentBoxSize: [size],
          borderBoxSize: [size],
          devicePixelContentBoxSize: [size],
          contentRect: new DOMRectReadOnly(0, 0, inlineSize, size.blockSize),
        };
        act(() => notifyResize?.([entry]));
      };
      const inline = () => screen.getByRole('combobox', {name: 'Find records'});
      const compact = () =>
        screen.getByRole('button', {name: 'Find records Filters'});
      const outside = screen.getByRole('button', {name: 'Outside'});
      act(() => inline().focus());
      expect(onFocus).toHaveBeenCalledTimes(1);
      resize(390);
      expect(compact()).toHaveFocus();
      expect(onFocus).toHaveBeenCalledTimes(1);
      expect(onBlur).not.toHaveBeenCalled();
      act(() => outside.focus());
      expect(onBlur).toHaveBeenCalledTimes(1);
      act(() => compact().focus());
      expect(onFocus).toHaveBeenCalledTimes(2);
      resize(860);
      expect(inline()).toHaveFocus();
      expect(onFocus).toHaveBeenCalledTimes(2);
      expect(onBlur).toHaveBeenCalledTimes(1);
      act(() => outside.focus());
      act(() => inline().focus());
      expect(onBlur).toHaveBeenCalledTimes(2);
      expect(onFocus).toHaveBeenCalledTimes(3);
    } finally {
      unmount();
    }
  } finally {
    clientWidth.mockRestore();
    vi.unstubAllGlobals();
  }
});
