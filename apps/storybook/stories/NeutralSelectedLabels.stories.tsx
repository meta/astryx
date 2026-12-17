// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file NeutralSelectedLabels.stories.tsx
 * @input Matching selected, unselected, and checkable Core rows
 * @output The theme's selection cues without any caller-authored text styles
 * @position Browser fixture for Neutral's selected row treatment
 */

import type {Meta, StoryObj} from '@storybook/react';
import {useState} from 'react';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {CheckboxList, CheckboxListItem} from '@astryxdesign/core/CheckboxList';
import {
  CommandPaletteItem,
  CommandPaletteList,
} from '@astryxdesign/core/CommandPalette';
import {Item} from '@astryxdesign/core/Item';
import {List, ListItem} from '@astryxdesign/core/List';
import {RadioList, RadioListItem} from '@astryxdesign/core/RadioList';
import {TreeList} from '@astryxdesign/core/TreeList';

const meta: Meta = {
  title: 'Core/NeutralSelectedLabels',
  tags: ['!autodocs'],
};
export default meta;

const rows = [
  {id: 'overview', label: 'Overview', isSelected: false},
  {id: 'activity', label: 'Activity', isSelected: true},
];

function ChoiceRows() {
  const [checked, setChecked] = useState<string[]>([]);
  const [standaloneChecked, setStandaloneChecked] = useState(false);
  const [radio, setRadio] = useState('overview');

  return (
    <>
      <div data-testid="checkbox-list-pair">
        <CheckboxList
          label="Checkbox choices"
          value={checked}
          onChange={setChecked}>
          {rows.map(({id, label}) => (
            <CheckboxListItem key={id} label={label} value={id} />
          ))}
        </CheckboxList>
      </div>
      <div data-testid="standalone-checkbox-pair">
        <List>
          <CheckboxListItem
            label="Activity"
            isChecked={standaloneChecked}
            onCheck={setStandaloneChecked}
          />
        </List>
      </div>
      <div data-testid="radio-list-pair">
        <RadioList label="Radio choices" value={radio} onChange={setRadio}>
          {rows.map(({id, label}) => (
            <RadioListItem key={id} label={label} value={id} />
          ))}
        </RadioList>
      </div>
    </>
  );
}

export const Rows: StoryObj = {
  render: () => (
    <div
      data-testid="selected-label-surface"
      style={{
        display: 'grid',
        gap: 16,
        width: 280,
        padding: 16,
        backgroundColor: 'var(--color-background-surface)',
      }}>
      <div data-testid="item-pair">
        {rows.map(({id, label, isSelected}) => (
          <Item key={id} label={label} isSelected={isSelected} />
        ))}
      </div>
      <div data-testid="list-pair">
        <List>
          {rows.map(({id, label, isSelected}) => (
            <ListItem
              key={id}
              label={label}
              isSelected={isSelected}
              startContent={
                <CheckboxInput
                  label={`Pin ${label}`}
                  value={false}
                  isLabelHidden
                />
              }
            />
          ))}
        </List>
      </div>
      <div data-testid="tree-list-pair">
        <TreeList items={rows} />
      </div>
      <div data-testid="command-palette-pair">
        <CommandPaletteList label="Destinations">
          {rows.map(({id, label, isSelected}) => (
            <CommandPaletteItem key={id} value={id} isSelected={isSelected}>
              {label}
            </CommandPaletteItem>
          ))}
        </CommandPaletteList>
      </div>
      <ChoiceRows />
    </div>
  ),
};
