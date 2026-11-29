// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TableColumnSettingsMenu.stories.tsx
 * @input The Lab TableColumnSettingsMenu blocks
 * @output Storybook examples of the menu with a compact and a many-column Table
 * @position Lab Storybook documentation, visual validation and browser specs
 */

import type {Meta, StoryObj} from '@storybook/react';
import {TableColumnSettingsMenu} from '@astryxdesign/lab';
import TableColumnSettingsMenuCompact from '../../../packages/lab/blocks/TableColumnSettingsMenuCompact';
import TableColumnSettingsMenuManyColumns from '../../../packages/lab/blocks/TableColumnSettingsMenuManyColumns';

const meta: Meta<typeof TableColumnSettingsMenu> = {
  title: 'Lab/TableColumnSettingsMenu',
  component: TableColumnSettingsMenu,
  tags: ['autodocs'],
  decorators: [
    Story => (
      <div style={{width: 'min(960px, calc(100vw - 32px))', minHeight: 520}}>
        <Story />
      </div>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof TableColumnSettingsMenu>;

/** Four columns. Name is always shown; a shown column returns to its place. */
export const Compact: Story = {
  render: () => <TableColumnSettingsMenuCompact />,
};

/** Twelve grouped columns in a menu that caps its height and scrolls. */
export const ManyColumns: Story = {
  render: () => <TableColumnSettingsMenuManyColumns />,
};
