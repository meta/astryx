// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'useTableColumnSettings',
  subComponentOf: 'Table',
  displayName: 'useTableColumnSettings',
  description:
    'Headless column visibility and ordering management for Table. T is the row type; TypeScript cannot infer it from the config, so it defaults to Record<string, unknown>, which a Table with typed rows rejects: pass it, as in `useTableColumnSettings<Walk>(…)` for `<Table<Walk>>`. When the column keys have a narrower type than string (a union, or keys that useTableColumnSettingsState infers from its columns), pass both: `useTableColumnSettings<Walk, WalkColumnKey>(…)`. Returns a TablePlugin that preserves activeColumnKeys order and inserts omitted always-visible columns by metadata order. Get the toggle, show-all and reset helpers from useTableColumnSettingsState, and build the column picker options yourself.',
  props: [
    {
      name: 'columns',
      type: 'ReadonlyArray<ColumnSettingsOption<TColumnKey>>',
      description:
        'All available columns with metadata for the settings UI. Each entry has key, label, optional isAlwaysVisible and group. The plugin uses the order and isAlwaysVisible flags to restore omitted required columns. Labels and groups belong to the settings UI.',
      required: true,
    },
    {
      name: 'activeColumnKeys',
      type: 'ReadonlyArray<TColumnKey>',
      description:
        'Currently active column keys, in display order. Always-visible columns missing from these keys still appear, in metadata order relative to their nearest visible neighbors.',
      required: true,
    },
    {
      name: 'onChangeActiveColumnKeys',
      type: '(keys: ReadonlyArray<TColumnKey>) => void',
      description:
        'Called when active columns change (toggle, reorder). The plugin never calls it; the helpers of useTableColumnSettingsState do. Wrap a state setter, as in `keys => setActiveKeys([...keys])`.',
      required: true,
    },
    {
      name: 'defaultColumnKeys',
      type: 'ReadonlyArray<TColumnKey>',
      description:
        'Default column set for "Reset to default" in useTableColumnSettingsState. When omitted, reset shows all columns. The plugin ignores it.',
    },
  ],
};

export const docsZh = {
  name: 'useTableColumnSettings',
  displayName: 'useTableColumnSettings',
  description:
    '无头列可见性和排序管理。T 是行类型；TypeScript 无法从配置推断它，因此默认为 Record<string, unknown>，带类型行的 Table 不接受：请传入，例如 `useTableColumnSettings<Walk>(…)` 对应 `<Table<Walk>>`。列键的类型比 string 更窄时（联合类型，或 useTableColumnSettingsState 从 columns 推断出的键），请传入两个类型参数：`useTableColumnSettings<Walk, WalkColumnKey>(…)`。返回一个 TablePlugin，按 activeColumnKeys 的顺序显示列，并根据元数据顺序补上遗漏的始终可见列。切换、全部显示和重置帮助方法由 useTableColumnSettingsState 提供，列选择器的选项需要自行构建。',
  props: [
    {
      name: 'columns',
      type: 'ReadonlyArray<ColumnSettingsOption<TColumnKey>>',
      description:
        '所有可用列及其设置 UI 的元数据。每个条目包含 key、label、可选的 isAlwaysVisible 和 group。插件根据列顺序和 isAlwaysVisible 补上遗漏的必显列；标签和组用于设置界面。',
      required: true,
    },
    {
      name: 'activeColumnKeys',
      type: 'ReadonlyArray<TColumnKey>',
      description:
        '按显示顺序排列的活动列键。遗漏的始终可见列仍按元数据顺序插入。',
      required: true,
    },
    {
      name: 'onChangeActiveColumnKeys',
      type: '(keys: ReadonlyArray<TColumnKey>) => void',
      description:
        '活动列更改时（切换、重新排序）调用。插件本身从不调用它，由 useTableColumnSettingsState 的帮助方法调用。请包装状态 setter，例如 `keys => setActiveKeys([...keys])`。',
      required: true,
    },
    {
      name: 'defaultColumnKeys',
      type: 'ReadonlyArray<TColumnKey>',
      description:
        'useTableColumnSettingsState 中“重置为默认”使用的默认列集合。省略时重置会显示所有列。插件会忽略它。',
    },
  ],
};

export const docsDense = {
  name: 'useTableColumnSettings',
  displayName: 'useTableColumnSettings',
  description:
    'Headless column visibility/ordering. T = row type, not inferred from config (defaults to Record<string, unknown>, rejected by typed Table): pass it, e.g. `useTableColumnSettings<Walk>(…)`; narrower column-key type => pass both: `useTableColumnSettings<Walk, WalkColumnKey>(…)`. Returns a TablePlugin preserving activeColumnKeys order and inserting omitted always-visible columns by metadata order; toggle/show-all/reset helpers come from useTableColumnSettingsState; build picker options yourself.',
  propDescriptions: {
    columns:
      'All available columns w/ metadata (key, label, isAlwaysVisible, group); read by useTableColumnSettingsState; the plugin reads key order and isAlwaysVisible to restore omitted always-visible columns.',
    activeColumnKeys: 'Active column keys in display order.',
    onChangeActiveColumnKeys:
      'Called on column toggle/reorder by useTableColumnSettingsState helpers (plugin never calls it); keys are ReadonlyArray.',
    defaultColumnKeys:
      'Default column set for reset in useTableColumnSettingsState. Omit = show all. Plugin ignores it.',
  },
};
