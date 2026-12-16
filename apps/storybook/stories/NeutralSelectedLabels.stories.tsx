// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file NeutralSelectedLabels.stories.tsx
 * @input Matching selected and unselected Core rows
 * @output The theme's selection cue without any caller-authored text styles
 * @position Browser fixture for Neutral's selected row treatment
 */

import type {Meta, StoryObj} from '@storybook/react';
import {
  CommandPaletteItem,
  CommandPaletteList,
} from '@astryxdesign/core/CommandPalette';
import {Item} from '@astryxdesign/core/Item';
import {TreeList} from '@astryxdesign/core/TreeList';

const meta: Meta = {
  title: 'Core/NeutralSelectedLabels',
  tags: ['!autodocs'],
};
export default meta;

const rows = [
  {id: 'overview', label: 'Overview', isSelected: false},
  {id: 'activity', label: 'Activity', isSelected: true},
];

export const Rows: StoryObj = {
  render: () => (
    <div
      data-testid="selected-label-surface"
      style={{
        display: 'grid',
        gap: 16,
        width: 280,
        padding: 16,
        backgroundColor: 'var(--color-background-surface)',
      }}>
      <div data-testid="item-pair">
        {rows.map(({id, label, isSelected}) => (
          <Item key={id} label={label} isSelected={isSelected} />
        ))}
      </div>
      <div data-testid="tree-list-pair">
        <TreeList items={rows} />
      </div>
      <div data-testid="command-palette-pair">
        <CommandPaletteList label="Destinations">
          {rows.map(({id, label, isSelected}) => (
            <CommandPaletteItem key={id} value={id} isSelected={isSelected}>
              {label}
            </CommandPaletteItem>
          ))}
        </CommandPaletteList>
      </div>
    </div>
  ),
};
