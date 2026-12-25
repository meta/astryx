// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {Meta, StoryObj} from '@storybook/react';
import * as stylex from '@stylexjs/stylex';
import {Badge} from '@astryxdesign/core/Badge';
import {IconButton} from '@astryxdesign/core/IconButton';
import {useMemo, useState} from 'react';
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuDivider,
  DropdownMenuGroup,
  DropdownMenuCheckboxItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSubMenu,
  type DropdownMenuProps,
} from '@astryxdesign/core/DropdownMenu';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Switch} from '@astryxdesign/core/Switch';
import {RadioList, RadioListItem} from '@astryxdesign/core/RadioList';
import {TextInput} from '@astryxdesign/core/TextInput';
import {List, ListItem} from '@astryxdesign/core/List';
import {Slider} from '@astryxdesign/core/Slider';
import {createSwipe} from '@astryxdesign/core/Swipe';
import {spacingVars} from '@astryxdesign/core/theme/tokens.stylex';
import {
  PencilIcon,
  TrashIcon,
  DocumentDuplicateIcon,
  ArrowDownTrayIcon,
  ShareIcon,
  ArchiveBoxIcon,
  FolderPlusIcon,
  DocumentPlusIcon,
  UserIcon,
  EllipsisHorizontalIcon,
  Cog6ToothIcon,
  MagnifyingGlassIcon,
} from '@heroicons/react/24/outline';

const meta: Meta<typeof DropdownMenu> = {
  title: 'Core/DropdownMenu',
  component: DropdownMenu,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
  },
  argTypes: {
    button: {
      description: 'Props for customizing the trigger button',
    },
    items: {
      description: 'Menu items (items, dividers, or sections)',
    },
    presentation: {
      control: 'select',
      options: ['popover', 'bottom-sheet'],
      description: 'Surface used to present data-driven menu actions',
    },
    isMenuOpen: {
      control: 'boolean',
      description: 'Controlled open state',
    },
    menuWidth: {
      control: 'text',
      description:
        'Minimum menu width for lengths, or preferred width for intrinsic keywords; capped to the available viewport space',
    },
    placement: {
      control: 'select',
      options: ['above', 'below', 'start', 'end'],
      description: 'Menu placement relative to trigger',
    },
    alignment: {
      control: 'select',
      options: ['start', 'center', 'end'],
      description: 'Menu alignment along the placement axis',
    },
    'data-testid': {
      control: 'text',
      description: 'Test ID for testing frameworks',
    },
  },
};

export default meta;
type Story = StoryObj<typeof DropdownMenu>;
// Story args the tooltip regression spec drives through the URL.
type StoryArgs = Omit<DropdownMenuProps, 'items' | 'children'>;

const outsideTouchStyles = stylex.create({
  page: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: spacingVars['--spacing-4'],
  },
  // Below where the open menu reaches, so a touch can land beside it.
  controls: {
    display: 'flex',
    flexDirection: 'column',
    gap: spacingVars['--spacing-4'],
    marginTop: 240,
    width: 320,
  },
  scroller: {
    height: 160,
    overflowY: 'auto',
  },
  scrollerRow: {
    paddingBlock: spacingVars['--spacing-2'],
  },
});

const readinessStyles = stylex.create({
  viewportStoryCanvas: {
    boxSizing: 'border-box',
    inlineSize: '100%',
    minBlockSize: '100dvh',
    paddingBlockStart: spacingVars['--spacing-4'],
    paddingBlockEnd: spacingVars['--spacing-4'],
    paddingInlineStart: spacingVars['--spacing-4'],
    paddingInlineEnd: spacingVars['--spacing-4'],
    overflow: 'clip',
  },
  edgeAnchorRow: {
    display: 'flex',
    justifyContent: 'flex-end',
  },
  // A closed `<dialog>` the page displays itself, in the document's flow. It
  // never opens, so it never enters the top layer.
  inFlowDialog: {
    position: 'static',
    display: 'flex',
    alignItems: 'center',
    gap: spacingVars['--spacing-3'],
    margin: 0,
    padding: spacingVars['--spacing-4'],
  },
});

const PROJECT_ACTIONS = [
  {
    label: 'Edit project',
    description: 'Update the project details.',
    icon: PencilIcon,
  },
  {
    label: 'Duplicate project',
    description: 'Create a copy of this project.',
    icon: DocumentDuplicateIcon,
  },
  {
    label: 'Share project',
    description: 'Invite people to collaborate.',
    icon: ShareIcon,
  },
  {
    label: 'Archive project',
    description: 'Move this project out of active work.',
    icon: ArchiveBoxIcon,
  },
] as const;

function CompactDrillInActionSheet(args: StoryArgs) {
  return (
    <DropdownMenu
      button={{label: 'Project actions'}}
      presentation="bottom-sheet"
      {...args}
      items={[
        {label: 'Rename project', icon: PencilIcon},
        {
          label: 'Move to project',
          icon: FolderPlusIcon,
          items: PROJECT_DESTINATIONS.slice(0, 4).map(([label, team]) => ({
            label,
            description: team,
            icon: FolderPlusIcon,
          })),
        },
        {label: 'Archive project', icon: ArchiveBoxIcon},
      ]}
    />
  );
}

const PROJECT_DESTINATIONS = [
  ['Apollo launch', 'Marketing'],
  ['Customer insights', 'Research'],
  ['Design systems', 'Platform'],
  ['Growth experiments', 'Product'],
  ['Incident review', 'Operations'],
  ['Mobile quality', 'Engineering'],
  ['Quarterly planning', 'Strategy'],
  ['Recruiting plan', 'People'],
  ['Security follow-up', 'Trust'],
  ['Website refresh', 'Brand'],
] as const;

// Basic usage
export const Default: Story = {
  render: (args: StoryArgs) => (
    <DropdownMenu
      button={{label: 'Actions'}}
      {...args}
      items={[
        {label: 'Edit', onClick: () => console.log('Edit clicked')},
        {label: 'Duplicate', onClick: () => console.log('Duplicate clicked')},
        {label: 'Delete', onClick: () => console.log('Delete clicked')},
      ]}
    />
  ),
};

// With icons
export const WithIcons: Story = {
  render: (args: StoryArgs) => (
    <DropdownMenu
      button={{label: 'Actions', variant: 'primary'}}
      {...args}
      items={[
        {label: 'Edit', icon: PencilIcon, onClick: () => console.log('Edit')},
        {
          label: 'Duplicate',
          icon: DocumentDuplicateIcon,
          onClick: () => console.log('Duplicate'),
        },
        {
          label: 'Download',
          icon: ArrowDownTrayIcon,
          onClick: () => console.log('Download'),
        },
        {
          label: 'Delete',
          icon: TrashIcon,
          onClick: () => console.log('Delete'),
        },
      ]}
    />
  ),
};

// With sections
export const WithSections: Story = {
  render: (args: StoryArgs) => (
    <DropdownMenu
      button={{label: 'File', variant: 'ghost'}}
      {...args}
      items={[
        {
          type: 'section',
          title: 'Create',
          items: [
            {
              label: 'New File',
              icon: DocumentPlusIcon,
              onClick: () => console.log('New File'),
            },
            {
              label: 'New Folder',
              icon: FolderPlusIcon,
              onClick: () => console.log('New Folder'),
            },
          ],
        },
        {
          type: 'section',
          title: 'Share',
          items: [
            {
              label: 'Share',
              icon: ShareIcon,
              onClick: () => console.log('Share'),
            },
            {
              label: 'Archive',
              icon: ArchiveBoxIcon,
              onClick: () => console.log('Archive'),
            },
          ],
        },
      ]}
    />
  ),
};

// With dividers
export const WithDividers: Story = {
  render: (args: StoryArgs) => (
    <DropdownMenu
      button={{label: 'Actions'}}
      {...args}
      items={[
        {label: 'Edit', onClick: () => console.log('Edit')},
        {label: 'Duplicate', onClick: () => console.log('Duplicate')},
        {type: 'divider'},
        {label: 'Delete', onClick: () => console.log('Delete')},
      ]}
    />
  ),
};

// With disabled items
export const WithDisabledItems: Story = {
  render: (args: StoryArgs) => (
    <DropdownMenu
      button={{label: 'Actions'}}
      {...args}
      items={[
        {label: 'Edit', onClick: () => console.log('Edit')},
        {label: 'Duplicate', onClick: () => console.log('Duplicate')},
        {label: 'Delete (disabled)', isDisabled: true},
      ]}
    />
  ),
};

