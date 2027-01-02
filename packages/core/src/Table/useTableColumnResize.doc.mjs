// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'useTableColumnResize',
  subComponentOf: 'Table',
  displayName: 'useTableColumnResize',
  description:
    'Hook that returns a TablePlugin adding draggable resize handles to column header borders. T is the row type; TypeScript cannot infer it from the config, so it defaults to Record<string, unknown>, which a Table with typed rows rejects: pass it, as in `useTableColumnResize<Walk>(…)` for `<Table<Walk>>`. Supports pointer + keyboard (WAI-ARIA window splitter) resizing, RTL, per-column minimum widths (from the width of each column) with one global maxWidth, and proportional-column preservation (resizes the neighbor so the table stays full-width). A drag commits its widths on release; each resize key commits at once. onColumnResizeEnd is not called when the header has only one resizable column, that is one header column your `columns` config does not mark `resizable: false` (a column a plugin adds, such as selection, counts).',
  props: [
    {
      name: 'columnWidths',
      type: 'Record<string, number>',
      description:
        "Controlled pixel-width overrides keyed by column key. When a key is present it overrides the column's declared width.",
    },
    {
      name: 'onColumnResizeEnd',
      type: '(updates: Record<string, number>) => void',
      description:
        'Called on pointerup after a drag, and on each ArrowLeft, ArrowRight, Home or End keypress without Alt, Control or Meta (Arrow steps 10px, Shift+Arrow 50px; End only when maxWidth is finite). A cancelled drag (pointercancel) restores the widths and calls nothing. Receives the pixel widths of every resizable header column Table has rendered except the last of them, which flexes, whether or not they changed (with a columns virtualization capability, only the mounted columns); merge it into your columnWidths state. Here a resizable column is any header column your `columns` config does not mark `resizable: false`, including a column a plugin adds (selection, row index, row status, row expansion). When that leaves no column, it is not called.',
    },
    {
      name: 'minWidth',
      type: 'number',
      description:
        'Global minimum column width in pixels during resize. Overrides per-column defaults when set.',
    },
    {
      name: 'maxWidth',
      type: 'number',
      description:
        'Global maximum column width in pixels during resize. Resizing a column wider stops at it. A width-less or proportional column that starts the resize wider can be resized freely until it is narrowed to it or below; a pixel column snaps to it. The column beside the one resized is not limited by it.',
      default: 'Infinity',
    },
    {
      name: 'columns',
      type: 'TableColumn<T>[]',
      description:
        'Column definitions, needed to derive per-column min widths and detect proportional vs pixel columns for neighbor/last-column resize behavior.',
    },
  ],
};

export const docsZh = {
  name: 'useTableColumnResize',
  displayName: 'useTableColumnResize',
  description:
    '返回 TablePlugin 的 Hook，为列表头边框添加可拖动的调整手柄。T 是行类型；TypeScript 无法从配置推断它，因此默认为 Record<string, unknown>，带类型行的 Table 不接受：请传入，例如 `useTableColumnResize<Walk>(…)` 对应 `<Table<Walk>>`。支持指针 + 键盘（WAI-ARIA 窗口分隔符）调整、RTL、每列最小宽度（来自各列的 width）与一个全局 maxWidth，以及比例列保留（调整相邻列以保持表格全宽）。拖动在释放时提交宽度；每次调整按键立即提交。表头只有一个可调整列（`columns` 配置中未标记 `resizable: false` 的表头列，包括插件添加的列，例如选择列）时，不调用 onColumnResizeEnd。',
  props: [
    {
      name: 'columnWidths',
      type: 'Record<string, number>',
      description:
        '受控的像素宽度覆盖，按列键索引。存在某键时会覆盖该列声明的宽度。',
    },
    {
      name: 'onColumnResizeEnd',
      type: '(updates: Record<string, number>) => void',
      description:
        '拖动后 pointerup 时调用，每次按下 ArrowLeft、ArrowRight、Home 或 End（不带 Alt、Control 或 Meta）时也会调用（方向键每步 10px，Shift+方向键 50px；仅当 maxWidth 为有限值时 End 才生效）。取消的拖动（pointercancel）会恢复宽度且不调用。接收 Table 已渲染的每个可调整表头列（最后一列自适应宽度，除外）的像素宽度，无论是否变化（使用列虚拟化能力时，只包括已挂载的列）——将其合并到你的 columnWidths 状态中。这里的可调整列是 `columns` 配置中未标记 `resizable: false` 的任意表头列，包括插件添加的列（选择、行号、行状态、行展开）。除最后一列外没有其他列时，不调用。',
    },
    {
      name: 'minWidth',
      type: 'number',
      description: '调整期间的全局最小列宽（像素）。设置后覆盖每列默认值。',
    },
    {
      name: 'maxWidth',
      type: 'number',
      description:
        '调整期间的全局最大列宽（像素）。加宽被调整的列时在此停止。起始宽于它的无宽度列或比例列可自由调整，直到被缩窄到它或以下；像素列会直接变为它。被调整列旁边的列不受它限制。',
      default: 'Infinity',
    },
    {
      name: 'columns',
      type: 'TableColumn<T>[]',
      description:
        '列定义——用于推导每列最小宽度，并区分比例列与像素列以确定相邻列/末列的调整行为。',
    },
  ],
};

export const docsDense = {
  name: 'useTableColumnResize',
  displayName: 'useTableColumnResize',
  description:
    'Hook returning TablePlugin w/ draggable column resize handles. T = row type, not inferred from config (defaults to Record<string, unknown>, rejected by typed Table): pass it, e.g. `useTableColumnResize<Walk>(…)`. Pointer + keyboard (WAI-ARIA splitter), RTL, per-column mins (from column width) + global maxWidth, proportional-preserving (resizes neighbor). Drag commits on release; each key commits at once. Only one resizable header column (any not marked resizable: false in columns, plugin-added ones such as selection included) → onColumnResizeEnd not called.',
  propDescriptions: {
    columnWidths: 'Controlled pixel-width overrides keyed by column key.',
    onColumnResizeEnd:
      'Called on drag pointerup + each Arrow/Home/End key without Alt/Ctrl/Meta (10px, Shift 50px; End needs finite maxWidth); not on pointercancel. Receives px widths of every rendered resizable header column (any not marked resizable: false in columns, plugin-added ones included; only mounted ones under column virtualization) except last (flexes), changed or not; merge into state. None left → not called.',
    minWidth: 'Global min column width (px) during resize.',
    maxWidth:
      'Global max column width (px) during resize: a resized column widening stops at it; a width-less/proportional column starting wider resizes freely until narrowed to it or below (a pixel column snaps to it); the neighbor is not limited by it. Default Infinity.',
    columns:
      'Column defs: derive per-column mins + proportional/pixel detection for neighbor/last-column behavior.',
  },
};
