// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TabListProbes.stories.tsx
 * @input TabList, Tab and Button from Core
 * @output Probe stories for two decision cards; not shipped stories
 * @position Evidence only: a role switch before a resize, and a non-tab a child adds without a TabList render
 */

import {useState, useSyncExternalStore} from 'react';
import type {Meta, StoryObj} from '@storybook/react';
import {TabList, Tab} from '@astryxdesign/core/TabList';
import {Button} from '@astryxdesign/core/Button';

const meta: Meta = {title: 'Probes/TabList'};
export default meta;
type Story = StoryObj;

const LABELS = Array.from({length: 12}, (_, index) => `Section ${index + 1}`);

function RoleSwitchResizeProbe() {
  const [isTabs, setIsTabs] = useState(false);
  const [width, setWidth] = useState(480);
  const [value, setValue] = useState('Section 11');
  return (
    <div style={{display: 'grid', gap: 12}}>
      <div style={{display: 'flex', gap: 8}}>
        <Button label="Switch pattern" onClick={() => setIsTabs(t => !t)} />
        <Button label="Narrow" onClick={() => setWidth(w => Math.max(200, w - 120))} />
        <span>{isTabs ? 'role="tablist"' : 'navigation'} · {width}px</span>
      </div>
      <div style={{width}}>
        <TabList
          value={value}
          onChange={setValue}
          role={isTabs ? 'tablist' : undefined}
          aria-label="Sections">
          {LABELS.map(label => (
            <Tab
              key={label}
              value={label}
              label={label}
              panelId={isTabs ? `panel-${label}` : undefined}
            />
          ))}
        </TabList>
      </div>
    </div>
  );
}

/** Switch the pattern, then narrow: is "Section 11" still revealed? */
export const RoleSwitchThenResize: Story = {
  name: 'Probe: role switch, then resize',
  render: () => <RoleSwitchResizeProbe />,
};

let isStrangerShown = false;
const listeners = new Set<() => void>();
const strangerStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  read: () => isStrangerShown,
  show() {
    isStrangerShown = true;
    listeners.forEach(listener => listener());
  },
};

function LateStranger() {
  const isShown = useSyncExternalStore(strangerStore.subscribe, strangerStore.read);
  return isShown ? <span>Not a tab</span> : null;
}

function LateStrangerProbe() {
  const [value, setValue] = useState('a');
  return (
    <div style={{display: 'grid', gap: 12}}>
      <Button label="Add a non-tab" onClick={() => strangerStore.show()} />
      <TabList value={value} onChange={setValue} role="tablist" aria-label="Probe">
        <Tab value="a" label="Alpha" panelId="panel-a" />
        <Tab value="b" label="Beta" panelId="panel-b" />
        <LateStranger />
      </TabList>
    </div>
  );
}

/** A child adds a non-tab to the strip without a TabList render. */
export const LateStranger_: Story = {
  name: 'Probe: a child adds a non-tab',
  render: () => <LateStrangerProbe />,
};
