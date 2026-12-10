// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file PROTOTYPE for a pending owner decision: what marks a selected row in
 * List, TreeList and CommandPalette (`design:user-states` DR6–DR9, DEC-3).
 * @input Real Core rows; story-scoped CSS on the `data-selected` state their
 *   theme targets already reflect.
 * @output One grid: each component in each option, at one size.
 * @position Scratch story. It changes no Core code. Remove it once the
 *   decision lands and the chosen option is built.
 */

import type {Meta, StoryObj} from '@storybook/react';
import {
  CommandPaletteItem,
  CommandPaletteList,
} from '@astryxdesign/core/CommandPalette';
import {List, ListItem} from '@astryxdesign/core/List';
import {Text} from '@astryxdesign/core/Text';
import {TreeList} from '@astryxdesign/core/TreeList';
import type {TreeListItemData} from '@astryxdesign/core/TreeList';

const noop = () => {};

type OptionKey = 'today' | 'a' | 'b' | 'c';

const OPTIONS: ReadonlyArray<{key: OptionKey; title: string; note: string}> = [
  {key: 'today', title: 'Today', note: "The theme's selected fill alone."},
  {
    key: 'a',
    title: 'A — 3:1 fill',
    note: 'The selected fill raised to 3:1 against the surface. It is not 3:1 against hover.',
  },
  {
    key: 'b',
    title: 'B — mark (recommended)',
    note: 'An inline-start bar for a current row; a check at the inline end for a chosen value. Both in the label color.',
  },
  {
    key: 'c',
    title: 'C — weight',
    note: 'The selected label in semibold. No contrast threshold measures it.',
  },
];

// The check glyph for option B, drawn in the label color through a mask.
const CHECK_MASK =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M3 8.5l3 3 7-7' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\")";

// Story-scoped only. Each rule reads the `data-selected` state the row's
// theme target already reflects. The fill values in option A are prototype
// values, not tokens.
const PROTOTYPE_CSS = `
/* Hover layers over the row's own fill instead of replacing it. */
.proto-hover {
  background-image: linear-gradient(
    var(--color-overlay-hover),
    var(--color-overlay-hover)
  );
}

.proto-a .astryx-item[data-selected],
.proto-a .astryx-tree-list-item[data-selected],
.proto-a .astryx-command-palette-item[data-selected] {
  background-color: light-dark(#949494, #707070);
}

.proto-b .astryx-item[data-selected],
.proto-b .astryx-tree-list-item[data-selected] {
  position: relative;
}
/* A straight bar on the row's inline-start edge. It takes no layout space,
   sits above the row's own children, lets presses through to the row, and is
   clipped to the row's rounded start corners. */
.proto-b .astryx-item[data-selected]::before,
.proto-b .astryx-tree-list-item[data-selected]::before {
  content: '';
  position: absolute;
  inset-block: 0;
  inset-inline-start: 0;
  inline-size: 3px;
  background-color: currentColor;
  z-index: 1;
  pointer-events: none;
  clip-path: inset(0 round var(--radius-element, 0px) 0 0 var(--radius-element, 0px));
}
.proto-b :dir(rtl) .astryx-item[data-selected]::before,
.proto-b :dir(rtl) .astryx-tree-list-item[data-selected]::before {
  clip-path: inset(0 round 0 var(--radius-element, 0px) var(--radius-element, 0px) 0);
}
.proto-b .astryx-command-palette-item[data-selected]::after {
  content: '';
  flex: none;
  margin-inline-start: auto;
  inline-size: 16px;
  block-size: 16px;
  background-color: currentColor;
  mask: ${CHECK_MASK} center / contain no-repeat;
}

.proto-c .astryx-item[data-selected],
.proto-c .astryx-item[data-selected] *,
.proto-c .astryx-tree-list-item[data-selected],
.proto-c .astryx-tree-list-item[data-selected] *,
.proto-c .astryx-command-palette-item[data-selected],
.proto-c .astryx-command-palette-item[data-selected] * {
  font-weight: var(--font-weight-semibold, 600);
}
`;

