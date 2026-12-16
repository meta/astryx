// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file NestedControlPress.stories.tsx
 * @input ClickableCard, SelectableCard, Item, Link, TreeList, Token, SideNav,
 *   SideNavItem, List, Button and useLongPress from @astryxdesign/core
 * @output One story with each container that holds a nested control: a
 *   ClickableCard and a SelectableCard with a Button, an Item row and a
 *   TreeList row with an end-content Button, a Token with a remove
 *   button, a SideNavItem row with an `actions` Button, a reorderable List
 *   row with its Reorder handle, a standalone Button, and an Item row that
 *   delegates to a Link. A press on the nested control paints only that
 *   control, and the Reorder handle paints nothing; a press on the
 *   container's own surface, or on the control a row delegates to, paints the
 *   container. A second story holds an Item row per nested control kind (a
 *   disclosure summary, a menu checkbox, a menu radio, an editable text box)
 *   with a count of the row's own runs. A third holds an Item row with an
 *   end-content Button that has an icon, with counts of the Button's runs
 *   and the row's. A fourth holds that Button inside an element with its own
 *   `useLongPress`, with counts of the Button's runs and the long presses
 * @position Fixture for __tests__/NestedControlPress.a11y.chromium.spec.ts,
 *   __tests__/NestedControlKinds.a11y.chromium.spec.ts and
 *   __tests__/NestedButtonHold.a11y.chromium.spec.ts
 */

import {useRef, useState, type ReactNode} from 'react';
import type {Meta, StoryObj} from '@storybook/react';
import {ClickableCard} from '@astryxdesign/core/ClickableCard';
import {SelectableCard} from '@astryxdesign/core/SelectableCard';
import {Item} from '@astryxdesign/core/Item';
import {Link} from '@astryxdesign/core/Link';
import {TreeList} from '@astryxdesign/core/TreeList';
import {Token} from '@astryxdesign/core/Token';
import {createReorderable, useLongPress} from '@astryxdesign/core';
import {List, ListItem} from '@astryxdesign/core/List';
import {SideNav, SideNavItem} from '@astryxdesign/core/SideNav';
import {Button} from '@astryxdesign/core/Button';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/Layout';
import {ArchiveBoxIcon} from '@heroicons/react/24/outline';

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

function KindRow({id, control}: {id: string; control: ReactNode}) {
  const [runs, setRuns] = useState(0);
  return (
    <Case id={id}>
      <Item
        label="Open row"
        onClick={() => setRuns(count => count + 1)}
        endContent={control}
      />
      <Text type="body" data-testid={`${id}-runs`}>
        {`Row ran ${runs}`}
      </Text>
    </Case>
  );
}

export const ControlKinds: Story = {
  render: () => (
    <VStack gap={4}>
      <KindRow
        id="summary"
        control={
          <details>
            <summary>Nested</summary>
            Details
          </details>
        }
      />
      <KindRow
        id="menuitemcheckbox"
        control={
          // A menu is the item's required parent, and it is not itself a
          // nested-control kind.
          <span role="menu" aria-label="Nested options">
            <span role="menuitemcheckbox" aria-checked="false" tabIndex={0}>
              Nested
            </span>
          </span>
        }
      />
      <KindRow
        id="menuitemradio"
        control={
          <span role="menu" aria-label="Nested choices">
            <span role="menuitemradio" aria-checked="false" tabIndex={0}>
              Nested
            </span>
          </span>
        }
      />
      <KindRow
        id="contenteditable"
        control={
          <div
            role="textbox"
            aria-label="Nested text"
            contentEditable
            suppressContentEditableWarning>
            Nested
          </div>
        }
      />
    </VStack>
  ),
};

function HoldRow() {
  const [buttonRuns, setButtonRuns] = useState(0);
  const [rowRuns, setRowRuns] = useState(0);
  return (
    <Case id="hold-row">
      <Item
        label="Open row"
        description="A finger held on the Button's icon or padding"
        onClick={() => setRowRuns(count => count + 1)}
        endContent={
          <Button
            label="Archive"
            icon={<ArchiveBoxIcon style={{width: 16, height: 16}} />}
            onClick={() => setButtonRuns(count => count + 1)}
          />
        }
      />
      <Text type="body" data-testid="hold-row-button-runs">
        {`Button ran ${buttonRuns}`}
      </Text>
      <Text type="body" data-testid="hold-row-row-runs">
        {`Row ran ${rowRuns}`}
      </Text>
    </Case>
  );
}

export const ButtonHoldInRow: Story = {
  render: () => <HoldRow />,
};

function HoldInLongPressRow() {
  const [buttonRuns, setButtonRuns] = useState(0);
  const [longPresses, setLongPresses] = useState(0);
  const {onTouchStart, onTouchMove, onTouchEnd, onTouchCancel} = useLongPress({
    onLongPress: () => setLongPresses(count => count + 1),
  });
  return (
    <Case id="long-press-row">
      <div
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchCancel}>
        <Button
          label="Archive"
          icon={<ArchiveBoxIcon style={{width: 16, height: 16}} />}
          onClick={() => setButtonRuns(count => count + 1)}
        />
      </div>
      <Text type="body" data-testid="long-press-row-button-runs">
        {`Button ran ${buttonRuns}`}
      </Text>
      <Text type="body" data-testid="long-press-row-long-presses">
        {`Long press ran ${longPresses}`}
      </Text>
    </Case>
  );
}

/** A Button inside an element with its own long press: a hold runs only the long press. */
export const ButtonHoldInLongPressRow: Story = {
  render: () => <HoldInLongPressRow />,
};
