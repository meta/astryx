// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file NestedLayerProbes.stories.tsx
 * @input Popover, DropdownMenu, Selector and Button from Core
 * @output Probe stories for a fix-loop browser check; not shipped stories
 * @position Evidence only: a layer opened inside another layer, in Chromium
 *   with and without showPopover({source})
 */

import {useState} from 'react';
import type {Meta, StoryObj} from '@storybook/react';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu, DropdownMenuItem} from '@astryxdesign/core/DropdownMenu';
import {Popover} from '@astryxdesign/core/Popover';
import {Selector} from '@astryxdesign/core/Selector';

const meta: Meta = {title: 'Probes/NestedLayer'};
export default meta;
type Story = StoryObj;

const FRUIT = ['Apple', 'Banana', 'Cherry', 'Grape'];

function SelectorInPopoverProbe() {
  const [isOpen, setIsOpen] = useState(false);
  const [fruit, setFruit] = useState<string | undefined>(undefined);
  return (
    <div style={{padding: 24}}>
      <Popover
        label="Panel"
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        content={
          <div style={{display: 'grid', gap: 12, padding: 16, width: 240}}>
            <Selector
              label="Fruit"
              options={FRUIT}
              value={fruit}
              onChange={v => setFruit(v)}
              presentation="popover"
            />
          </div>
        }>
        <Button label="Open panel" />
      </Popover>
      <p data-probe-outer>
        {isOpen ? 'panel open' : 'panel closed'} · {fruit ?? 'none'}
      </p>
    </div>
  );
}

/** Open the panel, open Fruit, pick Banana: does the panel stay open? */
export const SelectorInPopover: Story = {
  name: 'Probe: a Selector inside a Popover',
  render: () => <SelectorInPopoverProbe />,
};

function SelectorInMenuHeaderProbe() {
  const [fruit, setFruit] = useState<string | undefined>(undefined);
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div style={{padding: 24}}>
      <DropdownMenu
        button={{label: 'Actions'}}
        onOpenChange={setIsOpen}
        header={
          <div style={{padding: 8, width: 220}}>
            <Selector
              label="Fruit"
              options={FRUIT}
              value={fruit}
              onChange={v => setFruit(v)}
              presentation="popover"
            />
          </div>
        }>
        <DropdownMenuItem label="Rename" onClick={() => {}} />
        <DropdownMenuItem label="Delete" onClick={() => {}} />
      </DropdownMenu>
      <p data-probe-outer>
        {isOpen ? 'menu open' : 'menu closed'} · {fruit ?? 'none'}
      </p>
    </div>
  );
}

/** Open Actions, open Fruit in the header, pick Banana: does the menu stay open? */
export const SelectorInMenuHeader: Story = {
  name: 'Probe: a Selector in a DropdownMenu header',
  render: () => <SelectorInMenuHeaderProbe />,
};
