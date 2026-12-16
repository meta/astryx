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
const proposedNeutralBorder = {
  borderColor: 'light-dark(#D4D4D4, #525252)',
};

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
          <TextInput label="Empty field" isLabelHidden value="" />
          {statuses.map(status => (
            <TextInput
              key={status.type}
              label={`${status.type} field`}
              isLabelHidden
              value=""
              status={status}
            />
          ))}
          <CheckboxInput label="Email updates" isLabelHidden value={false} />
          <RadioList
            label="Delivery method"
            isLabelHidden
            value=""
            onChange={() => {}}>
            <RadioListItem
              aria-label="Email delivery"
              label={null}
              value="email"
            />
          </RadioList>
        </div>
      ))}
    </div>
  ),
};

export const BorderSuppression: Story = {
  render: () => (
    <div
      data-testid="control-surface"
      style={{
        backgroundColor: 'var(--color-background-surface)',
        display: 'grid',
        gap: 12,
        padding: 16,
        width: 280,
      }}>
      <TextInput
        label="Empty email field"
        isLabelHidden
        value=""
        controlStyle={proposedNeutralBorder}
      />
      <TextInput
        label="Populated email field"
        isLabelHidden
        value="name@example.com"
        controlStyle={proposedNeutralBorder}
      />
    </div>
  ),
};
