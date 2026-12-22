// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Avatar} from '../Avatar/Avatar';
import {View} from 'react-native';
import {Button} from '../Button/Button';
import {defineExamples} from '../examples/defineExamples';
import type {ExampleState} from '../examples/types';
import {seed} from '../examples/seed';
import {withoutProps} from '../examples/stories';
import {Kbd} from '../Kbd/Kbd';
import {Text} from '../Text/Text';
import {DropdownMenu, type DropdownMenuProps} from './DropdownMenu';
import {
  DROPDOWN_MENU_CONTRACT,
  type DropdownMenuOption,
} from './DropdownMenu.contract';
import {useDropdownMenuStyles} from './DropdownMenu.styles';
import {DropdownMenuCheckboxItem} from './DropdownMenuCheckboxItem';
import {DropdownMenuDivider} from './DropdownMenuDivider';
import {DropdownMenuGroup} from './DropdownMenuGroup';
import {DropdownMenuItem} from './DropdownMenuItem';
import {DropdownMenuRadioGroup} from './DropdownMenuRadioGroup';
import {DropdownMenuRadioItem} from './DropdownMenuRadioItem';
import {DropdownMenuSubMenu} from './DropdownMenuSubMenu';

function Row({children}: {children: React.ReactNode}): React.JSX.Element {
  const s = useDropdownMenuStyles();
  return <View style={s.sample.row}>{children}</View>;
}

/** Controlled: the trigger, a row, a tap outside, Android back or the escape gesture report through onOpenChange. */
function controlled(extra: Partial<DropdownMenuProps> = {}) {
  return (
    props: Partial<DropdownMenuProps>,
    state: ExampleState<DropdownMenuProps>,
  ) => {
    const [isMenuOpen, setOpen] = state.useValue('isMenuOpen', false);
    return (
      <Row>
        <DropdownMenu
          items={[]}
          {...extra}
          {...props}
          isMenuOpen={isMenuOpen ?? false}
          onOpenChange={setOpen}
        />
      </Row>
    );
  };
}

/**
 * The core doc's seeded actions, with "Archive project" on the library's `archive` icon (M3: core has no archive glyph
 * and seeds `stop`, an outlined square that reads as a placeholder; the native menu draws SF Symbol archivebox).
 */
// Core's demo props seed presentation 'popover' (the web default), which here always draws; the
// examples keep the library's default, 'auto', so the doc site shows the system menu where a host is.
const SEEDED = withoutProps(
  seed<DropdownMenuProps>('DropdownMenu', DROPDOWN_MENU_CONTRACT),
  'presentation',
);
const SEEDED_WITH_ARCHIVE: Partial<DropdownMenuProps> = {
  ...SEEDED,
  ...(SEEDED.items
    ? {
        items: SEEDED.items.map(item =>
          'label' in item && item.label === 'Archive project' && 'icon' in item
            ? {...item, icon: 'archive' as const}
            : item,
        ),
      }
    : null),
};

const PROJECT_ITEMS: readonly DropdownMenuOption[] = [
  {
    type: 'section',
    title: 'Project',
    items: [
      {label: 'Rename', icon: 'wrench', endContent: <Kbd keys="mod+r" />},
      {
        label: 'Duplicate',
        icon: 'copy',
        description: 'Copies settings, not members',
      },
    ],
  },
  {type: 'divider'},
  {
    label: 'Move to',
    items: [{label: 'Design'}, {label: 'Engineering'}, {label: 'Archive'}],
  },
  {label: 'Open docs', icon: 'externalLink', href: 'https://example.com/docs'},
  {label: 'Locked action', isDisabled: true},
  {type: 'divider'},
  {label: 'Delete project', icon: 'stop', variant: 'destructive'},
];

