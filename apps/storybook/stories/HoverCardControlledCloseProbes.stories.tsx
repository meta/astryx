// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file HoverCardControlledCloseProbes.stories.tsx
 * @input HoverCard and Button from Core
 * @output Probe stories for a fix-loop browser check; not shipped stories
 * @position Evidence only: a controlled close or an Escape while the trigger cannot take focus
 */

import {useState} from 'react';
import type {Meta, StoryObj} from '@storybook/react';
import {Button} from '@astryxdesign/core/Button';
import {HoverCard} from '@astryxdesign/core/HoverCard';

const meta: Meta = {title: 'Probes/HoverCardControlledClose'};
export default meta;
type Story = StoryObj;

type Blocked = 'none' | 'disabled' | 'hidden';

function ControlledCloseProbe() {
  const [isOpen, setIsOpen] = useState<boolean | undefined>(true);
  const [blocked, setBlocked] = useState<Blocked>('none');
  const [opens, setOpens] = useState(0);
  const closeWith = (next: Blocked) => {
    setBlocked(next);
    setIsOpen(false);
  };
  return (
    <div style={{display: 'grid', gap: 16, padding: 24, maxWidth: 420}}>
      <Button
        label="Release"
        onClick={() => {
          setBlocked('none');
          setIsOpen(undefined);
        }}
      />
      <HoverCard
        label="Profile"
        isOpen={isOpen}
        onOpenChange={next => {
          if (next) {
            setOpens(count => count + 1);
          }
        }}
        content={
          <div style={{display: 'grid', gap: 8}}>
            <button type="button" onClick={() => closeWith('disabled')}>
              Close with the trigger disabled
            </button>
            <button type="button" onClick={() => closeWith('hidden')}>
              Close with the trigger hidden
            </button>
          </div>
        }>
        <button
          type="button"
          disabled={blocked === 'disabled'}
          hidden={blocked === 'hidden'}>
          Trigger
        </button>
      </HoverCard>
      <output aria-label="Opens reported">{opens}</output>
    </div>
  );
}

/**
 * Focus a close button in the open card and press Enter. Press "Release",
 * then Tab to "Trigger": does the card open, and does "Opens reported" go up?
 */
export const ControlledClose: Story = {
  render: () => <ControlledCloseProbe />,
};

function EscapeCloseProbe() {
  const [blocked, setBlocked] = useState<Blocked>('none');
  const [opens, setOpens] = useState(0);
  return (
    <div style={{display: 'grid', gap: 16, padding: 24, maxWidth: 420}}>
      <Button label="Release" onClick={() => setBlocked('none')} />
      <HoverCard
        label="Profile"
        isDefaultOpen
        onOpenChange={next => {
          if (next) {
            setOpens(count => count + 1);
          }
        }}
        content={
          <div style={{display: 'grid', gap: 8}}>
            <button type="button" onClick={() => setBlocked('disabled')}>
              Disable the trigger
            </button>
            <button type="button" onClick={() => setBlocked('hidden')}>
              Hide the trigger
            </button>
          </div>
        }>
        <button
          type="button"
          disabled={blocked === 'disabled'}
          hidden={blocked === 'hidden'}>
          Trigger
        </button>
      </HoverCard>
      <output aria-label="Opens reported">{opens}</output>
    </div>
  );
}

/**
 * Focus a "Disable"/"Hide" button in the open card and press Enter, then
 * Escape. Press "Release", then Tab to "Trigger": does the card open, and does
 * "Opens reported" go up?
 */
export const EscapeClose: Story = {
  render: () => <EscapeCloseProbe />,
};
