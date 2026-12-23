// Copyright (c) Meta Platforms, Inc. and affiliates.

import {act, type ComponentProps} from 'react';
import {hydrateRoot} from 'react-dom/client';
import {renderToString} from 'react-dom/server';
import {render, screen, waitFor} from '@testing-library/react';
import {expect, it, vi} from 'vitest';
import {WidthAdaptivePowerSearch} from './WidthAdaptive';
import type {PowerSearchConfig, PowerSearchFilter} from './types';

const config: PowerSearchConfig = {
  name: 'Records',
  fields: [
    {
      key: 'title',
      label: 'Title',
      operators: [{key: 'is', label: 'is', value: {type: 'string'}}],
    },
  ],
};
const filters: PowerSearchFilter[] = [
  {field: 'title', operator: 'is', value: {type: 'string', value: 'Planning'}},
];

function field(
  props: Partial<ComponentProps<typeof WidthAdaptivePowerSearch>> = {},
) {
  return (
    <WidthAdaptivePowerSearch
      label="Find records"
      config={config}
      filters={filters}
      onChange={() => {}}
      {...props}
    />
  );
}

it.each([
  {width: 390, compact: true},
  {width: 768, compact: false},
])(
  'hydrates to a single presentation at a $width px allocation',
  async ({width, compact}) => {
    const clientWidth = vi
      .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
      .mockReturnValue(width);
    const host = document.createElement('div');
    host.innerHTML = renderToString(field());
    document.body.append(host);
    const initialInput = host.querySelector('input[role="combobox"]');
    expect(initialInput).not.toBeNull();
    expect(
      host.querySelector(
        'button[aria-haspopup="dialog"][aria-expanded="false"][aria-label="Find records Filters (1)"]',
      ),
    ).toBeNull();
    const onRecoverableError = vi.fn();
    let root: ReturnType<typeof hydrateRoot> | undefined;
    try {
      await act(async () => {
        root = hydrateRoot(host, field(), {onRecoverableError});
      });
      expect(onRecoverableError).not.toHaveBeenCalled();
      const input = host.querySelector('input[role="combobox"]');
      const compactButton = host.querySelector(
        'button[aria-label="Find records Filters (1)"]',
      );
      if (compact) {
        expect(input).toBeNull();
        expect(compactButton).not.toBeNull();
      } else {
        expect(input).toBe(initialInput);
        expect(compactButton).toBeNull();
      }
    } finally {
      await act(async () => root?.unmount());
      host.remove();
      clientWidth.mockRestore();
    }
  },
);

it.each([390, 900])(
  'announces an updated result count once at %d px',
  async width => {
    const clientWidth = vi
      .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
      .mockReturnValue(width);
    try {
      const {rerender} = render(field({resultCount: 42}));
      const polite = () =>
        document.querySelector(
          '[data-astryx-live-region] [aria-live="polite"], [data-astryx-live-region][aria-live="polite"]',
        );
      expect(polite()?.textContent ?? '').not.toContain('42 results');
      rerender(field({resultCount: 12}));
      expect(
        screen
          .getAllByText('12 results')
          .filter(node => !node.closest('[data-astryx-live-region]')),
      ).toHaveLength(1);
      await waitFor(() => expect(polite()?.textContent).toBe('12 results'));
    } finally {
      clientWidth.mockRestore();
    }
  },
);

it('forwards the caller’s token override and timezone to the mounted inline field', () => {
  const clientWidth = vi
    .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
    .mockReturnValue(900);
  const token = vi.fn(() => <span>Custom title token</span>);
  try {
    render(
      field({
        components: {string: {Token: token}},
        timezoneID: 'Pacific/Honolulu',
      }),
    );
    expect(screen.getByText('Custom title token')).toBeVisible();
    expect(token).toHaveBeenLastCalledWith(
      expect.objectContaining({timezoneID: 'Pacific/Honolulu'}),
      undefined,
    );
  } finally {
    clientWidth.mockRestore();
  }
});
