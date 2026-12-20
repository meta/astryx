// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'TimeInput',
  displayName: 'Time Input',
  category: 'Form Controls',
  keywords: [
    'timeinput',
    'timepicker',
    'time',
    'clock',
    'hour',
    'minute',
    'ampm',
    'timeselect',
    'timefield',
    'schedule',
  ],

  usage: {
    description:
      "TimeInput uses a browser/OS time picker on coarse pointers by default and Astryx's typed field on fine pointers. It converts values to a standard format and supports arrow-key adjustment on the typed surface. Use it in forms, scheduling flows, or any interface where users need to select a specific time.",
    bestPractices: [
      {
        guidance: true,
        description:
          "Base props such as ref, id, data-*, aria-*, and DOM event handlers go to the time input, the element that is focused and announced. A DOM handler runs after TimeInput's own handler for the same event and still receives events it handled (including ones it called preventDefault on), so it cannot cancel built-in behavior.",
      },
      {
        guidance: true,
        description:
          "Leave hourFormat unset so the field follows the InternationalizationProvider locale's hour cycle (12-hour in en-US, 24-hour in en-GB or de-DE). Set it only when the field itself needs a fixed format, and carry a person's own 12/24-hour preference on the provider locale (e.g. 'en-US-u-hc-h23') rather than on each field.",
      },
      {
        guidance: true,
        description:
          'Set min and max constraints when the context has a valid range, like business hours or event windows, so users cannot submit an out-of-bounds time.',
      },
      {
        guidance: true,
        description:
          'Provide a description or placeholder that hints at the expected format or purpose, like "Business hours: 9 AM \u2013 5 PM".',
      },
      {
        guidance: true,
        description:
          'Use the status prop to surface validation errors inline: show a message like "Time must be during business hours" so users know exactly what to fix.',
      },
      {
        guidance: true,
        description:
          "Inside a native form, a rejected entry stops the submission. While the field shows its error and keeps the text, a submit button, Enter, and requestSubmit() do not call onSubmit. After the person's own press on a submit button of the form, or Enter in a field, the first such field takes focus with no browser bubble when every invalid control of the form holds a rejected entry, unless the form's onInvalid cancels the event. A field that joins its form after it mounts, through a form attribute that changes or that names a form not yet in the page, can keep the browser's own bubble and focus move. A requestSubmit() or reportValidity() call from your own code, in a handler of the click or key itself or in a later task, keeps the browser's own bubble and focus move, and checkValidity() there moves no focus. The same holds after a click or key whose default action your code prevented, on a noValidate form, and from a formNoValidate button. Any other call in a listener of a later event in the task of that click or Enter, such as the change event that Enter fires, is handled as the browser's own validation. To submit anyway and validate in your own code, set noValidate on the form or formNoValidate on a submit button, or call form.submit(); the input's validity and validationMessage still report the rejection, unless your own setCustomValidity() call on that input replaced it. The native control stops a submission only while it still holds the refused time; blur restores the committed time, which then submits.",
      },
      {
        guidance: true,
        description:
          'Enable hasClear when the field is optional, so users can remove a previously selected time.',
      },
      {
        guidance: true,
        description:
          'Place TimeInput inside InputGroup when the time needs a single-line prefix or suffix addon, like a start/end label or timezone marker.',
      },
      {
        guidance: false,
        description:
          "Don't use TimeInput for combined date-and-time selection; pair it with a separate DateInput instead.",
      },
      {
        guidance: false,
        description:
          "Don't hide the label; even when space is tight, keep the label visible or provide a description so the purpose is clear.",
      },
      {
        guidance: false,
        description:
          'Wrap a disabled TimeInput in Tooltip to explain why it is disabled. Use the disabledMessage prop instead, which ties the reason to the field.',
      },
    ],
    anatomy: [
      {
        name: 'Clock icon',
        required: false,
        description:
          'A leading clock icon that identifies the field and opens the browser/OS picker in native mode.',
      },
      {
        name: 'Time control',
        required: true,
        description:
          'A real input type=time in native modes, or Astryx\'s editable text field for fine pointers, presentation="text-input", seconds, and custom increments.',
      },
      {
        name: 'Clear button',
        required: false,
        description:
          'A trailing button to reset the value, shown when hasClear is true and a value is set.',
      },
      {
        name: 'Status icon',
        required: false,
        description:
          'A trailing icon indicating error, warning, or success state.',
      },
      {
        name: 'Spinner',
        required: false,
        description:
          'Shown before the clear button and status icon while isLoading is set, or while a pending changeAction shows a value that value does not have yet (a new time, or an empty field after a clear), to show an async action is in progress.',
      },
    ],
  },

  props: [
    {
      name: 'label',
      type: 'string',
      description: 'Label text for the input (required for accessibility).',
      required: true,
    },
    {
      name: 'isLabelHidden',
      type: 'boolean',
      description:
        'Visually hides the label while keeping it accessible to screen readers.',
      default: 'false',
    },
    {
      name: 'description',
      type: 'string',
      description: 'Description text displayed between the label and input.',
    },
    {
      name: 'isOptional',
      type: 'boolean',
      description:
        'Shows an "Optional" indicator next to the label. Mutually exclusive with isRequired. Inside a FormLayout, its defaultOptionality decides which marker shows and whether unmarked fields are aria-required.',
      default: 'false',
    },
    {
      name: 'isRequired',
      type: 'boolean',
      description:
        'Marks the field as required: shows a "Required" indicator next to the label and sets aria-required. Mutually exclusive with isOptional. Inside a FormLayout, its defaultOptionality decides which marker shows and whether unmarked fields are aria-required.',
      default: 'false',
    },
    {
      name: 'isDisabled',
      type: 'boolean',
      description:
        'Disables the input and suppresses interactions. The input stays focusable and exposes `aria-disabled`.',
      default: 'false',
    },
    {
      name: 'disabledMessage',
      type: 'string',
      description:
        'Explains why the input is disabled. With isDisabled, shows a tooltip on hover/keyboard focus and describes the input (activation stays blocked). Use this instead of wrapping a disabled TimeInput in Tooltip.',
    },
    {
      name: 'value',
      type: 'ISOTimeString',
      description:
        "Controlled time value in ISO format (HH:MM or HH:MM:SS). ISOTimeString is a branded string: build one with createISOTimeString('09:00'), exported from @astryxdesign/core, which returns null for an invalid time.",
    },
    {
      name: 'onChange',
      type: '(value: ISOTimeString | undefined) => void',
      description:
        'Callback fired when the time changes. Receives undefined when the input is cleared.',
    },
    {
      name: 'changeAction',
      type: '(value: ISOTimeString | undefined) => void | Promise<void>',
      description:
        'Async action fired after onChange. Wrapped in a React transition to provide optimistic UI; while it is pending, the spinner shows only if the shown time differs from value, so not when onChange stores the value.',
    },
    {
      name: 'isLoading',
      type: 'boolean',
      description:
        'Puts the input into a loading state, displaying a spinner. The typed field stays editable. On the bottom-sheet surface, loading also locks the field: it is announced as disabled, the sheet does not open, and the clear button hides.',
      default: 'false',
    },
    {
      name: 'min',
      type: 'ISOTimeString',
      description:
        'Minimum selectable time in ISO format, as an ISOTimeString (see value). Values outside the range are rejected.',
    },
    {
      name: 'max',
      type: 'ISOTimeString',
      description:
        'Maximum selectable time in ISO format, as an ISOTimeString (see value). Values outside the range are rejected.',
    },
    {
      name: 'hasSeconds',
      type: 'boolean',
      description: 'Includes seconds in the time display and parsing. presentation="native" keeps the browser/OS time control, which takes no seconds, so seconds cannot be entered there.',
      default: 'false',
    },
    {
      name: 'hasClear',
      type: 'boolean',
      description:
        'Shows a clear button when a value is set and the input is not disabled. On the bottom-sheet surface it also hides while loading.',
      default: 'false',
    },
    {
      name: 'hourFormat',
      type: "'12h' | '24h'",
      description:
        "Controls the display format. '12h' shows the locale's day period (e.g. '2:30 PM', '오후 2:30'); '24h' uses 24-hour notation (e.g. '14:30'). When unset, follows the InternationalizationProvider locale's hour cycle: en-US reads 12-hour, en-GB and de-DE read 24-hour. To honor a person's own preference, pass it on the locale tag (e.g. 'en-US-u-hc-h23') rather than per field.",
      default: "the locale's hour cycle",
    },
    {
      name: 'increment',
      type: 'number',
      description:
        'Number of minutes to add or subtract when the user presses the up or down arrow key in the typed field. Steps are whole minutes; a fractional value leaves the time unchanged. With no value, the first press steps from the current time. The bottom-sheet wheels ignore it.',
      default: '1',
    },
    {
      name: 'presentation',
      type: "'text-input' | 'popover' | 'bottom-sheet' | 'native' | 'adaptive-bottom-sheet' | 'adaptive-native'",
      description:
        "Which surface selects the time. 'adaptive-native' (the default) uses Astryx's typed field on a fine pointer and the browser/OS input type=time on a coarse pointer — except hasSeconds or increment other than 1, which retain the typed field because iOS has no seconds wheel and treats step as validation rather than picker cadence; 'native' always uses the browser/OS control with no Astryx fallback; 'adaptive-bottom-sheet' uses the typed field on a fine pointer and Astryx's bottom-sheet time wheels on a coarse pointer; 'bottom-sheet' forces the wheels on every pointer; 'text-input' (like 'popover', which has no distinct TimeInput surface) keeps only the typed field. Native mode forwards min/max and enforces them on commit. hourFormat formats the closed value; the open OS picker follows the device locale.",
      default: "'adaptive-native'",
    },
    {
      name: 'nativePicker',
      type: "'touch' | 'always' | 'never'",
      description:
        "Deprecated: use presentation ('touch' = 'adaptive-native', 'always' = 'native', 'never' = 'text-input'). Still works exactly as released; presentation wins when both are set.",
      default: "'touch'",
    },
    {
      name: 'placeholder',
      type: 'string',
      description:
        'Placeholder text shown when no time is selected. When the typed field is focused, empty and enabled, a format hint overrides this text. The native and bottom-sheet surfaces never show the hint.',
      default: "'Select a time'",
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
      description: 'Controls the height of the input element.',
      default: "the surrounding SizeProvider size, else 'md'",
    },
    {
      name: 'status',
      type: "{type: 'warning' | 'error' | 'success', message?: string}",
      description:
        "Status indicator that colors the border and displays an icon. When a message is provided it is rendered below the input. A typed time the field rejects, and a native edit outside min or max, show the field's own error message instead; an error status with a message shows in its place, and the rejection is still announced. A warning or success never replaces a rejection. Inside an InputGroup, the field's own error message shows below the group, as the status of the group, unless the group has an error status with a message or an earlier field of the group already shows its rejection there.",
    },
    {
      name: 'onEntryErrorChange',
      type: "(error: {kind: 'unreadable' | 'outOfRange', text: string, value?: ISOTimeString} | null) => void",
      description:
        "Called each time the field's rejection of typed text changes, and with null when the rejection ends. kind is 'unreadable' (text that is not a time) or 'outOfRange' (a time before min or after max); text is the typed text; value is the ISO time the text names, for 'outOfRange'. Under entryErrorBehavior 'complete', a rejection shows once the typed time is complete (in 12-hour text, with its day period unless the hour reads 0 or 13–23), or at Enter or blur; under 'blur-or-enter', only at Enter or blur. Rejected text stays in the field. It also runs when a new min, max, or value, or disabling the field, changes the rejection, never twice for the same rejection, and with null when the field unmounts while a rejection stands. The native and bottom-sheet surfaces take no typed text, so they never report.",
    },
    {
      name: 'entryErrorBehavior',
      type: "'complete' | 'blur-or-enter'",
      description:
        "When the field shows its own entry error: a typed time it rejects, as onEntryErrorChange reports it, or a native edit outside min or max. It sets when the error shows, not when validation runs, so it is not React Aria's validationBehavior (native versus ARIA validation), and it never changes a caller status. 'complete' shows a complete typed time outside min or max, and a native edit outside them, at once, and other rejected text at Enter or blur. 'blur-or-enter' holds every rejection until Enter or blur: the message, aria-invalid, the invalid styling, the announcement, and the onEntryErrorChange report then appear together. Under both values, an edit the field accepts or empties clears the error at once; under 'blur-or-enter', an edit that leaves the entry wrong keeps the shown error until the next Enter or blur. The field's own value wins over the nearest FormLayout's defaultEntryErrorBehavior.",
      default:
        "the nearest FormLayout's defaultEntryErrorBehavior, else 'complete'",
    },
    {
      name: 'statusVariant',
      type: "'attached' | 'detached' | 'tooltip'",
      description:
        'How the status message is placed relative to the input. attached overlaps directly below the input (bordered treatment); detached floats below as a separate element with spacing; tooltip hides the message box and surfaces it in a tooltip on the status icon.',
      default: "'attached'",
    },
    {
      name: 'labelTooltip',
      type: 'string',
      description:
        'Tooltip text rendered as an info icon at the end of the label row.',
    },
    {
      name: 'width',
      type: 'SizeValue',
      description:
        'Width of the field (number = pixels, string used as-is, e.g. "100%"). Sizes the whole field (label, control, and status) so they stay aligned.',
    },
    {
      name: 'containerXstyle',
      type: 'StyleXStyles',
      description:
        'StyleX styles for the Field box around the label, control, and status. containerClassName and containerStyle take a class name and inline styles for the same box. No effect (development warning) where no Field box renders: inside InputGroup (style the group) and in a horizontal-labels FormLayout.',
    },
    {
      name: 'containerClassName',
      type: 'string',
      description:
        'Class name for the Field box. Same targeting as containerXstyle.',
    },
    {
      name: 'containerStyle',
      type: 'CSSProperties',
      description:
        'Inline styles for the Field box. Same targeting as containerXstyle.',
    },
    {
      name: 'controlXstyle',
      type: 'StyleXStyles',
      description:
        'StyleX styles for the visual control box: the bordered element that holds the text, icons, and end controls, never the native input. controlClassName and controlStyle take a class name and inline styles for the same box. Replaces root xstyle, className, and style, which this component does not accept.',
    },
    {
      name: 'controlClassName',
      type: 'string',
      description:
        'Class name for the visual control box. Same targeting as controlXstyle.',
    },
    {
      name: 'controlStyle',
      type: 'CSSProperties',
      description:
        'Inline styles for the visual control box. Same targeting as controlXstyle.',
    },
  ],
  theming: {
    targets: [
      {
        className: 'astryx-time-input',
        visualProps: ['size', 'status'],
        states: ['disabled'],
      },
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docsZh = {
  name: 'TimeInput',

  displayName: 'Time Input',
  props: [
    {
      name: 'label',
      type: 'string',
      description: '输入框的标签文本（无障碍性所必需）。',
      required: true,
    },
    {
      name: 'isLabelHidden',
      type: 'boolean',
      description: '视觉上隐藏标签，同时保持屏幕阅读器的无障碍性。',
      default: 'false',
    },
    {
      name: 'description',
      type: 'string',
      description: '显示在标签和输入框之间的描述文本。',
    },
    {
      name: 'isOptional',
      type: 'boolean',
      description:
        '在标签旁显示"可选"指示器。与 isRequired 互斥。在 FormLayout 内，由其 defaultOptionality 决定显示哪个标记，以及未标记的字段是否设置 aria-required。',
      default: 'false',
    },
    {
      name: 'isRequired',
      type: 'boolean',
      description:
        '将字段标记为必填：在标签旁显示"必填"指示器并设置 aria-required。与 isOptional 互斥。在 FormLayout 内，由其 defaultOptionality 决定显示哪个标记，以及未标记的字段是否设置 aria-required。',
      default: 'false',
    },
    {
      name: 'isDisabled',
      type: 'boolean',
      description:
        '禁用输入框并抑制交互。输入框仍可聚焦并暴露 `aria-disabled`。',
      default: 'false',
    },
    {
      name: 'disabledMessage',
      type: 'string',
      description:
        '说明输入框为何被禁用。与 isDisabled 一起使用时，在悬停/键盘聚焦时显示提示，并描述输入框（仍阻止输入和调整）。请使用此属性，而不是用 Tooltip 包裹已禁用的 TimeInput。',
    },
    {
      name: 'value',
      type: 'ISOTimeString',
      description:
        "ISO 格式的受控时间值（HH:MM 或 HH:MM:SS）。ISOTimeString 是带品牌标记的字符串：使用从 @astryxdesign/core 导出的 createISOTimeString('09:00') 创建，时间无效时返回 null。",
    },
    {
      name: 'onChange',
      type: '(value: ISOTimeString | undefined) => void',
      description: '时间变化时触发的回调。输入被清除时接收 undefined。',
    },
    {
      name: 'changeAction',
      type: '(value: ISOTimeString | undefined) => void | Promise<void>',
      description:
        '在 onChange 之后触发的异步操作。包装在 React transition 中以提供乐观 UI；挂起期间，只有显示的时间与 value 不同时才显示加载旋转器，因此 onChange 保存新值时不会显示。',
    },
    {
      name: 'isLoading',
      type: 'boolean',
      description:
        '使输入框进入加载状态，显示旋转器。文本字段仍可编辑。在底部滚轮界面上，加载还会锁定字段：字段被播报为已禁用，面板不会打开，清除按钮隐藏。',
      default: 'false',
    },
    {
      name: 'min',
      type: 'ISOTimeString',
      description:
        'ISO 格式的最小可选时间，类型为 ISOTimeString（见 value）。超出范围的值将被拒绝。',
    },
    {
      name: 'max',
      type: 'ISOTimeString',
      description:
        'ISO 格式的最大可选时间，类型为 ISOTimeString（见 value）。超出范围的值将被拒绝。',
    },
    {
      name: 'hasSeconds',
      type: 'boolean',
      description: '在时间显示和解析中包含秒。presentation="native" 保留浏览器/操作系统时间控件，该控件不接受秒，因此无法输入秒。',
      default: 'false',
    },
    {
      name: 'hasClear',
      type: 'boolean',
      description:
        '当有值且输入框未被禁用时显示清除按钮。在底部滚轮界面上，加载期间也会隐藏。',
      default: 'false',
    },
    {
      name: 'hourFormat',
      type: "'12h' | '24h'",
      description:
        "控制显示格式。'12h' 使用区域设置的上午/下午用语（例如 '2:30 PM'、'오후 2:30'）；'24h' 使用 24 小时制（例如 '14:30'）。未设置时遵循 InternationalizationProvider 区域设置的小时制：en-US 为 12 小时制，en-GB 和 de-DE 为 24 小时制。要遵循用户自己的偏好，请在区域标签中传入（例如 'en-US-u-hc-h23'），而不是逐个字段设置。",
      default: '区域设置的小时制',
    },
    {
      name: 'increment',
      type: 'number',
      description:
        '用户在文本字段中按上或下方向键时增加或减少的分钟数。步长为整分钟；传入小数时时间保持不变。没有值时，第一次按键从当前时间开始步进。底部滚轮选择器会忽略此属性。',
      default: '1',
    },
    {
      name: 'presentation',
      type: "'text-input' | 'popover' | 'bottom-sheet' | 'native' | 'adaptive-bottom-sheet' | 'adaptive-native'",
      description:
        "选择时间所用的界面。'adaptive-native'（默认）在精细指针上使用 Astryx 文本字段、在粗指针上使用浏览器/操作系统 input type=time——但 hasSeconds 或 increment 不为 1 时保留文本字段；'native' 始终使用浏览器/操作系统控件且不回退；'adaptive-bottom-sheet' 在精细指针上用文本字段、在粗指针上用 Astryx 底部滚轮选择器；'bottom-sheet' 在任何指针上强制使用滚轮；'text-input'（与无独立界面的 'popover' 相同）只保留文本字段。原生模式会传递 min/max 并在提交时强制校验。hourFormat 控制关闭状态的显示；打开的系统选择器遵循设备区域设置。",
      default: "'adaptive-native'",
    },
    {
      name: 'nativePicker',
      type: "'touch' | 'always' | 'never'",
      description:
        "已弃用：请使用 presentation（'touch'='adaptive-native'、'always'='native'、'never'='text-input'）。仍按已发布行为工作；同时设置时以 presentation 为准。",
      default: "'touch'",
    },
    {
      name: 'placeholder',
      type: 'string',
      description:
        '未选择时间时显示的占位符文本。当文本字段聚焦、为空且未禁用时，格式提示会覆盖此文本。原生界面和底部滚轮界面从不显示格式提示。',
      default: "'Select a time'",
    },
    {
      name: 'size',
      type: "'sm' | 'md' | 'lg'",
      description: '控制输入框元素的高度。',
      default: "外层 SizeProvider 的尺寸，否则为 'md'",
    },
    {
      name: 'status',
      type: "{type: 'warning' | 'error' | 'success', message?: string}",
      description:
        '为边框着色并显示图标的状态指示器。当提供消息时，消息渲染在输入框下方。字段拒绝的输入时间，以及超出 min 或 max 的原生编辑，会显示字段自身的错误消息；带消息的 error 状态会显示在其位置，拒绝仍会被播报。warning 或 success 状态不会替代拒绝消息。在 InputGroup 内，字段自身的错误消息显示在组的下方，作为该组的状态；若该组已有带消息的 error 状态，或组内更靠前的字段已在此显示其拒绝消息，则不显示。',
    },
    {
      name: 'onEntryErrorChange',
      type: "(error: {kind: 'unreadable' | 'outOfRange', text: string, value?: ISOTimeString} | null) => void",
      description:
        "每当字段对输入文本的拒绝发生变化时调用，拒绝结束时传入 null。kind 为 'unreadable'（不是时间的文本）或 'outOfRange'（早于 min 或晚于 max 的时间）；text 为输入的文本；value 为文本所指的 ISO 时间，用于 'outOfRange'。在 entryErrorBehavior 为 'complete' 时，输入的时间完整后（12 小时制文本需带上午/下午，除非小时为 0 或 13–23），或按 Enter、失焦时，拒绝才会显示；为 'blur-or-enter' 时仅在按 Enter 或失焦时显示；被拒绝的文本保留在字段中。新的 min、max 或 value，或禁用字段改变拒绝时也会调用；同一拒绝不会重复调用；拒绝仍存在时字段卸载会传入 null。原生和底部面板界面不接受输入文本，因此不会报告。",
    },
    {
      name: 'entryErrorBehavior',
      type: "'complete' | 'blur-or-enter'",
      description:
        "字段何时显示自身的输入错误：即字段拒绝的输入时间（也就是 onEntryErrorChange 报告的拒绝），或超出 min 或 max 的原生编辑。它设定错误何时显示，而不是何时校验，因此不同于 React Aria 的 validationBehavior（原生校验与 ARIA 校验之分），也不会改变调用方的 status。'complete' 立即显示完整输入但超出 min 或 max 的时间，以及超出范围的原生编辑；其他被拒绝的文本在按 Enter 或失焦时显示。'blur-or-enter' 将每个拒绝保留到按 Enter 或失焦：届时消息、aria-invalid、无效样式、播报和 onEntryErrorChange 报告一起出现。两种取值下，字段接受的编辑或清空输入的编辑都会立即清除错误；在 'blur-or-enter' 下，输入仍然错误的编辑会保留已显示的错误，直到下一次按 Enter 或失焦。字段自身的取值优先于最近的 FormLayout 的 defaultEntryErrorBehavior。",
      default:
        "最近的 FormLayout 的 defaultEntryErrorBehavior，否则为 'complete'",
    },
    {
      name: 'statusVariant',
      type: "'attached' | 'detached' | 'tooltip'",
      description:
        '状态消息相对于输入框的放置方式。attached 直接叠加在输入框下方（带边框处理）；detached 作为独立元素浮于下方并留有间距；tooltip 隐藏消息框，并在状态图标上以提示气泡形式显示。',
      default: "'attached'",
    },
    {
      name: 'labelTooltip',
      type: 'string',
      description: '在标签行末尾以信息图标形式渲染的工具提示文本。',
    },
    {
      name: 'containerXstyle',
      type: 'StyleXStyles',
      description:
        '作用于包含标签、控件和状态的 Field 容器的 StyleX 样式；containerClassName 与 containerStyle 以类名和内联样式作用于同一容器。没有 Field 容器时（InputGroup 内或 horizontal-labels FormLayout 中）不生效，并在开发环境发出警告。',
    },
    {
      name: 'containerClassName',
      type: 'string',
      description: 'Field 容器的类名，作用目标同 containerXstyle。',
    },
    {
      name: 'containerStyle',
      type: 'CSSProperties',
      description: 'Field 容器的内联样式，作用目标同 containerXstyle。',
    },
    {
      name: 'controlXstyle',
      type: 'StyleXStyles',
      description:
        '作用于可见控件框（带边框、包含文本、图标和末端控件的元素，而非原生 input）的 StyleX 样式；controlClassName 与 controlStyle 以类名和内联样式作用于同一元素。本组件不接受根级 xstyle、className 和 style。',
    },
    {
      name: 'controlClassName',
      type: 'string',
      description: '可见控件框的类名，作用目标同 controlXstyle。',
    },
    {
      name: 'controlStyle',
      type: 'CSSProperties',
      description: '可见控件框的内联样式，作用目标同 controlXstyle。',
    },
    {name: 'hasAutoFocus', type: 'boolean', description: '挂载时自动聚焦输入框。', default: 'false'},
    {name: 'width', type: 'SizeValue', description: '字段宽度（数字为像素，字符串原样使用，如 "100%"）。设置整个字段（标签、控件和状态）的宽度，使三者保持对齐。'},
  ],
  theming: {
    targets: [
      {
        className: 'astryx-time-input',
        visualProps: ['size', 'status'],
        states: ['disabled'],
      },
    ],
  },
  usage: {
    description:
      'TimeInput 默认在粗指针设备上使用浏览器/操作系统的时间选择器，在精细指针设备上使用 Astryx 文本字段。它将时间转换为标准格式，并在文本字段界面支持方向键调整。适用于表单、排期流程和其他时间选择场景。',
    bestPractices: [
      {
        guidance: true,
        description:
          "Base props such as ref, id, data-*, aria-*, and DOM event handlers go to the time input, the element that is focused and announced. A DOM handler runs after TimeInput's own handler for the same event and still receives events it handled (including ones it called preventDefault on), so it cannot cancel built-in behavior.",
      },
      {
        guidance: true,
        description:
          "Leave hourFormat unset so the field follows the InternationalizationProvider locale's hour cycle (12-hour in en-US, 24-hour in en-GB or de-DE). Set it only when the field itself needs a fixed format, and carry a person's own 12/24-hour preference on the provider locale (e.g. 'en-US-u-hc-h23') rather than on each field.",
      },
      {
        guidance: true,
        description:
          'Set min and max constraints when the context has a valid range, like business hours or event windows, so users cannot submit an out-of-bounds time.',
      },
      {
        guidance: true,
        description:
          'Provide a description or placeholder that hints at the expected format or purpose, like "Business hours: 9 AM \u2013 5 PM".',
      },
      {
        guidance: true,
        description:
          'Use the status prop to surface validation errors inline: show a message like "Time must be during business hours" so users know exactly what to fix.',
      },
      {
        guidance: true,
        description:
          '在原生表单中，被拒绝的输入会阻止提交。字段显示错误并保留文本期间，提交按钮、Enter 和 requestSubmit() 都不会调用 onSubmit。用户自己按下表单的提交按钮或在字段中按 Enter 后，如果表单中每个无效控件都保留着被拒绝的输入，第一个这样的字段会获得焦点，且不显示浏览器气泡，除非表单的 onInvalid 取消了该事件。在挂载之后才加入表单的字段（通过之后改变的 form 属性，或指向当时尚不在页面中的表单的 form 属性），可能仍由浏览器显示气泡并移动焦点。由你自己的代码在该次点击或按键自身的处理函数中、或在之后的任务中调用的 requestSubmit() 或 reportValidity()，仍由浏览器显示气泡并移动焦点，此时 checkValidity() 不会移动焦点。在你的代码阻止了该次点击或按键的默认行为之后、在 noValidate 表单上，或由 formNoValidate 按钮触发时也是如此。除此之外，在该次点击或 Enter 的同一任务中由后续事件的监听器（如 Enter 触发的 change 事件）发起的调用，按浏览器自身的验证处理。若要照常提交并在自己的代码中校验，请在表单上设置 noValidate、在提交按钮上设置 formNoValidate，或调用 form.submit()；输入框的 validity 和 validationMessage 仍会报告该拒绝，除非你自己对该输入框调用的 setCustomValidity() 已将其替换。原生控件仅在仍保留被拒绝的时间时阻止提交；失焦会恢复已提交的时间，之后即可提交。',
      },
      {
        guidance: true,
        description:
          'Enable hasClear when the field is optional, so users can remove a previously selected time.',
      },
      {
        guidance: true,
        description:
          '当时间需要单行的前缀或后缀附加内容（如开始/结束标签或时区标记）时，将 TimeInput 放在 InputGroup 中。',
      },
      {
        guidance: false,
        description:
          "Don't use TimeInput for combined date-and-time selection; pair it with a separate DateInput instead.",
      },
      {
        guidance: false,
        description:
          "Don't hide the label; even when space is tight, keep the label visible or provide a description so the purpose is clear.",
      },
      {
        guidance: false,
        description:
          'Wrap a disabled TimeInput in Tooltip to explain why it is disabled. Use the disabledMessage prop instead, which ties the reason to the field.',
      },
    ],
    anatomy: [
      {
        name: 'Clock icon',
        required: false,
        description:
          '用于识别时间字段的前置时钟图标；在原生模式下也可打开浏览器/操作系统选择器。',
      },
      {
        name: 'Time control',
        required: true,
        description:
          '原生模式下使用真正的 input type=time；精细指针、presentation="text-input"、秒或自定义步进场景使用 Astryx 可编辑文本字段。',
      },
      {
        name: 'Clear button',
        required: false,
        description:
          'A trailing button to reset the value, shown when hasClear is true and a value is set.',
      },
      {
        name: 'Status icon',
        required: false,
        description:
          'A trailing icon indicating error, warning, or success state.',
      },
      {
        name: 'Spinner',
        required: false,
        description:
          '在设置 isLoading 时，或 changeAction 尚未完成且显示的时间与 value 不同时，显示在清除按钮和状态图标之前，表示异步操作正在进行。',
      },
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  description:
    'Time input with browser/OS picker on touch by default and Astryx typed-field fallbacks for seconds or custom increments.',
  usage: {
    description:
      'TimeInput uses a browser/OS picker on coarse pointers by default and Astryx typed entry on fine pointers. It standardizes values and supports arrow-key adjustment on the typed surface.',
    bestPractices: [
      {
        guidance: true,
        description:
          "Base props such as ref, id, data-*, aria-*, and DOM event handlers go to the time input, the element that is focused and announced. A DOM handler runs after TimeInput's own handler for the same event and still receives events it handled (including ones it called preventDefault on), so it cannot cancel built-in behavior.",
      },
      {
        guidance: true,
        description:
          "Leave hourFormat unset to follow the provider locale's hour cycle; put a person's 12/24h preference on the locale tag (en-US-u-hc-h23), not on each field.",
      },
      {
        guidance: true,
        description:
          'Set min/max constraints for valid ranges like business hours.',
      },
      {
        guidance: true,
        description:
          'Provide description or placeholder hinting at expected format.',
      },
      {
        guidance: true,
        description: 'Use status prop for inline validation errors.',
      },
      {
        guidance: true,
        description:
          "In a native form a rejected entry stops submit (button, Enter, requestSubmit()); after a person's press on a submit button of the form, or Enter in a field, the first rejected field takes focus, no browser bubble, when every invalid control holds a rejected entry, unless the form's onInvalid cancels; a field that joins its form after it mounts can keep the browser's bubble + focus move. Script requestSubmit()/reportValidity() in the click/key's own handler or a later task keep the browser's bubble + focus move; checkValidity() there moves no focus; same after a prevented default, on a noValidate form, from a formNoValidate button; any other call in a later event's listener in that click/Enter task (the change event Enter fires) is handled as the browser's own. noValidate, formNoValidate, form.submit() still submit; validity/validationMessage still report it unless your own setCustomValidity() replaced it. Native control: only while it holds the refused time; blur restores the committed time.",
      },
      {guidance: true, description: 'Enable hasClear for optional fields.'},
      {
        guidance: true,
        description:
          'Place inside InputGroup for a single-line prefix or suffix addon, like a label or timezone marker.',
      },
      {
        guidance: false,
        description:
          "Don't use for date-and-time; pair with DateInput instead.",
      },
      {
        guidance: false,
        description: "Don't hide the label; keep it visible for clarity.",
      },
      {
        guidance: false,
        description:
          "Don't wrap a disabled TimeInput in Tooltip; use the disabledMessage prop instead.",
      },
    ],
  },
  propDescriptions: {
    label: 'Label text (required for a11y).',
    isLabelHidden: 'Visually hides label; keeps screen reader access.',
    description: 'Description text between label+input.',
    isOptional:
      'Shows "Optional" indicator. Mutually exclusive w/ isRequired. In a FormLayout, defaultOptionality decides the marker + aria-required of unmarked fields.',
    isRequired:
      'Marks required ("Required" indicator)+sets aria-required. Mutually exclusive w/ isOptional. In a FormLayout, defaultOptionality decides the marker + aria-required of unmarked fields.',
    isDisabled: 'Disables input, suppresses interactions.',
    disabledMessage:
      'Reason shown in a tooltip on hover/focus when disabled; describes the input.',
    value:
      "Controlled time in ISO format (HH:MM or HH:MM:SS); branded ISOTimeString, build with createISOTimeString('09:00') (null if invalid).",
    onChange: 'Fired on time change. Receives undefined when cleared.',
    changeAction:
      'Async action after onChange in React transition; spinner while pending only if the shown time differs from value (none when onChange stores it).',
    isLoading:
      'Loading state w/ spinner. Typed field stays editable; bottom-sheet surface locks (aria-disabled, no sheet, no clear button).',
    min: 'Min selectable time in ISO format. Out-of-range rejected.',
    max: 'Max selectable time in ISO format. Out-of-range rejected.',
    hasSeconds: 'Includes seconds in display+parsing; presentation="native" keeps the native time control, so no seconds there.',
    hasClear:
      'Shows clear button when value set+not disabled (bottom-sheet: also hidden while loading).',
    hourFormat:
      "Display format. '12h' shows the locale's day period; '24h' uses 24-hour notation. Unset follows the provider locale's hour cycle (a -u-hc- tag carries a user preference).",
    increment:
      'Minutes to add/subtract on arrow up/down in the typed field. Whole minutes only; a fractional value leaves the time unchanged. No value: first press steps from now. Bottom-sheet wheels ignore it.',
    presentation:
      "picker surface: 'adaptive-native' (default) = typed field fine / browser/OS coarse (hasSeconds or increment!=1 retains typed); 'native' = browser/OS always, no fallback; 'adaptive-bottom-sheet' = typed fine / Astryx wheel sheet coarse; 'bottom-sheet' = sheet always; 'text-input'/'popover' = typed field only.",
    nativePicker:
      "deprecated, use presentation: 'touch'='adaptive-native', 'always'='native', 'never'='text-input'. still works as released; presentation wins if both set.",
    placeholder:
      'Placeholder when empty. Typed field focused+empty+enabled shows a format hint instead; native + bottom-sheet surfaces never do.',
    size: 'Input element height; defaults to the surrounding SizeProvider size, else md.',
    status:
      'Colored border+icon. Message rendered below input. A rejected typed time or native edit outside min/max shows its own error instead; an error status w/ message wins (rejection still announced); warning/success never hide a rejection. In InputGroup, the own error shows as the group status, unless the group has an error w/ message or an earlier field shows its rejection there.',
    onEntryErrorChange:
      "(error|null) on each typed-rejection change: kind 'unreadable'|'outOfRange' (min/max), text, value (ISO time, outOfRange); shows when the typed time is complete (12h: day period unless hour 0/13-23) or at Enter/blur under complete, only at Enter/blur under blur-or-enter, text kept; also on new min/max/value, disable; never twice for one rejection; null on unmount mid-rejection; never on native/sheet",
    entryErrorBehavior:
      "'complete'|'blur-or-enter': when the field's own rejection shows (not when validation runs; not React Aria validationBehavior; never changes status). complete: complete out-of-range typed time and native out-of-range edit at once, other text at Enter/blur. blur-or-enter: message, aria-invalid, styling, announcement and onEntryErrorChange report all wait for Enter/blur. Accepted or emptied entry clears at once; still-wrong edit keeps a shown error (blur-or-enter). Default: nearest FormLayout defaultEntryErrorBehavior, else complete",
    statusVariant:
      'How status message is placed: attached overlaps below input; detached floats below w/ spacing; tooltip hides the box and shows it on the status icon.',
    labelTooltip: 'Tooltip as info icon at label row end.',
    hasAutoFocus: 'Auto-focus input on mount.',
    containerXstyle:
      'Field box (label+control+status); also containerClassName/containerStyle. no effect in InputGroup or horizontal-labels FormLayout',
    containerClassName:
      'class name for the Field box; same target as containerXstyle',
    containerStyle:
      'inline styles for the Field box; same target as containerXstyle',
    controlXstyle:
      'visual control box (border/bg/icons), never the native input; also controlClassName/controlStyle. no root xstyle/className/style',
    controlClassName:
      'class name for the visual control box; same target as controlXstyle',
    controlStyle:
      'inline styles for the visual control box; same target as controlXstyle',
    width: 'field width: number=px, string as-is (e.g. "100%"); sizes label+control+status together',
  },
};
