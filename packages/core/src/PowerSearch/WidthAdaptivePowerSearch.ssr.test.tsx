// Copyright (c) Meta Platforms, Inc. and affiliates.

import {act} from 'react';
import {hydrateRoot} from 'react-dom/client';
import {renderToString} from 'react-dom/server';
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

it('server-renders both CSS-selected presentations and hydrates without replacing either control', async () => {
  const tree = (
    <WidthAdaptivePowerSearch
      label="Find records"
      config={config}
      filters={filters}
      onChange={() => {}}
    />
  );
  const host = document.createElement('div');
  host.innerHTML = renderToString(tree);
  document.body.append(host);
  const initialInput = host.querySelector('input[role="combobox"]');
  const initialButton = host.querySelector(
    'button[aria-label="Find records Filters (1)"]',
  );
  expect(initialInput).not.toBeNull();
  expect(initialButton).not.toBeNull();
  const onRecoverableError = vi.fn();
  const root = hydrateRoot(host, tree, {onRecoverableError});
  try {
    await act(async () => {});
    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(host.querySelector('input[role="combobox"]')).toBe(initialInput);
    expect(
      host.querySelector('button[aria-label="Find records Filters (1)"]'),
    ).toBe(initialButton);
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});
