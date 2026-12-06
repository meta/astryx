// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file SelectorCallerTriggerPreload.test.tsx
 * @input A Selector with `renderTrigger` and the sheet presentation
 * @output Checks that a press on the caller's control starts loading the
 *   sheet only when the list can open, as on the built-in trigger
 * @position Unit test beside Selector.test.tsx
 */

import {fireEvent, render, screen} from '@testing-library/react';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {Selector, type SelectorRenderTriggerProps} from './Selector';
import type * as SelectorBottomSheetModule from './SelectorBottomSheet';

const loadSelectorBottomSheet = vi.hoisted(() => vi.fn(async () => true));

vi.mock('./SelectorBottomSheet', async importOriginal => ({
  ...(await importOriginal<typeof SelectorBottomSheetModule>()),
  loadSelectorBottomSheet,
}));

const OPTIONS = ['Apple', 'Banana'];

function renderPill(props: SelectorRenderTriggerProps) {
  return (
    <button type="button" {...props}>
      Pill
    </button>
  );
}

describe('Selector renderTrigger sheet preload', () => {
  beforeEach(() => {
    loadSelectorBottomSheet.mockClear();
  });

  it('starts loading the sheet on a press when the list can open', () => {
    render(
      <Selector
        label="Fruit"
        options={OPTIONS}
        presentation="bottom-sheet"
        onChange={() => {}}
        renderTrigger={renderPill}
      />,
    );
    fireEvent.pointerDown(screen.getByRole('combobox', {name: 'Fruit'}));
    expect(loadSelectorBottomSheet).toHaveBeenCalled();
  });

  it.each([
    ['disabled', {isDisabled: true}],
    ['read-only', {isReadOnly: true}],
  ] as const)(
    'does not load the sheet on a press when it is %s',
    (_name, props) => {
      render(
        <Selector
          label="Fruit"
          options={OPTIONS}
          presentation="bottom-sheet"
          onChange={() => {}}
          renderTrigger={renderPill}
          {...props}
        />,
      );
      fireEvent.pointerDown(screen.getByText('Pill'));
      expect(loadSelectorBottomSheet).not.toHaveBeenCalled();
    },
  );
});
