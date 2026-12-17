// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'useTablePagination',
  subComponentOf: 'Table',
  displayName: 'useTablePagination',
  description: 'Headless pagination plugin for Table. Call with a config object: `useTablePagination({ page, onPageChange, totalItems })`. Returns a TablePlugin to pass to `<Table plugins={{ pagination: paginationPlugin }} />`.',
  usage: {
    description: 'Call useTablePagination with a config object containing page state and callback. T is the row type; TypeScript cannot infer it from the config, so it defaults to Record<string, unknown>, which a Table with typed rows rejects: pass it, as in `useTablePagination<Walk>(…)` for `<Table<Walk>>`. Pass the returned plugin to Table via the plugins prop.',
  },
  examples: [
    {
      label: 'Typed rows, one page at a time',
      code: `import type {TableColumn} from '@astryxdesign/core/Table';

interface Walk extends Record<string, unknown> { id: string; name: string; km: number }
const columns: TableColumn<Walk>[] = [{key: 'name', header: 'Name'}, {key: 'km', header: 'Km'}];

const pageSize = 20;
const [page, setPage] = useState(1);
// Pass the row type: TypeScript cannot infer it from the config.
const paginationPlugin = useTablePagination<Walk>({
  page,
  onPageChange: setPage,
  totalItems: walks.length,
  pageSize,
});
// The plugin draws the page controls; pass only the current page's rows.
const pageRows = walks.slice((page - 1) * pageSize, page * pageSize);

<Table data={pageRows} columns={columns} idKey="id" plugins={{pagination: paginationPlugin}} />;`,
    },
  ],
  props: [
    {
      name: 'page',
      type: 'number',
      description: 'Current page number (1-based).',
      required: true,
    },
    {
      name: 'onPageChange',
      type: '(page: number) => void',
      description: 'Called when the page changes.',
      required: true,
    },
    {
      name: 'totalItems',
      type: 'number',
      description: 'Total number of items across all pages. Used to calculate total page count.',
    },
    {
      name: 'totalPages',
      type: 'number',
      description: 'Total number of pages. Use when you know the page count but not item count.',
    },
    {
      name: 'hasMore',
      type: 'boolean',
      description: 'Whether more pages exist. Use for cursor-based pagination where the total is unknown.',
    },
    {
      name: 'pageSize',
      type: 'number',
      description: 'Number of items per page.',
      default: '10',
    },
    {
      name: 'onPageSizeChange',
      type: '(pageSize: number) => void',
      description: 'Called when the user changes the page size. Shows a page size dropdown when provided with pageSizeOptions.',
    },
    {
      name: 'pageSizeOptions',
      type: 'number[]',
      description: 'Available page size options. Shows a page size selector when provided.',
    },
    {
      name: 'variant',
      type: "'pages' | 'count' | 'compact' | 'dots' | 'none'",
      description: 'Visual variant for the pagination controls.',
      default: "'pages'",
    },
    {
      name: 'size',
      type: "'sm' | 'md'",
      description: 'Size of the Pagination controls.',
      default: "'md'",
    },
    {
      name: 'position',
      type: "'below' | 'above' | 'both' | 'none'",
      description: 'Where to render pagination controls relative to the table. The controls are not rendered when there is exactly one page and hasMore is not true.',
      default: "'below'",
    },
    {
      name: 'align',
      type: "'start' | 'center' | 'end'",
      description: 'Horizontal alignment of the pagination controls.',
      default: "'center'",
    },
    {
      name: 'label',
      type: 'string',
      description: "Accessible name for the pagination nav landmark. With position='both' the two navs get distinct names (the label suffixed as '(top)' and '(bottom)') so same-type landmarks stay unique (axe landmark-unique).",
      default: "'Table pagination'",
    },
  ],
};

export const docsZh = {
  name: 'useTablePagination',
  displayName: 'useTablePagination',
  description: '无头分页插件。T 是行类型；TypeScript 无法从配置推断它，因此默认为 Record<string, unknown>，带类型行的 Table 不接受：请传入，例如 `useTablePagination<Walk>(…)` 对应 `<Table<Walk>>`。支持客户端切片、服务器端分页和游标分页。自动渲染 Pagination 控件。',
  props: [
    {
      name: 'page',
      type: 'number',
      description: '当前页码（从 1 开始）。',
      required: true,
    },
    {
      name: 'onPageChange',
      type: '(page: number) => void',
      description: '页面更改时调用。',
      required: true,
    },
    {
      name: 'totalItems',
      type: 'number',
      description: '所有页面的总项目数。用于计算总页数。',
    },
    {
      name: 'pageSize',
      type: 'number',
      description: '每页项目数。',
      default: '10',
    },
    {
      name: 'variant',
      type: "'pages' | 'count' | 'compact' | 'dots' | 'none'",
      description: '分页控件的视觉变体。',
      default: "'pages'",
    },
    {
      name: 'size',
      type: "'sm' | 'md'",
      description: 'Pagination 控件的尺寸。',
      default: "'md'",
    },
    {
      name: 'position',
      type: "'below' | 'above' | 'both' | 'none'",
      description: '分页控件相对于表格的渲染位置。只有一页且 hasMore 不为 true 时，不渲染分页控件。',
      default: "'below'",
    },
    {name: 'totalPages', type: 'number', description: '总页数。在知道页数但不知道条目数时使用。'},
    {name: 'hasMore', type: 'boolean', description: '是否还有更多页。用于总数未知的游标分页。'},
    {name: 'onPageSizeChange', type: '(pageSize: number) => void', description: '用户更改每页条数时调用。与 pageSizeOptions 一起提供时显示每页条数下拉框。'},
    {name: 'pageSizeOptions', type: 'number[]', description: '可选的每页条数。提供时显示每页条数选择器。'},
    {name: 'align', type: "'start' | 'center' | 'end'", description: '分页控件的水平对齐方式。', default: "'center'"},
    {name: 'label', type: 'string', description: "分页 nav 地标的无障碍名称。position='both' 时两个 nav 获得不同名称（标签后缀为 '(top)' 和 '(bottom)'），使同类地标保持唯一（axe landmark-unique）。", default: "'Table pagination'"},
  ],
};

export const docsDense = {
  name: 'useTablePagination',
  displayName: 'useTablePagination',
  description: 'Headless pagination plugin. T = row type, not inferred from config (defaults to Record<string, unknown>, rejected by typed Table): pass it, e.g. `useTablePagination<Walk>(…)`. Client-side slicing, server-side, or cursor-based. Auto-renders Pagination above/below/both.',
  propDescriptions: {
    page: 'Current page (1-based).',
    onPageChange: 'Called on page change.',
    totalItems: 'Total items across all pages.',
    pageSize: 'Items per page. Default 10.',
    variant: "Pagination variant: 'pages'|'count'|'compact'|'dots'|'none'.",
    size: "Pagination size: 'sm'|'md'. Default 'md'.",
    position: "Render position: 'below'|'above'|'both'|'none'. Not rendered for exactly one page w/o hasMore.",
    label: "Accessible name for the nav landmark; position='both' emits '<label> (top)' / '<label> (bottom)'.",
    totalPages: 'total pages, when the page count is known but not the item count',
    hasMore: 'more pages exist; cursor pagination with unknown total',
    onPageSizeChange: 'page size changed; with pageSizeOptions shows the page size dropdown',
    pageSizeOptions: 'page size options; shows the page size selector',
    align: 'horizontal alignment of the controls',
  },
};