const TREE_ITEMS: TreeListItemData[] = [
  {id: 'docs', label: 'Docs (current)', onClick: noop, isSelected: true},
  {
    id: 'guides',
    label: 'Guides (current, hovered)',
    onClick: noop,
    isSelected: true,
    className: 'proto-hover',
  },
  {id: 'api', label: 'API (hovered)', onClick: noop, className: 'proto-hover'},
  {id: 'blog', label: 'Blog', onClick: noop},
];

function ListSample() {
  return (
    <List>
      <ListItem label="Inbox (current)" isSelected onClick={noop} />
      <ListItem
        label="Sent (current, hovered)"
        isSelected
        className="proto-hover"
        onClick={noop}
      />
      <ListItem
        label="Drafts (hovered)"
        className="proto-hover"
        onClick={noop}
      />
      <ListItem label="Archive" onClick={noop} />
    </List>
  );
}

function TreeListSample() {
  return <TreeList header="" aria-label="Pages" items={TREE_ITEMS} />;
}

function CommandPaletteSample({option}: {option: OptionKey}) {
  return (
    <CommandPaletteList label={`Commands, option ${option}`}>
      <CommandPaletteItem value="light" isSelected onSelect={noop}>
        Light (chosen)
      </CommandPaletteItem>
      <CommandPaletteItem value="dark" isHighlighted onSelect={noop}>
        Dark (highlighted)
      </CommandPaletteItem>
      <CommandPaletteItem value="system" onSelect={noop}>
        System
      </CommandPaletteItem>
    </CommandPaletteList>
  );
}

function CombinedCommandPaletteSample({option}: {option: OptionKey}) {
  return (
    <CommandPaletteList
      label={`Commands chosen and highlighted, option ${option}`}>
      <CommandPaletteItem
        value="light"
        isSelected
        isHighlighted
        onSelect={noop}>
        Light (chosen, highlighted)
      </CommandPaletteItem>
      <CommandPaletteItem value="system" onSelect={noop}>
        System
      </CommandPaletteItem>
    </CommandPaletteList>
  );
}

const cell = {inlineSize: '16rem'} as const;

function OptionColumn({option}: {option: (typeof OPTIONS)[number]}) {
  return (
    <div
      className={`proto-${option.key}`}
      style={{...cell, display: 'grid', gap: 16, alignContent: 'start'}}>
      <Text type="label">{option.title}</Text>
      <Text type="supporting" color="secondary">
        {option.note}
      </Text>
      <Text type="supporting">List</Text>
      <ListSample />
      <Text type="supporting">TreeList</Text>
      <TreeListSample />
      <Text type="supporting">CommandPalette</Text>
      <CommandPaletteSample option={option.key} />
      <CombinedCommandPaletteSample option={option.key} />
    </div>
  );
}

const meta: Meta = {
  title: 'Core/Themes/Selected Row Options',
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'PROTOTYPE for a pending owner decision on what marks a selected row. It changes no Core code: each option is story-scoped CSS on the `data-selected` state the row theme targets already reflect. Hover is simulated with a story-only class. Use the color-mode toolbar for light and dark.',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

/** Each component in each option, at one size: current, current and hovered, hovered, and plain rows; a chosen value beside a different highlighted result. */
export const Options: Story = {
  render: () => (
    <>
      <style>{PROTOTYPE_CSS}</style>
      <div style={{display: 'grid', gap: 8, marginBlockEnd: 24}}>
        <Text type="label">Prototype for a pending decision</Text>
        <Text type="supporting" color="secondary">
          Not a component example. Story-scoped CSS only; no Core change.
        </Text>
      </div>
      <div
        style={{
          display: 'flex',
          gap: 32,
          flexWrap: 'wrap',
          alignItems: 'start',
        }}>
        {OPTIONS.map(option => (
          <OptionColumn key={option.key} option={option} />
        ))}
      </div>
    </>
  ),
};

/** Option B in right-to-left text: the bar sits at the inline start and the check at the inline end. */
export const OptionBRightToLeft: Story = {
  render: () => (
    <>
      <style>{PROTOTYPE_CSS}</style>
      <div
        dir="rtl"
        className="proto-b"
        style={{...cell, display: 'grid', gap: 16}}>
        <ListSample />
        <TreeListSample />
        <CommandPaletteSample option="b" />
      </div>
    </>
  ),
};
