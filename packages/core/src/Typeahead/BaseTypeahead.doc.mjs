// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentAnatomyElement[]} */
const anatomy = [
  {
    name: 'Input',
    required: true,
    description:
      'Bare combobox input. The caller supplies its visible field chrome and accessible name.',
  },
  {
    name: 'Loading status',
    required: false,
    description:
      'Named Spinner shown beside the input while an asynchronous source is pending, unless a composed owner takes over the busy indicator lane.',
  },
  {
    name: 'Popup surface',
    required: false,
    description:
      'The layer the Dropdown opens in, above the page and anchored below the input.',
  },
  {
    name: 'Dropdown',
    required: false,
    description:
      'Anchored listbox surface containing current search or bootstrap results.',
  },
  {
    name: 'Empty state',
    required: false,
    description:
      'Disabled listbox option shown after a completed search returns no results.',
  },
  {
    name: 'Result group heading',
    required: false,
    description: 'Visible label for a group of result options.',
  },
  {
    name: 'Result row',
    required: false,
    description:
      'Option wrapper that owns highlight, selection, pointer, and keyboard behavior.',
  },
  {
    name: 'Default item content',
    required: false,
    description:
      'TypeaheadItem label and optional supporting content rendered inside a result row.',
  },
  {
    name: 'Caller-rendered item content',
    required: false,
    description:
      'Caller content supplied through renderItem or item.element inside the stable result row.',
  },
  {
    name: 'Menu content',
    required: false,
    description:
      'Caller content from menu.render: information around the result list in the listbox role, or the content of the dialog role.',
  },
  {
    name: 'Menu dialog',
    required: false,
    description:
      'The named dialog a dialog-role menu shows in the anchored layer; it takes focus and returns it on close.',
  },
  {
    name: 'Selected result state',
    required: false,
    description:
      'Selected row weight and trailing check shown when a result matches value.',
  },
];

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'BaseTypeahead',
  subComponentOf: 'Typeahead',
  displayName: 'Base Typeahead',
  isHiddenFromOverview: true,
  description:
    'Composable combobox engine providing a bare input, search, keyboard navigation, and a styled result dropdown. It renders no input wrapper, border, or selected-value token. Typeahead and Tokenizer compose it for standard fields.',
  usage: {
    anatomy,
    description:
      'Composable combobox engine providing a bare input, search, keyboard navigation, and a styled result dropdown. It renders no input wrapper, border, or selected-value token. Typeahead and Tokenizer compose it for standard fields.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Use Typeahead or Tokenizer for standard fields; they wrap BaseTypeahead with input chrome and selected-value rendering it intentionally omits.',
      },
      {
        guidance: true,
        description:
          'Name the bare combobox with `label` when it shows no visible label, or point your visible `<label htmlFor>` at its `id`, and provide a custom input wrapper for focus treatment, border, and layout.',
      },
      {
        guidance: true,
        description:
          'Pass anchorRef pointing to your wrapper so the dropdown positions against your custom input chrome, not just the bare input element.',
      },
      {
        guidance: false,
        description:
          'Expect input chrome or selected-value rendering. BaseTypeahead is an engine; the caller owns those visible parts.',
      },
      {
        guidance: false,
        description:
          'Use BaseTypeahead when Typeahead or Tokenizer would suffice; the extra wrapper and styling work is only justified for truly custom compositions.',
      },
      {
        guidance: true,
        description:
          'Rely on Escape to cancel pending source work: it hides the popup and calls searchSource.cancel. An answer that arrives later does not reopen the popup; it is kept for the next open.',
      },
    ],
  },
  props: [
    {
      name: 'searchSource',
      type: 'SearchSource<T>',
      description:
        'Data source providing search and bootstrap methods. `search(query, context)` may call `context.update(items)` to show matches it already has before it returns; the value it returns is the final list, and every list after the first for a query keeps the shown rows first and adds new rows after them. For a static array, use createStaticSource(items, {keywords?}) from @astryxdesign/core/Typeahead: it matches the label and keywords as a case-insensitive substring, and bootstrap returns all items.',
      required: true,
    },
    {
      name: 'value',
      type: 'T | null',
      description: 'Currently selected item.',
      required: true,
    },
    {
      name: 'onChange',
      type: '(item: T | null) => void',
      description: 'Called when the selection changes.',
      required: true,
    },
    {
      name: 'renderItem',
      type: '(item: T) => ReactNode',
      description: 'Custom render function for dropdown items.',
    },
    {
      name: 'placeholder',
      type: 'string',
      description: 'Input placeholder text.',
      default: "'Search…'",
    },
    {
      name: 'hasEntriesOnFocus',
      type: 'boolean',
      description: 'Show bootstrap results on focus before typing.',
      default: 'false',
    },
    {
      name: 'maxMenuItems',
      type: 'number',
      description: 'Maximum dropdown items to display.',
      default: '10',
    },
    {
      name: 'menuWidth',
      type: 'number',
      description:
        'Requested dropdown width in pixels before viewport clamping.',
    },
    {
      name: 'minQueryLength',
      type: 'number',
      description:
        'Minimum query length before the search source is queried. Below it no search runs and the menu stays closed.',
      default: '1',
    },
    {
      name: 'emptySearchText',
      type: 'ReactNode',
      description:
        'Content shown when the query matched nothing. Takes a ReactNode, so the dead end can carry a link or a create row. Announced in a polite live region as the text it renders, read from the DOM; aria-hidden parts stay out of both, and content that renders no text announces nothing. null counts as not given, like undefined, and falls through to the default; pass an empty string to render nothing.',
      default: "'No results found'",
    },
    {
      name: 'isDisabled',
      type: 'boolean',
      description: 'Whether the input is disabled.',
      default: 'false',
    },
    {
      name: 'isFocusableDisabled',
      type: 'boolean',
      description:
        'Keep a disabled input focusable with aria-disabled and readOnly so a caller-owned disabled reason remains discoverable. It blocks text entry, opening the results and picking a result, also from results that were open before it applied; Escape or Tab still closes them.',
      default: 'false',
    },
    {
      name: 'hasAutoFocus',
      type: 'boolean',
      description: 'Auto-focus the input on mount.',
      default: 'false',
    },
    {
      name: 'debounceMs',
      type: 'number',
      description:
        'Debounce delay in ms before triggering search. Set to 0 for synchronous sources, and for a source that shows local matches through `context.update` and delays its own server request.',
      default: '150',
    },
    {
      name: 'size',
      type: "'sm' | 'md' | 'lg'",
      description: 'Size used to scale dropdown option padding.',
      default: "'md'",
    },
    {
      name: 'anchorRef',
      type: 'RefObject<HTMLElement | null>',
      description:
        'Ref to the anchor element for dropdown positioning. If not provided, the input itself is used.',
    },
    {
      name: 'inputXStyle',
      type: 'StyleXStyles',
      description: 'Additional StyleX styles for the input element.',
    },
    {
      name: 'xstyle',
      type: 'StyleXStyles',
      description:
        'Standard BaseProps StyleX styles applied to the input. Must be a stylex.create() value, not an inline style object.',
    },
    {
      name: 'inputTabIndex',
      type: 'number',
      description:
        'Legacy input-specific alias for native tabIndex. When provided, it takes precedence; otherwise native tabIndex is preserved.',
    },
    {
      name: 'onKeyDown',
      type: '(e: React.KeyboardEvent<HTMLInputElement>) => void',
      description:
        'Additional keydown handler called before internal keyboard navigation. Call e.preventDefault() to skip internal handling.',
    },
    {
      name: 'query',
      type: 'string',
      description:
        'The typed query. When set, the field is controlled: it shows this text and reports every change through onChangeQuery, including a pick and a clear. Hold this value after a pick to keep the text. A change from outside does not move focus, and it does not open the listbox or announce a result count unless the field is enabled and has focus. Clearing this value while the field is focused does what emptying the field does: the listbox closes, or shows the focus entries with hasEntriesOnFocus.',
    },
    {
      name: 'defaultQuery',
      type: 'string',
      description:
        'Initial typed query when query is not set. Use this to restore a search without owning the text afterward.',
    },
    {
      name: 'onChangeQuery',
      type: '(query: string) => void',
      description:
        'Callback fired when the search query text changes, including a pick and a clear, so a controlled field stays in sync.',
    },
    {
      name: 'onOpenChange',
      type: '(isOpen: boolean) => void',
      description: 'Callback when the dropdown opens or closes.',
    },
    {
      name: 'menu',
      type: 'BaseTypeaheadMenu',
      description:
        "What the menu shows. role 'listbox' (default) is the result list; its optional render({listbox, query, isBusy, isEmptySearch, close}) places information such as a header or a hint around it, and anything a person acts on stays a result so the arrow keys reach it. role 'dialog' shows render({query, close}) in a dialog named by label that takes focus; Escape, an outside press or close() returns focus to where it was when the menu opened. Astryx owns the layer either way. Switching from listbox to dialog keeps the menu open: call handleRef.open() from onChange.",
    },
    {
      name: 'handleRef',
      type: 'React.Ref<BaseTypeaheadHandle>',
      description:
        'Imperative handle: open() opens the menu (a dialog at once; a listbox shows or loads its results) and close() closes it. There is no controlled open state; onOpenChange reports changes.',
    },
    {
      name: 'inputId',
      type: 'string',
      description:
        'Legacy input-specific alias for native id. When provided, it takes precedence; otherwise native id is preserved.',
    },
    {
      name: 'ariaDescribedBy',
      type: 'string',
      description:
        'Legacy input-specific alias for native aria-describedby. When provided, it takes precedence; otherwise the native attribute is preserved.',
    },
    {
      name: 'ariaLabelledBy',
      type: 'string',
      description:
        'Legacy input-specific alias for native aria-labelledby. When provided, it takes precedence; otherwise the native attribute is preserved.',
    },
    {
      name: 'label',
      type: 'string',
      description:
        "The input's accessible name, for a direct caller that shows no visible label. A composed owner's visible label, given through aria-labelledby, names the input instead.",
    },
  ],
};

