// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TablePrefetch.stories.tsx
 * @input The Lab useTablePrefetch showcase block
 * @output A Storybook example of a Table that warms rows on intent
 * @position Lab Storybook documentation and the plugin's browser spec
 */

import type {Meta, StoryObj} from '@storybook/react';
import TablePrefetchShowcase from '../../../packages/lab/blocks/TablePrefetchShowcase';

const meta = {
  title: 'Lab/TablePrefetch',
  component: TablePrefetchShowcase,
  parameters: {layout: 'centered'},
  decorators: [
    Story => (
      <div style={{width: 'min(720px, calc(100vw - 32px))'}}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof TablePrefetchShowcase>;

export default meta;
export const WarmOrderDetails: StoryObj<typeof meta> = {};
