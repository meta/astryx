// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'PowerSearch',
  displayName: 'Power Search',
  category: 'Form Controls',
  keywords: [
    'powersearch',
    'search',
    'searchbar',
    'filter',
    'filterbar',
    'faceted',
    'querybuilder',
    'structured',
    'omnibar',
  ],
  props: [
    {
      name: 'config',
      type: 'PowerSearchConfig',
      description:
        'Configuration defining available fields, operators, and their value types.',
      required: true,
    },
    {
      name: 'filters',
      type: 'ReadonlyArray<PowerSearchFilter>',
      description: 'Currently active filters.',
      required: true,
    },
    {
      name: 'onChange',
      type: "(filters: ReadonlyArray<PowerSearchFilter>, changeType: 'add' | 'edit' | 'remove', index: number) => void",
      description:
        "Called when filters change. changeType is 'add', 'edit', or 'remove'. index is the affected filter's position.",
      required: true,
    },
    {
      name: 'label',
      type: 'string',
      description: 'Accessible label for the search input.',
      default: "'Search'",
    },
    {
      name: 'isLabelHidden',
      type: 'boolean',
      description: 'Visually hides the label while keeping it accessible.',
      default: 'true',
    },
    {
      name: 'placeholder',
      type: 'string',
      description: 'Placeholder text shown when no filters are selected.',
      default: "'Search…'",
    },
    {
      name: 'hasAutoFocus',
      type: 'boolean',
      description: 'Auto-focus the input on mount.',
      default: 'false',
    },
    {
      name: 'hasClear',
      type: 'boolean',
      description:
        'Show a clear-all button that removes every editable filter. Read-only filters stay.',
      default: 'true',
    },
    {
      name: 'isReadOnly',
      type: 'boolean',
      description: 'Prevent adding, editing, or removing filters.',
      default: 'false',
    },
    {
      name: 'isDisabled',
      type: 'boolean',
      description: 'Disables the entire component.',
      default: 'false',
    },
    {
      name: 'disabledMessage',
      type: 'string',
      description:
        'Explains why the search is disabled. With isDisabled, shows a tooltip on hover/keyboard focus and keeps the input focusable via aria-disabled (input stays blocked). Use this instead of wrapping a disabled PowerSearch in Tooltip. Disabled controls swallow the hover events an external Tooltip needs.',
    },
    {
      name: 'status',
      type: "{type: 'warning' | 'error' | 'success', message?: string}",
      description: 'Validation status object with type and optional message.',
    },
    {
      name: 'startIcon',
      type: 'ReactNode | IconType',
      description:
        'Icon to display at the start of the input, before any filter tokens; pass a built-in meaning such as \'search\' (see `astryx docs icons`), an icon component, or an icon element. Forwarded to the internal Tokenizer.',
      slotElements: [{__element: 'Icon', props: {icon: 'search', size: 'sm'}}],
    },
    {
      name: 'statusVariant',
      type: "'attached' | 'detached' | 'tooltip'",
      description:
        'How the status message is placed relative to the input. attached overlaps directly below the input (bordered treatment); detached floats below as a separate element with spacing; tooltip reveals the message in an info-tip button.',
      default: "'attached'",
    },
    {
      name: 'maxTokenLength',
      type: 'number',
      description: 'Max character length for filter value display in tokens.',
      default: '40',
    },
    {
      name: 'maxOperatorMenuItems',
      type: 'number',
      description:
        'Maximum suggestions shown in string and entity value typeaheads. Does not affect the main field search menu or enum value menus.',
      default: '10',
    },
    {
      name: 'maxSearchResults',
      type: 'number',
      description:
        'Max ranked results for a non-empty query. Does not affect a field value editor. Browsing with an empty query shows up to 1,000 fields.',
      default: '10',
    },
    {
      name: 'menuWidth',
      type: 'number',
      description:
        'Width in pixels for the main field/search menu; it never shrinks below the input width. Does not affect field value editors.',
    },
    {
      name: 'popoverSaveButtonLabel',
      type: 'string',
      description: 'Label for the save button in the edit popover.',
      default: "'Apply'",
    },
    {
      name: 'timezoneID',
      type: 'string',
      description:
        'IANA zone a date-only date_absolute value, and each absolute part of a date_range, is read and written in: the day shows, edits and stores (as that midnight) in it; unset, a day is its UTC day. A date_absolute with isDateOnly: false shows and edits its date and time in it; unset, in the viewer\'s zone. E.g. "America/New_York". Date values are written in the InternationalizationProvider calendar, such as calendar="persian"; filter values stay Unix seconds.',
    },
    {
      name: 'handleRef',
      type: 'Ref<PowerSearchHandle>',
      description:
        'Imperative handle with focusTypeahead() and blurTypeahead() methods.',
    },
    {
      name: 'endContent',
      type: 'ReactNode',
      description:
        'Content to display at the end of the input row. Useful for action buttons or other controls.',
      slotElements: [
        {__element: 'Icon', props: {icon: 'chevronDown', size: 'sm'}},
        {__element: 'Badge', props: {label: '3'}},
      ],
    },
    {
      name: 'resultCount',
      type: 'number | string',
      description:
        'Number of results matching the current filters. When a number, formatted as "N results". When a string, displayed as-is. Changes are announced to screen readers via a polite live region.',
    },
    {
      name: 'size',
      type: "'sm' | 'md' | 'lg'",
      description: 'Size of the search input and tokens. Without it, takes the surrounding size (from a SizeProvider, ButtonGroup, Toolbar, or InputGroup), else md.',
      default: "'md'",
    },
    {
      name: 'components',
      type: 'PowerSearchComponents',
      description:
        "Per-type overrides for the filter token and the filter editor. Keys are operator value types, such as 'string', 'enum' or 'date_absolute'. An entry's Token replaces the token for filters of that type, and its Editor replaces the editor content. An override can render the exported PowerSearchToken and PowerSearchFilterEditor; with no override, PowerSearch renders its own token.",
    },
    {
      name: 'tokenOverflowBehavior',
      type: "'none' | 'unfocusedInline' | 'unfocusedLayer'",
      description:
        'Controls how tokens overflow when the container is too narrow. Forwarded to Tokenizer.',
      default: "'none'",
    },
    {
      name: 'onFocus',
      type: '(e: React.FocusEvent) => void',
      description: 'Fires when focus enters the search input.',
    },
    {
      name: 'onBlur',
      type: '(e: React.FocusEvent) => void',
      description: 'Fires when focus leaves the search input.',
    },
    {
      name: 'xstyle',
      type: 'StyleXStyles',
      description:
        'StyleX styles for layout customization. Must be a stylex.create() value.',
    },
    {
      name: 'presentation',
      type: "'popover' | 'bottom-sheet' | 'adaptive' | 'width-adaptive'",
      description:
        'Draft option: width-adaptive shows a counted Filters button below the theme md breakpoint measured on the allocated control width. This candidate is pending a maintainer decision and is not a stable option. The button opens an anchored non-modal popover with the applied filters. The inline field remains at wider widths. How the field presents filter editing. adaptive (the default) uses the bottom sheet on compact touch screens and the popover otherwise, resolved the same way Selector resolves it; the server render and the hydrating render are the popover. popover is the tokenizer field with its typeahead and the editor popover on every device. bottom-sheet makes the whole field, on every device, one trigger showing display-only filter tokens: it opens a Filters sheet listing the filters as rows that edit or remove a filter, with Add filter, Done, and Clear all (which asks first and keeps read-only filters); an Add filter sheet with the fields (or the content search with inline suggestions) opens above it, and a value step that stages operator → value and confirms from its footer opens above that. Dismissing a step reveals the one beneath. The flow edits a draft: adding, editing and removing filters and Clear all change the draft, and onChange is called when Done applies it, once per edit in order; dismissing the flow with a changed draft asks before discarding it. List values edit through the Tokenizer\'s own sheet. In the sheet presentation menuWidth and tokenOverflowBehavior have no surface to act on and warn in development. Pass presentation="popover" to keep the tokenizer field and the editor popover on every device.',
      default: "'adaptive'",
    },
  ],
  examples: [
    {
      label: 'Suggest complete filters from a typed value',
      code: `import type {PowerSearchConfig} from '@astryxdesign/core/PowerSearch';

// isValueOnlyMatchAllowed: typing "fiction" with no field label offers
// "Genre is Fiction", and typing "jane" asks the owner source and offers
// "Owner is any of Jane Doe". A field shows at most three such rows. A field
// with more ends with "More Genre matching 'fiction'", which opens Genre's
// editor. An editor that searches, such as the owner's, opens on the text.
const config: PowerSearchConfig = {
  name: 'Books',
  fields: [
    {
      key: 'genre',
      label: 'Genre',
      operators: [
        {
          key: 'is',
          label: 'is',
          value: {type: 'enum', values: genres},
          isValueOnlyMatchAllowed: true,
        },
      ],
    },
    {
      key: 'owner',
      label: 'Owner',
      operators: [
        {
          key: 'is_any_of',
          label: 'is any of',
          value: {type: 'entity_list', searchSource: peopleSource},
          isValueOnlyMatchAllowed: true,
        },
      ],
    },
  ],
};
<PowerSearch config={config} filters={filters} onChange={setFilters} />`,
    },
    {
      label: 'Keep the popover on every device',
      code: `import type {PowerSearchFilter} from '@astryxdesign/core/PowerSearch';

const [filters, setFilters] = useState<readonly PowerSearchFilter[]>([]);
<PowerSearch
  config={config}
  filters={filters}
  onChange={next => setFilters(next)}
  presentation="popover"
/>`,
    },
  ],
  // `config` and `filters` are custom values the docsite preview cannot
  // generate automatically. Keep this small, but include an initial token so
  // the Properties tab demonstrates a realistic controlled PowerSearch.
  playground: {
    defaults: {
      config: {
        name: 'IssueSearch',
        fields: [
          {
            key: 'status',
            label: 'Status',
            defaultOperator: 'is',
            operators: [
              {
                key: 'is',
                label: 'is',
                value: {
                  type: 'enum',
                  values: [
                    {value: 'open', label: 'Open'},
                    {value: 'closed', label: 'Closed'},
                  ],
                },
              },
            ],
          },
          {
            key: 'title',
            label: 'Title',
            defaultOperator: 'contains',
            operators: [
              {key: 'contains', label: 'contains', value: {type: 'string'}},
            ],
          },
        ],
      },
      filters: [
        {
          field: 'status',
          operator: 'is',
          value: {type: 'enum', value: 'open'},
        },
      ],
    },
  },
  components: [
    {
      name: "PowerSearchToken",
      displayName: "PowerSearch Token",
      description:
        "The exported filter token: a pill that shows the filter's field and operator, then its value in bold (in a locale whose token message is not the label, a space, then the value, the full text as one label). Render it from a custom `components.Token` override to start from a working token. Its action and remove buttons are named by all the text it shows. PowerSearch's own token, used for a filter type with no override, is a separate implementation: it writes some values differently (a number with no grouping or units, \"...\" for a cut value, \"{n} items\" for a long list of people), keeps focus where it is during a press, shows a single person's photo, follows PowerSearch's `size`, and says that it opens the editor.",
      props: [
        {name: "config", type: "PowerSearchConfig", description: "The search configuration.", required: true},
        {name: "filter", type: "PowerSearchFilter", description: "The filter the token shows.", required: true},
        {name: "field", type: "PowerSearchField", description: "The filter field.", required: true},
        {name: "operator", type: "PowerSearchOperator", description: "The filter operator.", required: true},
        {name: "maxLength", type: "number", description: "The token's text budget (PowerSearch's maxTokenLength). The value gets what is left after the field and operator labels, and at least 10 characters: a longer text, choice, absolute date, date range or one-item list ends in \"…\"; a list whose text is longer, or a choice list under an operator that is not a choice list with two or more items, reads as its count.", required: true},
        {name: "onClick", type: "() => void", description: "Called when the token is activated. PowerSearch passes its edit handler, which opens the editor, or applies a filter whose operator takes no value; it passes it only for a filter a person can edit. Without it the token has no action."},
        {name: "onRemove", type: "() => void", description: "Removes the filter. PowerSearch passes it when it passes onClick; without it the token has no remove button."},
        {name: "isDisabled", type: "boolean", description: "Whether the token is disabled: its action and remove buttons stay focusable and do nothing. PowerSearch passes no onClick or onRemove while it is disabled."},
        {name: "timezoneID", type: "string", description: "The zone the field reads date values in; see PowerSearch timezoneID."},
      ],
    },
    {
      name: "PowerSearchFilterEditor",
      displayName: "PowerSearch Filter Editor",
      description:
        "The built-in filter editor's controls: field, operator and value controls with save and cancel. Render it from a custom `components.Editor` override to reuse them. PowerSearch's `maxOperatorMenuItems` and a typed opening query do not reach it.",
      props: [
        {name: "config", type: "PowerSearchConfig", description: "The search configuration.", required: true},
        {name: "filter", type: "PartialFilter", description: "The filter being created or edited.", required: true},
        {name: "mode", type: "'create' | 'edit'", description: "Whether the editor creates a filter or edits one. Only edit offers Delete, and not when read-only.", required: true},
        {name: "onSave", type: "(filter: PowerSearchFilter | null) => void", description: "Called with the saved filter, or with null when Delete removes it.", required: true},
        {name: "onCancel", type: "() => void", description: "Called when Cancel, or Escape pressed inside the editor, leaves it without saving.", required: true},
        {name: "saveButtonLabel", type: "string", description: "Label of the save button.", default: "'Apply' (localized)"},
        {name: "isReadOnly", type: "boolean", description: "Whether the filter is read-only: the field, operator and value controls are disabled and Delete does not show.", default: "false"},
        {name: "timezoneID", type: "string", description: "The zone the field reads date values in. PowerSearch passes its own timezoneID.", default: "the UTC day for a date-only value; the viewer's zone for a date and time"},
      ],
    },
  ],
  usage: {
    description:
      'PowerSearch is a structured filter bar where each token represents a field, operator, and value. Use it for complex multi-dimensional filtering when users need to combine multiple search criteria. For simple single-field search, use a text input instead. Host `data-*` attributes, `data-testid` included, reach the primary control: the combobox input in the popover presentation and the trigger button in the sheet presentation. The exported `PowerSearchToken` and `PowerSearchFilterEditor`, which a `components.Token` or `components.Editor` override can render, pass them to the token and the editor root.',
    anatomy: [
      {
        name: 'Label',
        required: false,
        description:
          "Names the search field for assistive technology. Defaults to the localized 'Search' and is visually hidden unless isLabelHidden is false.",
      },
      {
        name: 'Filter tokens',
        required: false,
        description:
          'One token per filter, reading field, operator and value. Activating a token opens its editor, except for an operator that takes no value. A remove button follows it unless the field is read-only or disabled, or the filter is read-only.',
      },
      {
        name: 'Search input',
        required: true,
        description:
          'The combobox after the tokens. Typing lists fields, field-and-operator pairs and value matches. Choosing a field opens the editor; a value match or an operator that takes no value adds the filter at once.',
      },
      {
        name: 'Filter editor',
        required: false,
        description:
          'A popover that picks the operator and the value and applies them. For a built-in token it opens as a dialog named by the token text.',
      },
      {
        name: 'Clear all',
        required: false,
        description:
          'Removes every editable filter and keeps read-only ones. Shows while hasClear is set, the field is neither read-only nor disabled, and an editable filter exists.',
      },
      {
        name: 'End content',
        required: false,
        description:
          'The result count, endContent and the status icon, at the end of the field.',
      },
      {
        name: 'Sheet trigger and sheets',
        required: false,
        description:
          'In the bottom-sheet presentation the field is one button with display-only tokens. It opens the Filters sheet when a filter exists or the field is read-only, otherwise the Add filter sheet; a value step opens above them.',
      },
    ],
    bestPractices: [
      {
        guidance: true,
        description:
          'Define clear, descriptive field names and aliases so users can quickly find the filter they need.',
      },
      {
        guidance: true,
        description:
          'Provide a result count to give users feedback on how their filters affect the data set.',
      },
      {
        guidance: false,
        description:
          'Use PowerSearch for simple keyword searches; a standard text input is more appropriate for single-field lookups.',
      },
      {
        guidance: false,
        description:
          'Wrap a disabled PowerSearch in Tooltip to explain why it is disabled; disabled controls swallow the hover events the wrapper needs. Use the disabledMessage prop instead.',
      },
    ],
  },
  theming: {
    targets: [{className: 'astryx-power-search'}],
    vars: [
      {
        name: '--_power-search-sheet-hit-inset',
        description:
          "Outset of the invisible hit area of the touch sheet's icon-sized actions (the Filters header's Add filter and each row's remove button), applied to a ::after overlay. 0 on a fine pointer; negative on a coarse one, which grows the action to a 44px touch target without changing what is drawn.",
        default: '0px',
        private: true,
      },
      {
        name: '--_power-search-sheet-hit-content',
        description:
          'Whether the touch sheet\'s invisible hit overlay exists. `none` on a fine pointer, so no ::after is generated and hover still reaches the action; `""` on a coarse one, where the overlay provides the 44px touch target.',
        default: 'none',
        private: true,
      },
    ],
  },
};