export const DestructiveItem: Story = {
  name: 'Destructive item',
  render: (args: StoryArgs) => (
    <DropdownMenu
      button={{label: 'Actions'}}
      {...args}
      items={[
        {label: 'Edit', onClick: () => console.log('Edit')},
        {
          label: 'Duplicate',
          icon: 'copy',
          onClick: () => console.log('Duplicate'),
        },
        {type: 'divider'},
        {
          label: 'Delete',
          icon: 'close',
          variant: 'destructive',
          onClick: () => console.log('Delete'),
        },
      ]}
    />
  ),
};

// Controlled mode
export const Controlled: Story = {
  render: (args: StoryArgs) => {
    const [isOpen, setIsOpen] = useState(false);
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
          alignItems: 'center',
        }}>
        <div>Menu is {isOpen ? 'open' : 'closed'}</div>
        <DropdownMenu
          button={{label: 'Controlled Menu'}}
          {...args}
          isMenuOpen={isOpen}
          onOpenChange={setIsOpen}
          items={[
            {label: 'Item 1', onClick: () => console.log('Item 1')},
            {label: 'Item 2', onClick: () => console.log('Item 2')},
            {label: 'Item 3', onClick: () => console.log('Item 3')},
          ]}
        />
      </div>
    );
  },
};

// Mounted already open: the menu is visible on first render, but focus stays
// where it was. Only an open the user initiates moves focus into the first
// item; from the focused trigger, ArrowDown walks into the open menu (#5976).
export const MountedOpen: Story = {
  render: function MountedOpenStory({presentation: _, ...args}: StoryArgs) {
    const [isOpen, setIsOpen] = useState(true);
    return (
      <DropdownMenu
        button={{label: 'Sort'}}
        {...args}
        isMenuOpen={isOpen}
        onOpenChange={setIsOpen}>
        <DropdownMenuItem label="Newest" />
        <DropdownMenuItem label="Oldest" />
      </DropdownMenu>
    );
  },
  parameters: {
    docs: {
      description: {
        story:
          'A controlled menu mounted with `isMenuOpen` true renders open without taking focus; `document.activeElement` stays on the page until the user opens the menu themselves. Tab to the trigger, then ArrowDown enters the already-open menu at the first item.',
      },
    },
  },
};

// A controlled menu whose parent opens it a moment after its trigger asks,
// while the press is still down. A release over a row picks that row, as a
// press on the trigger does when the menu opens at once.
export const OpenedLateDuringPress: Story = {
  render: function OpenedLateDuringPressStory({
    presentation: _,
    ...args
  }: StoryArgs) {
    const [picks, setPicks] = useState<string[]>([]);
    const [isOpen, setIsOpen] = useState(false);
    return (
      <div style={{display: 'flex', gap: 96, alignItems: 'flex-start'}}>
        <DropdownMenu
          button={{label: 'Opens late'}}
          {...args}
          isMenuOpen={isOpen}
          onOpenChange={next => {
            if (next) {
              setTimeout(() => setIsOpen(true), 120);
            } else {
              setIsOpen(false);
            }
          }}>
          {['Inbox', 'Archive'].map(name => (
            <DropdownMenuItem
              key={name}
              label={name}
              onClick={() => setPicks(current => [...current, name])}
            />
          ))}
        </DropdownMenu>
        <output data-testid="picks">{picks.join(',')}</output>
      </div>
    );
  },
  parameters: {
    docs: {
      description: {
        story:
          'Press and hold the trigger, then let go over a row. The parent opens this controlled menu 120 ms after the trigger asks, and the row under the release acts.',
      },
    },
  },
};

// A menu that mounts open under a press made on a stand-in drawn before it,
// as when the menu's code loads during the press. The page already shows
// another menu, as a toolbar does, so Core has seen the press begin.
export const MountedOpenDuringPress: Story = {
  render: function MountedOpenDuringPressStory({
    presentation: _,
    ...args
  }: StoryArgs) {
    const [picks, setPicks] = useState<string[]>([]);
    const [isOpen, setIsOpen] = useState(false);
    const [isLoaded, setIsLoaded] = useState(false);
    return (
      <div style={{display: 'flex', gap: 96, alignItems: 'flex-start'}}>
        <DropdownMenu button={{label: 'Sort'}}>
          <DropdownMenuItem label="Newest" />
          <DropdownMenuItem label="Oldest" />
        </DropdownMenu>
        {isLoaded ? (
          <DropdownMenu
            button={{label: 'Views'}}
            {...args}
            isMenuOpen={isOpen}
            onOpenChange={setIsOpen}>
            {['Inbox', 'Archive'].map(name => (
              <DropdownMenuItem
                key={name}
                label={name}
                onClick={() => setPicks(current => [...current, name])}
              />
            ))}
          </DropdownMenu>
        ) : (
          <button
            type="button"
            onPointerDown={() => {
              setIsOpen(true);
              setTimeout(() => setIsLoaded(true), 120);
            }}>
            Views
          </button>
        )}
        <output data-testid="picks">{picks.join(',')}</output>
      </div>
    );
  },
  parameters: {
    docs: {
      description: {
        story:
          'Press and hold "Views", then let go over a row. It starts as a plain button, and the menu mounts open 120 ms into the press. The row under the release acts. The Sort menu beside it is there because Core reads a press only once a component that reads input is on the page.',
      },
    },
  },
};

// Custom menu width
export const CustomWidth: Story = {
  render: (args: StoryArgs) => (
    <DropdownMenu
      button={{label: 'Wide Menu'}}
      menuWidth={300}
      {...args}
      items={[
        {
          label: 'This is a longer option that needs more space',
          onClick: () => console.log('Option 1'),
        },
        {
          label: 'Another long option with extra text',
          onClick: () => console.log('Option 2'),
        },
        {label: 'Short one', onClick: () => console.log('Option 3')},
      ]}
    />
  ),
};

// Button variants
export const ButtonVariants: Story = {
  render: (args: StoryArgs) => (
    <div style={{display: 'flex', gap: 16, flexWrap: 'wrap'}}>
      <DropdownMenu
        button={{label: 'Secondary', variant: 'secondary'}}
        {...args}
        items={[{label: 'Option 1'}, {label: 'Option 2'}]}
      />
      <DropdownMenu
        button={{label: 'Primary', variant: 'primary'}}
        {...args}
        items={[{label: 'Option 1'}, {label: 'Option 2'}]}
      />
      <DropdownMenu
        button={{label: 'Ghost', variant: 'ghost'}}
        {...args}
        items={[{label: 'Option 1'}, {label: 'Option 2'}]}
      />
      <DropdownMenu
        button={{label: 'Destructive', variant: 'destructive'}}
        {...args}
        items={[{label: 'Option 1'}, {label: 'Option 2'}]}
      />
    </div>
  ),
};

// Button sizes
export const ButtonSizes: Story = {
  render: (args: StoryArgs) => (
    <div style={{display: 'flex', gap: 16, alignItems: 'center'}}>
      <DropdownMenu
        button={{label: 'Small', size: 'sm'}}
        {...args}
        items={[{label: 'Option 1'}, {label: 'Option 2'}]}
      />
      <DropdownMenu
        button={{label: 'Medium', size: 'md'}}
        {...args}
        items={[{label: 'Option 1'}, {label: 'Option 2'}]}
      />
      <DropdownMenu
        button={{label: 'Large', size: 'lg'}}
        {...args}
        items={[{label: 'Option 1'}, {label: 'Option 2'}]}
      />
    </div>
  ),
};

// With onClick callback
export const WithOnClick: Story = {
  render: (args: StoryArgs) => {
    const [clickCount, setClickCount] = useState(0);
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
          alignItems: 'center',
        }}>
        <div>Button clicked {clickCount} times</div>
        <DropdownMenu
          button={{label: 'Click Me'}}
          {...args}
          onClick={() => setClickCount(c => c + 1)}
          items={[
            {label: 'Menu Item', onClick: () => console.log('Item clicked')},
          ]}
        />
      </div>
    );
  },
};

export const StaysOpenOnSelect: Story = {
  render: (args: StoryArgs) => {
    const [copied, setCopied] = useState(false);
    return (
      <DropdownMenu
        button={{label: 'Session'}}
        {...args}
        items={[
          {
            label: copied ? 'Copied' : 'Copy session ID',
            icon: <DocumentDuplicateIcon style={{width: 16, height: 16}} />,
            hasCloseOnSelect: false,
            onClick: () => setCopied(true),
          },
          {label: 'Rename'},
          {label: 'Delete', variant: 'destructive'},
        ]}
        onOpenChange={isOpen => {
          if (!isOpen) {
            setCopied(false);
          }
        }}
      />
    );
  },
};

