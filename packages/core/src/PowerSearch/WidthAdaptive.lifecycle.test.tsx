// Copyright (c) Meta Platforms, Inc. and affiliates.

import {act, render} from '@testing-library/react';
import {expect, it, vi} from 'vitest';
import type * as PopoverModule from '../Popover/usePopover';
import {WidthAdaptivePowerSearch} from './WidthAdaptive';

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
