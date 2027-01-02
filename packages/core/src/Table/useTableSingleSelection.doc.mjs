// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'useTableSingleSelection',
  subComponentOf: 'Table',
  displayName: 'useTableSingleSelection',
  description:
    "Hook that returns a TablePlugin for a table where a person chooses exactly one row, such as the plan to upgrade to or the address to ship to. Each selectable row shows a radio instead of a checkbox. By default, Tab reaches the radio group once and the arrow keys move the choice, except that an arrow onto a disabled row's radio moves only the focus. With an active grid module such as tableAccessibilityGrid, the row is the Tab stop. Arrow keys move focus without choosing, and Space chooses the focused radio. The header shows no select-all control. A chosen radio stays chosen. A disabled row's radio stays focusable but cannot be chosen. Row highlighting, aria-selected, the selected theme state and TableSelectionToolbar work as they do with useTableSelection. Pair it with useTableSelectionState and selectionMode: 'single', which replaces the selection with the chosen row's key.",
  props: [
    {
      name: 'getIsItemSelected',
      type: '(item: T) => boolean',
      description: 'Returns whether the given item is the chosen row.',
      required: true,
    },
    {
      name: 'onSelectItem',
      type: '(event: {item: T; isSelected: boolean}) => void',
      description:
        'Called when a person chooses a row, with isSelected: true. Replace the selection with that row.',
      required: true,
    },
    {
      name: 'getIsItemSelectable',
      type: '(item: T) => boolean',
      description:
        'Return false for a row that shows no radio and cannot be chosen.',
      default: '() => true',
    },
    {
      name: 'getIsItemEnabled',
      type: '(item: T) => boolean',
      description:
        'Return false for a row whose radio is disabled: it stays focusable and keeps its checked state, but a person cannot choose it.',
      default: '() => true',
    },
    {
      name: 'getRowLabel',
      type: '(item: T) => string',
      description:
        'Derives the row identity for the radio\'s hidden label: `Select ${getRowLabel(item)}`. Without it every radio is named "Select row".',
    },
    {
      name: 'hasRowHighlight',
      type: 'boolean',
      description:
        'Paints the chosen row with the accent wash. Set false when the row background already means something else. aria-selected is set either way.',
      default: 'true',
    },
    {
      name: 'onSelectAll',
      type: '(event: {isAllSelected: boolean}) => void',
      description:
        "Optional. Single selection has no select-all control and never calls it. The hook accepts it so that useTableSelectionState's selectionConfig fits as it is.",
    },
    {
      name: 'getIsAllSelected',
      type: '() => boolean',
      description:
        "Optional. Single selection is never all selected and never calls it. The hook accepts it so that useTableSelectionState's selectionConfig fits as it is.",
    },
    {
      name: 'getIsIndeterminate',
      type: '() => boolean',
      description:
        "Optional. Single selection is never indeterminate and never calls it. The hook accepts it so that useTableSelectionState's selectionConfig fits as it is.",
    },
  ],
  examples: [
    {
      label: 'Choose one row',
      code: `type Plan = {id: string; name: string};

const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
const {selectionConfig} = useTableSelectionState<Plan>({
  data: plans,
  idKey: 'id',
  selectedKeys,
  setSelectedKeys,
  selectionMode: 'single',
});
const selection = useTableSingleSelection<Plan>({
  ...selectionConfig,
  getRowLabel: plan => plan.name,
});

<Table
  aria-label="Plans"
  data={plans}
  columns={columns}
  idKey="id"
  plugins={{selection}}
/>;`,
    },
  ],
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  description:
    "Returns a TablePlugin for choosing exactly one row: a radio per selectable row, no select-all. By default the radio group has one Tab stop and arrows move the choice, except that a disabled row's radio takes only focus. In an active grid the row is the Tab stop, arrows move focus and Space chooses the focused radio. Disabled radios stay focusable and cannot be chosen. Row wash, aria-selected and toolbar as useTableSelection. Pair with useTableSelectionState({selectionMode: 'single'}).",
  propDescriptions: {
    getIsItemSelected: 'Returns whether item is the chosen row.',
    onSelectItem:
      'Called with isSelected: true when a row is chosen; replace the selection.',
    getIsItemSelectable:
      'false => no radio for that row. Defaults to () => true.',
    getIsItemEnabled:
      'false => radio disabled but focusable; keeps its checked state. Defaults to () => true.',
    getRowLabel:
      'Row identity for the hidden label `Select ${getRowLabel(item)}`; falls back to "Select row".',
    hasRowHighlight:
      'false => no accent wash on the chosen row; aria-selected unaffected. Defaults to true.',
    onSelectAll:
      'Optional; never called (no select-all control). Accepted so selectionConfig fits.',
    getIsAllSelected:
      'Optional; never called (never all selected). Accepted so selectionConfig fits.',
    getIsIndeterminate:
      'Optional; never called (never indeterminate). Accepted so selectionConfig fits.',
  },
};