function CompoundMenu(
  props: Partial<DropdownMenuProps> & {state: ExampleState<DropdownMenuProps>},
): React.JSX.Element {
  const {state, ...rest} = props;
  const [isMenuOpen, setOpen] = state.useValue('isMenuOpen', false);
  const [showGrid, setShowGrid] = React.useState(true);
  const [showHidden, setShowHidden] = React.useState(false);
  const [sort, setSort] = React.useState('newest');
  return (
    <Row>
      <DropdownMenu
        items={[]}
        button={{label: 'View'}}
        {...rest}
        isMenuOpen={isMenuOpen ?? false}
        onOpenChange={setOpen}>
        <DropdownMenuGroup title="Show">
          <DropdownMenuCheckboxItem
            label="Grid lines"
            value={showGrid}
            onChange={setShowGrid}
          />
          <DropdownMenuCheckboxItem
            label="Hidden files"
            value={showHidden}
            onChange={setShowHidden}
          />
        </DropdownMenuGroup>
        <DropdownMenuDivider />
        <DropdownMenuRadioGroup label="Sort by" value={sort} onChange={setSort}>
          <DropdownMenuRadioItem value="newest" label="Newest" />
          <DropdownMenuRadioItem value="oldest" label="Oldest" />
          <DropdownMenuRadioItem value="name" label="Name" />
        </DropdownMenuRadioGroup>
        <DropdownMenuDivider />
        <DropdownMenuSubMenu label="Export as" icon="upload">
          <DropdownMenuItem label="PDF" />
          <DropdownMenuItem label="CSV" />
        </DropdownMenuSubMenu>
      </DropdownMenu>
    </Row>
  );
}

function FilterHeader(): React.JSX.Element {
  const s = useDropdownMenuStyles();
  return (
    <View style={s.sample.column}>
      <Text type="supporting" color="secondary">
        Showing 3 of 12 labels
      </Text>
    </View>
  );
}

const PLACES = [
  {value: 'all', label: 'Library', icon: 'folder'},
  {value: 'mine', label: 'Created by me', icon: 'person'},
  {value: 'shared', label: 'Shared with me', icon: 'users'},
  {value: 'favorites', label: 'Favorites', icon: 'heart'},
] as const;

/** App state, not a DropdownMenu prop: the title follows the place picked in its menu. */
function Places(props: Partial<DropdownMenuProps>): React.JSX.Element {
  const [place, setPlace] = React.useState<string>('all');
  const title = PLACES.find(entry => entry.value === place)?.label ?? 'Library';
  return (
    <DropdownMenu
      {...props}
      items={[]}
      button={{label: title}}
      triggerLook={props.triggerLook ?? 'title'}>
      <DropdownMenuRadioGroup label="Places" value={place} onChange={setPlace}>
        {PLACES.map(entry => (
          <DropdownMenuRadioItem
            key={entry.value}
            value={entry.value}
            label={entry.label}
            icon={entry.icon}
          />
        ))}
      </DropdownMenuRadioGroup>
    </DropdownMenu>
  );
}