// Custom item rendering with compound mode
export const CustomItemRender: Story = {
  render: ({presentation: _, ...args}: StoryArgs) => (
    <DropdownMenu button={{label: 'Select User'}} menuWidth={280} {...args}>
      <DropdownMenuItem
        icon={UserIcon}
        label="Alice Johnson"
        description="alice.johnson@example.com"
        onClick={() => console.log('Alice')}
      />
      <DropdownMenuItem
        icon={UserIcon}
        label="Bob Smith"
        description="bob.smith@example.com"
        onClick={() => console.log('Bob')}
      />
      <DropdownMenuItem
        icon={UserIcon}
        label="Carol Williams"
        description="carol.williams@example.com"
        onClick={() => console.log('Carol')}
      />
    </DropdownMenu>
  ),
};

// Icon-only trigger — renders as a square icon button (e.g., "⋯" menu)
export const IconOnly: Story = {
  render: (args: StoryArgs) => (
    <div style={{display: 'flex', gap: 16, alignItems: 'center'}}>
      <DropdownMenu
        button={{
          label: 'More options',
          icon: <EllipsisHorizontalIcon />,
          variant: 'ghost',
          isIconOnly: true,
        }}
        {...args}
        items={[
          {label: 'Edit', icon: PencilIcon, onClick: () => console.log('Edit')},
          {
            label: 'Delete',
            icon: TrashIcon,
            onClick: () => console.log('Delete'),
          },
        ]}
      />
      <DropdownMenu
        button={{
          label: 'Settings',
          icon: <Cog6ToothIcon />,
          variant: 'secondary',
          isIconOnly: true,
        }}
        {...args}
        items={[
          {label: 'Preferences', onClick: () => console.log('Preferences')},
          {label: 'Account', onClick: () => console.log('Account')},
        ]}
      />
    </div>
  ),
};

// Icon + label together — pass children on button to get visible text with icon
export const IconWithLabel: Story = {
  render: (args: StoryArgs) => (
    <DropdownMenu
      button={{
        label: 'Settings',
        icon: <Cog6ToothIcon />,
        variant: 'ghost',
        children: 'Settings',
      }}
      {...args}
      items={[
        {label: 'Preferences', onClick: () => console.log('Preferences')},
        {label: 'Account', onClick: () => console.log('Account')},
      ]}
    />
  ),
};

// No chevron — label-only trigger without dropdown indicator
export const NoChevron: Story = {
  render: (args: StoryArgs) => (
    <DropdownMenu
      button={{label: 'Sort by: Name', variant: 'ghost'}}
      hasChevron={false}
      {...args}
      items={[
        {label: 'Name', onClick: () => console.log('Name')},
        {label: 'Date', onClick: () => console.log('Date')},
        {label: 'Size', onClick: () => console.log('Size')},
      ]}
    />
  ),
};

// Compound-component mode — JSX children with interactive items
export const CompoundBasic: Story = {
  render: ({presentation: _, ...args}: StoryArgs) => (
    <DropdownMenu button={{label: 'Actions'}} {...args}>
      <DropdownMenuItem
        icon={PencilIcon}
        label="Edit"
        onClick={() => console.log('Edit')}
      />
      <DropdownMenuItem
        icon={DocumentDuplicateIcon}
        label="Duplicate"
        onClick={() => console.log('Duplicate')}
      />
      <DropdownMenuDivider />
      <DropdownMenuItem
        icon={TrashIcon}
        label="Delete"
        onClick={() => console.log('Delete')}
      />
    </DropdownMenu>
  ),
};

// Compound mode with disabled items
export const CompoundWithDisabled: Story = {
  render: ({presentation: _, ...args}: StoryArgs) => (
    <DropdownMenu button={{label: 'File Actions'}} {...args}>
      <DropdownMenuItem
        icon={PencilIcon}
        label="Edit"
        onClick={() => console.log('Edit')}
      />
      <DropdownMenuItem
        icon={DocumentDuplicateIcon}
        label="Duplicate"
        onClick={() => console.log('Duplicate')}
      />
      <DropdownMenuDivider />
      <DropdownMenuItem
        icon={TrashIcon}
        label="Delete (no permission)"
        isDisabled
      />
    </DropdownMenu>
  ),
};

// Compound mode with conditional items
export const CompoundConditional: Story = {
  render: ({presentation: _, ...args}: StoryArgs) => {
    const [canDelete, setCanDelete] = useState(false);
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
          alignItems: 'center',
        }}>
        <label style={{display: 'flex', gap: 8, alignItems: 'center'}}>
          <input
            type="checkbox"
            checked={canDelete}
            onChange={e => setCanDelete(e.target.checked)}
          />
          Show delete option
        </label>
        <DropdownMenu button={{label: 'Actions'}} {...args}>
          <DropdownMenuItem
            icon={PencilIcon}
            label="Edit"
            onClick={() => console.log('Edit')}
          />
          <DropdownMenuItem
            icon={ShareIcon}
            label="Share"
            onClick={() => console.log('Share')}
          />
          {canDelete && (
            <>
              <DropdownMenuDivider />
              <DropdownMenuItem
                icon={TrashIcon}
                label="Delete"
                onClick={() => console.log('Delete')}
              />
            </>
          )}
        </DropdownMenu>
      </div>
    );
  },
};

// Compound mode with descriptions
export const CompoundWithDescriptions: Story = {
  render: ({presentation: _, ...args}: StoryArgs) => (
    <DropdownMenu button={{label: 'Select User'}} menuWidth={280} {...args}>
      <DropdownMenuItem
        icon={UserIcon}
        label="Alice Johnson"
        description="alice.johnson@example.com"
        onClick={() => console.log('Alice')}
      />
      <DropdownMenuItem
        icon={UserIcon}
        label="Bob Smith"
        description="bob.smith@example.com"
        onClick={() => console.log('Bob')}
      />
      <DropdownMenuItem
        icon={UserIcon}
        label="Carol Williams"
        description="carol.williams@example.com"
        onClick={() => console.log('Carol')}
      />
    </DropdownMenu>
  ),
};

export const CompoundWithGroups: Story = {
  render: ({presentation: _, ...args}: StoryArgs) => (
    <DropdownMenu button={{label: 'Version'}} {...args}>
      <DropdownMenuGroup title="Version history">
        <DropdownMenuItem
          icon={ArrowDownTrayIcon}
          label="Restore this version"
          onClick={() => console.log('Restore')}
        />
        <DropdownMenuItem
          icon={DocumentDuplicateIcon}
          label="Compare with current"
          onClick={() => console.log('Compare')}
        />
      </DropdownMenuGroup>
      <DropdownMenuDivider />
      <DropdownMenuGroup title="Add to message">
        <DropdownMenuItem
          icon={ShareIcon}
          label="As a link"
          onClick={() => console.log('Link')}
        />
        <DropdownMenuItem
          icon={DocumentPlusIcon}
          label="As a snippet"
          onClick={() => console.log('Snippet')}
        />
      </DropdownMenuGroup>
    </DropdownMenu>
  ),
};

export const PlacementAbove: Story = {
  render: (args: StoryArgs) => (
    <DropdownMenu
      button={{label: 'Bottom toolbar menu'}}
      placement="above"
      {...args}
      items={[
        {label: 'Edit', onClick: () => console.log('Edit')},
        {label: 'Duplicate', onClick: () => console.log('Duplicate')},
        {label: 'Delete', onClick: () => console.log('Delete')},
      ]}
    />
  ),
};

export const AlignmentEnd: Story = {
  render: (args: StoryArgs) => (
    <DropdownMenu
      button={{label: 'Row actions'}}
      alignment="end"
      menuWidth={220}
      {...args}
      items={[
        {label: 'Edit', onClick: () => console.log('Edit')},
        {label: 'Duplicate', onClick: () => console.log('Duplicate')},
        {label: 'Delete', onClick: () => console.log('Delete')},
      ]}
    />
  ),
  parameters: {
    docs: {
      description: {
        story:
          'Use alignment="end" when a menu should extend back over the trigger, such as a row action menu near the inline-end edge.',
      },
    },
  },
};

