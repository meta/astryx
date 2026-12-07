// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file HoverCardShadowRootProbes.stories.tsx
 * @input HoverCard from Core, in an open shadow root two ways
 * @output Probe stories for a fix-loop browser check; not shipped stories
 * @position Evidence only: Escape, focus return and focus moves for a card in a shadow root
 */

import {useCallback, useState} from 'react';
import {createPortal} from 'react-dom';
import {createRoot, type Root} from 'react-dom/client';
import type {Meta, StoryObj} from '@storybook/react';
import {HoverCard} from '@astryxdesign/core/HoverCard';

const meta: Meta = {title: 'Probes/HoverCardShadowRoot'};
export default meta;
type Story = StoryObj;

function ProbeCard({onLog}: {onLog: (entry: string) => void}) {
  return (
    <HoverCard
      label="Profile"
      onOpenChange={isOpen => onLog(isOpen ? 'open' : 'close')}
      content={<button type="button">Card action</button>}>
      <button type="button">Trigger</button>
    </HoverCard>
  );
}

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
          <ProbeCard onLog={entry => setEvents(list => [...list, entry])} />,
          shadowRoot,
        )}
      <output aria-label="Open changes">{events.join(' ')}</output>
    </div>
  );
}

/** A portal from the page's React root into the shadow root. */
export const ShadowRoot: Story = {
  render: () => <ShadowRootProbe />,
};

function WebComponentProbe() {
  const [events, setEvents] = useState<string[]>([]);
  // A web component mounts its own React root inside its shadow root.
  const attachHost = useCallback((host: HTMLDivElement | null) => {
    if (host == null) {
      return undefined;
    }
    const shadow = host.shadowRoot ?? host.attachShadow({mode: 'open'});
    const container = document.createElement('div');
    shadow.replaceChildren(container);
    const root: Root = createRoot(container);
    root.render(
      <ProbeCard onLog={entry => setEvents(list => [...list, entry])} />,
    );
    return () => {
      queueMicrotask(() => root.unmount());
    };
  }, []);
  return (
    <div style={{display: 'grid', gap: 16, padding: 24, maxWidth: 420}}>
      <button type="button">Before</button>
      <div ref={attachHost} data-testid="shadow-host" />
      <output aria-label="Open changes">{events.join(' ')}</output>
    </div>
  );
}

/** A React root of its own inside the shadow root, as a web component has. */
export const WebComponent: Story = {
  render: () => <WebComponentProbe />,
};
