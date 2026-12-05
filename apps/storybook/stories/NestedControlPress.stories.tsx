// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file NestedControlPress.stories.tsx
 * @input ClickableCard, SelectableCard, Item, Link, TreeList, Token, SideNav,
 *   SideNavItem, List, CheckboxInput, Switch and Button from
 *   @astryxdesign/core
 * @output One story with each container that holds a nested control: a
 *   ClickableCard and a SelectableCard with a Button, an Item row and a
 *   TreeList row with an end-content Button, a Token with a remove
 *   button, a SideNavItem row with an `actions` Button, a reorderable List
 *   row with its Reorder handle, a standalone Button, and an Item row that
 *   delegates to a Link; a second story with Item rows that delegate to a
 *   CheckboxInput, a Switch and a Button. A press on the nested control
 *   paints only that control, and the Reorder handle paints nothing; a press
 *   on the container's own surface, or on the control a row delegates to,
 *   paints the container
 * @position Fixture for __tests__/NestedControlPress.a11y.chromium.spec.ts
 */

import {useRef, useState, type ReactNode} from 'react';
import type {Meta, StoryObj} from '@storybook/react';
import {ClickableCard} from '@astryxdesign/core/ClickableCard';
import {SelectableCard} from '@astryxdesign/core/SelectableCard';
import {Item} from '@astryxdesign/core/Item';
import {Link} from '@astryxdesign/core/Link';
import {TreeList} from '@astryxdesign/core/TreeList';
import {Token} from '@astryxdesign/core/Token';
import {createReorderable} from '@astryxdesign/core';
import {List, ListItem} from '@astryxdesign/core/List';
import {SideNav, SideNavItem} from '@astryxdesign/core/SideNav';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Switch} from '@astryxdesign/core/Switch';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/Layout';

const meta: Meta = {
  title: 'Core/Nested Control Press',
  tags: ['no-visual'],
  parameters: {layout: 'padded'},
};
export default meta;

type Story = StoryObj;

function Case({id, children}: {id: string; children: ReactNode}) {
  return (
    <div data-testid={id} style={{width: 320}}>
      {children}
    </div>
  );
}

function NestedButton() {
  return <Button label="Nested" size="sm" onClick={() => {}} />;
}

function DelegatingRow() {
  const ref = useRef<HTMLAnchorElement>(null);
  return (
    <Item
      label={
        <Link ref={ref} href="#change-1">
          Change 1
        </Link>
      }
      description="Updated the press rule"
      interactiveRef={ref}
    />
  );
}

export const Containers: Story = {
  render: () => (
    <VStack gap={4}>
      <Case id="clickable-card">
        <ClickableCard label="Open billing" onClick={() => {}}>
          <VStack gap={2}>
            <Text type="body">Billing summary</Text>
            <NestedButton />
          </VStack>
        </ClickableCard>
      </Case>
      <Case id="selectable-card">
        <SelectableCard label="Plan" isSelected={false} onChange={() => {}}>
          <VStack gap={2}>
            <Text type="body">Team plan</Text>
            <NestedButton />
          </VStack>
        </SelectableCard>
      </Case>
      <Case id="item">
        <Item
          label="Open row"
          onClick={() => {}}
          endContent={<NestedButton />}
        />
      </Case>
      <Case id="tree-list">
        <TreeList
          items={[
            {
              id: 'row',
              label: 'Open tree row',
              onClick: () => {},
              endContent: <NestedButton />,
            },
          ]}
        />
      </Case>
      <Case id="token">
        <Token label="Filter token" onClick={() => {}} onRemove={() => {}} />
      </Case>
      <Case id="list-reorder">
        <List reorderable={createReorderable({onReorder: () => {}})}>
          <ListItem itemKey="row" label="Open list row" onClick={() => {}} />
        </List>
      </Case>
      <Case id="side-nav-item">
        <SideNav>
          <SideNavItem
            label="Open nav row"
            href="#nav-row"
            actions={<NestedButton />}
          />
        </SideNav>
      </Case>
      <Case id="item-delegate">
        <DelegatingRow />
      </Case>
      <Case id="button">
        <Button label="Standalone" onClick={() => {}} />
      </Case>
    </VStack>
  ),
};

function CheckboxDelegatingRow() {
  const ref = useRef<HTMLInputElement>(null);
  const [isChecked, setIsChecked] = useState(false);
  return (
    <Item
      label="Email me updates"
      description="Tap anywhere on the row"
      interactiveRef={ref}
      startContent={
        <CheckboxInput
          ref={ref}
          label="Email me updates"
          isLabelHidden
          value={isChecked}
          onChange={setIsChecked}
        />
      }
    />
  );
}

function SwitchDelegatingRow() {
  const ref = useRef<HTMLInputElement>(null);
  const [isOn, setIsOn] = useState(false);
  return (
    <Item
      label="Wi-Fi"
      description="Tap anywhere on the row"
      interactiveRef={ref}
      endContent={
        <Switch
          ref={ref}
          label="Wi-Fi"
          isLabelHidden
          value={isOn}
          onChange={setIsOn}
        />
      }
    />
  );
}

function ButtonDelegatingRow() {
  const ref = useRef<HTMLButtonElement>(null);
  const [opens, setOpens] = useState(0);
  return (
    <Item
      label={
        <Button
          ref={ref}
          label={opens === 0 ? 'Open' : `Opened ${opens}`}
          onClick={() => setOpens(count => count + 1)}
        />
      }
      interactiveRef={ref}
    />
  );
}

export const DelegatedControls: Story = {
  render: () => (
    <VStack gap={4}>
      <Case id="checkbox-row">
        <CheckboxDelegatingRow />
      </Case>
      <Case id="switch-row">
        <SwitchDelegatingRow />
      </Case>
      <Case id="button-row">
        <ButtonDelegatingRow />
      </Case>
    </VStack>
  ),
};