export const RTL: Story = {
  render: (args: StoryArgs) => (
    <div style={{direction: 'rtl', display: 'flex', gap: '16px'}}>
      <DropdownMenu
        button={{label: 'CSS direction: rtl'}}
        {...args}
        items={[
          {label: 'Edit', onClick: () => console.log('Edit')},
          {label: 'Duplicate', onClick: () => console.log('Duplicate')},
          {label: 'Delete', onClick: () => console.log('Delete')},
        ]}
      />
      <div dir="ltr">
        <div dir="rtl">
          <DropdownMenu
            button={{label: 'dir="rtl" attribute'}}
            {...args}
            items={[
              {label: 'Edit', onClick: () => console.log('Edit')},
              {label: 'Duplicate', onClick: () => console.log('Duplicate')},
              {label: 'Delete', onClick: () => console.log('Delete')},
            ]}
          />
        </div>
      </div>
    </div>
  ),
  parameters: {
    docs: {
      description: {
        story:
          'In RTL contexts (CSS direction property or dir attribute) the menu right-edge-aligns to the trigger and grows toward the left — the logical mirror of the LTR default (#3389). Both direction mechanisms are shown; the popover inherits direction from the trigger subtree and the logical anchor() insets mirror it in pure CSS.',
      },
    },
  },
};

// =============================================================================
// Lab — selectable items (#3829)
// =============================================================================

export const LabCheckboxItems: Story = {
  render: function LabCheckboxItemsStory({
    presentation: _,
    ...args
  }: StoryArgs) {
    const [showArchived, setShowArchived] = useState(false);
    const [showDrafts, setShowDrafts] = useState(true);
    const [syncFolders, setSyncFolders] = useState(true);
    return (
      <DropdownMenu button={{label: 'View'}} {...args}>
        <DropdownMenuCheckboxItem
          label="Show archived"
          value={showArchived}
          onChange={setShowArchived}
        />
        <DropdownMenuCheckboxItem
          label="Show drafts"
          description="Include unpublished items"
          value={showDrafts}
          onChange={setShowDrafts}
        />
        <DropdownMenuCheckboxItem
          label="Sync folders"
          icon={ArchiveBoxIcon}
          endContent={
            <span data-testid="dropdown-menu-checkbox-item-end-content">
              <Badge label="Beta" />
            </span>
          }
          value={syncFolders}
          onChange={setSyncFolders}
        />
        <DropdownMenuCheckboxItem
          label="Managed by your organization"
          value={true}
          isDisabled
        />
      </DropdownMenu>
    );
  },
  tags: ['visual-theme-matrix'],
  play: async ({canvasElement}) => {
    const trigger = canvasElement.querySelector('button');
    if (trigger instanceof HTMLElement) {
      trigger.click();
    }
  },
  parameters: {
    docs: {
      description: {
        story:
          'DropdownMenuCheckboxItem — independent toggles (role="menuitemcheckbox"). The menu stays open on toggle by default so several can be flipped at once.',
      },
    },
  },
};

export const LabRadioGroup: Story = {
  render: function LabRadioGroupStory({presentation: _, ...args}: StoryArgs) {
    const [sort, setSort] = useState('newest');
    return (
      <DropdownMenu button={{label: 'Sort'}} {...args}>
        <DropdownMenuRadioGroup value={sort} onChange={setSort} label="Sort by">
          <DropdownMenuRadioItem value="newest" label="Newest" />
          <DropdownMenuRadioItem value="oldest" label="Oldest" />
          <DropdownMenuRadioItem
            value="az"
            label="Alphabetical"
            description="A → Z"
          />
        </DropdownMenuRadioGroup>
      </DropdownMenu>
    );
  },
  parameters: {
    docs: {
      description: {
        story:
          'DropdownMenuRadioGroup + DropdownMenuRadioItem — single-select group (role="menuitemradio"). Selecting closes the menu by default.',
      },
    },
  },
};

export const LabSelectableSizes: Story = {
  render: function LabSelectableSizesStory({
    presentation: _,
    ...args
  }: StoryArgs) {
    const [sm, setSm] = useState('a');
    const [lg, setLg] = useState('a');
    return (
      <div style={{display: 'flex', gap: 24}}>
        <DropdownMenu button={{label: 'Small menu', size: 'sm'}} {...args}>
          <DropdownMenuRadioGroup value={sm} onChange={setSm} label="Small">
            <DropdownMenuRadioItem value="a" label="Option A" />
            <DropdownMenuRadioItem value="b" label="Option B" />
          </DropdownMenuRadioGroup>
        </DropdownMenu>
        <DropdownMenu button={{label: 'Large menu', size: 'lg'}} {...args}>
          <DropdownMenuRadioGroup value={lg} onChange={setLg} label="Large">
            <DropdownMenuRadioItem value="a" label="Option A" />
            <DropdownMenuRadioItem value="b" label="Option B" />
          </DropdownMenuRadioGroup>
        </DropdownMenu>
      </div>
    );
  },
  parameters: {
    docs: {
      description: {
        story:
          "Checkbox and radio rows share the action rows' per-size padding. The indicator is the small (20px) control in a `sm` menu and the standard (24px) control in `md` and `lg` menus; it fits within the label line, so mixed menus keep one row height. On coarse-pointer (touch) devices the control swaps to the inline-end of the row.",
      },
    },
  },
};

export const MixedRowSizes: Story = {
  render: function MixedRowSizesStory({presentation: _, ...args}: StoryArgs) {
    const [showArchived, setShowArchived] = useState(true);
    const [sort, setSort] = useState('newest');
    return (
      <div style={{display: 'flex', gap: 24}}>
        {(['sm', 'md', 'lg'] as const).map(size => (
          <DropdownMenu
            key={size}
            button={{label: `Menu ${size}`, size}}
            presentation="popover"
            {...args}>
            <DropdownMenuItem label="Rename" onClick={() => {}} />
            <DropdownMenuCheckboxItem
              label="Show archived"
              value={showArchived}
              onChange={setShowArchived}
            />
            <DropdownMenuRadioGroup
              value={sort}
              onChange={setSort}
              label="Sort by">
              <DropdownMenuRadioItem value="newest" label="Newest" />
              <DropdownMenuRadioItem value="oldest" label="Oldest" />
            </DropdownMenuRadioGroup>
            <DropdownMenuSubMenu label="More">
              <DropdownMenuItem label="Duplicate" onClick={() => {}} />
            </DropdownMenuSubMenu>
          </DropdownMenu>
        ))}
      </div>
    );
  },
  parameters: {
    docs: {
      description: {
        story:
          'Mixed action, checkbox, radio, and sub-menu rows across `sm`, `md`, and `lg` menus share one row height at each menu size.',
      },
    },
  },
};