export const docsZh = {
  name: 'BaseTypeahead',
  isHiddenFromOverview: true,
  displayName: 'Base Typeahead',
  description:
    '可组合的组合框引擎，提供裸输入框、搜索、键盘导航和带样式的结果下拉列表。它不渲染输入框包装、边框或已选值标记；Typeahead 和 Tokenizer 将其组合成标准字段。',
  props: [
    {
      name: 'searchSource',
      type: 'SearchSource<T>',
      description:
        '提供搜索和引导方法的数据源。`search(query, context)` 可调用 `context.update(items)` 先显示已有的匹配项；返回值是最终列表，同一查询在第一个列表之后的每个列表都保留已显示的行，并只在其后追加新行。对于静态数组，请使用 @astryxdesign/core/Typeahead 中的 createStaticSource(items, {keywords?})：它对标签和关键词进行不区分大小写的子串匹配，bootstrap 返回全部项目。',
      required: true,
    },
    {
      name: 'value',
      type: 'T | null',
      description: '当前选中的项目。',
      required: true,
    },
    {
      name: 'onChange',
      type: '(item: T | null) => void',
      description: '选择变更时调用。',
      required: true,
    },
    {
      name: 'renderItem',
      type: '(item: T) => ReactNode',
      description: '下拉列表项的自定义渲染函数。',
    },
    {
      name: 'placeholder',
      type: 'string',
      description: '输入框占位文本。',
      default: "'Search…'",
    },
    {
      name: 'hasEntriesOnFocus',
      type: 'boolean',
      description: '聚焦时在输入前显示引导结果。',
      default: 'false',
    },
    {
      name: 'maxMenuItems',
      type: 'number',
      description: '下拉列表显示的最大项目数。',
      default: '10',
    },
    {
      name: 'menuWidth',
      type: 'number',
      description: '视口限制前请求的下拉菜单像素宽度。',
    },
    {
      name: 'minQueryLength',
      type: 'number',
      description:
        '查询搜索源前的最小查询长度。低于该长度不会发起搜索，菜单保持关闭。',
      default: '1',
    },
    {
      name: 'emptySearchText',
      type: 'ReactNode',
      description:
        '查询无匹配结果时显示的内容。接受 ReactNode，因此可在无结果处放置链接或创建入口。会从 DOM 读取其渲染出的文本在礼貌性实时区域中播报；aria-hidden 的部分两处都不包含，不渲染任何文本的内容则不会播报。null 与 undefined 同样视为未提供，将回退到默认值；若要不渲染任何内容，请传入空字符串。',
      default: "'No results found'",
    },
    {
      name: 'isDisabled',
      type: 'boolean',
      description: '输入框是否被禁用。',
      default: 'false',
    },
    {
      name: 'isFocusableDisabled',
      type: 'boolean',
      description:
        '使用 aria-disabled 和只读状态保持禁用输入框可聚焦，以便访问调用方提供的禁用原因。它会阻止文本输入、打开结果列表和选择结果，在它生效前已打开的结果中也是如此；Escape 或 Tab 仍可关闭列表。',
      default: 'false',
    },
    {
      name: 'hasAutoFocus',
      type: 'boolean',
      description: '挂载时自动聚焦输入框。',
      default: 'false',
    },
    {
      name: 'debounceMs',
      type: 'number',
      description:
        '触发搜索前的防抖延迟（毫秒）。同步数据源，以及通过 `context.update` 显示本地匹配项并自行延迟服务器请求的数据源，设置为 0。',
      default: '150',
    },
    {
      name: 'size',
      type: "'sm' | 'md' | 'lg'",
      description: '用于调整下拉选项内边距的尺寸。',
      default: "'md'",
    },
    {
      name: 'anchorRef',
      type: 'RefObject<HTMLElement | null>',
      description: '用于下拉列表定位的锚点元素引用。未提供时使用输入框本身。',
    },
    {
      name: 'inputXStyle',
      type: 'StyleXStyles',
      description: '输入元素的附加 StyleX 样式。',
    },
    {
      name: 'xstyle',
      type: 'StyleXStyles',
      description: '应用于输入元素的标准 BaseProps StyleX 样式。',
    },
    {
      name: 'inputTabIndex',
      type: 'number',
      description:
        '原生 tabIndex 的旧输入专用别名。提供时优先；未提供时保留原生属性。',
    },
    {
      name: 'onKeyDown',
      type: '(e: React.KeyboardEvent<HTMLInputElement>) => void',
      description:
        '在内部键盘导航之前调用的附加 keydown 处理函数。调用 e.preventDefault() 可跳过内部处理。',
    },
    {
      name: 'query',
      type: 'string',
      description:
        '已输入的查询。设置后字段为受控：显示该文本，并通过 onChangeQuery 报告每一次变更（包括选择和清除），以便受控用法保持同步。选择后继续传入该值即可保留文本。从外部设置查询不会移动焦点；字段未聚焦或禁用时不会打开列表框，也不会播报结果数量。字段聚焦时将查询清空，效果与用户清空输入相同：列表框关闭，或在设置 hasEntriesOnFocus 时显示聚焦条目。',
    },
    {
      name: 'defaultQuery',
      type: 'string',
      description:
        '未设置 query 时的初始查询。用于恢复一次搜索，之后由字段自行管理文本。',
    },
    {
      name: 'onChangeQuery',
      type: '(query: string) => void',
      description:
        '搜索查询文本变更时触发的回调，包括选择和清除，以便受控字段保持同步。',
    },
    {
      name: 'onOpenChange',
      type: '(isOpen: boolean) => void',
      description: '下拉列表打开或关闭时的回调。',
    },
    {
      name: 'menu',
      type: 'BaseTypeaheadMenu',
      description:
        "菜单显示的内容。role 为 'listbox'（默认）时显示结果列表；可选的 render({listbox, query, isBusy, isEmptySearch, close}) 可在列表周围放置标题或提示等信息，用户可操作的内容仍需作为结果放在列表中，以便方向键可达。role 为 'dialog' 时在以 label 命名的对话框中显示 render({query, close})，并将焦点移入；按 Escape、点击外部或调用 close() 后焦点回到菜单打开时的位置。两种情况下图层都由 Astryx 管理。从 listbox 切换到 dialog 时菜单保持打开：在 onChange 中调用 handleRef.open()。",
    },
    {
      name: 'handleRef',
      type: 'React.Ref<BaseTypeaheadHandle>',
      description:
        '命令式句柄：open() 打开菜单（dialog 立即打开；listbox 显示或加载结果），close() 关闭菜单。没有受控的打开状态；onOpenChange 报告变化。',
    },
    {
      name: 'inputId',
      type: 'string',
      description:
        '原生 id 的旧输入专用别名。提供时优先；未提供时保留原生属性。',
    },
    {
      name: 'ariaDescribedBy',
      type: 'string',
      description:
        '原生 aria-describedby 的旧输入专用别名。提供时优先；未提供时保留原生属性。',
    },
    {
      name: 'ariaLabelledBy',
      type: 'string',
      description:
        '原生 aria-labelledby 的旧输入专用别名。提供时优先；未提供时保留原生属性。',
    },
    {
      name: 'label',
      type: 'string',
      description:
        '输入框的可访问名称，供不显示可见标签的直接调用方使用。组合方通过 aria-labelledby 提供的可见标签优先为输入框命名。',
    },
  ],
};

