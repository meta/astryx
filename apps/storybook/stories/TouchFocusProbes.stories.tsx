// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TouchFocusProbes.stories.tsx
 * @input Tooltip, HoverCard and Button from Core
 * @output Probe stories for a fix-loop device check; not shipped stories
 * @position Evidence only: a tap outside a trigger moves focus into its text field
 */

import {useRef} from 'react';
import type {Meta, StoryObj} from '@storybook/react';
import {Button} from '@astryxdesign/core/Button';
import {HoverCard} from '@astryxdesign/core/HoverCard';
import {Tooltip} from '@astryxdesign/core/Tooltip';

const meta: Meta = {title: 'Probes/TouchFocus'};
export default meta;
type Story = StoryObj;

function FocusFromOutsideProbe() {
  const tooltipFieldRef = useRef<HTMLInputElement>(null);
  const cardFieldRef = useRef<HTMLInputElement>(null);
  return (
    <div style={{display: 'grid', gap: 24, padding: 24, maxWidth: 360}}>
      <div style={{display: 'grid', gap: 8}}>
        <Tooltip content="Amount in euros, without the sign">
          <input ref={tooltipFieldRef} aria-label="Amount" placeholder="Amount" />
        </Tooltip>
        <Button
          label="Edit amount"
          onClick={() => tooltipFieldRef.current?.focus()}
        />
      </div>
      <div style={{display: 'grid', gap: 8}}>
        <HoverCard content={<span>Your display name, shown on posts</span>}>
          <input ref={cardFieldRef} aria-label="Name" placeholder="Name" />
        </HoverCard>
        <Button label="Edit name" onClick={() => cardFieldRef.current?.focus()} />
      </div>
    </div>
  );
}

/** Tap "Edit amount" or "Edit name": does a tooltip or card open over the field? */
export const FocusFromOutside: Story = {
  name: 'Probe: a tap outside focuses the field',
  render: () => <FocusFromOutsideProbe />,
};
