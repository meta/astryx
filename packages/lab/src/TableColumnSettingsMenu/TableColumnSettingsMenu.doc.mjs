// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docs = {
  name: 'TableColumnSettingsMenu',
  displayName: 'Table Column Settings Menu',
  category: 'Table & List',
  keywords: [
    'table',
    'columns',
    'column visibility',
    'column picker',
    'show columns',
    'hide columns',
    'column settings',
    'menu',
  ],
  description:
    'A menu that shows and hides the columns of a Table. Pass the state from useTableColumnSettingsState: the menu lists each column as a checkable item, writes the active keys through the state, and the useTableColumnSettings plugin that reads the same state updates the Table. A column you show again returns to its place in the column order. An always-visible column stays in the list with a description, and the menu never hides the last column. Its text comes from the Astryx catalog and follows InternationalizationProvider. Experimental: lands in lab first.',
  props: [
    {
      name: 'state',
      type: 'UseTableColumnSettingsStateReturn<TColumnKey>',
      description:
        'The return value of useTableColumnSettingsState. The menu reads the column labels, groups and always-visible flags from it, and writes the active keys through it. Pass the same state to useTableColumnSettings.',
      required: true,
    },
    {
      name: 'label',
      type: 'string',
      description:
        'Label of the trigger button. Without it, the menu shows the catalog message, localized under InternationalizationProvider.',
      default: "'Columns'",
    },
    {
      name: 'showAllLabel',
      type: 'string',
      description:
        'Label of the action that shows every column. Without it, the menu shows the localized catalog message.',
      default: "'Show all'",
    },
    {
      name: 'hideAllLabel',
      type: 'string',
      description:
        'Label of the action that hides every column that can hide. Always-visible columns stay. When no column is always visible, the first shown column stays. Without it, the menu shows the localized catalog message.',
      default: "'Hide all'",
    },
    {
      name: 'placement',
      type: "'above' | 'below' | 'start' | 'end'",
      description: 'Placement of the menu relative to the trigger.',
      default: "'below'",
    },
    {
      name: 'alignment',
      type: "'start' | 'center' | 'end'",
      description: 'Alignment of the menu along its placement.',
      default: "'start'",
    },
    {
      name: 'menuMaxHeight',
      type: 'number',
      description:
        'Maximum height of the menu in pixels. Without it, the menu keeps the height cap of DropdownMenu and a long column list scrolls.',
    },
  ],
  usage: {
    description:
      'Use TableColumnSettingsMenu in the toolbar above a Table when people choose which columns to see. Keep the active keys in your own state, and persist them if people expect their choice to stay. The menu preserves the order of shown columns. It inserts a restored column after its nearest earlier visible neighbor in the settings list, otherwise before the nearest later one or at the end.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Pass the same useTableColumnSettingsState return value to the menu and to useTableColumnSettings, so the menu and the Table always agree.',
      },
      {
        guidance: true,
        description:
          'Set isAlwaysVisible on the column that identifies each row. Include its key in the active order to place it explicitly; otherwise Table places it by metadata order.',
      },
      {
        guidance: true,
        description:
          'Set group on the column options when a table has many columns, so related columns sit under one heading.',
      },
      {
        guidance: false,
        description:
          'Do not put the menu inside a header cell. Place it in the toolbar or another control area that you own.',
      },
    ],
  },
  examples: [
    {
      label: 'TableColumnSettingsMenu — Compact',
      code: `const columnOptions = [
  {key: 'name', label: 'Name', isAlwaysVisible: true},
  {key: 'email', label: 'Email'},
  {key: 'role', label: 'Role'},
];
const [activeKeys, setActiveKeys] = useState<ReadonlyArray<string>>([
  'name',
  'email',
  'role',
]);
const state = useTableColumnSettingsState({
  columns: columnOptions,
  activeColumnKeys: activeKeys,
  onChangeActiveColumnKeys: setActiveKeys,
});
const columnSettings = useTableColumnSettings(state.columnSettingsConfig);

<TableColumnSettingsMenu state={state} />
<Table data={members} columns={columns} idKey="id" plugins={{columnSettings}} />`,
    },
    {
      label: 'TableColumnSettingsMenu — Many Columns',
      code: `const columnOptions = [
  {key: 'name', label: 'Name', isAlwaysVisible: true},
  {key: 'email', label: 'Email', group: 'Contact'},
  {key: 'phone', label: 'Phone', group: 'Contact'},
  {key: 'team', label: 'Team', group: 'Organization'},
  {key: 'manager', label: 'Manager', group: 'Organization'},
];
const [activeKeys, setActiveKeys] = useState<ReadonlyArray<string>>([
  'name',
  'email',
  'team',
]);
const state = useTableColumnSettingsState({
  columns: columnOptions,
  activeColumnKeys: activeKeys,
  onChangeActiveColumnKeys: setActiveKeys,
});

<TableColumnSettingsMenu state={state} menuMaxHeight={320} />`,
    },
  ],
};