export const docsDense = {
  name: 'BaseTypeahead',
  isHiddenFromOverview: true,
  displayName: 'Base Typeahead',
  description:
    'Composable combobox engine providing a bare input and a styled result dropdown. Callers own input chrome and selected-value presentation.',
  usage: {
    bestPractices: [
      {
        guidance: true,
        description:
          'Use Typeahead or Tokenizer for standard fields; they add the input chrome and selected-value rendering BaseTypeahead omits.',
      },
      {
        guidance: true,
        description:
          'Name it with `label`, or a visible `<label htmlFor>` pointing at its `id`, plus a custom wrapper with focus treatment, border, and layout.',
      },
      {
        guidance: true,
        description:
          'Pass anchorRef to your wrapper so the dropdown positions against your input chrome, not the bare input.',
      },
      {
        guidance: false,
        description:
          'Expect input chrome or selected-value rendering. The caller owns those visible parts.',
      },
      {
        guidance: false,
        description:
          'Use BaseTypeahead when Typeahead or Tokenizer suffice; extra work only pays off for custom compositions.',
      },
      {
        guidance: true,
        description:
          'Rely on Escape to cancel pending source work (calls searchSource.cancel); a late answer does not reopen the popup, it waits for the next open.',
      },
    ],
  },
  propDescriptions: {
    searchSource: 'Data source w/ search+bootstrap methods. Static array: createStaticSource(items, {keywords?}) from @astryxdesign/core/Typeahead (case-insensitive substring on label+keywords; bootstrap = all).',
    value: 'Currently selected item.',
    onChange: 'Fired on selection change.',
    renderItem: 'Custom dropdown item render.',
    placeholder: 'Input placeholder.',
    hasEntriesOnFocus: 'Bootstrap results on focus.',
    maxMenuItems: 'Max dropdown items.',
    menuWidth: 'Requested px width before viewport clamping.',
    minQueryLength:
      'Min query length before searching. Menu stays closed below it.',
    emptySearchText: 'Content when the query matched nothing. ReactNode.',
    isDisabled: 'Whether input disabled.',
    isFocusableDisabled:
      'Keeps disabled input focusable; blocks text entry, opening and picking, also from an already-open list (Escape/Tab close it).',
    hasAutoFocus: 'Auto-focus on mount.',
    debounceMs: 'Search debounce ms. 0 for sync.',
    size: 'Dropdown option padding size.',
    anchorRef: 'Anchor for dropdown positioning. Defaults to input.',
    inputXStyle: 'Additional StyleX styles for input.',
    xstyle: 'Standard BaseProps StyleX styles for input.',
    inputTabIndex:
      'Legacy tabIndex alias; defined alias wins, otherwise native tabIndex passes through.',
    onKeyDown:
      'Keydown before internal nav. preventDefault() skips internal handling.',
    query:
      'Controlled typed query. Reports every change through onChangeQuery, including a pick and a clear. Hold it after a pick to keep the text. Setting it from outside does not move focus. While the field is unfocused or disabled, it does not open the listbox or announce a result count.',
    defaultQuery: 'Initial typed query when query is not set.',
    onChangeQuery: 'Fired on query text change, including a pick and a clear.',
    onOpenChange: 'Fired on dropdown open/close.',
    menu: "Menu content: {role:'listbox', render?({listbox,query,isBusy,isEmptySearch,close})} (info around the list; actions stay results) | {role:'dialog', label, render({query,close})} (takes focus; close returns focus to opener, else input). Astryx owns the layer. open() from onChange keeps it open across a role switch.",
    handleRef:
      'Handle: open(), close(). No controlled isOpen; onOpenChange reports.',
    inputId:
      'Legacy id alias; defined alias wins, otherwise native id passes through.',
    ariaDescribedBy:
      'Legacy aria-describedby alias; defined alias wins, otherwise native attribute passes through.',
    ariaLabelledBy:
      'Legacy aria-labelledby alias; defined alias wins, otherwise native attribute passes through.',
    label:
      'Accessible name when no visible label shows; a composed owner names it through aria-labelledby instead.',
  },
};