export const examples = defineExamples<DropdownMenuProps>({
  name: 'DropdownMenu',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'renderTrigger returns React Native content and receives the trigger props to spread onto the control: onClick, aria-haspopup and aria-expanded (as on the web), plus isDisabled. Without it the trigger is the built-in button; MoreMenu is the icon-only form.',
    },
    {
      kind: 'missing',
      text: 'menuWidth is web-only (a number or CSS-length union): the anchored menu is at least as wide as its trigger and grows with its rows up to the safe area.',
    },
    {
      kind: 'missing',
      text: 'Press-drag-release is not built in the drawn menu: a tap opens it and a second tap picks a row (core also lets a held finger or mouse drag into the menu and act on release; the iOS system menu does this itself).',
    },
    {
      kind: 'platform',
      text: 'iOS system menu (an app that provides SystemMenuProvider with the platform package’s nativeSystemMenu): only a menu whose rows are data goes native. endContent, a React header or footer, a submenu inside a submenu, a DropdownMenuSubMenu with onOpenChange (UIKit reports no submenu opening) or a row that is not a menu part (a wrapper or custom component) keep the drawn menu, since React content cannot go inside UIMenu. A plain-text header becomes the menu title.',
    },
    {
      kind: 'platform',
      text: 'In the iOS system menu, submenu presentation (flyout or drill-in), placement, alignment, menuMaxHeight and the row order (UIKit puts the rows nearest the finger first) are UIKit’s; a radio group’s label is not drawn; the trigger’s press feedback is a content dim, not the Button press look. Android has no system menu yet: it draws the Material 3 look. Native behaviour is simulator evidence only.',
    },
    {
      kind: 'platform',
      text: 'Drawn look: on iOS UIMenu’s as of iOS 26 (17/15/13 pt type, 42 pt rows, leading checkmarks and icons; geometry measured from the system menu on an iOS 27.1 simulator), on Android Material 3’s, on the web core’s. React Native core has no blur view, so the iOS panel is the opaque popover fill, not the system glass; the growth from the trigger is a scale and fade, not UIKit’s morph out of the button.',
    },
    {
      kind: 'missing',
      text: 'No hardware-keyboard navigation (arrow keys, typeahead, Home/End) inside the menu.',
    },
    {
      kind: 'missing',
      text: 'With a header or footer the anchored menu is not a modal dialog that keeps focus inside: a screen reader can move past its edges (not measured).',
    },
    {
      kind: 'platform',
      text: 'Light dismiss needs a LayerProvider (there a tap outside closes the menu and goes nowhere else); without one the menu is drawn in place (no flip or clamp, clipped by an ancestor that hides overflow) and closes through its trigger, a row, Android back or the escape gesture.',
    },
    {
      kind: 'missing',
      text: 'In the bottom sheet, Android back and the escape gesture close the whole menu instead of leaving a drilled-in view first (the Back row does that).',
    },
    {
      kind: 'platform',
      text: 'The contract requires items (the core doc marks it required): compound mode passes items={[]} with children.',
    },
    {
      kind: 'platform',
      text: 'Initial focus on the first row and focus return to the trigger send the screen-reader focus event; where VoiceOver or TalkBack land is not measured.',
    },
  ],
  nativeAdditions: ['iOS system menu'],
  platforms: ['ios', 'android'],
  covers: [
    'DropdownMenuItem',
    'DropdownMenuCheckboxItem',
    'DropdownMenuRadioGroup',
    'DropdownMenuRadioItem',
    'DropdownMenuGroup',
    'DropdownMenuDivider',
    'DropdownMenuSubMenu',
  ],
  examples: [
    {
      id: 'default',
      title: 'Data-driven actions',
      description:
        'A tap on the trigger opens the anchored menu; a row acts and closes it.',
      props: SEEDED_WITH_ARCHIVE,
      source: [
        '<DropdownMenu',
        '  items={[',
        '    {label: "Edit project", icon: "wrench"},',
        '    {label: "Duplicate project", icon: "copy"},',
        '    {label: "Share project", icon: "externalLink"},',
        '    {label: "Archive project", icon: "archive"},',
        '  ]}',
        '  button={{label: "Actions"}}',
        '  isMenuOpen={false}',
        '  onOpenChange={setIsMenuOpen}',
        '/>',
      ].join('\n'),
      render: controlled(),
    },
    {
      id: 'sections-and-submenus',
      title: 'Sections, dividers, a sub-menu, a link and a destructive row',
      description:
        'A nested items array becomes a sub-menu that drills in; href opens through the app opener.',
      props: {
        button: {label: 'Project', icon: 'menu', variant: 'ghost'},
        items: PROJECT_ITEMS,
      },
      source: [
        '<DropdownMenu',
        '  items={PROJECT_ITEMS}',
        '  button={{label: "Project", icon: "menu", variant: "ghost"}}',
        '  isMenuOpen={false}',
        '  onOpenChange={setIsMenuOpen}',
        '/>',
      ].join('\n'),
      render: controlled(),
    },
    {
      id: 'compound',
      title: 'Compound rows: checkboxes, a radio group and a sub-menu',
      description:
        'Checkbox rows stay open while toggled; radio rows close on selection.',
      props: {},
      source: [
        '<DropdownMenu',
        '  items={[]}',
        '  button={{label: "View"}}',
        '  isMenuOpen={false}',
        '  onOpenChange={setIsMenuOpen}',
        '>',
        '  <DropdownMenuGroup title="Show">',
        '    <DropdownMenuCheckboxItem',
        '      label="Grid lines"',
        '      value',
        '      onChange={setValue}',
        '    />',
        '    <DropdownMenuCheckboxItem',
        '      label="Hidden files"',
        '      value={false}',
        '      onChange={setValue}',
        '    />',
        '  </DropdownMenuGroup>',
        '  <DropdownMenuDivider />',
        '  <DropdownMenuRadioGroup',
        '    label="Sort by"',
        '    value="newest"',
        '    onChange={setValue}',
        '  >',
        '    <DropdownMenuRadioItem value="newest" label="Newest" />',
        '    <DropdownMenuRadioItem value="oldest" label="Oldest" />',
        '    <DropdownMenuRadioItem value="name" label="Name" />',
        '  </DropdownMenuRadioGroup>',
        '  <DropdownMenuDivider />',
        '  <DropdownMenuSubMenu label="Export as" icon="upload">',
        '    <DropdownMenuItem label="PDF" />',
        '    <DropdownMenuItem label="CSV" />',
        '  </DropdownMenuSubMenu>',
        '</DropdownMenu>',
      ].join('\n'),
      render: (props, state) => <CompoundMenu {...props} state={state} />,
    },
    {
      id: 'header-footer',
      title: 'Header and footer outside the rows',
      props: {
        button: {label: 'Labels'},
        items: [{label: 'Bug'}, {label: 'Feature'}, {label: 'Question'}],
        header: <FilterHeader />,
        footer: <Button label="Manage labels" variant="ghost" width="fill" />,
      },
      source: [
        '<DropdownMenu',
        '  items={[{label: "Bug"}, {label: "Feature"}, {label: "Question"}]}',
        '  button={{label: "Labels"}}',
        '  header={',
        '    <Text type="supporting" color="secondary">',
        '      Showing 3 of 12 labels',
        '    </Text>',
        '  }',
        '  footer={<Button label="Manage labels" variant="ghost" width="fill" />}',
        '  isMenuOpen={false}',
        '  onOpenChange={setIsMenuOpen}',
        '/>',
      ].join('\n'),
      render: controlled(),
    },
    {
      id: 'bottom-sheet',
      title: 'Presented as a bottom sheet',
      description:
        'presentation="bottom-sheet" shows the rows in a modal BottomSheet with spacious touch rows.',
      props: {
        button: {label: 'Share'},
        presentation: 'bottom-sheet',
        items: [
          {label: 'Copy link', icon: 'copy'},
          {label: 'Email', icon: 'externalLink'},
          {label: 'More', items: [{label: 'Print'}, {label: 'Embed'}]},
        ],
      },
      source: [
        '<DropdownMenu',
        '  items={[',
        '    {label: "Copy link", icon: "copy"},',
        '    {label: "Email", icon: "externalLink"},',
        '    {',
        '      label: "More",',
        '      items: [{label: "Print"}, {label: "Embed"}],',
        '    },',
        '  ]}',
        '  button={{label: "Share"}}',
        '  presentation="bottom-sheet"',
        '  isMenuOpen={false}',
        '  onOpenChange={setIsMenuOpen}',
        '/>',
      ].join('\n'),
      render: controlled(),
    },
    {
      id: 'title-menu',
      title: 'A title that opens a menu',
      description: 'triggerLook draws the trigger as the screen’s title.',
      props: {triggerLook: 'title'},
      source: [
        '<DropdownMenu',
        '  triggerLook="title"',
        '  items={[]}',
        '  button={{label: "Library"}}',
        '>',
        '  <DropdownMenuRadioGroup',
        '    label="Places"',
        '    value="all"',
        '    onChange={setValue}',
        '  >',
        '    <DropdownMenuRadioItem value="all" label="Library" icon="folder" />',
        '    <DropdownMenuRadioItem value="mine" label="Created by me" icon="person" />',
        '    <DropdownMenuRadioItem value="shared" label="Shared with me" icon="users" />',
        '    <DropdownMenuRadioItem value="favorites" label="Favorites" icon="heart" />',
        '  </DropdownMenuRadioGroup>',
        '</DropdownMenu>',
      ].join('\n'),
      render: props => <Places {...props} />,
    },
  ],
  stories: [
    {
      id: 'custom-trigger',
      label: 'A custom trigger (an avatar) through renderTrigger',
      render: props => (
        <DropdownMenu
          {...props}
          items={[
            {label: 'Profile'},
            {label: 'Settings'},
            {type: 'divider'},
            {label: 'Sign out', variant: 'destructive'},
          ]}
          renderTrigger={({onClick}) => (
            <Avatar name="Jane Doe" onClick={onClick} />
          )}
        />
      ),
    },
    {
      id: 'checked-rows',
      label:
        'Checked rows and a single-selection section (isChecked, selection)',
      props: {
        button: {label: 'Library'},
        items: [
          {
            type: 'section',
            title: 'Show',
            selection: 'single',
            items: [
              {label: 'All files', isChecked: true},
              {label: 'Shared with me', isChecked: false},
              {label: 'Starred', isChecked: false},
            ],
          },
          {type: 'divider'},
          {label: 'Show hidden files', isChecked: false},
        ],
      },
    },
    {id: 'open', label: 'Open', props: {isMenuOpen: true}},
    {
      id: 'open-with-title',
      label: 'Open, with a menu title',
      props: {isMenuOpen: true, title: 'Sort and filter the list'},
    },
    {
      id: 'above-end',
      label: 'Open above, aligned to the end',
      props: {isMenuOpen: true, placement: 'above', alignment: 'end'},
    },
    {id: 'no-chevron', label: 'No chevron', props: {hasChevron: false}},
    {
      id: 'disabled',
      label: 'Disabled',
      props: {button: {label: 'Actions', isDisabled: true}},
    },
    {
      id: 'loading',
      label: 'Loading',
      props: {button: {label: 'Actions', isLoading: true}},
    },
    {
      id: 'sections-and-submenus-open',
      label: 'Sections and a sub-menu, open',
      example: 'sections-and-submenus',
      props: {isMenuOpen: true},
    },
    {
      id: 'compound-open',
      label: 'Compound rows, open',
      example: 'compound',
      props: {isMenuOpen: true},
    },
    {
      id: 'header-footer-open',
      label: 'Header and footer, open',
      example: 'header-footer',
      props: {isMenuOpen: true},
    },
    {
      id: 'bottom-sheet-open',
      label: 'Bottom sheet, open',
      example: 'bottom-sheet',
      props: {isMenuOpen: true},
    },
    {
      id: 'bottom-sheet-adaptive',
      label: 'Adaptive presentation, open',
      example: 'bottom-sheet',
      props: {isMenuOpen: true, presentation: 'adaptive'},
    },
    {
      id: 'title-menu-large-title',
      label: 'Large title that opens a menu',
      example: 'title-menu',
      props: {triggerLook: 'large-title'},
    },
    {
      id: 'open-start',
      label: 'Open to the start',
      props: {isMenuOpen: true, placement: 'start'},
    },
    {
      id: 'open-end-center',
      label: 'Open to the end, centred',
      props: {isMenuOpen: true, placement: 'end', alignment: 'center'},
    },
    {
      id: 'icon-only',
      label: 'Icon-only trigger',
      props: {
        button: {
          label: 'More actions',
          icon: 'moreHorizontal',
          isIconOnly: true,
          variant: 'ghost',
        },
      },
    },
    {
      id: 'icon-only-glass',
      label: 'Icon-only trigger on glass',
      props: {
        button: {
          label: 'More actions',
          icon: 'moreHorizontal',
          isIconOnly: true,
          surface: 'glass',
        },
      },
    },
    {
      id: 'trigger-small',
      label: 'Small trigger',
      props: {button: {label: 'Actions', size: 'sm'}},
    },
    {
      id: 'trigger-large-primary',
      label: 'Large primary trigger with an icon',
      props: {
        button: {label: 'Create', size: 'lg', variant: 'primary', icon: 'plus'},
      },
    },
    {
      id: 'trigger-destructive',
      label: 'Destructive trigger',
      props: {button: {label: 'Delete', variant: 'destructive'}},
    },
    {
      id: 'trigger-tooltip',
      label: 'Trigger with a tooltip',
      props: {button: {label: 'Actions', tooltip: 'Project actions'}},
    },
    {
      id: 'loading-disabled',
      label: 'Loading and disabled',
      props: {button: {label: 'Actions', isLoading: true, isDisabled: true}},
    },
    {
      id: 'long-trigger',
      label: 'Long trigger label',
      props: {
        button: {
          label:
            'Actions for the quarterly planning brief and every linked document',
          icon: 'menu',
        },
      },
    },
    {
      id: 'unbroken-trigger',
      label: 'Unbroken trigger label',
      props: {
        button: {label: 'quarterly_planning_brief_final_v12_approved.pdf'},
      },
    },
    {
      id: 'non-latin-trigger',
      label: 'Chinese and Arabic trigger',
      props: {button: {label: '操作 · إجراءات'}},
    },
    {
      id: 'long-title-menu',
      label: 'Long title that opens a menu',
      example: 'title-menu',
      props: {
        button: {
          label: 'Everything shared with me by the design systems guild',
        },
      },
    },
    {
      id: 'long-rows-open',
      label: 'Long rows and descriptions, open',
      props: {
        isMenuOpen: true,
        items: [
          {
            label:
              'Duplicate this project into the shared design systems workspace',
            icon: 'copy',
            description:
              'Copies settings, labels and automations, but not members, comments or the activity history',
          },
          {
            label:
              'Move every open task to the next milestone and notify their assignees',
            icon: 'wrench',
          },
          {type: 'divider'},
          {
            label:
              'Delete the project, its tasks and all attached files permanently',
            icon: 'stop',
            variant: 'destructive',
            description: 'This cannot be undone after 30 days',
          },
        ],
      },
    },
    {
      id: 'unbroken-row-open',
      label: 'Unbroken row label (a URL), open',
      props: {
        isMenuOpen: true,
        items: [
          {
            label:
              'https://docs.example.com/projects/design-systems/guidelines/2026/final-approved',
            icon: 'externalLink',
            href: 'https://example.com/docs',
          },
          {label: 'Copy link', icon: 'copy'},
        ],
      },
    },
    {
      id: 'non-latin-rows-open',
      label: 'Chinese and Arabic rows, open',
      props: {
        isMenuOpen: true,
        items: [
          {
            type: 'section',
            title: '项目',
            items: [
              {label: '重命名', icon: 'wrench'},
              {label: '复制', icon: 'copy', description: '复制设置，不含成员'},
            ],
          },
          {type: 'divider'},
          {
            type: 'section',
            title: 'المشروع',
            items: [
              {label: 'إعادة التسمية'},
              {label: 'حذف المشروع', variant: 'destructive'},
            ],
          },
        ],
      },
    },
    {
      id: 'many-rows-open',
      label: '30 rows, open',
      props: {
        isMenuOpen: true,
        items: Array.from({length: 30}, (_, index) => ({
          label: `Move to folder ${index + 1}`,
        })),
      },
    },
    {
      id: 'max-height-open',
      label: 'Menu capped at 160 tall, open',
      props: {
        isMenuOpen: true,
        menuMaxHeight: 160,
        items: Array.from({length: 12}, (_, index) => ({
          label: `Label ${index + 1}`,
        })),
      },
    },
    {
      id: 'single-row-open',
      label: 'One row, open',
      props: {isMenuOpen: true, items: [{label: 'Copy link', icon: 'copy'}]},
    },
    {
      id: 'empty-open',
      label: 'No rows, open',
      props: {isMenuOpen: true, items: []},
    },
    {
      id: 'all-disabled-open',
      label: 'Every row disabled, open',
      props: {
        isMenuOpen: true,
        items: [
          {label: 'Rename', isDisabled: true},
          {label: 'Duplicate', isDisabled: true},
          {label: 'Delete', isDisabled: true, variant: 'destructive'},
        ],
      },
    },
    {
      id: 'reaction-row-open',
      label: 'Reaction row section, open',
      props: {
        isMenuOpen: true,
        items: [
          {
            type: 'section',
            layout: 'row',
            items: [
              {label: 'Like', glyph: '👍'},
              {label: 'Love', glyph: '❤️'},
              {label: 'Laugh', glyph: '😆'},
              {label: 'Wow', glyph: '😮'},
              {label: 'Sad', glyph: '😢'},
            ],
          },
          {label: 'Reply', icon: 'reply'},
        ],
      },
    },
    {
      id: 'reaction-row-only-drawn-open',
      label: 'Reaction row only, drawn, open',
      props: {
        isMenuOpen: true,
        presentation: 'popover',
        items: [
          {
            type: 'section',
            layout: 'row',
            items: [
              {label: 'Like', glyph: '👍', isChecked: true},
              {label: 'Love', glyph: '❤️', isChecked: false},
              {label: 'Haha', glyph: '😆', isChecked: false},
              {label: 'Wow', glyph: '😮', isChecked: false},
              {label: 'Sad', glyph: '😢', isChecked: false},
              {label: 'Angry', glyph: '😠', isChecked: false},
              {label: 'Care', glyph: '🤗', isChecked: false},
            ],
          },
        ],
      },
    },
    {
      id: 'deep-nesting-open',
      label: 'Three levels of sub-menus, open',
      props: {
        isMenuOpen: true,
        items: [
          {
            label: 'Move to',
            items: [
              {
                label: 'Design',
                items: [
                  {
                    label: '2026',
                    items: [{label: 'January'}, {label: 'February'}],
                  },
                  {label: '2025'},
                ],
              },
              {label: 'Engineering'},
            ],
          },
          {label: 'Rename'},
        ],
      },
    },
    {
      id: 'sections-no-titles-open',
      label: 'Untitled sections, open',
      props: {
        isMenuOpen: true,
        items: [
          {type: 'section', items: [{label: 'Cut'}, {label: 'Copy'}]},
          {type: 'section', items: [{label: 'Paste'}]},
        ],
      },
    },
    {
      id: 'bottom-sheet-many-open',
      label: 'Bottom sheet with 30 rows, open',
      example: 'bottom-sheet',
      props: {
        isMenuOpen: true,
        items: Array.from({length: 30}, (_, index) => ({
          label: `Share with team ${index + 1}`,
        })),
      },
    },
  ],
});