export const MixedLeadingColumns: Story = {
  render: function MixedLeadingColumnsStory({
    presentation: _,
    ...args
  }: StoryArgs) {
    const [showArchived, setShowArchived] = useState(true);
    const [sort, setSort] = useState('number');
    return (
      <div style={{display: 'flex', flexWrap: 'wrap', gap: 24}}>
        <DropdownMenu
          button={{label: 'Mixed md', size: 'md'}}
          presentation="popover"
          {...args}>
          <DropdownMenuItem
            icon={ArrowDownTrayIcon}
            label="Export CSV"
            onClick={() => {}}
          />
          <DropdownMenuItem label="Print" onClick={() => {}} />
          <DropdownMenuCheckboxItem
            label="Show archived"
            value={showArchived}
            onChange={setShowArchived}
          />
          <DropdownMenuRadioGroup
            label="Sort by"
            value={sort}
            onChange={setSort}>
            <DropdownMenuRadioItem value="number" label="Number" />
          </DropdownMenuRadioGroup>
          <DropdownMenuSubMenu icon={FolderPlusIcon} label="More">
            <DropdownMenuItem
              icon={PencilIcon}
              label="Rename"
              onClick={() => {}}
            />
          </DropdownMenuSubMenu>
        </DropdownMenu>

        <DropdownMenu
          button={{label: 'Mixed sm', size: 'sm'}}
          presentation="popover"
          {...args}>
          <DropdownMenuItem
            icon={ArrowDownTrayIcon}
            label="Export CSV"
            onClick={() => {}}
          />
          <DropdownMenuItem label="Print" onClick={() => {}} />
          <DropdownMenuCheckboxItem
            label="Show archived"
            value={showArchived}
            onChange={setShowArchived}
          />
          <DropdownMenuRadioGroup
            label="Sort by"
            value={sort}
            onChange={setSort}>
            <DropdownMenuRadioItem value="number" label="Number" />
          </DropdownMenuRadioGroup>
        </DropdownMenu>

        <DropdownMenu
          button={{label: 'Mixed lg', size: 'lg'}}
          presentation="popover"
          {...args}>
          <DropdownMenuItem
            icon={ArrowDownTrayIcon}
            label="Export CSV"
            onClick={() => {}}
          />
          <DropdownMenuItem label="Print" onClick={() => {}} />
          <DropdownMenuCheckboxItem
            label="Show archived"
            value={showArchived}
            onChange={setShowArchived}
          />
          <DropdownMenuRadioGroup
            label="Sort by"
            value={sort}
            onChange={setSort}>
            <DropdownMenuRadioItem value="number" label="Number" />
          </DropdownMenuRadioGroup>
        </DropdownMenu>

        <DropdownMenu
          button={{label: 'Icons only', size: 'md'}}
          presentation="popover"
          {...args}>
          <DropdownMenuItem
            icon={ArrowDownTrayIcon}
            label="Export CSV"
            onClick={() => {}}
          />
          <DropdownMenuItem label="Print" onClick={() => {}} />
          <DropdownMenuSubMenu icon={FolderPlusIcon} label="Filter">
            <DropdownMenuCheckboxItem
              label="Only open"
              value={showArchived}
              onChange={setShowArchived}
            />
          </DropdownMenuSubMenu>
        </DropdownMenu>

        <div dir="rtl">
          <DropdownMenu
            button={{label: 'Mixed RTL', size: 'md'}}
            presentation="popover"
            {...args}>
            <DropdownMenuItem
              icon={ArrowDownTrayIcon}
              label="Export CSV"
              onClick={() => {}}
            />
            <DropdownMenuItem label="Print" onClick={() => {}} />
            <DropdownMenuCheckboxItem
              label="Show archived"
              value={showArchived}
              onChange={setShowArchived}
            />
            <DropdownMenuRadioGroup
              label="Sort by"
              value={sort}
              onChange={setSort}>
              <DropdownMenuRadioItem value="number" label="Number" />
            </DropdownMenuRadioGroup>
          </DropdownMenu>
        </div>
      </div>
    );
  },
  parameters: {
    docs: {
      description: {
        story:
          "At every menu size, a checkbox or radio row's 20px indicator takes a 16px row icon's space, so its label starts on the same edge as an icon row's, in any menu and its submenus. Plain rows keep row padding. Under a coarse pointer the indicator sits at the row's end.",
      },
    },
  },
};

export const Submenu: Story = {
  render: ({presentation: _, ...args}: StoryArgs) => (
    <DropdownMenu button={{label: 'Actions'}} {...args}>
      <DropdownMenuItem icon={PencilIcon} label="Rename" onClick={() => {}} />
      <DropdownMenuSubMenu icon={FolderPlusIcon} label="Move to">
        <DropdownMenuItem label="Folder A" onClick={() => {}} />
        <DropdownMenuItem label="Folder B" onClick={() => {}} />
        <DropdownMenuItem label="Folder C" onClick={() => {}} />
      </DropdownMenuSubMenu>
      <DropdownMenuItem icon={TrashIcon} label="Delete" onClick={() => {}} />
    </DropdownMenu>
  ),
  parameters: {
    docs: {
      description: {
        story:
          'DropdownMenuSubMenu is a single menu row that reveals a nested flyout of its own children. Hover or Right arrow (Left in RTL) / Enter / Space opens it and moves focus to its first item; Left arrow / Escape closes it and returns focus to the trigger. The flyout opens inline-end by default and auto-flips at the viewport edge.',
      },
    },
  },
};

export const SubmenuRadioGroup: Story = {
  render: function SubmenuRadioGroupStory({
    presentation: _,
    ...args
  }: StoryArgs) {
    const [sort, setSort] = useState('newest');
    return (
      <DropdownMenu button={{label: 'View'}} {...args}>
        <DropdownMenuItem label="Refresh" onClick={() => {}} />
        <DropdownMenuSubMenu label="Sort by">
          <DropdownMenuRadioGroup
            value={sort}
            onChange={setSort}
            label="Sort by">
            <DropdownMenuRadioItem value="newest" label="Newest" />
            <DropdownMenuRadioItem value="oldest" label="Oldest" />
          </DropdownMenuRadioGroup>
        </DropdownMenuSubMenu>
      </DropdownMenu>
    );
  },
  parameters: {
    docs: {
      description: {
        story:
          'A DropdownMenuRadioGroup inside a DropdownMenuSubMenu. Picking a value closes the whole menu.',
      },
    },
  },
};

export const NestedSubmenu: Story = {
  render: ({presentation: _, ...args}: StoryArgs) => (
    <DropdownMenu button={{label: 'Share'}} {...args}>
      <DropdownMenuItem icon={ShareIcon} label="Copy link" onClick={() => {}} />
      <DropdownMenuSubMenu label="Share to">
        <DropdownMenuItem label="Email" onClick={() => {}} />
        <DropdownMenuSubMenu label="Team">
          <DropdownMenuItem label="Design" onClick={() => {}} />
          <DropdownMenuItem label="Engineering" onClick={() => {}} />
        </DropdownMenuSubMenu>
      </DropdownMenuSubMenu>
    </DropdownMenu>
  ),
  parameters: {
    docs: {
      description: {
        story:
          'Submenus nest to arbitrary depth — each level owns its own roving focus and positioning layer.',
      },
    },
  },
};

export const SubmenuAsyncSpinner: Story = {
  render: ({presentation: _, ...args}: StoryArgs) => (
    <DropdownMenu button={{label: 'Actions'}} {...args}>
      <DropdownMenuItem label="Rename" onClick={() => {}} />
      <DropdownMenuSubMenu label="Move to" hasSpinner>
        <DropdownMenuItem label="Loading…" isDisabled onClick={() => {}} />
      </DropdownMenuSubMenu>
    </DropdownMenu>
  ),
  parameters: {
    docs: {
      description: {
        story:
          'A submenu row can show a spinner in place of the caret via `hasSpinner`, e.g. while a lazy submenu\u2019s children load.',
      },
    },
  },
};

export const SubmenuDataDriven: Story = {
  render: (args: StoryArgs) => (
    <DropdownMenu
      button={{label: 'Actions'}}
      {...args}
      items={[
        {label: 'Rename', onClick: () => {}},
        {
          label: 'Move to',
          icon: FolderPlusIcon,
          items: [
            {label: 'Folder A', onClick: () => {}},
            {label: 'Folder B', onClick: () => {}},
          ],
        },
        {type: 'divider'},
        {label: 'Delete', onClick: () => {}},
      ]}
    />
  ),
  parameters: {
    docs: {
      description: {
        story:
          'Data-driven parity: give a menu item a nested `items` array and it becomes a submenu automatically — no separate item type.',
      },
    },
  },
};

// The same menu — dividers and a trailing shortcut hint — expressed in each
// mode. Neither could express both before: data mode had no `endContent`,
// compound mode had no divider component.
export const ModeParity: Story = {
  parameters: {layout: 'padded'},
  render: ({presentation, ...args}: StoryArgs) => (
    <div style={{display: 'flex', gap: 160, justifyContent: 'center'}}>
      <DropdownMenu
        button={{label: 'Data mode'}}
        menuWidth={220}
        {...args}
        presentation={presentation}
        items={[
          {
            label: 'Search',
            icon: MagnifyingGlassIcon,
            endContent: <Badge label="⌘K" />,
          },
          {
            label: 'Duplicate',
            icon: DocumentDuplicateIcon,
            endContent: <Badge label="⌘D" />,
          },
          {type: 'divider'},
          {label: 'Delete', icon: TrashIcon, variant: 'destructive'},
        ]}
      />
      <DropdownMenu button={{label: 'Compound mode'}} menuWidth={220} {...args}>
        <DropdownMenuItem
          icon={MagnifyingGlassIcon}
          label="Search"
          endContent={<Badge label="⌘K" />}
        />
        <DropdownMenuItem
          icon={DocumentDuplicateIcon}
          label="Duplicate"
          endContent={<Badge label="⌘D" />}
        />
        <DropdownMenuDivider />
        <DropdownMenuItem
          icon={TrashIcon}
          label="Delete"
          variant="destructive"
        />
      </DropdownMenu>
    </div>
  ),
};

// =============================================================================
// Responsive and Interaction Readiness Evidence
// =============================================================================

