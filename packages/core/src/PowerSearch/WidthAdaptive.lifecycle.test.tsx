// Copyright (c) Meta Platforms, Inc. and affiliates.

import {act, render} from '@testing-library/react';
import {expect, it, vi} from 'vitest';
import type * as PopoverModule from '../Popover/usePopover';
import {WidthAdaptivePowerSearch} from './WidthAdaptive';
import {
  clearAllAnnouncement,
  clearEditableFilters,
} from './powerSearchPresentation';
import type {PowerSearchFilter} from './types';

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

it('clears editable filters in one change, keeps locked filters in order, and announces the matching outcome', () => {
  const editable: PowerSearchFilter = {
    field: 'title',
    operator: 'contains',
    value: {type: 'string', value: 'Draft'},
  };
  const locked = {...editable, isReadOnly: true};
  const fixed = {...locked, field: 'scope'};
  const onChange = vi.fn();
  expect(
    clearEditableFilters([locked, editable, fixed, editable], onChange),
  ).toBe(true);
  expect(onChange).toHaveBeenCalledExactlyOnceWith(
    [locked, fixed],
    'remove',
    1,
  );
  expect(clearAllAnnouncement([locked, editable], key => key)).toBe(
    '@astryx.powersearch.editableFiltersRemoved',
  );
  expect(clearAllAnnouncement([editable], key => key)).toBe(
    '@astryx.powersearch.allFiltersRemoved',
  );
  onChange.mockClear();
  expect(clearEditableFilters([locked], onChange)).toBe(false);
  expect(onChange).not.toHaveBeenCalled();
});