// -------------------------------------------------------
// Auto-generated translations below. Do not edit manually.
// Regenerate with the dense compression protocol.
// See .context/decisions/dense-compression-protocol.md
// -------------------------------------------------------

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docsZh = {
  name: 'PowerSearch',
  displayName: 'Power Search',
  props: [
    {
      name: 'config',
      type: 'PowerSearchConfig',
      description: '定义可用字段、运算符及其值类型的配置。',
      required: true,
    },
    {
      name: 'filters',
      type: 'ReadonlyArray<PowerSearchFilter>',
      description: '当前活跃的过滤器。',
      required: true,
    },
    {
      name: 'onChange',
      type: "(filters: ReadonlyArray<PowerSearchFilter>, changeType: 'add' | 'edit' | 'remove', index: number) => void",
      description:
        "当过滤器变更时调用。changeType 为 'add'、'edit' 或 'remove'。index 为受影响的过滤器位置。",
      required: true,
    },
    {
      name: 'label',
      type: 'string',
      description: '搜索输入框的无障碍标签。',
      default: "'Search'",
    },
    {
      name: 'isLabelHidden',
      type: 'boolean',
      description: '视觉上隐藏标签，同时保持无障碍性。',
      default: 'true',
    },
    {
      name: 'placeholder',
      type: 'string',
      description: '未选择过滤器时显示的占位文本。',
      default: "'Search…'",
    },
    {
      name: 'hasAutoFocus',
      type: 'boolean',
      description: '挂载时自动聚焦输入框。',
      default: 'false',
    },
    {
      name: 'hasClear',
      type: 'boolean',
      description: '显示清除全部按钮，移除可编辑的过滤器，保留只读过滤器。',
      default: 'true',
    },
    {
      name: 'isReadOnly',
      type: 'boolean',
      description: '阻止添加、编辑或移除过滤器。',
      default: 'false',
    },
    {
      name: 'isDisabled',
      type: 'boolean',
      description: '禁用整个组件。',
      default: 'false',
    },
    {
      name: 'disabledMessage',
      type: 'string',
      description:
        '说明搜索被禁用的原因。与 isDisabled 一起使用时，在悬停或键盘聚焦时显示提示，并通过 aria-disabled 让输入框保持可聚焦（输入仍被阻止）。请用它代替用 Tooltip 包裹禁用的 PowerSearch：禁用的控件会吞掉外层 Tooltip 需要的悬停事件。',
    },
    {
      name: 'status',
      type: "{type: 'warning' | 'error' | 'success', message?: string}",
      description: '带有类型和可选消息的验证状态对象。',
    },
    {
      name: 'startIcon',
      type: 'ReactNode | IconType',
      description:
        '在输入框开头（筛选 token 之前）显示的图标，转发给内部的 Tokenizer；可传内置含义（如 \'search\'，见 `astryx docs icons`）、图标组件或图标元素。',
    },
    {
      name: 'statusVariant',
      type: "'attached' | 'detached' | 'tooltip'",
      description:
        '状态消息相对于输入框的放置方式。attached 直接叠加在输入框下方（带边框处理）；detached 作为独立元素浮于下方并留有间距；tooltip 在状态图标的提示气泡中显示消息。',
      default: "'attached'",
    },
    {
      name: 'maxTokenLength',
      type: 'number',
      description: '令牌中过滤器值显示的最大字符长度。',
      default: '40',
    },
    {
      name: 'maxOperatorMenuItems',
      type: 'number',
      description:
        '字符串和实体值预输入菜单中显示的最大建议数。不影响主字段搜索菜单或枚举值菜单。',
      default: '10',
    },
    {
      name: 'maxSearchResults',
      type: 'number',
      description:
        '非空查询的最大排名结果数。不影响字段值编辑器。使用空查询浏览时最多显示 1,000 个字段。',
      default: '10',
    },
    {
      name: 'menuWidth',
      type: 'number',
      description:
        '主字段/搜索菜单的像素宽度，不会小于输入框宽度。不影响字段值编辑器。',
    },
    {
      name: 'popoverSaveButtonLabel',
      type: 'string',
      description: '编辑弹出窗口中保存按钮的标签。',
      default: "'Apply'",
    },
    {
      name: 'timezoneID',
      type: 'string',
      description:
        '仅日期的 date_absolute 值及 date_range 的每个绝对端点读写所用的 IANA 时区：该日在此时区显示、编辑并以其午夜存储；未设置时为 UTC 日。isDateOnly: false 的 date_absolute 值在此时区显示并编辑其日期和时间；未设置时为查看者所在时区。例如 "America/New_York"。日期值使用 InternationalizationProvider 的历法（如 calendar="persian"）显示；筛选值仍为 Unix 秒数。',
    },
    {
      name: 'handleRef',
      type: 'Ref<PowerSearchHandle>',
      description:
        '提供 focusTypeahead() 和 blurTypeahead() 方法的命令式句柄。',
    },
    {
      name: 'endContent',
      type: 'ReactNode',
      description: '显示在输入行末尾的内容。适用于操作按钮或其他控件。',
    },
    {
      name: 'resultCount',
      type: 'number | string',
      description:
        '匹配当前过滤器的结果数量。数字类型时格式化为"N results"。字符串类型时按原样显示。数量变化会通过 polite 实时区域向屏幕阅读器播报。',
    },
    {
      name: 'size',
      type: "'sm' | 'md' | 'lg'",
      description: '搜索输入框和标记的尺寸。未设置时使用外层尺寸（来自 SizeProvider、ButtonGroup、Toolbar 或 InputGroup），否则为 md。',
      default: "'md'",
    },
    {
      name: 'components',
      type: 'PowerSearchComponents',
      description:
        "按值类型覆盖筛选标记和筛选编辑器。键为运算符的值类型，例如 'string'、'enum' 或 'date_absolute'。条目的 Token 替换该类型筛选的标记，Editor 替换编辑器内容。覆盖可以渲染导出的 PowerSearchToken 和 PowerSearchFilterEditor；没有覆盖时，PowerSearch 渲染自己的标记。",
    },
    {
      name: 'tokenOverflowBehavior',
      type: "'none' | 'unfocusedInline' | 'unfocusedLayer'",
      description: '容器过窄时标记如何溢出。转发给 Tokenizer。',
      default: "'none'",
    },
    {
      name: 'onFocus',
      type: '(e: React.FocusEvent) => void',
      description: '焦点进入搜索输入框时触发。',
    },
    {
      name: 'onBlur',
      type: '(e: React.FocusEvent) => void',
      description: '焦点离开搜索输入框时触发。',
    },
    {
      name: 'xstyle',
      type: 'StyleXStyles',
      description: '用于布局自定义的 StyleX 样式。必须是 stylex.create() 值。',
    },
    {
      name: 'presentation',
      type: "'popover' | 'bottom-sheet' | 'adaptive'",
      description:
        '字段如何呈现筛选编辑。adaptive（默认）在紧凑触摸屏上使用底部面板，其他情况使用 popover，解析方式与 Selector 相同；服务端渲染和水合期间的渲染均为 popover。popover 在所有设备上为带有预输入和编辑弹出层的标记字段。bottom-sheet 在所有设备上将整个字段变为一个显示只读筛选标记的触发按钮——点按后打开列出筛选项的「筛选」面板，每行可编辑或移除筛选（含添加筛选、完成、全部清除；全部清除会先确认，并保留只读筛选）；列出字段（或带内联建议的内容搜索）的「添加筛选」面板在其上方打开，按运算符 → 值暂存并在底部确认的取值步骤再在其上方打开。关闭某一步会露出下方的那一步。整个流程编辑的是草稿：添加、编辑、移除筛选和全部清除都只改动草稿，点按「完成」应用草稿时才按编辑顺序逐次触发 onChange；草稿有改动时关闭流程会先询问是否放弃。列表值通过 Tokenizer 自身的面板编辑。在底部面板呈现中，menuWidth 和 tokenOverflowBehavior 没有作用对象，并会在开发环境中发出警告。传入 presentation="popover" 可在所有设备上保留标记字段和编辑弹出层。',
      default: "'adaptive'",
    },
  ],
  usage: {
    description:
      'PowerSearch is a structured filter bar where each token represents a field, operator, and value. Use it for complex multi-dimensional filtering when users need to combine multiple search criteria. For simple single-field search, use a text input instead.',
    anatomy: [
      {
        name: '标签',
        required: false,
        description:
          '为辅助技术命名搜索字段。默认为本地化的「搜索」，除非 isLabelHidden 为 false，否则在视觉上隐藏。',
      },
      {
        name: '筛选标记',
        required: false,
        description:
          '每个筛选一个标记，显示字段、运算符和值。激活标记会打开其编辑器（不取值的运算符除外）。除非字段为只读或已禁用，或筛选为只读，标记后带有移除按钮。',
      },
      {
        name: '搜索输入框',
        required: true,
        description:
          '标记之后的组合框。输入时列出字段、字段与运算符组合以及值匹配。选择字段会打开编辑器；选择值匹配或不取值的运算符会直接添加筛选。',
      },
      {
        name: '筛选编辑器',
        required: false,
        description:
          '用于选择运算符和值并应用的弹出层。编辑内置标记时，它是以标记文本命名的对话框。',
      },
      {
        name: '全部清除',
        required: false,
        description:
          '移除所有可编辑筛选并保留只读筛选。设置 hasClear、字段既非只读也未禁用且存在可编辑筛选时显示。',
      },
      {
        name: '末尾内容',
        required: false,
        description: '字段末尾的结果数量、endContent 和状态图标。',
      },
      {
        name: '面板触发按钮和面板',
        required: false,
        description:
          '在底部面板呈现中，字段是一个显示只读标记的按钮。存在筛选或字段为只读时它打开「筛选」面板，否则打开「添加筛选」面板；取值步骤在其上方打开。',
      },
    ],
    bestPractices: [
      {
        guidance: true,
        description:
          'Define clear, descriptive field names and aliases so users can quickly find the filter they need.',
      },
      {
        guidance: true,
        description:
          'Provide a result count to give users feedback on how their filters affect the data set.',
      },
      {
        guidance: false,
        description:
          'Use PowerSearch for simple keyword searches; a standard text input is more appropriate for single-field lookups.',
      },
      {
        guidance: false,
        description:
          'Wrap a disabled PowerSearch in Tooltip to explain why it is disabled; disabled controls swallow the hover events the wrapper needs. Use the disabledMessage prop instead.',
      },
    ],
  },
  components: [
    {
      name: 'PowerSearchToken',
      displayName: 'PowerSearch Token',
      description:
        '导出的筛选标记：先显示筛选条件的字段和运算符，再以粗体显示值（在标记消息不是“标签、空格、值”这一形式的语言中，整段文本作为一个标签显示）。在自定义 `components.Token` 覆盖中渲染它，可从一个可用的标记开始。它的操作按钮和移除按钮以它显示的全部文本命名。PowerSearch 在没有覆盖的值类型上渲染自己的标记，那是另一套实现：部分值的写法不同（数字不分组、不带单位，截断的值以“...”结尾，人员列表过长时显示为“{n} items”），按下时焦点保持不动，单个人员会显示头像，跟随 PowerSearch 的 `size`，并表明它会打开编辑器。',
      props: [
        {name: 'config', type: 'PowerSearchConfig', description: '搜索配置。', required: true},
        {name: 'filter', type: 'PowerSearchFilter', description: '标记显示的筛选条件。', required: true},
        {name: 'field', type: 'PowerSearchField', description: '筛选字段。', required: true},
        {name: 'operator', type: 'PowerSearchOperator', description: '筛选运算符。', required: true},
        {name: 'maxLength', type: 'number', description: '标记的文本长度预算（PowerSearch 的 maxTokenLength）。值使用扣除字段和运算符标签后剩余的长度，至少 10 个字符：更长的文本、选项、绝对日期、日期范围或单项列表以“…”结尾；文本更长的列表，或运算符不是选项列表时含两项及以上的选项列表，显示为数量。', required: true},
        {name: 'onClick', type: '() => void', description: '激活标记时调用。PowerSearch 传入它的编辑处理函数：打开编辑器，或直接应用运算符不需要值的筛选条件；它只为可编辑的筛选条件传入。没有它时标记没有操作。'},
        {name: 'onRemove', type: '() => void', description: '移除筛选条件。PowerSearch 在传入 onClick 时传入它；没有它时标记没有移除按钮。'},
        {name: 'isDisabled', type: 'boolean', description: '标记是否禁用：操作按钮和移除按钮仍可获得焦点，但不执行任何操作。PowerSearch 禁用时不传入 onClick 或 onRemove。'},
        {name: 'timezoneID', type: 'string', description: '字段读取日期值所用的时区；见 PowerSearch 的 timezoneID。'},
      ],
    },
    {
      name: 'PowerSearchFilterEditor',
      displayName: 'PowerSearch Filter Editor',
      description:
        '内置筛选编辑器的控件：字段、运算符和值控件，以及保存和取消。在自定义 `components.Editor` 覆盖中渲染它可复用这些控件。PowerSearch 的 `maxOperatorMenuItems` 和输入的初始查询不会传给它。',
      props: [
        {name: 'config', type: 'PowerSearchConfig', description: '搜索配置。', required: true},
        {name: 'filter', type: 'PartialFilter', description: '正在创建或编辑的筛选条件。', required: true},
        {name: 'mode', type: "'create' | 'edit'", description: '编辑器是创建筛选条件还是编辑已有条件。只有 edit 提供删除，只读时除外。', required: true},
        {name: 'onSave', type: '(filter: PowerSearchFilter | null) => void', description: '以保存的筛选条件调用；删除时以 null 调用。', required: true},
        {name: 'onCancel', type: '() => void', description: '通过取消，或在编辑器内按 Escape，不保存而离开编辑器时调用。', required: true},
        {name: 'saveButtonLabel', type: 'string', description: '保存按钮的标签。', default: "'Apply'（本地化）"},
        {name: 'isReadOnly', type: 'boolean', description: '禁用字段、运算符和值控件，并隐藏删除。', default: 'false'},
        {name: 'timezoneID', type: 'string', description: '字段读取日期值所用的时区。PowerSearch 传入它自己的 timezoneID。', default: '仅日期的值按 UTC 日；日期和时间按查看者的时区'},
      ],
    },
  ],
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  description:
    'Structured filter bar where each token represents filter (field+operator+value). Users select fields from typeahead dropdown, configure operators+values in edit popover, manage filters as removable tokens.',
  usage: {
    description:
      'PowerSearch is a structured filter bar where each token represents a field, operator, and value. Use it for complex multi-dimensional filtering when users need to combine multiple search criteria. For simple single-field search, use a text input instead. Host data-* attrs (data-testid incl.) reach the primary control: combobox input (popover) or trigger button (sheet); PowerSearchToken/PowerSearchFilterEditor pass them to token/editor root.',
    anatomy: [
      {
        name: 'Label',
        required: false,
        description:
          "Field name for AT; default localized 'Search', visually hidden.",
      },
      {
        name: 'Filter tokens',
        required: false,
        description:
          'field+operator+value; opens editor (not for no-value operators); remove button unless field read-only/disabled or filter read-only.',
      },
      {
        name: 'Search input',
        required: true,
        description:
          'Combobox listing fields, field+operator pairs, value matches; a field opens the editor, a value match or no-value operator adds at once.',
      },
      {
        name: 'Filter editor',
        required: false,
        description:
          'Popover picking operator+value; a dialog named by token text when editing a built-in token.',
      },
      {
        name: 'Clear all',
        required: false,
        description:
          'hasClear on an editable field; removes editable filters, keeps read-only.',
      },
      {
        name: 'End content',
        required: false,
        description: 'Result count, endContent, status icon.',
      },
      {
        name: 'Sheet trigger and sheets',
        required: false,
        description:
          'bottom-sheet: one button w/ display-only tokens; opens Filters (a filter exists or read-only) or Add filter; value step above.',
      },
    ],
    bestPractices: [
      {
        guidance: true,
        description:
          'Define clear, descriptive field names and aliases so users can quickly find the filter they need.',
      },
      {
        guidance: true,
        description:
          'Provide a result count to give users feedback on how their filters affect the data set.',
      },
      {
        guidance: false,
        description:
          'Use PowerSearch for simple keyword searches; a standard text input is more appropriate for single-field lookups.',
      },
      {
        guidance: false,
        description:
          'Wrap a disabled PowerSearch in Tooltip to explain why it is disabled; disabled controls swallow the hover events the wrapper needs. Use the disabledMessage prop instead.',
      },
    ],
  },
  propDescriptions: {
    config: 'Configuration defining available fields, operators, value types.',
    filters: 'Currently active filters.',
    onChange:
      "Called on filter change. changeType is 'add', 'edit', or 'remove'. index is affected filter position.",
    label: 'Accessible label for search input.',
    isLabelHidden: 'Visually hides label while keeping accessible.',
    placeholder: 'Text shown when no filters selected.',
    hasAutoFocus: 'Auto-focus input on mount.',
    hasClear:
      'Show clear-all button; removes editable filters, keeps read-only ones.',
    isReadOnly: 'Prevent adding, editing, or removing filters.',
    isDisabled: 'Disables entire component.',
    status: 'Validation status object w/ type + optional message.',
    startIcon:
      'Icon at input start, before filter tokens. Forwarded to internal Tokenizer; built-in meaning OK, e.g. \'search\' (`astryx docs icons`), or icon component/element.',
    statusVariant:
      'How status message is placed: attached overlaps below input; detached floats below w/ spacing; tooltip shows on status icon.',
    maxTokenLength: 'Max char length for filter value display in tokens.',
    maxOperatorMenuItems:
      'Max suggestions in string/entity value typeaheads; excludes main field search + enum menus.',
    maxSearchResults:
      'Max ranked results for a non-empty query; excludes value editors.',
    menuWidth:
      'Main field/search menu width in pixels; never narrower than the input. Excludes value editors.',
    components:
      'Per-value-type Token/Editor overrides, e.g. {enum: {Token}}. An override can render the exported PowerSearchToken, PowerSearchFilterEditor; with none, PowerSearch renders its own token.',
    popoverSaveButtonLabel: 'Label for save button in edit popover.',
    timezoneID:
      'IANA zone a date-only value reads and writes in; unset, its UTC day. Dates show in the provider calendar.',
    handleRef:
      'Imperative handle w/ focusTypeahead() + blurTypeahead() methods.',
    endContent:
      'Content at end of input row. Useful for action buttons or controls.',
    resultCount:
      'Result count matching current filters. Number formatted as "N results"; string displayed as-is.',
    size: 'Search input+token size; else surrounding size (SizeProvider/ButtonGroup/Toolbar/InputGroup), else md.',
    xstyle:
      'StyleX styles for layout customization. Must be stylex.create() value.',
    presentation:
      "'adaptive' (default: sheet on compact touch, else popover; SSR/hydration render popover) | 'popover' (tokenizer field + editor popover, every device) | 'bottom-sheet' (one trigger with display-only tokens + stacked Filters / Add filter / value sheets; rows remove inline; Clear all confirms, keeps read-only; list values via Tokenizer's sheet). Sheet: menuWidth/tokenOverflowBehavior inert (dev warning). presentation=\"popover\" keeps the popover on every device.",
    disabledMessage: 'why disabled; w/ isDisabled shows tooltip on hover/focus, input stays focusable via aria-disabled; use instead of Tooltip wrapper',
    tokenOverflowBehavior: 'how tokens overflow a narrow container; forwarded to Tokenizer',
    onFocus: 'focus enters the search input',
    onBlur: 'focus leaves the search input',
  },
  components: [
    {
      name: 'PowerSearchToken',
      description:
        "exported filter token (field and operator, then the value in bold; one full-text label where the locale's token message is not 'label, space, value'); render it from a custom components.Token override; action and remove buttons are named by all its text; PowerSearch's own token is separate (numbers with no grouping or units, '...' cut, '{n} items' for a long list of people, keeps focus on press, a single person's photo, follows size, says it opens the editor)",
      propDescriptions: {
        config: 'the search config',
        filter: 'the filter the token shows',
        field: 'the filter field',
        operator: 'the filter operator',
        maxLength: 'text budget (maxTokenLength); value gets the rest after the labels, min 10; text, choice, absolute date, range or one-item list ends in "…"; a longer list of two or more items, or a choice list under a non-list operator from two items, reads as a count',
        onClick: 'token activated; PowerSearch passes its edit handler (opens the editor, or applies a no-value filter) for an editable filter only',
        onRemove: 'removes the filter; passed with onClick',
        isDisabled: 'buttons stay focusable and inert; PowerSearch passes no onClick/onRemove while disabled',
        timezoneID: 'zone the field reads dates in; see PowerSearch timezoneID',
      },
    },
    {
      name: 'PowerSearchFilterEditor',
      description:
        'built-in filter editor controls (field, operator, value + save/cancel); render from a custom components.Editor override to reuse them; maxOperatorMenuItems and the typed opening query do not reach it',
      propDescriptions: {
        config: 'the search config',
        filter: 'the filter being created or edited',
        mode: 'create or edit; only edit offers Delete, unless read-only',
        onSave: 'called with the saved filter, or null on Delete',
        onCancel: 'Cancel, or Escape inside the editor, left without saving',
        saveButtonLabel: "save button label; default localized 'Apply'",
        isReadOnly: 'disables field, operator and value controls; hides Delete',
        timezoneID: "zone the field reads dates in; PowerSearch passes its own; default UTC day (date-only), viewer's zone (date and time)",
      },
    },
  ],
};