export const ActionSheetPresentation: Story = {
  name: 'Presentation / action sheet',
  parameters: {
    layout: 'fullscreen',
    docs: {
      story: {inline: false, height: '560px'},
      description: {
        story:
          'Forces DropdownMenu’s bottom-sheet presentation for a short, flat set of actions. It uses BottomSheet behavior including dialog focus, a scrim, Escape, and swipe dismissal.',
      },
    },
  },
  globals: {viewport: {value: 'mobile1', isRotated: false}},
  render: (args: StoryArgs) => (
    <div {...stylex.props(readinessStyles.viewportStoryCanvas)}>
      <DropdownMenu
        presentation="bottom-sheet"
        button={{label: 'Project actions'}}
        {...args}
        items={PROJECT_ACTIONS.map(action => ({
          ...action,
          onClick: () => console.log(`${action.label} selected`),
        }))}
      />
    </div>
  ),
  play: async ({canvasElement}) => {
    const trigger = canvasElement.querySelector('button');
    if (trigger instanceof HTMLElement) {
      trigger.click();
    }
  },
};

function SheetEndContentControls(args: StoryArgs) {
  const [isPinned, setIsPinned] = useState(false);
  const [isStarred, setIsStarred] = useState(false);
  return (
    <div {...stylex.props(readinessStyles.viewportStoryCanvas)}>
      <DropdownMenu
        presentation="bottom-sheet"
        button={{label: 'Note settings'}}
        {...args}
        items={[
          {
            label: 'Pin note',
            onClick: () => console.log('Pin note selected'),
            endContent: (
              <Switch
                label="Pinned"
                isLabelHidden
                value={isPinned}
                onChange={setIsPinned}
              />
            ),
          },
          {
            label: 'Star note',
            onClick: () => console.log('Star note selected'),
            endContent: (
              <CheckboxInput
                label="Starred"
                isLabelHidden
                value={isStarred}
                onChange={setIsStarred}
              />
            ),
          },
          {
            label: 'Archive note',
            onClick: () => console.log('Archive note selected'),
            endContent: <input type="checkbox" aria-label="Archived" />,
          },
        ]}
      />
    </div>
  );
}

export const ActionSheetEndContentControls: Story = {
  name: 'Presentation / action sheet, end-content controls',
  parameters: {
    layout: 'fullscreen',
    docs: {
      story: {inline: false, height: '560px'},
      description: {
        story:
          'A press fixture for the sheet’s end-content handling, not a recommended layout. A press on an end-content control toggles it and runs no row. For a toggle in an action sheet, put the control in the menu header or footer; in a popover menu, a DropdownMenuCheckboxItem row also works.',
      },
    },
  },
  globals: {viewport: {value: 'mobile1', isRotated: false}},
  render: (args: StoryArgs) => <SheetEndContentControls {...args} />,
  play: async ({canvasElement}) => {
    const trigger = canvasElement.querySelector('button');
    if (trigger instanceof HTMLElement) {
      trigger.click();
    }
  },
};

export const ActionSheetCustomTrigger: Story = {
  name: 'Presentation / action sheet, custom trigger',
  parameters: {
    layout: 'fullscreen',
    docs: {
      story: {inline: false, height: '560px'},
      description: {
        story:
          'A control the caller renders opens the bottom-sheet presentation. When the sheet closes, focus returns to that control, with a focus ring only after keyboard input.',
      },
    },
  },
  globals: {viewport: {value: 'mobile1', isRotated: false}},
  render: (args: StoryArgs) => (
    <div {...stylex.props(readinessStyles.viewportStoryCanvas)}>
      <DropdownMenu
        presentation="bottom-sheet"
        {...args}
        renderTrigger={props => (
          <IconButton
            icon={<EllipsisHorizontalIcon />}
            label="Project actions"
            variant="ghost"
            {...props}
          />
        )}
        items={PROJECT_ACTIONS.map(action => ({
          ...action,
          onClick: () => console.log(`${action.label} selected`),
        }))}
      />
    </div>
  ),
};

export const SectionedActionSheetPresentation: Story = {
  name: 'Presentation / sectioned action sheet',
  parameters: {
    layout: 'fullscreen',
    docs: {
      story: {inline: false, height: '560px'},
      description: {
        story:
          'Shows titled sections in the bottom-sheet presentation. Section headings and spacious action rows share the same inline content edge.',
      },
    },
  },
  globals: {viewport: {value: 'mobile1', isRotated: false}},
  render: (args: StoryArgs) => (
    <div {...stylex.props(readinessStyles.viewportStoryCanvas)}>
      <DropdownMenu
        presentation="bottom-sheet"
        button={{label: 'File actions'}}
        {...args}
        items={[
          {
            type: 'section',
            title: 'Create',
            items: [{label: 'New file'}, {label: 'New folder'}],
          },
          {
            type: 'section',
            title: 'Manage',
            items: [{label: 'Share file'}, {label: 'Archive file'}],
          },
        ]}
      />
    </div>
  ),
  play: async ({canvasElement}) => {
    const trigger = canvasElement.querySelector('button');
    if (trigger instanceof HTMLElement) {
      trigger.click();
    }
  },
};

export const AdaptiveActionPresentation: Story = {
  name: 'Presentation / adaptive action menu',
  parameters: {
    layout: 'fullscreen',
    docs: {
      story: {inline: false, height: '560px'},
      description: {
        story:
          'Uses DropdownMenu’s adaptive presentation: a BottomSheet on compact coarse-pointer layouts and an anchored popover elsewhere.',
      },
    },
  },
  globals: {viewport: {value: 'mobile1', isRotated: false}},
  render: (args: StoryArgs) => (
    <div {...stylex.props(readinessStyles.viewportStoryCanvas)}>
      <DropdownMenu
        presentation="adaptive"
        button={{label: 'Project actions'}}
        {...args}
        items={PROJECT_ACTIONS.map(action => ({
          ...action,
          onClick: () => console.log(`${action.label} selected`),
        }))}
      />
    </div>
  ),
  play: async ({canvasElement}) => {
    const trigger = canvasElement.querySelector('button');
    if (trigger instanceof HTMLElement) {
      trigger.click();
    }
  },
};

export const CompactDrillInPresentation: Story = {
  name: 'Presentation / compact drill-in hierarchy',
  parameters: {
    layout: 'fullscreen',
    docs: {
      story: {inline: false, height: '560px'},
      description: {
        story:
          'Uses DropdownMenu’s bottom-sheet presentation for a hierarchy that cannot fit as adjacent flyouts. Move to project drills into a second list with a Back action while BottomSheet owns the modal contract.',
      },
    },
  },
  globals: {viewport: {value: 'mobile1', isRotated: false}},
  render: (args: StoryArgs) => (
    <div {...stylex.props(readinessStyles.viewportStoryCanvas)}>
      <CompactDrillInActionSheet {...args} />
    </div>
  ),
  play: async ({canvasElement}) => {
    const trigger = canvasElement.querySelector('button');
    if (trigger instanceof HTMLElement) {
      trigger.click();
      await new Promise<void>(resolve =>
        requestAnimationFrame(() => resolve()),
      );
      const submenuRow = Array.from(canvasElement.querySelectorAll('li')).find(
        item => item.textContent?.includes('Move to project'),
      );
      submenuRow?.querySelector('button')?.click();
    }
  },
};

export const CompactDrillInPresentationRTL: Story = {
  ...CompactDrillInPresentation,
  name: 'Presentation / compact drill-in hierarchy / RTL',
  globals: {
    viewport: {value: 'mobile1', isRotated: false},
    direction: 'rtl',
  },
};

export const ViewportFit: Story = {
  name: 'Readiness / viewport fit',
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        story:
          'Uses the actual Storybook viewport. The menu requests a 640px minimum width near the inline edge and must keep 16px safe-area-aware gutters instead of widening the page.',
      },
    },
  },
  globals: {viewport: {value: 'mobile1', isRotated: false}},
  render: (args: StoryArgs) => (
    <div {...stylex.props(readinessStyles.viewportStoryCanvas)}>
      <div {...stylex.props(readinessStyles.edgeAnchorRow)}>
        <DropdownMenu
          button={{label: 'Project actions'}}
          alignment="end"
          menuWidth={640}
          {...args}
          items={[
            {label: 'Rename project', onClick: () => {}},
            {label: 'Duplicate project', onClick: () => {}},
            {
              label: 'Share with external collaborators and reviewers',
              onClick: () => {},
            },
            {type: 'divider'},
            {label: 'Archive project', onClick: () => {}},
          ]}
        />
      </div>
    </div>
  ),
  play: async ({canvasElement}) => {
    const trigger = canvasElement.querySelector('button');
    if (trigger instanceof HTMLElement) {
      trigger.click();
    }
  },
};

