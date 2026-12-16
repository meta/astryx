// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ControlBorderEvidence.stories.tsx
 * @input Core field, checkbox, and radio controls in Neutral
 * @output Resting control boundaries on surface, body, and card backgrounds
 * @position Browser fixtures for the non-text contrast design record
 */

import type {Meta, StoryObj} from '@storybook/react';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {RadioList, RadioListItem} from '@astryxdesign/core/RadioList';
import {TextInput} from '@astryxdesign/core/TextInput';

const meta = {
  title: 'Core/ControlBorderEvidence',
  tags: ['!autodocs'],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const statuses = [
  {type: 'error', message: 'Enter a valid email address'},
  {type: 'warning', message: 'Double-check the email address'},
  {type: 'success', message: 'Email address verified'},
] as const;

const surfaces = ['surface', 'body', 'card'] as const;

export const Resting: Story = {
  render: () => (
    <div style={{display: 'flex', flexWrap: 'wrap', gap: 16}}>
      {surfaces.map(surface => (
        <div
          key={surface}
          data-testid={`control-${surface}`}
          style={{
            backgroundColor: `var(--color-background-${surface})`,
            display: 'grid',
            gap: 12,
            padding: 16,
            width: 280,
          }}>
          {statuses.map(status => (
            <TextInput
              key={status.type}
              label={`${status.type} field`}
              value="name@example.com"
              status={status}
            />
          ))}
          <CheckboxInput label="Email updates" value={false} />
          <RadioList label="Delivery method" value="" onChange={() => {}}>
            <RadioListItem label="Email delivery" value="email" />
          </RadioList>
        </div>
      ))}
    </div>
  ),
};
