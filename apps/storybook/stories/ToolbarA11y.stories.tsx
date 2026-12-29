// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ToolbarA11y.stories.tsx
 * @input The Toolbar binding states, rendered through the binding's own renderer so the jsdom and Chromium lanes see the same tree
 * @output One checked-in story per state for the Chromium accessibility lane, and a toolbar holding a SegmentedControl and Pagination's dots, left to right and right to left; excluded from the visual matrix
 * @position Browser fixtures for the Toolbar binding (TOOLBAR_PATTERN)
 */

import {useState} from 'react';
import type {Meta, StoryObj} from '@storybook/react';
import {Button} from '@astryxdesign/core/Button';
import {Pagination} from '@astryxdesign/core/Pagination';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Toolbar} from '@astryxdesign/core/Toolbar';
import {renderToolbarState} from '../../../packages/core/src/Toolbar/__tests__/Toolbar.a11y.renders';
import {TOOLBAR_BINDING_STATES} from '../../../packages/core/src/Toolbar/__tests__/Toolbar.a11y.states';

const meta = {
  title: 'A11y/Toolbar',
  tags: ['no-visual'],
  parameters: {layout: 'padded'},
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

function storyFor(id: (typeof TOOLBAR_BINDING_STATES)[number]['id']): Story {
  const state = TOOLBAR_BINDING_STATES.find(candidate => candidate.id === id);
  if (state == null) {
    throw new Error(`no Toolbar binding state "${id}"`);
  }
  return {render: () => renderToolbarState(state)};
}

export const Horizontal = storyFor('horizontal');
export const HorizontalRtl = storyFor('horizontal-rtl');
export const Vertical = storyFor('vertical');
export const FirstControlDisabled = storyFor('first-control-disabled');

function NestedControlsRow({dir}: {dir?: 'rtl'}) {
  const [view, setView] = useState('list');
  const [page, setPage] = useState(2);
  return (
    <div dir={dir}>
      <button type="button">Before</button>
      <Toolbar
        label="Actions"
        dir={dir}
        startContent={
          <>
            <Button label="Back" />
            <SegmentedControl
              label="View"
              dir={dir}
              value={view}
              onChange={setView}>
              <SegmentedControlItem label="List" value="list" />
              <SegmentedControlItem label="Grid" value="grid" />
              <SegmentedControlItem label="Board" value="board" />
            </SegmentedControl>
            <Pagination
              page={page}
              totalPages={3}
              variant="dots"
              onChange={setPage}
            />
            <Button label="Share" />
          </>
        }
      />
      <button type="button">After</button>
      <output data-testid="selection">{`${view} ${page}`}</output>
    </div>
  );
}

/** A SegmentedControl and Pagination's dots in a toolbar's row. */
export const NestedControls: Story = {render: () => <NestedControlsRow />};
export const NestedControlsRtl: Story = {
  render: () => <NestedControlsRow dir="rtl" />,
};