export const TallContentOverflow: Story = {
  name: 'Readiness / tall content overflow',
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        story:
          'Uses the actual Storybook viewport and a realistic project list. The anchored menu stays at or below 300px and scrolls internally, so its actions remain reachable without scrolling the page.',
      },
    },
  },
  globals: {viewport: {value: 'mobile1', isRotated: false}},
  render: ({presentation: _, ...args}: StoryArgs) => (
    <div {...stylex.props(readinessStyles.viewportStoryCanvas)}>
      <DropdownMenu
        button={{label: 'Move to project'}}
        menuWidth={280}
        {...args}>
        {PROJECT_DESTINATIONS.map(([label, team]) => (
          <DropdownMenuItem
            key={label}
            label={label}
            description={team}
            onClick={() => {}}
          />
        ))}
      </DropdownMenu>
    </div>
  ),
  play: async ({canvasElement}) => {
    const trigger = canvasElement.querySelector('button');
    if (trigger instanceof HTMLElement) {
      trigger.click();
    }
  },
};

export const SubmenuViewportFit: Story = {
  name: 'Readiness / submenu edge fit',
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        story:
          'Uses the actual Storybook viewport with concise parent and child menus that can fit side by side. The submenu flips toward the available side, remains separated from its parent, and stays within viewport gutters. Use the compact drill-in example when the hierarchy cannot fit this contract.',
      },
    },
  },
  globals: {viewport: {value: 'mobile1', isRotated: false}},
  render: ({presentation: _, ...args}: StoryArgs) => (
    <div {...stylex.props(readinessStyles.viewportStoryCanvas)}>
      <div {...stylex.props(readinessStyles.edgeAnchorRow)}>
        <DropdownMenu
          button={{label: 'Project actions'}}
          alignment="end"
          menuWidth={140}
          {...args}>
          <DropdownMenuItem label="Rename" onClick={() => {}} />
          <DropdownMenuSubMenu label="Move to" menuWidth={140}>
            <DropdownMenuItem label="Research" onClick={() => {}} />
            <DropdownMenuItem label="Platform" onClick={() => {}} />
            <DropdownMenuItem label="Engineering" onClick={() => {}} />
          </DropdownMenuSubMenu>
          <DropdownMenuItem label="Archive" onClick={() => {}} />
        </DropdownMenu>
      </div>
    </div>
  ),
  play: async ({canvasElement}) => {
    const trigger = canvasElement.querySelector('button');
    if (!(trigger instanceof HTMLElement)) {
      return;
    }
    trigger.click();
    await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
    const submenuTrigger = canvasElement.querySelector(
      '[role="menuitem"][aria-haspopup="menu"]',
    );
    if (submenuTrigger instanceof HTMLElement) {
      submenuTrigger.click();
      await new Promise<void>(resolve =>
        requestAnimationFrame(() => resolve()),
      );

      const openMenus = Array.from(
        canvasElement.querySelectorAll<HTMLElement>('[role="menu"]'),
      ).filter(menu => menu.getClientRects().length > 0);
      const [parentMenu, submenu] = openMenus;
      if (parentMenu && submenu) {
        const parentRect = parentMenu.getBoundingClientRect();
        const submenuRect = submenu.getBoundingClientRect();
        const isSeparated =
          submenuRect.right <= parentRect.left ||
          submenuRect.left >= parentRect.right;
        if (!isSeparated) {
          throw new Error('Submenu must not overlap its parent menu');
        }
      }
    }
  },
};

export const CustomTrigger: Story = {
  name: 'Custom trigger (any control)',
  render: ({presentation: _, ...args}: StoryArgs) => (
    <DropdownMenu
      {...args}
      renderTrigger={props => (
        <IconButton
          icon={<EllipsisHorizontalIcon />}
          label="More actions"
          variant="ghost"
          {...props}
        />
      )}>
      <DropdownMenuItem icon={PencilIcon} label="Rename" onClick={() => {}} />
      <DropdownMenuItem
        icon={DocumentDuplicateIcon}
        label="Duplicate"
        onClick={() => {}}
      />
      <DropdownMenuItem
        icon={TrashIcon}
        label="Delete"
        variant="destructive"
        onClick={() => {}}
      />
    </DropdownMenu>
  ),
  parameters: {
    docs: {
      description: {
        story:
          'Any control can open a menu: `trigger` renders it and receives the props to spread — the press model (a mouse opens on press-down, a held finger opens with the finger down), the keyboard opens, the toggle click, and the ARIA wiring. The menu is named by that control through `aria-labelledby`.',
      },
    },
  },
};

export const LinkRows: Story = {
  name: 'Rows that navigate (href)',
  render: ({presentation: _, ...args}: StoryArgs) => (
    <DropdownMenu button={{label: 'Places'}} {...args}>
      <DropdownMenuItem icon={UserIcon} label="Profile" href="/profile" />
      <DropdownMenuItem
        icon={Cog6ToothIcon}
        label="Settings"
        href="/settings"
        onClick={() => console.log('leaving for settings')}
      />
      <DropdownMenuItem
        icon={ShareIcon}
        label="Help center"
        description="Opens in a new tab"
        href="https://example.com/help"
        target="_blank"
      />
      <DropdownMenuDivider />
      <DropdownMenuItem
        icon={TrashIcon}
        label="Delete"
        variant="destructive"
        onClick={() => {}}
      />
    </DropdownMenu>
  ),
  parameters: {
    docs: {
      description: {
        story:
          'A row whose act is navigation takes an `href` and renders as a real anchor with role="menuitem", routed through LinkProvider. A ⌘-click, Ctrl-click or middle click keeps the browser\'s meaning (a new tab) and skips `onClick`; a plain click runs `onClick`, closes the menu and navigates. Enter and Space synthesize a click that keeps the key\'s modifiers.',
      },
    },
  },
};

export const SubmenuDrillIn: Story = {
  name: 'Submenu / drill-in on a phone',
  parameters: {
    viewport: {defaultViewport: 'mobile1'},
    docs: {
      description: {
        story:
          'On a phone (a coarse pointer, decided when the menu opened) a sub-menu row drills in: its rows replace the menu\'s rows in the same box, led by a "Back to <parent>" row; Back, Escape or the close arrow (ArrowLeft; ArrowRight in RTL) return to the row. `presentation="drill-in"` forces it, `"flyout"` keeps the flyout; the default `"adaptive"` follows the pointer.',
      },
    },
  },
  render: ({presentation: _, ...args}: StoryArgs) => (
    <DropdownMenu button={{label: 'Actions'}} {...args}>
      <DropdownMenuItem icon={PencilIcon} label="Rename" onClick={() => {}} />
      <DropdownMenuSubMenu
        icon={FolderPlusIcon}
        label="Move to"
        presentation="drill-in">
        <DropdownMenuItem label="Folder A" onClick={() => {}} />
        <DropdownMenuItem label="Folder B" onClick={() => {}} />
        <DropdownMenuSubMenu icon={ArchiveBoxIcon} label="Archive">
          <DropdownMenuItem label="2025" onClick={() => {}} />
          <DropdownMenuItem label="2024" onClick={() => {}} />
        </DropdownMenuSubMenu>
      </DropdownMenuSubMenu>
      <DropdownMenuItem icon={TrashIcon} label="Delete" onClick={() => {}} />
    </DropdownMenu>
  ),
};

export const SubmenuAdaptiveFixture: Story = {
  name: 'Submenu / adaptive fixture',
  parameters: {docs: {disable: true}},
  render: ({presentation: _, ...args}: StoryArgs) => (
    <div data-testid="drill-in-fixture" style={{padding: 16}}>
      <DropdownMenu button={{label: 'Actions'}} {...args}>
        <DropdownMenuItem icon={PencilIcon} label="Rename" onClick={() => {}} />
        <DropdownMenuSubMenu icon={FolderPlusIcon} label="Move to">
          <DropdownMenuItem label="Folder A" onClick={() => {}} />
          <DropdownMenuItem label="Folder B" onClick={() => {}} />
          <DropdownMenuSubMenu icon={ArchiveBoxIcon} label="Archive">
            <DropdownMenuItem label="2025" onClick={() => {}} />
          </DropdownMenuSubMenu>
        </DropdownMenuSubMenu>
        <DropdownMenuItem icon={TrashIcon} label="Delete" onClick={() => {}} />
      </DropdownMenu>
    </div>
  ),
};

const LABELS = ['Bug', 'Feature', 'Documentation', 'Design', 'Performance'];

