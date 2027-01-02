// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentAnatomyElement[]} */
const anatomy = [
  {
    name: 'Field',
    required: false,
    description:
      'Standalone Field shell that provides the label and optional supporting content; omitted inside InputGroup.',
  },
  {
    name: 'Input surface',
    required: true,
    description:
      'Painted control surface containing the editable input or the selected token.',
  },
  {
    name: 'Icon-rendered start icon',
    required: false,
    description:
      'Optional leading icon, by built-in meaning or icon component, rendered through Icon.',
  },
  {
    name: 'Caller-rendered start content',
    required: false,
    description:
      'Optional arbitrary React content rendered directly at the start of the input surface.',
  },
  {
    name: 'Selected token',
    required: false,
    description:
      'Token that presents the selected item while the control is not in edit mode.',
  },
  {
    name: 'Spinner',
    required: false,
    description:
      'Busy indicator at the end of the input surface while a search is in flight, while the field value is loading, or while a changeAction proposal waits for value.',
  },
  {
    name: 'Clear button',
    required: false,
    description:
      'Shared clear action that removes the selected item when hasClear is enabled.',
  },
  {
    name: 'Status icon',
    required: false,
    description:
      'Error, warning, or success icon at the end of the input. With statusVariant tooltip it is a button that reveals the status message.',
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
      'Anchored listbox surface containing the current search results.',
  },
  {
    name: 'Empty state',
    required: false,
    description: 'Message shown after a completed search returns no results.',
  },
  {
    name: 'Result row',
    required: false,
    description:
      'Stable option wrapper that owns highlight, selection, pointer, and keyboard behavior.',
  },
  {
    name: 'Default item content',
    required: false,
    description:
      'Standard TypeaheadItem label and supporting content rendered inside a result row when renderItem and item.element are absent.',
  },
  {
    name: 'Caller-rendered item content',
    required: false,
    description:
      'Caller-owned result content supplied through renderItem or item.element inside the stable result row.',
  },
  {
    name: 'Result group heading',
    required: false,
    description: 'Visible heading for a labeled group of result rows.',
  },
  {
    name: 'Selected result state',
    required: false,
    description:
      'Selected styling and trailing check presented on the current result row.',
  },
];

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'Typeahead',
  displayName: 'Typeahead',
  group: 'Typeahead',
  category: 'Form Controls',
  keywords: [
    'typeahead',
    'autocomplete',
    'combobox',
    'searchbox',
    'autosuggest',
    'select',
    'dropdown',
    'lookup',
    'searchable',
    'suggestion',
    'picker',
  ],
  description:
    'Styled typeahead with label, description, validation, and all field features. Wraps BaseTypeahead with Field for the primary use case.',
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
        'Data source providing search and bootstrap methods. `search(query, context)` may call `context.update(items)` to show matches it already has before it returns; the value it returns is the final list, and every list after the first for a query keeps the shown rows first and adds new rows after them. For a static array, use createStaticSource(items, {keywords?}) from @astryxdesign/core/Typeahead: it matches the label and keywords as a case-insensitive substring, and bootstrap returns all items.',
      required: true,
    },
    {
      name: 'value',
      type: 'T | null',
      description: 'Currently selected item, or null if nothing is selected.',
      required: true,
    },
    {
      name: 'onChange',
      type: '(item: T | null) => void',
      description: 'Called when the selection changes.',
      required: true,
    },
    {
      name: 'changeAction',
      type: '(item: T | null) => void | Promise<void>',
      description:
        'Async action after onChange, called with the same proposed item. Runs in a transition: the item shows optimistically and the field is busy (spinner and aria-busy) until value accepts or replaces it, or until the action settles. Accept the item in onChange or inside the action; otherwise the field returns to value when the action settles. Selection and clear both go through it.',
    },
    {
      name: 'placeholder',
      type: 'string',
      description: 'Input placeholder text.',
      default: "'Search…' (localized)",
    },
    {
      name: 'hasEntriesOnFocus',
      type: 'boolean',
      description: 'Show bootstrap results on focus before typing.',
      default: 'false',
    },
    {
      name: 'hasClear',
      type: 'boolean',
      description:
        'Show clear button to deselect the current value. It also sets what Backspace or Delete does on the selected token: clear the value when true, start editing when false.',
      default: 'true',
    },
    {
      name: 'isDisabled',
      type: 'boolean',
      description:
        'Disables the input. The field keeps its tab stop: it is announced as disabled (aria-disabled), is read-only, and opens and picks nothing.',
      default: 'false',
    },
    {
      name: 'disabledMessage',
      type: 'string',
      description:
        'Explains why the input is disabled. With isDisabled, shows a tooltip on hover/keyboard focus, and the reason describes the field (activation stays blocked). Use this instead of wrapping a disabled Typeahead in Tooltip, so the reason is attached to the field itself.',
    },
    {
      name: 'isLoading',
      type: 'boolean',
      description:
        'Marks the field value as resolving or being saved: shows the busy spinner and sets aria-busy on the combobox. Search results are unaffected; a search in flight has its own busy state and shares the indicator.',
      default: 'false',
    },
    {
      name: 'maxMenuItems',
      type: 'number',
      description: 'Maximum number of dropdown items to display.',
      default: '10',
    },
    {
      name: 'minQueryLength',
      type: 'number',
      description:
        'Minimum query length before the search source is queried. Below it no search runs and the menu stays closed.',
      default: '1',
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
      name: 'renderItem',
      type: '(item: T) => ReactNode',
      description:
        'Custom render function for dropdown items. Default renders TypeaheadItem.',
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
      description: 'Input and token size.',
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
      name: 'defaultQuery',
      type: 'string',
      description:
        'The typed text the input starts with when no value is selected. Read once, when the input mounts; the first focus searches it. Change the text later with handleRef.setQuery().',
    },
    {
      name: 'onChangeQuery',
      type: '(query: string) => void',
      description:
        'Callback fired when the typed text changes: typing, a pick that empties it, entering edit mode, a clear that empties it, and handleRef.setQuery().',
    },
    {
      name: 'onOpenChange',
      type: '(isOpen: boolean) => void',
      description: 'Callback when the dropdown opens or closes.',
    },
    {
      name: 'onKeyDown',
      type: '(e: KeyboardEvent<HTMLElement>) => void',
      description:
        "Key handler. It receives keys from the input and from the field's other controls, such as the clear button and the selected-value token. On the input it runs after the built-in key handling, so it cannot cancel navigation or selection there. Keys on the clear button and the token reach it first, except Backspace and Delete on the token, which clear or start editing the value before it runs. preventDefault() on Enter on the clear button cancels the clear.",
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
        "Imperative handle: open() opens the menu (a dialog at once; a listbox shows or loads its results) and close() closes it. There is no controlled open state; onOpenChange reports changes. setQuery(text) sets the typed text and reports it through onChangeQuery; it does not change the selection or move focus. A focused, enabled field searches the text at once; otherwise the next focus searches it, and an open list closes. setQuery always sets and reports the text: while the Token shows a selected value, the text waits behind it and shows when the app clears the value, so clearing the value and calling setQuery in one handler shows that text; a clear by the person (the clear button, or Backspace or Delete on the Token) empties it. Called from onChange, it sets the text that stays after the pick: the list stays closed and the next open searches the text, but a pick that keeps the focus list open searches it at once. If your app shows the picked value, text set from onChange waits behind its Token until the app clears the value, and edit mode replaces it with the value's label.",
    },
    {
      name: 'width',
      type: 'SizeValue',
      description:
        'Width of the field (number = pixels, string used as-is, e.g. "100%"). Sizes the whole field (label, control, and status) so they stay aligned.',
    },
    {
      name: 'startIcon',
      type: 'ReactNode | IconType',
      description:
        "Icon displayed at the start of the input; pass a built-in meaning such as 'search' (see `astryx docs icons`), an icon component, or an icon element.",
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
  ],
  components: [{name: 'BaseTypeahead'}, {name: 'TypeaheadItem'}],
  theming: {
    targets: [
      {className: 'astryx-typeahead', visualProps: ['status', 'size']},
      {className: 'astryx-typeahead-dropdown'},
      {className: 'astryx-typeahead-popup'},
      {className: 'astryx-typeahead-empty-state'},
      {
        className: 'astryx-typeahead-option',
        visualProps: ['size'],
        states: ['highlighted', 'selected'],
      },
      {className: 'astryx-typeahead-item'},
    ],
  },
  usage: {
    anatomy,
    description:
      'A searchable input for selecting a single item from a large or dynamic dataset. Results appear as the user types, with support for async data sources, debounced search, and custom item rendering. Use it when the option list is too large for a Selector dropdown.',
    accessibility: [
      {
        name: 'Keyboard',
        category: 'Keyboard',
        description:
          'Backspace or Delete on the selected-value token clears it and announces the change when hasClear is true; otherwise it starts editing. A click or Enter on the token also starts editing: the input fills with the label, all selected. Escape while editing, with the list closed, restores the token and focuses it.',
      },
    ],
    bestPractices: [
      {
        guidance: true,
        description:
          'Provide descriptive placeholder text that hints at what users can search for.',
      },
      {
        guidance: true,
        description:
          'Show suggestions on focus when users benefit from seeing popular or recent options before typing.',
      },
      {
        guidance: true,
        description:
          'Add a search delay for remote data sources to avoid excessive network requests.',
      },
      {
        guidance: true,
        description:
          'For a remote source, show the matches the page already has at once: call `context.update(local)` in `search`, pass `debounceMs={0}`, delay the server request in the source, and return the server answer with the shown rows first.',
      },
      {
        guidance: true,
        description:
          'Use inside InputGroup when the typeahead needs a single-line prefix or suffix addon.',
      },
      {
        guidance: false,
        description:
          'Use for short, static option lists; use Selector for better discoverability.',
      },
      {
        guidance: false,
        description: 'Use for multi-selection; use Tokenizer instead.',
      },
      {
        guidance: false,
        description:
          'Place multiple Typeaheads adjacent to each other without clear labels differentiating them.',
      },
      {
        guidance: false,
        description:
          'Wrap a disabled Typeahead in Tooltip to explain why it is disabled; a wrapper Tooltip does not describe the field. Use the disabledMessage prop instead, which attaches the reason to the input through aria-describedby.',
      },
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsZh = {
  usage: {
    description:
      'A searchable input for selecting a single item from a large or dynamic dataset. Results appear as the user types, with support for async data sources, debounced search, and custom item rendering. Use it when the option list is too large for a Selector dropdown.',
    accessibility: [
      {
        name: '键盘',
        category: 'Keyboard',
        description:
          'hasClear 为 true 时，在已选值标记上按 Backspace 或 Delete 会清除该值并播报；否则会进入编辑。点击标记或在标记上按 Enter 也会进入编辑：输入框填入标签文本并全部选中。编辑时在列表关闭的情况下按 Escape 会恢复标记并使其获得焦点。',
      },
    ],
    bestPractices: [
      {
        guidance: true,
        description:
          'Provide descriptive placeholder text that hints at what users can search for.',
      },
      {
        guidance: true,
        description:
          'Show suggestions on focus when users benefit from seeing popular or recent options before typing.',
      },
      {
        guidance: true,
        description:
          'Add a search delay for remote data sources to avoid excessive network requests.',
      },
      {
        guidance: true,
        description:
          'For a remote source, show the matches the page already has at once: call `context.update(local)` in `search`, pass `debounceMs={0}`, delay the server request in the source, and return the server answer with the shown rows first.',
      },
      {
        guidance: true,
        description:
          '当 Typeahead 需要单行的前缀或后缀附加内容时，放在 InputGroup 中使用。',
      },
      {
        guidance: false,
        description:
          'Use for short, static option lists; use Selector for better discoverability.',
      },
      {
        guidance: false,
        description: 'Use for multi-selection; use Tokenizer instead.',
      },
      {
        guidance: false,
        description:
          'Place multiple Typeaheads adjacent to each other without clear labels differentiating them.',
      },
      {
        guidance: false,
        description:
          '用 Tooltip 包裹禁用的 Typeahead 来说明禁用原因；外层 Tooltip 不会为字段提供描述。请改用 disabledMessage 属性，它通过 aria-describedby 把原因关联到输入框。',
      },
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  description:
    'Searchable dropdown for single-item selection w/ keyboard navigation. Supports async+sync search via searchSource interface.',
  usage: {
    description:
      'A searchable input for selecting a single item from a large or dynamic dataset. Results appear as the user types, with support for async data sources, debounced search, and custom item rendering. Use it when the option list is too large for a Selector dropdown.',
    accessibility: [
      {
        name: 'Keyboard',
        category: 'Keyboard',
        description:
          'Backspace/Delete on the selected token: clears + announces w/ hasClear, else starts editing. Click/Enter on token edits (input filled w/ label, selected). Escape while editing w/ list closed restores + focuses the token.',
      },
    ],
    bestPractices: [
      {
        guidance: true,
        description:
          'Provide descriptive placeholder text that hints at what users can search for.',
      },
      {
        guidance: true,
        description:
          'Show suggestions on focus when users benefit from seeing popular or recent options before typing.',
      },
      {
        guidance: true,
        description:
          'Add a search delay for remote data sources to avoid excessive network requests.',
      },
      {
        guidance: true,
        description:
          'For a remote source, show the matches the page already has at once: call `context.update(local)` in `search`, pass `debounceMs={0}`, delay the server request in the source, and return the server answer with the shown rows first.',
      },
      {
        guidance: true,
        description:
          'Use inside InputGroup when the typeahead needs a single-line prefix or suffix addon.',
      },
      {
        guidance: false,
        description:
          'Use for short, static option lists; use Selector for better discoverability.',
      },
      {
        guidance: false,
        description: 'Use for multi-selection; use Tokenizer instead.',
      },
      {
        guidance: false,
        description:
          'Place multiple Typeaheads adjacent to each other without clear labels differentiating them.',
      },
      {
        guidance: false,
        description:
          'Wrap a disabled Typeahead in Tooltip to explain why it is disabled; a wrapper Tooltip does not describe the field. Use the disabledMessage prop instead, which attaches the reason to the input through aria-describedby.',
      },
    ],
  },
};
