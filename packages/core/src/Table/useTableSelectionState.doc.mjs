// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'useTableSelectionState',
  subComponentOf: 'Table',
  displayName: 'useTableSelectionState',
  description:
    'State management companion for useTableSelection that returns {selectionConfig, selectionState}: selectionConfig (UseTableSelectionConfig<T>) goes to useTableSelection, and selectionState (TableSelectionState) has selectedKeys: ReadonlySet<string>, selectedCount: number, hasSelection: boolean, and clearSelection: () => void, for a bulk-action bar such as TableSelectionToolbar. selectedKeys holds the complete selection, also keys outside the current view, and clearSelection clears all of them. Handles disabled/selectable row filtering for select-all automatically: disabled rows are frozen (preserved across select-all/deselect-all), non-selectable rows are excluded.',
  props: [
    {
      name: 'data',
      type: 'T[]',
      description: 'The full data array rendered in the table.',
      required: true,
    },
    {
      name: 'idKey',
      type: '(keyof T & string) | ((item: T) => string)',
      description:
        'Key extractor: property name or function returning a unique string ID.',
      required: true,
    },
    {
      name: 'selectedKeys',
      type: 'Set<string>',
      description: 'Controlled set of selected item IDs.',
      required: true,
    },
    {
      name: 'setSelectedKeys',
      type: 'Dispatch<SetStateAction<Set<string>>>',
      description: 'Setter for the controlled selected keys.',
      required: true,
    },
    {
      name: 'selectionMode',
      type: "'multiple' | 'single'",
      description:
        "'single' lets a person choose one row: each choice replaces the set with that row's key, a chosen disabled row included, and the set is never all or indeterminate. Pass the returned selectionConfig to useTableSingleSelection, which draws one radio per selectable row. A controlled set with two or more keys warns in development, and its rows stay selected until the next choice.",
      default: "'multiple'",
    },
    {
      name: 'getIsItemSelectable',
      type: '(item: T) => boolean',
      description:
        'Should this row show a checkbox? Non-selectable rows are excluded from select-all.',
      default: '() => true',
    },
    {
      name: 'getIsItemEnabled',
      type: '(item: T) => boolean',
      description:
        'Is this row checkbox interactive? Disabled rows are frozen: select-all preserves their state.',
      default: '() => true',
    },
  ],
  examples: [
    {
      label: 'Bulk action with the selection state',
      code: `const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
const {selectionConfig, selectionState} = useTableSelectionState({
  data: users,
  idKey: 'id',
  selectedKeys,
  setSelectedKeys,
});
const selectionPlugin = useTableSelection(selectionConfig);

const exportSelected = () => {
  exportUsers([...selectionState.selectedKeys]);
  selectionState.clearSelection();
};

<>
  {selectionState.hasSelection && (
    <Button
      label={\`Export \${selectionState.selectedCount} users\`}
      onClick={exportSelected}
    />
  )}
  <Table data={users} columns={columns} idKey="id" plugins={{selection: selectionPlugin}} />
</>;`,
    },
  ],
};

export const docsDense = {
  name: 'useTableSelectionState',
  displayName: 'useTableSelectionState',
  description:
    'State companion for useTableSelection. Returns {selectionConfig, selectionState}: selectionConfig -> useTableSelection; selectionState = {selectedKeys: ReadonlySet<string> (all keys, incl. outside view), selectedCount: number, hasSelection: boolean, clearSelection: () => void} for bulk-action UI (e.g. TableSelectionToolbar). Handles disabled/selectable row filtering for select-all automatically: disabled rows frozen (state preserved across select-all/deselect-all), non-selectable rows excluded.',
  propDescriptions: {
    data: 'full data array rendered in table',
    idKey: 'key extractor: property name or fn returning unique string ID',
    selectedKeys: 'controlled set of selected item IDs',
    setSelectedKeys: 'setter for controlled selected keys',
    selectionMode:
      "'single' => each choice replaces the set with one key; never all/indeterminate; pass selectionConfig to useTableSingleSelection. Defaults to 'multiple'.",
    getIsItemSelectable:
      'Returns whether row shows checkbox; non-selectable rows excluded from select-all. Defaults to () => true.',
    getIsItemEnabled:
      'Returns whether row checkbox is interactive; disabled rows frozen: select-all preserves their state. Defaults to () => true.',
  },
};
