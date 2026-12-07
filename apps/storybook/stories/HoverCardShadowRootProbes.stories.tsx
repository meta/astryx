// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file HoverCardShadowRootProbes.stories.tsx
 * @input HoverCard from Core, rendered through a portal into an open shadow root
 * @output Probe stories for a fix-loop browser check; not shipped stories
 * @position Evidence only: Escape, focus return and focus moves for a card in a shadow root
 */

import {useCallback, useState} from 'react';
import {createPortal} from 'react-dom';
import type {Meta, StoryObj} from '@storybook/react';
import {HoverCard} from '@astryxdesign/core/HoverCard';

const meta: Meta = {title: 'Probes/HoverCardShadowRoot'};
export default meta;
type Story = StoryObj;

function ShadowRootProbe() {
  const [shadowRoot, setShadowRoot] = useState<ShadowRoot | null>(null);
  const [events, setEvents] = useState<string[]>([]);
  const attachHost = useCallback((host: HTMLDivElement | null) => {
    if (host != null) {
      setShadowRoot(host.shadowRoot ?? host.attachShadow({mode: 'open'}));
    }
  }, []);
  return (
    <div style={{display: 'grid', gap: 16, padding: 24, maxWidth: 420}}>
      <button type="button">Before</button>
      <div ref={attachHost} data-testid="shadow-host" />
      {shadowRoot != null &&
        createPortal(
          <HoverCard
            label="Profile"
            onOpenChange={isOpen =>
              setEvents(list => [...list, isOpen ? 'open' : 'close'])
            }
            content={<button type="button">Card action</button>}>
            <button type="button">Trigger</button>
          </HoverCard>,
          shadowRoot,
        )}
      <output aria-label="Open changes">{events.join(' ')}</output>
    </div>
  );
}

/**
 * Tab from "Before" to "Trigger" (the card opens), Tab into "Card action",
 * then press Escape: does the card close, and does focus return to "Trigger"?
 */
export const ShadowRoot: Story = {
  render: () => <ShadowRootProbe />,
};
