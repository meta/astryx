// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file LayerShadowRootHostProbes.stories.tsx
 * @input Tooltip, Popover and HoverCard from Core, rendered by a React portal
 *   straight into an open shadow root
 * @output Probe stories for a fix-loop browser check; not shipped stories
 * @position Evidence only: a layer whose host is a shadow root
 */

import {useCallback, useState, type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import type {Meta, StoryObj} from '@storybook/react';
import {HoverCard} from '@astryxdesign/core/HoverCard';
import {Popover} from '@astryxdesign/core/Popover';
import {Tooltip} from '@astryxdesign/core/Tooltip';

const meta: Meta = {title: 'Probes/LayerShadowRootHost'};
export default meta;
type Story = StoryObj;

function ShadowHost({label, children}: {label: string; children: ReactNode}) {
  const [shadowRoot, setShadowRoot] = useState<ShadowRoot | null>(null);
  const attachHost = useCallback((host: HTMLDivElement | null) => {
    if (host != null) {
      setShadowRoot(host.shadowRoot ?? host.attachShadow({mode: 'open'}));
    }
  }, []);
  return (
    <div style={{display: 'grid', gap: 4}}>
      <span>{label}</span>
      <div ref={attachHost} data-testid={`host-${label}`} />
      {shadowRoot != null &&
        createPortal(children, shadowRoot as unknown as Element)}
    </div>
  );
}

function LayerShadowRootProbe() {
  return (
    <div style={{display: 'grid', gap: 24, padding: 24, maxWidth: 420}}>
      <button type="button">Before</button>
      <ShadowHost label="Tooltip">
        <Tooltip content="Tooltip text">
          <button type="button">Tooltip trigger</button>
        </Tooltip>
      </ShadowHost>
      <ShadowHost label="Popover">
        <Popover label="Notes" content={<span>Popover text</span>}>
          <button type="button">Popover trigger</button>
        </Popover>
      </ShadowHost>
      <ShadowHost label="HoverCard">
        <HoverCard label="Profile" content={<span>Card text</span>}>
          <button type="button">Card trigger</button>
        </HoverCard>
      </ShadowHost>
    </div>
  );
}

/**
 * Tab to each trigger (Tooltip, HoverCard open on focus), click the Popover
 * trigger: does each layer show, inside its shadow root?
 */
export const LayerShadowRootHost: Story = {
  render: () => <LayerShadowRootProbe />,
};
