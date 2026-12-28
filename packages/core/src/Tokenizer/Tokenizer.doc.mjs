// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'Tokenizer',
  displayName: 'Tokenizer',
  category: 'Form Controls',
  keywords: [
    'tokenizer',
    'multiselect',
    'multi-select',
    'chips',
    'tags',
    'combobox',
    'autocomplete',
    'taginput',
    'chipinput',
  ],
  playground: {
    // `value` is a required array of custom items the preview cannot
    // auto-generate; without a default the properties tab shows the
    // missing-props placeholder instead of the field. `searchSource` and
    // `onChange` are supplied by the preview's own fallbacks.
    defaults: {
      label: 'Tags',
      placeholder: 'Search...',
      value: [
        {id: '1', label: 'Design'},
        {id: '2', label: 'Engineering'},
      ],
    },
  },
  props: [
    {
      name: 'label',
      type: 'string',
      description: 'Accessible label for the input.',
      required: true,
    },
    {
      name: 'searchSource',
      type: 'SearchSource<T>',
      description:
        'Data source providing search and bootstrap methods. `search(query, context)` may call `context.update(items)` to show matches it already has before it returns; the value it returns is the final list, and every list after the first for a query keeps the shown rows first and adds new rows after them.',
      required: true,
    },
    {
      name: 'value',
      type: 'T[]',
      description: 'Array of currently selected items.',
      required: true,
    },
    {
      name: 'onChange',
      type: '(items: T[], change: TokenizerChange<T>) => void',
      description:
        "Called when selection changes. The change argument names the affected item and its type: 'add', 'create' or 'remove'. Tokenizer never emits the 'reorder' member of TokenizerChange. Clear all and a bottom-sheet Save can change several items but report one change; Clear all names the last item it removes. Compare items with the previous value to find every change. Additions and removals (including Backspace on an empty input) are announced to screen readers via a polite live region.",
      required: true,
    },
    {
      name: 'placeholder',
      type: 'string',
      description:
        'Input placeholder text. Only shown when no tokens are selected.',
    },
    {
      name: 'maxEntries',
      type: 'number',
      description:
        'Maximum number of selections allowed. At the limit the input is visually hidden but stays focusable, so Backspace still removes the last token.',
    },
    {
      name: 'hasClear',
      type: 'boolean',
      description: 'Show a clear-all button for bulk removal of all tokens.',
      default: 'false',
    },
    {
      name: 'renderToken',
      type: '(item: T, onRemove: () => void) => ReactNode',
      description:
        'Custom render function for selected tokens. Default renders Token with label and onRemove.',
    },
    {
      name: 'renderItem',
      type: '(item: T) => ReactNode',
      description:
        'Custom render function for dropdown items. Default renders TypeaheadItem.',
    },
    {
      name: 'isDisabled',
      type: 'boolean',
      description:
        'Disables the input and all token interactions. The input keeps its tab stop: it is announced as disabled (aria-disabled), is read-only, and opens and picks nothing. With tokenOverflowBehavior="unfocusedLayer", the placeholder of the collapsed field keeps that tab stop.',
      default: 'false',
    },
    {
      name: 'htmlName',
      type: 'string',
      description:
        'The HTML name attribute for form submissions. Renders one hidden input per selected item id. A disabled Tokenizer renders none, so it submits nothing.',
    },
    {
      name: 'disabledMessage',
      type: 'string',
      description:
        'Explains why the tokenizer is disabled. With isDisabled, shows a tooltip on hover/keyboard focus and keeps the input focusable via aria-disabled (input stays blocked). Use this instead of wrapping a disabled Tokenizer in Tooltip, so the reason is attached to the field itself.',
    },
    {
      name: 'status',
      type: "{type: 'warning' | 'error' | 'success', message?: string}",
      description:
        'Validation status object with type and message for error/warning/success states.',
    },
    {
      name: 'statusVariant',
      type: "'attached' | 'detached' | 'tooltip'",
      description:
        'How the status message is placed relative to the input. attached overlaps directly below the input (bordered treatment); detached floats below as a separate element with spacing; tooltip reveals the message in an info-tip button.',
      default: "'attached'",
    },
    {
      name: 'isLabelHidden',
      type: 'boolean',
      description: 'Visually hides the label while keeping it accessible.',
      default: 'false',
    },
    {
      name: 'description',
      type: 'string',
      description: 'Helper text displayed below the label.',
    },
    {
      name: 'isRequired',
      type: 'boolean',
      description: 'Marks the field as required.',
      default: 'false',
    },
    {
      name: 'isOptional',
      type: 'boolean',
      description: 'Shows an optional indicator on the label.',
      default: 'false',
    },
    {
      name: 'labelTooltip',
      type: 'string',
      description: 'Tooltip text shown on the label.',
    },
    {
      name: 'hasEntriesOnFocus',
      type: 'boolean',
      description:
        'Show bootstrap results on focus before typing. After a pick from that list, the input keeps focus and the list stays open with the next choice active, while another choice remains.',
      default: 'false',
    },
    {
      name: 'maxMenuItems',
      type: 'number',
      description:
        'Maximum number of search results to display. The hasCreate entry is offered on top of them, so a menu can show one more than this.',
      default: '10',
    },
    {
      name: 'menuWidth',
      type: 'number',
      description:
        'Fixed dropdown width in pixels. The menu never shrinks below its anchor width.',
    },
    {
      name: 'minQueryLength',
      type: 'number',
      description:
        'Minimum query length before the search source is queried. Below it no search runs, and the menu stays closed — unless hasCreate is set, in which case the "Create ..." entry is still offered, being derived from the typed text rather than fetched for it.',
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
      name: 'hasAutoFocus',
      type: 'boolean',
      description: 'Auto-focus the input on mount.',
      default: 'false',
    },
    {
      name: 'size',
      type: "'sm' | 'md' | 'lg'",
      description:
        "Input and token size. Inside an InputGroup the group's size applies instead. Without size it takes the surrounding size context (for example a Toolbar's size), else md.",
      default: "'md'",
    },
    {
      name: 'debounceMs',
      type: 'number',
      description:
        'Debounce delay in ms before triggering search. Set to 0 for synchronous sources, and for a source that shows local matches through `context.update` and delays its own server request.',
      default: '150',
    },
    {
      name: 'hasCreate',
      type: 'boolean',
      description:
        "Allow users to create new tokens from free-text input. When true, a \"Create\" option appears in the dropdown for typed text that doesn't match existing results. The onChange change type is 'create' for these items. A created item is {id: text, label: text}; map it in onChange when your item type needs more fields.",
      default: 'false',
    },
    {
      name: 'defaultQuery',
      type: 'string',
      description:
        'The typed text the field starts with. Read once, when the field mounts: the inline input holds it and its first focus searches it. In the sheet presentation, the closed field shows it and the first open starts with it. Change the text later with handleRef.setQuery().',
    },
    {
      name: 'onChangeQuery',
      type: '(query: string) => void',
      description:
        'Callback fired when the typed text changes: typing, a pick that empties it, a close the person makes in the sheet, and handleRef.setQuery().',
    },
    {
      name: 'startIcon',
      type: 'ReactNode | IconType',
      description:
        "Icon to display at the start of the input, before any tokens; pass a built-in meaning such as 'search' (see `astryx docs icons`), an icon component, or an icon element.",
      slotElements: [{__element: 'Icon', props: {icon: 'search', size: 'sm'}}],
    },
    {
      name: 'alignWrappedTokens',
      type: 'boolean',
      description:
        'Reserve a column for the start icon so wrapped rows begin under the first token. A collapsed overflow row shows only the tokens that fit beside the icon. No effect without a start icon or in a single-line InputGroup row.',
      default: 'false',
    },
    {
      name: 'endContent',
      type: 'ReactNode',
      description:
        'Content to display at the end of the input row. Useful for buttons, result counts, or other controls.',
      slotElements: [
        {__element: 'Icon', props: {icon: 'chevronDown', size: 'sm'}},
        {__element: 'Badge', props: {label: '3'}},
      ],
    },
    {
      name: 'handleRef',
      type: 'React.Ref<TokenizerHandle>',
      description:
        'Imperative handle exposing focus(), blur(), open(), close() and setQuery(text). open() and close() drive the inline menu. In the sheet presentation, open() opens the sheet as a press on the field does, and close() does nothing, so unsaved picks in the sheet are never discarded from code. setQuery(text) sets the typed text and reports it through onChangeQuery; it does not change the selection or move focus. Inline, a focused, enabled field searches the text at once, otherwise the next focus does; called from onChange, it sets the text that stays after the pick. In the sheet presentation, the closed field shows the text as plain text after any tokens, in place of the placeholder and as part of its accessible description, and the next open starts its search with it; an open sheet shows it at once in its search field and searches it as typed text, so focus moves to the search field only when that search removes the focused row. It works before or after open() in the same handler, and while the sheet is still closing. A close the person makes clears the text.',
    },
    {
      name: 'menu',
      type: 'BaseTypeaheadMenu',
      description:
        "What the menu shows. role 'listbox' (default) is the result list; its optional render({listbox, query, isBusy, isEmptySearch, close}) places information such as a header or a hint around it, and anything a person acts on stays a result so the arrow keys reach it. role 'dialog' shows render({query, close}) in a dialog named by label that takes focus; Escape, an outside press or close() returns focus to where it was when the menu opened. Astryx owns the layer either way. Switching from listbox to dialog keeps the menu open: call handleRef.open() from onChange. The sheet presentation keeps its own sheet and ignores it.",
    },
    {
      name: 'onOpenChange',
      type: '(isOpen: boolean) => void',
      description:
        'Called when the inline menu opens or closes. It reports changes only; drive the menu with handleRef. Not called by the sheet presentation.',
    },
    {
      name: 'width',
      type: 'SizeValue',
      description:
        'Width of the field (number = pixels, string used as-is, e.g. "100%"). Sizes the whole field (label, control, and status) so they stay aligned.',
    },
    {
      name: 'tokenOverflowBehavior',
      type: "'none' | 'unfocusedInline' | 'unfocusedLayer'",
      description:
        'Controls how tokens overflow when the container is too narrow.',
      default: "'none'",
    },
    {
      name: 'onFocus',
      type: '(e: React.FocusEvent) => void',
      description:
        'Fires when focus enters the field from outside it: the input, a token control, the clear button or the sheet trigger.',
    },
    {
      name: 'onBlur',
      type: '(e: React.FocusEvent) => void',
      description: 'Fires when focus leaves the field entirely.',
    },
    {
      name: 'onKeyDown',
      type: '(e: KeyboardEvent<HTMLElement>) => void',
      description:
        "Key handler. It receives keys from the input and from the field's other controls (the clear button and tokens); in the sheet presentation, from the trigger button. On the input it runs after the built-in key handling, so it cannot cancel navigation, selection or token editing there. Keys on the clear button and tokens reach it first: preventDefault() on Enter there cancels that button's action.",
    },
    {
      name: 'containerXstyle',
      type: 'StyleXStyles',
      description:
        'StyleX styles for the field container (label, control, and status together). No effect inside InputGroup (style the InputGroup instead) or in a `horizontal-labels` FormLayout. Root `xstyle`, `className`, and `style` are not accepted.',
    },
    {
      name: 'containerClassName',
      type: 'string',
      description:
        'Class name for the field container. Same targeting as `containerXstyle`.',
    },
    {
      name: 'containerStyle',
      type: 'CSSProperties',
      description:
        'Inline styles for the field container. Same targeting as `containerXstyle`.',
    },
    {
      name: 'controlXstyle',
      type: 'StyleXStyles',
      description:
        'StyleX styles for the visual control box: the element that paints the border and background and holds icons and end controls. Never the native input.',
    },
    {
      name: 'controlClassName',
      type: 'string',
      description: 'Class name for the visual control box.',
    },
    {
      name: 'controlStyle',
      type: 'CSSProperties',
      description: 'Inline styles for the visual control box.',
    },
    {
      name: 'presentation',
      type: "'popover' | 'bottom-sheet' | 'adaptive'",
      description:
        'How the field presents its choices. adaptive (the default) uses the bottom sheet on compact touch screens and the popover otherwise, resolved the same way Selector resolves it; the server render and the hydrating render are the popover. popover is the inline combobox with its anchored suggestion menu on every device. bottom-sheet replaces it on every device with a field showing the selected tokens, whose trigger opens one tall modal sheet: a search row on top, full-width checkbox rows that keep their place while the sheet is open, a Create row with hasCreate, and a footer pinned in every state with a confirmed Clear all and Save; the sheet edits a draft, so onChange fires once, when Save commits it, and a swipe, scrim or Escape close of a changed draft asks before discarding. In the sheet presentation the field box holds the trigger, the tokens and endContent, and keeps the box, theming target and focus ring of the inline field; the trigger is the control: ref, id, aria-* and data-* reach it, and ref receives the trigger button there, so type it Ref<HTMLInputElement | HTMLButtonElement>, which the component accepts (TokenizerProps keeps its released input ref type). endContent sits at the inline end of the field and renderToken renders its tokens, as in the inline field; their own controls act without opening the sheet. renderItem, hasClear (the sheet has its own Clear all), hasEntriesOnFocus, menuWidth, menu, onOpenChange, tokenOverflowBehavior (the field wraps its tokens) and hasAutoFocus have no surface in the sheet, and the field warns once in development when they are passed. Pass presentation="popover" to keep the inline field and those props on every device.',
      default: "'adaptive'",
    },
  ],
  theming: {
    targets: [
      {
        className: 'astryx-tokenizer',
        visualProps: ['size', 'status'],
        states: ['disabled'],
      },
    ],
  },
  usage: {
    description:
      'Tokenizer is a multi-select input that lets users search, select, and manage multiple items displayed as removable chips. Use it when users need to build a set of selections from a searchable data source, like adding team members, applying tags, or choosing filters.',
    accessibility: [
      {
        name: 'Keyboard',
        category: 'Keyboard',
        description:
          "Tab into the field focuses the input, even when focus first lands on a token's remove button. Shift+Tab from the input reaches each token's remove button. Backspace on an empty input removes the last token and announces it; if a composing component has locked that token, nothing is removed.",
      },
    ],
    bestPractices: [
      {
        guidance: true,
        description:
          'Write a placeholder that tells users what they can search for, such as "Search people..." or "Add tags...", so the input is not a blank mystery.',
      },
      {
        guidance: true,
        description:
          'Set maxEntries when the number of selections should be bounded, like limiting a review to 5 approvers.',
      },
      {
        guidance: true,
        description:
          'Use hasCreate for free-form tagging where users need to enter values that do not exist in the search source.',
      },
      {
        guidance: true,
        description:
          'Show validation status with the status prop so users know immediately when a selection is missing or invalid.',
      },
      {
        guidance: true,
        description:
          'Use inside InputGroup only when the tokenizer needs a short prefix or suffix addon as part of one decorated input surface; the grouped row stays single-line, so keep selections few (maxEntries) or use tokenOverflowBehavior to summarize them.',
      },
      {
        guidance: false,
        description:
          "Don't use Tokenizer for single-item selection; use Typeahead instead. Tokenizer is for building sets of two or more items.",
      },
      {
        guidance: false,
        description:
          'Avoid applying custom colors to individual tokens inside a Tokenizer; use the default token style for visual consistency across the set.',
      },
      {
        guidance: false,
        description:
          "Don't hide the label; every Tokenizer needs a visible label so users understand what they are selecting. Use isLabelHidden only when surrounding context makes the purpose obvious.",
      },
      {
        guidance: false,
        description:
          'Wrap a disabled Tokenizer in Tooltip to explain why it is disabled; a wrapper Tooltip does not describe the field. Use the disabledMessage prop instead, which attaches the reason to the field itself.',
      },
    ],
    anatomy: [
      {
        name: 'Label',
        required: true,
        description:
          'The visible text above the input describing what the user is selecting. Also used as the accessible name.',
      },
      {
        name: 'Token chips',
        required: false,
        description:
          'Removable chips representing each selected item. Each chip shows a label and a remove button.',
      },
      {
        name: 'Search input',
        required: true,
        description:
          'The text input where users type to search the data source. At maxEntries it is visually hidden but stays focusable.',
      },
      {
        name: 'Dropdown menu',
        required: false,
        description:
          'The search results list that appears below the input as the user types.',
      },
      {
        name: 'Spinner',
        required: false,
        description:
          'Loading indicator shown at the end of the field while a search is in flight.',
      },
      {
        name: 'End content',
        required: false,
        description:
          'A trailing slot after the input for action buttons, counts, or other controls.',
      },
      {
        name: 'Clear button',
        required: false,
        description:
          'A button that removes all selected tokens at once. Shown when hasClear is true and tokens are present.',
      },
      {
        name: 'Status icon',
        required: false,
        description:
          'Error, warning, or success icon at the end of the field. With statusVariant tooltip it is a button that reveals the status message.',
      },
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docsZh = {
  name: 'Tokenizer',
  displayName: 'Tokenizer',
  props: [
    {
      name: 'label',
      type: 'string',
      description:
        '\u8f93\u5165\u6846\u7684\u65e0\u969c\u788d\u6807\u7b7e\u3002',
      required: true,
    },
    {
      name: 'searchSource',
      type: 'SearchSource<T>',
      description:
        '提供搜索和引导方法的数据源。`search(query, context)` 可调用 `context.update(items)` 先显示已有的匹配项；返回值是最终列表，同一查询在第一个列表之后的每个列表都保留已显示的行，并只在其后追加新行。',
      required: true,
    },
    {
      name: 'value',
      type: 'T[]',
      description:
        '\u5f53\u524d\u5df2\u9009\u9879\u76ee\u7684\u6570\u7ec4\u3002',
      required: true,
    },
    {
      name: 'onChange',
      type: '(items: T[], change: TokenizerChange<T>) => void',
      description:
        "选择变更时调用。change 参数给出受影响的项目及其类型：'add'、'create' 或 'remove'。Tokenizer 不会发出 TokenizerChange 中的 'reorder' 成员。「全部清除」和底部面板的「保存」可能改变多个项目，但只报告一次变更；「全部清除」给出的是最后移除的项目。如需找出每一项变更，请将 items 与之前的值比较。",
      required: true,
    },
    {
      name: 'placeholder',
      type: 'string',
      description:
        '\u8f93\u5165\u6846\u5360\u4f4d\u6587\u672c\u3002\u4ec5\u5728\u672a\u9009\u62e9\u4efb\u4f55\u6807\u8bb0\u65f6\u663e\u793a\u3002',
    },
    {
      name: 'maxEntries',
      type: 'number',
      description:
        '允许的最大选择数量。达到限制时输入框在视觉上隐藏，但仍可获得焦点，因此按 Backspace 仍会移除最后一个标记。',
    },
    {
      name: 'hasClear',
      type: 'boolean',
      description:
        '\u663e\u793a\u5168\u90e8\u6e05\u9664\u6309\u94ae\uff0c\u7528\u4e8e\u6279\u91cf\u79fb\u9664\u6240\u6709\u6807\u8bb0\u3002',
      default: 'false',
    },
    {
      name: 'renderToken',
      type: '(item: T, onRemove: () => void) => ReactNode',
      description:
        '\u5df2\u9009\u6807\u8bb0\u7684\u81ea\u5b9a\u4e49\u6e32\u67d3\u51fd\u6570\u3002\u9ed8\u8ba4\u6e32\u67d3\u5e26\u6709 label \u548c onRemove \u7684 Token\u3002',
    },
    {
      name: 'renderItem',
      type: '(item: T) => ReactNode',
      description:
        '\u4e0b\u62c9\u5217\u8868\u9879\u7684\u81ea\u5b9a\u4e49\u6e32\u67d3\u51fd\u6570\u3002\u9ed8\u8ba4\u6e32\u67d3 TypeaheadItem\u3002',
    },
    {
      name: 'isDisabled',
      type: 'boolean',
      description:
        '\u7981\u7528\u8f93\u5165\u6846\u548c\u6240\u6709\u6807\u8bb0\u4ea4\u4e92\u3002',
      default: 'false',
    },
    {
      name: 'htmlName',
      type: 'string',
      description:
        '用于表单提交的 HTML name 属性。为每个已选项目的 id 渲染一个隐藏输入。禁用的 Tokenizer 不渲染这些输入，因此不提交任何内容。',
    },
    {
      name: 'disabledMessage',
      type: 'string',
      description:
        '说明 Tokenizer 被禁用的原因。与 isDisabled 一起使用时，在悬停或键盘聚焦时显示提示，并通过 aria-disabled 让输入框保持可聚焦（输入仍被阻止）。请用它代替用 Tooltip 包裹禁用的 Tokenizer，使原因关联到字段本身。',
    },
    {
      name: 'status',
      type: "{type: 'warning' | 'error' | 'success', message?: string}",
      description:
        '\u9a8c\u8bc1\u72b6\u6001\u5bf9\u8c61\uff0c\u5305\u542b\u7c7b\u578b\u548c\u6d88\u606f\uff0c\u7528\u4e8e\u9519\u8bef/\u8b66\u544a/\u6210\u529f\u72b6\u6001\u3002',
    },
    {
      name: 'statusVariant',
      type: "'attached' | 'detached' | 'tooltip'",
      description:
        '状态消息相对于输入框的放置方式。attached 直接叠加在输入框下方（带边框处理）；detached 作为独立元素浮于下方并留有间距；tooltip 在状态图标的提示气泡中显示消息。',
      default: "'attached'",
    },
    {
      name: 'isLabelHidden',
      type: 'boolean',
      description:
        '\u89c6\u89c9\u9690\u85cf\u6807\u7b7e\uff0c\u540c\u65f6\u4fdd\u6301\u5176\u53ef\u8bbf\u95ee\u6027\u3002',
      default: 'false',
    },
    {
      name: 'description',
      type: 'string',
      description:
        '\u663e\u793a\u5728\u6807\u7b7e\u4e0b\u65b9\u7684\u8f85\u52a9\u6587\u672c\u3002',
    },
    {
      name: 'isRequired',
      type: 'boolean',
      description: '\u5c06\u5b57\u6bb5\u6807\u8bb0\u4e3a\u5fc5\u586b\u3002',
      default: 'false',
    },
    {
      name: 'isOptional',
      type: 'boolean',
      description:
        '\u5728\u6807\u7b7e\u4e0a\u663e\u793a\u53ef\u9009\u6307\u793a\u5668\u3002',
      default: 'false',
    },
    {
      name: 'labelTooltip',
      type: 'string',
      description:
        '\u6807\u7b7e\u4e0a\u663e\u793a\u7684\u5de5\u5177\u63d0\u793a\u6587\u672c\u3002',
    },
    {
      name: 'hasEntriesOnFocus',
      type: 'boolean',
      description:
        '\u805a\u7126\u65f6\u5728\u8f93\u5165\u524d\u663e\u793a\u5f15\u5bfc\u7ed3\u679c\u3002从该列表中选择一项后，只要还有其他选项，输入框保持焦点，列表保持打开，并激活下一项。',
      default: 'false',
    },
    {
      name: 'maxMenuItems',
      type: 'number',
      description:
        '下拉列表显示的最大搜索结果数。“创建 ...”条目会在此之外额外提供，因此菜单可能比该数量多显示一项。',
      default: '10',
    },
    {
      name: 'menuWidth',
      type: 'number',
      description: '下拉菜单的固定像素宽度。菜单不会小于其锚点宽度。',
    },
    {
      name: 'minQueryLength',
      type: 'number',
      description:
        '查询搜索源前的最小查询长度。低于该长度不会发起搜索，菜单保持关闭；但设置 hasCreate 时仍会提供“创建 ...”条目——该条目由输入的文本推导而来，并非通过搜索获取。',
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
      name: 'hasAutoFocus',
      type: 'boolean',
      description:
        '\u6302\u8f7d\u65f6\u81ea\u52a8\u805a\u7126\u8f93\u5165\u6846\u3002',
      default: 'false',
    },
    {
      name: 'size',
      type: "'sm' | 'md' | 'lg'",
      description:
        '输入框和标记的尺寸。在 InputGroup 内则使用该组的尺寸。未设置 size 时，使用外层的尺寸上下文（例如 Toolbar 的尺寸），否则为 md。',
      default: "'md'",
    },
    {
      name: 'debounceMs',
      type: 'number',
      description:
        '触发搜索前的防抖延迟（毫秒）。同步数据源，以及通过 `context.update` 显示本地匹配项并自行延迟服务器请求的数据源，设置为 0。',
      default: '150',
    },
    {
      name: 'defaultQuery',
      type: 'string',
      description:
        '字段初始的输入文本。仅在字段挂载时读取一次：内联输入框显示它，并在首次获得焦点时搜索。在底部面板呈现中，关闭的字段显示它，首次打开时使用它。之后可用 handleRef.setQuery() 更改文本。',
    },
    {
      name: 'onChangeQuery',
      type: '(query: string) => void',
      description:
        '输入文本变更时触发的回调：键入、选中结果后清空文本、用户关闭底部面板，以及 handleRef.setQuery()。',
    },
    {
      name: 'startIcon',
      type: 'ReactNode | IconType',
      description:
        "在输入框开头（token 之前）显示的图标；可传内置含义（如 'search'，见 `astryx docs icons`）、图标组件或图标元素。",
    },
    {
      name: 'alignWrappedTokens',
      type: 'boolean',
      description:
        '为起始图标保留一列，使换行后的各行与第一个 token 对齐。收起的溢出行只显示起始图标旁放得下的 token。没有起始图标或在单行 InputGroup 中时无效。',
      default: 'false',
    },
    {
      name: 'endContent',
      type: 'ReactNode',
      description:
        '\u5728\u8f93\u5165\u884c\u672b\u5c3e\u663e\u793a\u7684\u5185\u5bb9\u3002\u9002\u7528\u4e8e\u6309\u94ae\u3001\u7ed3\u679c\u8ba1\u6570\u6216\u5176\u4ed6\u63a7\u4ef6\u3002',
    },
    {
      name: 'handleRef',
      type: 'React.Ref<TokenizerHandle>',
      description:
        '命令式句柄，提供 focus()、blur()、open()、close() 和 setQuery(text)。open() 和 close() 控制内联菜单。在底部面板呈现中，open() 会像点按字段一样打开底部面板，close() 不执行任何操作，因此代码永远不会丢弃底部面板中未保存的选择。setQuery(text) 设置输入文本并通过 onChangeQuery 报告；它不会更改选中项或移动焦点。内联时，已获得焦点且已启用的字段会立即搜索该文本，否则在下次获得焦点时搜索；在 onChange 中调用时，它设置选中后保留的文本。在底部面板呈现中，关闭的字段以纯文本显示该文本，位于已选标记之后，替代占位符，并作为字段无障碍描述的一部分；下次打开时以它开始搜索；已打开的底部面板会立即在其搜索框中显示并搜索它。在同一处理函数中，它在 open() 之前或之后调用都有效，底部面板仍在关闭时调用也有效。用户关闭底部面板会清除该文本。',
    },
    {
      name: 'menu',
      type: 'BaseTypeaheadMenu',
      description:
        "菜单显示的内容。role 为 'listbox'（默认）时显示结果列表；可选的 render({listbox, query, isBusy, isEmptySearch, close}) 可在列表周围放置标题或提示等信息，用户可操作的内容仍需作为结果放在列表中，以便方向键可达。role 为 'dialog' 时在以 label 命名的对话框中显示 render({query, close})，并将焦点移入；按 Escape、点击外部或调用 close() 后焦点回到菜单打开时的位置。两种情况下图层都由 Astryx 管理。从 listbox 切换到 dialog 时菜单保持打开：在 onChange 中调用 handleRef.open()。底部面板呈现保留自己的面板并忽略此属性。",
    },
    {
      name: 'onOpenChange',
      type: '(isOpen: boolean) => void',
      description:
        '内联菜单打开或关闭时调用。它只报告变化；请用 handleRef 控制菜单。底部面板呈现不会调用它。',
    },
    {
      name: 'containerXstyle',
      type: 'StyleXStyles',
      description:
        '字段容器（标签、控件和状态整体）的 StyleX 样式。在 InputGroup 内（请改为设置 InputGroup 的样式）或 `horizontal-labels` FormLayout 中无效。不接受根级 `xstyle`、`className` 和 `style`。',
    },
    {
      name: 'containerClassName',
      type: 'string',
      description: '字段容器的类名，作用目标同 `containerXstyle`。',
    },
    {
      name: 'containerStyle',
      type: 'CSSProperties',
      description: '字段容器的内联样式，作用目标同 `containerXstyle`。',
    },
    {
      name: 'controlXstyle',
      type: 'StyleXStyles',
      description:
        '可视控件框的 StyleX 样式：绘制边框和背景并包含图标与尾部控件的元素，而非原生输入元素。',
    },
    {
      name: 'controlClassName',
      type: 'string',
      description: '可视控件框的类名。',
    },
    {
      name: 'controlStyle',
      type: 'CSSProperties',
      description: '可视控件框的内联样式。',
    },
    {
      name: 'presentation',
      type: "'popover' | 'bottom-sheet' | 'adaptive'",
      description:
        '字段如何呈现选项。adaptive（默认）在紧凑触摸屏上使用底部面板，其他情况使用 popover，解析方式与 Selector 相同；服务端渲染和水合期间的渲染均为 popover。popover 在所有设备上为内联组合框及其锚定建议菜单。bottom-sheet 在所有设备上改为一个显示已选标记的字段，点按其中的触发按钮后打开一个高的模态底部面板——顶部为搜索行，下方为整行复选框行（面板打开期间位置保持不变），hasCreate 时有「创建」行，底部固定显示需确认的「全部清除」和「保存」；面板编辑的是草稿，onChange 仅在「保存」提交时触发一次，草稿有改动时滑动、点击遮罩或按 Escape 关闭会先询问是否放弃。在底部面板呈现中，字段框包含触发按钮、标记和 endContent，并保留内联字段的外框、主题目标和焦点环；触发按钮即为控件：ref、id、aria-* 和 data-* 都作用于它，ref 在该呈现中收到的是触发按钮，因此请将其类型声明为组件所接受的 Ref<HTMLInputElement | HTMLButtonElement>（TokenizerProps 保留已发布的输入框 ref 类型）。endContent 位于字段的行内末端，renderToken 渲染字段中的标记，与内联字段相同；其中的控件可直接操作，不会打开底部面板。renderItem、hasClear（底部面板自带“全部清除”）、hasEntriesOnFocus、menuWidth、menu、onOpenChange、tokenOverflowBehavior（字段会换行显示标记）和 hasAutoFocus 在底部面板中没有作用对象，传入时开发模式下会警告一次。传入 presentation="popover" 可在所有设备上保留内联字段和这些属性。',
      default: "'adaptive'",
    },
    {
      name: 'hasCreate',
      type: 'boolean',
      description:
        '允许用户从自由输入的文本创建新标记。为 true 时，对与现有结果不匹配的输入，下拉框中显示"Create"选项。这些项的 onChange 变更类型为 \'create\'。创建的项为 {id: text, label: text}；若条目类型需要更多字段，请在 onChange 中映射。',
      default: 'false',
    },
    {
      name: 'width',
      type: 'SizeValue',
      description:
        '字段宽度（数字为像素，字符串原样使用，如 "100%"）。设置整个字段（标签、控件和状态）的宽度，使三者保持对齐。',
    },
    {
      name: 'tokenOverflowBehavior',
      type: "'none' | 'unfocusedInline' | 'unfocusedLayer'",
      description: '容器过窄时标记的溢出方式。',
      default: "'none'",
    },
    {
      name: 'onFocus',
      type: '(e: React.FocusEvent) => void',
      description:
        '焦点从外部进入字段时触发：输入框、标记控件、清除按钮或底部面板触发器。',
    },
    {
      name: 'onBlur',
      type: '(e: React.FocusEvent) => void',
      description: '焦点完全离开字段时触发。',
    },
    {
      name: 'onKeyDown',
      type: '(e: KeyboardEvent<HTMLElement>) => void',
      description:
        '按键处理函数。接收来自输入框和字段其他控件（清除按钮和标记）的按键；在底部面板形态下接收来自触发按钮的按键。在输入框上它在内置按键处理之后运行，无法取消导航、选择或标记编辑；清除按钮和标记上的按键先到达它：在那里对 Enter 调用 preventDefault() 会取消该按钮的操作。',
    },
  ],
  theming: {
    targets: [
      {
        className: 'astryx-tokenizer',
        visualProps: ['size', 'status'],
        states: ['disabled'],
      },
    ],
  },
  usage: {
    description:
      'Tokenizer is a multi-select input that lets users search, select, and manage multiple items displayed as removable chips. Use it when users need to build a set of selections from a searchable data source, like adding team members, applying tags, or choosing filters.',
    accessibility: [
      {
        name: '键盘',
        category: 'Keyboard',
        description:
          '按 Tab 进入字段时焦点移到输入框，即使焦点先落在标记的移除按钮上也是如此。在输入框中按 Shift+Tab 可到达每个标记的移除按钮。在空输入框中按 Backspace 会移除最后一个标记并进行播报；如果组合组件锁定了该标记，则不会移除任何内容。',
      },
    ],
    bestPractices: [
      {
        guidance: true,
        description:
          'Write a placeholder that tells users what they can search for, such as "Search people..." or "Add tags...", so the input is not a blank mystery.',
      },
      {
        guidance: true,
        description:
          'Set maxEntries when the number of selections should be bounded, like limiting a review to 5 approvers.',
      },
      {
        guidance: true,
        description:
          'Use hasCreate for free-form tagging where users need to enter values that do not exist in the search source.',
      },
      {
        guidance: true,
        description:
          'Show validation status with the status prop so users know immediately when a selection is missing or invalid.',
      },
      {
        guidance: true,
        description:
          'Use inside InputGroup only when the tokenizer needs a short prefix or suffix addon as part of one decorated input surface; the grouped row stays single-line, so keep selections few (maxEntries) or use tokenOverflowBehavior to summarize them.',
      },
      {
        guidance: false,
        description:
          "Don't use Tokenizer for single-item selection; use Typeahead instead. Tokenizer is for building sets of two or more items.",
      },
      {
        guidance: false,
        description:
          'Avoid applying custom colors to individual tokens inside a Tokenizer; use the default token style for visual consistency across the set.',
      },
      {
        guidance: false,
        description:
          "Don't hide the label; every Tokenizer needs a visible label so users understand what they are selecting. Use isLabelHidden only when surrounding context makes the purpose obvious.",
      },
      {
        guidance: false,
        description:
          '用 Tooltip 包裹禁用的 Tokenizer 来说明禁用原因；外层 Tooltip 不会为字段提供描述。请改用 disabledMessage 属性，它把原因关联到字段本身。',
      },
    ],
    anatomy: [
      {
        name: 'Label',
        required: true,
        description:
          'The visible text above the input describing what the user is selecting. Also used as the accessible name.',
      },
      {
        name: 'Token chips',
        required: false,
        description:
          'Removable chips representing each selected item. Each chip shows a label and a remove button.',
      },
      {
        name: 'Search input',
        required: true,
        description:
          'The text input where users type to search the data source. At maxEntries it is visually hidden but stays focusable.',
      },
      {
        name: 'Dropdown menu',
        required: false,
        description:
          'The search results list that appears below the input as the user types.',
      },
      {
        name: 'Spinner',
        required: false,
        description:
          'Loading indicator shown at the end of the field while a search is in flight.',
      },
      {
        name: 'End content',
        required: false,
        description:
          'A trailing slot after the input for action buttons, counts, or other controls.',
      },
      {
        name: 'Clear button',
        required: false,
        description:
          'A button that removes all selected tokens at once. Shown when hasClear is true and tokens are present.',
      },
      {
        name: 'Status icon',
        required: false,
        description:
          'Error, warning, or success icon at the end of the field. With statusVariant tooltip it is a button that reveals the status message.',
      },
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  description:
    'Multi-select typeahead w/ token chips for selected items. Composes BaseTypeahead for search+Token for chips.',
  usage: {
    description:
      'Multi-select input for searching and selecting multiple items as removable chips. Use for team members, tags, filters, or any set built from a searchable source.',
    accessibility: [
      {
        name: 'Keyboard',
        category: 'Keyboard',
        description:
          'Tab into field -> input (skips token remove btns); Shift+Tab from input reaches each remove btn; Backspace on empty input removes + announces the last token (nothing if a composing component locked it).',
      },
    ],
    bestPractices: [
      {
        guidance: true,
        description:
          'Placeholder that communicates what to search, such as "Search people..." rather than blank.',
      },
      {
        guidance: true,
        description:
          'maxEntries when selections are bounded (e.g. 5 approvers max).',
      },
      {
        guidance: true,
        description:
          'hasCreate for free-form tagging with values not in the source.',
      },
      {
        guidance: true,
        description: 'status prop for immediate validation feedback.',
      },
      {
        guidance: true,
        description:
          'Use inside InputGroup only for a short prefix or suffix addon; the grouped row stays single-line, so keep selections few (maxEntries) or use tokenOverflowBehavior.',
      },
      {
        guidance: false,
        description:
          "Don't use for single-item selection; use Typeahead instead.",
      },
      {
        guidance: false,
        description:
          'Avoid custom token colors; default style for consistency.',
      },
      {
        guidance: false,
        description:
          "Don't hide the label unless context makes purpose obvious.",
      },
      {
        guidance: false,
        description:
          'Wrap a disabled Tokenizer in Tooltip to explain why it is disabled; a wrapper Tooltip does not describe the field. Use the disabledMessage prop instead, which attaches the reason to the field itself.',
      },
    ],
  },
  propDescriptions: {
    containerXstyle:
      'StyleX styles for the field container; no effect in InputGroup or horizontal-labels FormLayout. No root xstyle/className/style.',
    containerClassName: 'Class name for the field container.',
    containerStyle: 'Inline styles for the field container.',
    controlXstyle:
      'StyleX styles for the visual control box (border, background, icons); not the native input.',
    controlClassName: 'Class name for the visual control box.',
    controlStyle: 'Inline styles for the visual control box.',
    label: 'Accessible label for input.',
    searchSource:
      'Data source w/ search+bootstrap methods for populating dropdown.',
    value: 'Array of currently selected items.',
    onChange:
      "Fired on selection change. Change arg names affected item+type ('add'|'create'|'remove'; 'reorder' never emitted). Clear all and sheet Save report one change for several items (Clear all names the last removed); diff items vs previous value for all changes.",
    hasCreate:
      'Enable free-text token creation. Shows "Create" dropdown option for unmatched typed text.',
    placeholder: 'Input placeholder. Only shown when no tokens selected.',
    maxEntries:
      'Max selections allowed. At limit the input is visually hidden but stays focusable; Backspace still removes the last token.',
    hasClear: 'Clear-all button for bulk removal.',
    renderToken:
      'Custom token render. Default renders Token w/ label+onRemove.',
    renderItem: 'Custom dropdown item render. Default renders TypeaheadItem.',
    isDisabled: 'Disables input+all token interactions.',
    htmlName:
      'HTML name attr; one hidden input per selected item id. Disabled: none rendered, nothing submitted.',
    status: 'Validation status w/ type+message for error/warning/success.',
    statusVariant:
      'How status message is placed: attached overlaps below input; detached floats below w/ spacing; tooltip shows on status icon.',
    isLabelHidden: 'Visually hides label; keeps a11y.',
    description: 'Helper text below label.',
    isRequired: 'Marks field required.',
    isOptional: 'Shows optional indicator on label.',
    labelTooltip: 'Tooltip on label.',
    hasEntriesOnFocus:
      'Show bootstrap results on focus before typing; a pick keeps the list open with the next choice active while choices remain.',
    maxMenuItems:
      'Max search results shown; the hasCreate entry sits on top of them.',
    menuWidth: 'Fixed dropdown width in pixels.',
    minQueryLength:
      'Min query length before searching. Menu stays closed below it, except the hasCreate entry.',
    emptySearchText: 'Content when the query matched nothing. ReactNode.',
    hasAutoFocus: 'Auto-focus input on mount.',
    size: 'Input+token size; the group size applies inside InputGroup. Unset: inherits the surrounding size context (e.g. a Toolbar), else md.',
    debounceMs: 'Search debounce delay ms. 0 for sync sources.',
    defaultQuery:
      'Initial typed text. Read once at mount; inline first focus searches it; sheet: closed field shows it, first open starts with it.',
    onChangeQuery: 'Fired on typed text change, setQuery() included.',
    startIcon:
      'Icon at input start, before tokens. Icon name, SVG component, or ReactNode.',
    alignWrappedTokens:
      'Keep wrapped rows aligned under the first token when a start icon is present.',
    endContent: 'Content at input row end. For buttons, counts, controls.',
    handleRef:
      'Handle: focus(), blur(), open(), close(), setQuery(text). Sheet: open() opens it, close() does nothing. setQuery: no selection or focus change; inline like BaseTypeahead; sheet: closed field shows the text after tokens (in its description), next open searches it; open sheet searches now (focus moves to search only if the focused row goes); any order with open(); a person close clears it.',
    menu: "Menu content: {role:'listbox', render?({listbox,query,isBusy,isEmptySearch,close})} (info around the list; actions stay results) | {role:'dialog', label, render({query,close})} (takes focus; close returns focus to opener, else input). Astryx owns the layer. open() from onChange keeps it open across a role switch. Sheet ignores it (dev warning).",
    onOpenChange: 'Inline menu open/close report. Not called by the sheet.',
    presentation:
      "'adaptive' (default: sheet on compact touch, else popover; SSR/hydration render popover) | 'popover' (inline combobox, every device) | 'bottom-sheet' (field box with trigger + one searchable modal sheet of checkbox rows editing a draft that Save commits; onChange fires once, on Save). Sheet: field box keeps the inline box, theming target and focus ring; ref reaches the trigger button; endContent (field end) and renderToken (field tokens) work as inline; renderItem/hasClear/hasEntriesOnFocus/menuWidth/menu/onOpenChange/tokenOverflowBehavior/hasAutoFocus inert (dev warning). presentation=\"popover\" keeps them on every device.",
    disabledMessage:
      'why disabled; w/ isDisabled shows tooltip on hover/focus, input stays focusable via aria-disabled; use instead of Tooltip wrapper',
    width:
      'field width: number=px, string as-is (e.g. "100%"); sizes label+control+status together',
    tokenOverflowBehavior: 'how tokens overflow a narrow container',
    onFocus:
      'focus enters the field from outside (input, token, clear button, sheet trigger)',
    onBlur: 'focus leaves the field entirely',
    onKeyDown:
      'keys from the input, tokens, clear button (sheet: trigger); runs after built-in handling on the input; first on clear button/tokens, preventDefault() on Enter cancels their action',
  },
};