/**
 * A filter field above the rows and a "Create" button below them. Both sit in
 * the popover beside the menu, never inside it: the menu holds only its rows,
 * so it stays a valid menu to a screen reader, and the field and button keep
 * their own keys and presses. The popover is a modal dialog around the menu:
 * Tab walks field, menu, button and wraps at either end; Escape closes.
 */
export const HeaderAndFooter: Story = {
  render: ({presentation: _, ...args}: StoryArgs) => {
    const [query, setQuery] = useState('');
    const [created, setCreated] = useState(0);
    const visible = LABELS.filter(label =>
      label.toLowerCase().includes(query.trim().toLowerCase()),
    );
    return (
      <>
        <DropdownMenu
          button={{label: 'Labels'}}
          {...args}
          header={
            <TextInput
              label="Filter labels"
              isLabelHidden
              placeholder="Filter labels"
              value={query}
              onChange={setQuery}
            />
          }
          footer={
            <Button
              label="Create label"
              variant="ghost"
              onClick={() => setCreated(count => count + 1)}
            />
          }>
          {visible.map(label => (
            <DropdownMenuItem key={label} label={label} onClick={() => {}} />
          ))}
          <DropdownMenuSubMenu label="Move to">
            <DropdownMenuItem label="Archive" onClick={() => {}} />
            <DropdownMenuItem label="Backlog" onClick={() => {}} />
          </DropdownMenuSubMenu>
        </DropdownMenu>
        <output data-testid="created">{created}</output>
      </>
    );
  },
};

/**
 * A sub-menu with its own filter field and "Create" button: the Labels level
 * of a session menu. Its surface (the flyout, or the drilled-in view on a
 * phone) is a modal dialog named by its row, beside the menu rather than
 * inside it: Tab walks field, rows, button and wraps; Escape returns to the
 * row. The picks are checkbox rows, so the sub-menu stays open while several
 * are chosen.
 */
export const SubMenuHeaderAndFooter: Story = {
  name: 'Submenu / header and footer',
  render: ({presentation: _, ...args}: StoryArgs) => {
    const [query, setQuery] = useState('');
    const [picked, setPicked] = useState<ReadonlyArray<string>>(['Bug']);
    const [created, setCreated] = useState(0);
    const visible = LABELS.filter(label =>
      label.toLowerCase().includes(query.trim().toLowerCase()),
    );
    return (
      <div data-testid="submenu-regions-fixture" style={{padding: 16}}>
        <DropdownMenu button={{label: 'Session'}} {...args}>
          <DropdownMenuItem
            icon={PencilIcon}
            label="Rename"
            onClick={() => {}}
          />
          <DropdownMenuSubMenu
            label="Labels"
            header={
              <TextInput
                label="Filter labels"
                isLabelHidden
                placeholder="Filter labels"
                value={query}
                onChange={setQuery}
              />
            }
            footer={
              <Button
                label="Create label"
                variant="ghost"
                onClick={() => setCreated(count => count + 1)}
              />
            }>
            {visible.map(label => (
              <DropdownMenuCheckboxItem
                key={label}
                label={label}
                value={picked.includes(label)}
                onChange={isChecked =>
                  setPicked(current =>
                    isChecked
                      ? [...current, label]
                      : current.filter(item => item !== label),
                  )
                }
              />
            ))}
          </DropdownMenuSubMenu>
          <DropdownMenuItem
            icon={TrashIcon}
            label="Delete"
            onClick={() => {}}
          />
        </DropdownMenu>
        <output data-testid="picked">{picked.join(', ')}</output>
        <output data-testid="created">{created}</output>
      </div>
    );
  },
};

/**
 * A sub-menu whose header holds a choice rather than a field: whether the
 * picked labels must all match. The radio group keeps its own arrow keys, and
 * a flyout the pointer has left stays open while focus is inside it, so the
 * choice can still be changed from the keyboard.
 */
export const SubMenuHeaderChoice: Story = {
  name: 'Submenu / header with a choice',
  render: ({presentation: _, ...args}: StoryArgs) => {
    const [match, setMatch] = useState('any');
    const [picked, setPicked] = useState<ReadonlyArray<string>>(['Bug']);
    return (
      <div data-testid="submenu-choice-fixture" style={{padding: 16}}>
        <DropdownMenu button={{label: 'Filters'}} {...args}>
          <DropdownMenuItem label="Reset" onClick={() => {}} />
          <DropdownMenuSubMenu
            label="Labels"
            header={
              <RadioList label="Match" value={match} onChange={setMatch}>
                <RadioListItem label="Any label" value="any" />
                <RadioListItem label="All labels" value="all" />
              </RadioList>
            }>
            {LABELS.map(label => (
              <DropdownMenuCheckboxItem
                key={label}
                label={label}
                value={picked.includes(label)}
                onChange={isChecked =>
                  setPicked(current =>
                    isChecked
                      ? [...current, label]
                      : current.filter(item => item !== label),
                  )
                }
              />
            ))}
          </DropdownMenuSubMenu>
        </DropdownMenu>
        <output data-testid="match">{match}</output>
      </div>
    );
  },
};

/**
 * A menu in a native `<dialog>` that the page displays closed, as a card. The
 * layer opens one commit after the press, still within it. The menu then
 * takes focus, and `onClick` fires once.
 */
export const InClosedInFlowDialog: Story = {
  render: ({presentation: _, ...args}: StoryArgs) => {
    const [clicks, setClicks] = useState(0);
    return (
      <dialog {...stylex.props(readinessStyles.inFlowDialog)}>
        <DropdownMenu
          button={{label: 'Actions'}}
          {...args}
          onClick={() => setClicks(count => count + 1)}>
          <DropdownMenuItem label="Rename" onClick={() => {}} />
          <DropdownMenuItem label="Duplicate" onClick={() => {}} />
          <DropdownMenuItem label="Delete" onClick={() => {}} />
        </DropdownMenu>
        <output data-testid="clicks">{clicks}</output>
      </dialog>
    );
  },
};

/**
 * A menu above controls that act on a touch: a Switch, a Slider, a list that
 * scrolls and a row with a swipe action. Each control shows what reached it.
 * A touch outside the open menu reaches none of them, and a pan outside it
 * still scrolls the list.
 */
export const OutsideTapReachesNothing: Story = {
  render: ({presentation: _, ...args}: StoryArgs) => {
    const [isOn, setIsOn] = useState(false);
    const [switchActs, setSwitchActs] = useState(0);
    const [level, setLevel] = useState(50);
    const [sliderActs, setSliderActs] = useState(0);
    const [scrollOffset, setScrollOffset] = useState(0);
    const [swipes, setSwipes] = useState(0);
    const swipe = useMemo(
      () =>
        createSwipe({
          trailing: [
            {
              id: 'archive',
              label: 'Archive',
              onActivate: () => setSwipes(count => count + 1),
            },
          ],
          swipeBehavior: 'commit',
        }),
      [],
    );
    return (
      <div {...stylex.props(outsideTouchStyles.page)}>
        <DropdownMenu button={{label: 'Actions'}} {...args}>
          <DropdownMenuItem label="Rename" onClick={() => {}} />
          <DropdownMenuItem label="Duplicate" onClick={() => {}} />
          <DropdownMenuItem label="Delete" onClick={() => {}} />
        </DropdownMenu>
        <div {...stylex.props(outsideTouchStyles.controls)}>
          <Switch
            label="Notifications"
            value={isOn}
            onChange={checked => {
              setIsOn(checked);
              setSwitchActs(count => count + 1);
            }}
          />
          <output data-testid="switch-acts">Switch acts: {switchActs}</output>
          <Slider
            label="Volume"
            value={level}
            onChange={(value: number) => {
              setLevel(value);
              setSliderActs(count => count + 1);
            }}
          />
          <output data-testid="slider-acts">Slider acts: {sliderActs}</output>
          <div
            {...stylex.props(outsideTouchStyles.scroller)}
            role="region"
            aria-label="Scrolling list"
            tabIndex={0}
            onScroll={event =>
              setScrollOffset(Math.round(event.currentTarget.scrollTop))
            }>
            {Array.from({length: 30}, (_, index) => (
              <div
                key={index}
                {...stylex.props(outsideTouchStyles.scrollerRow)}>
                Row {index + 1}
              </div>
            ))}
          </div>
          <output data-testid="scroll-offset">
            Scroll offset: {scrollOffset}px
          </output>
          <List>
            <ListItem
              itemKey="swipe-row"
              label="Swipe this row"
              swipe={swipe}
              onClick={() => {}}
            />
          </List>
          <output data-testid="swipes">Swipes: {swipes}</output>
        </div>
      </div>
    );
  },
};
