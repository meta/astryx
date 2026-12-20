// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'NumberInput',
  playground: {
    defaults: {label: 'Count', value: 3},
  },
  displayName: 'Number Input',
  category: 'Form Controls',
  keywords: [
    'numberinput',
    'numberfield',
    'stepper',
    'spinner',
    'counter',
    'increment',
    'decrement',
    'quantity',
    'numberpicker',
  ],
  props: [
    {
      name: 'label',
      type: 'string',
      description:
        'Label text for the input (always rendered for accessibility).',
      required: true,
    },
    {
      name: 'value',
      type: 'number | null | undefined',
      description: 'Current value of the input.',
      required: true,
    },
    {
      name: 'onChange',
      type: '(value: number) => void',
      description:
        'Callback fired when a valid text edit commits on blur or Enter, or when a step or clear control changes the value.',
      required: true,
    },
    {
      name: 'size',
      type: "'sm' | 'md' | 'lg'",
      description: 'Size variant. Without it, takes the surrounding size (from a SizeProvider, ButtonGroup, Toolbar, or InputGroup), else md.',
      default: "'md'",
    },
    {
      name: 'isLabelHidden',
      type: 'boolean',
      description:
        'Visually hide the label (still accessible to screen readers).',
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
        'Whether the field is optional (mutually exclusive with isRequired).',
    },
    {
      name: 'onKeyDown',
      type: '(e: KeyboardEvent<HTMLInputElement>) => void',
      description: 'Callback fired on keydown events on the input.',
    },
    {
      name: 'isRequired',
      type: 'boolean',
      description:
        'Whether the field is required (mutually exclusive with isOptional).',
    },
    {
      name: 'isDisabled',
      type: 'boolean',
      description: 'Whether the input is disabled.',
    },
    {
      name: 'isReadOnly',
      type: 'boolean',
      description:
        'Makes the input read-only: the value is shown at full opacity and still submits with the form, but cannot be edited. Unlike isDisabled, a read-only input is not dimmed and keeps its form value. Stepping is off in every form while read-only: arrow keys, the wheel, and the number steppers. isDisabled takes precedence when both are set.',
      default: 'false',
    },
    {
      name: 'disabledMessage',
      type: 'string',
      description:
        'Explains why the input is disabled. With isDisabled, shows a tooltip on hover/keyboard focus and keeps the input focusable via aria-disabled (the field becomes read-only). Use this instead of wrapping a disabled NumberInput in Tooltip.',
    },
    {
      name: 'placeholder',
      type: 'string',
      description: 'Placeholder text.',
    },
    {
      name: 'labelTooltip',
      type: 'string',
      description:
        'Tooltip text to display in an info icon at the end of the label.',
    },
    {
      name: 'startIcon',
      type: 'ReactNode | IconType',
      description:
        'Icon to display at the start of the input; pass a built-in meaning such as \'search\' (see `astryx docs icons`), an icon component, or an icon element.',
    },
    {
      name: 'labelIcon',
      type: 'ReactNode | IconType',
      description:
        'Icon to display before the label text; pass a built-in meaning such as \'search\' (see `astryx docs icons`), an icon component, or an icon element.',
    },
    {
      name: 'status',
      type: "{type: 'error' | 'warning' | 'success', message?: string}",
      description:
        'Validation status with optional message. Typing never shows a rejection: a typed number is complete only at commit. When Enter or blur meets text that is not a number, a fraction in an integer-only field, or any number while min is above max, the text stays in the field and the field shows its own error message in place of status. An error status with a message shows instead of that message, and the rejection is still announced and marks the field invalid. A warning or success status, or an error status without a message, never replaces it. A number outside an ordinary range clamps instead. Inside an InputGroup, the field\'s own error message shows below the group, as the status of the group, unless the group has an error status with a message or an earlier field of the group already shows its rejection there.',
    },
    {
      name: 'onEntryErrorChange',
      type: "(error: {kind: 'unreadable' | 'fractional' | 'outOfRange', text: string, value?: number} | null) => void",
      description:
        "Called each time the field's rejection of typed text changes, and with null when the rejection ends. A rejection starts only at Enter or blur. kind is 'unreadable' (text that is not a number), 'fractional' (a fraction when isIntegerOnly), or 'outOfRange' (any number while min is above max); text is the typed text; value is the number it names, for 'fractional' and 'outOfRange'. It also runs when an edit makes the text valid or empty, when a new value, min, max, or isIntegerOnly changes or ends the rejection, and when disabling the field drops the text, and never twice for the same rejection; it reports null when the field unmounts while a rejection stands. Pass an error status with a message to word the rejection yourself.",
    },
    {
      name: 'entryErrorBehavior',
      type: "'complete' | 'blur-or-enter'",
      description:
        "When the field shows its own entry error: typed text it rejects, as onEntryErrorChange reports it. It sets when the error shows, not when validation runs, so it is not React Aria's validationBehavior (native versus ARIA validation), and it never changes a caller status. A typed number is complete only at Enter or blur, so 'complete' and 'blur-or-enter' behave the same: the message, aria-invalid, the invalid styling, the announcement, and the onEntryErrorChange report appear together at Enter or blur, never while a person types, and an edit that makes the text valid or empty clears the error at once. Set it to match the other fields of a form; the field's own value wins over the nearest FormLayout's defaultEntryErrorBehavior.",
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
      name: 'min',
      type: 'number | null',
      description:
        'Minimum value allowed. A smaller entry commits at this value on blur or Enter.',
    },
    {
      name: 'max',
      type: 'number | null',
      description:
        'Maximum value allowed. A larger entry commits at this value on blur or Enter.',
    },
    {
      name: 'step',
      type: 'number | null',
      description:
        'Step size. ArrowUp and ArrowDown, the wheel and the steppers move one point along a grid of multiples of step that starts at min (at 0 when min is not set, or when the field is integer-only and min is not an integer), so 5 with step 2 goes to 6, and the result stays within min and max. A step that is not a finite positive number, or a fractional step on an integer-only field, counts as 1. From an empty field, up goes to min and down to max, or to 0 when that bound is not set; an integer-only field rounds up from min and down from max, and a step that would leave a fraction there does nothing.',
      default: '1',
    },
    {
      name: 'formatValue',
      type: '(value: number) => string',
      description:
        'Formats the committed value while the input is not focused. The plain number, with the locale\'s decimal separator, is shown on focus for editing and the formatted value is exposed through aria-valuetext.',
    },
    {
      name: 'isWheelEnabled',
      type: 'boolean',
      description:
        'Whether scrolling the wheel over the focused input steps the value. Disable this when page scrolling should always take priority.',
      default: 'true',
    },
    {
      name: 'hasNumberSteppers',
      type: 'boolean',
      description:
        'Shows increment and decrement buttons at the end of the input on fine pointers. Hidden on coarse pointers (such as touch screens); text entry and keyboard stepping remain available. Holding a button with a mouse or a pen repeats the step and commits once, when the hold ends.',
      default: 'false',
    },
    {
      name: 'units',
      type: 'string | null',
      description:
        'Units text to display at the end of the input (e.g., "%" or "GB").',
    },
    {
      name: 'isIntegerOnly',
      type: 'boolean',
      description: 'Only allow integer values (no floating point).',
    },
    {
      name: 'hasClear',
      type: 'boolean',
      description:
        'Shows a clear (\u00d7) button while the input has a value and is editable (not disabled or read-only). When true, the onChange callback also accepts null to signal the user cleared the input.',
      default: 'false',
    },
    {
      name: 'htmlName',
      type: 'string',
      description:
        'HTML name attribute for form submissions. While blur keeps rejected text, the form posts the committed number, until the person edits the text or a new value replaces it.',
    },
    {
      name: 'autoComplete',
      type: 'string',
      description: 'HTML autocomplete attribute.',
    },
    {
      name: 'width',
      type: 'SizeValue',
      description:
        'Width of the field (number = pixels, string used as-is, e.g. "100%"). Sizes the whole field (label, control, and status) so they stay aligned.',
    },
    {
      name: 'hasAutoFocus',
      type: 'boolean',
      description: 'Whether to focus the input on mount.',
    },
    {
      name: 'onFocus',
      type: '(e: FocusEvent<HTMLInputElement>) => void',
      description: 'Callback fired when the input receives focus.',
    },
    {
      name: 'onBlur',
      type: '(e: FocusEvent<HTMLInputElement>) => void',
      description: 'Callback fired when the input loses focus.',
    },
    {
      name: 'onEnter',
      type: '() => void',
      description: 'Callback fired when the user presses the Enter key.',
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
  theming: {
    targets: [
      {
        className: 'astryx-number-input',
        visualProps: ['size', 'status'],
        states: ['disabled', 'readonly'],
      },
      {className: 'astryx-number-input-stepper', states: ['direction']},
    ],
    derived: [
      // `padding` in any spelling — the shorthand, `paddingBlock`, or a lone
      // `paddingBlockStart` — is parsed by the shared container expansion and
      // emitted as normalized per-side `--astryx-number-input-padding-*`
      // tokens. The wrapper and the number-stepper column both read those, so
      // the column stays flush with the field edges under a themed padding.
      {property: 'padding', expand: 'container'},
      // Scoped to this component's own subtree: the stepper column's outer
      // corners follow the field radius, so a themed `number-input`
      // borderRadius has to reach the var the column reads, not just the
      // wrapper's own `border-radius`.
      {property: 'borderRadius', vars: ['--_field-radius']},
    ],
  },
  usage: {
    description:
      'A form input for numeric values with built-in validation, min/max constraints, and step controls. Use NumberInput for quantities, measurements, percentages, and similar inputs.',
    bestPractices: [
      {
        guidance: true,
        description:
          "Let people paste formatted numbers: a pasted 1,234,234,234 is read under the field's locale and commits as 1234234234 on blur. Typing is never intercepted.",
      },
      {
        guidance: true,
        description:
          "Inside a native form, a rejected entry stops the submission. While the field shows its error and keeps the text, a submit button, Enter, and requestSubmit() do not call onSubmit. After the person's own press on a submit button of the form, or Enter in a field, the first such field takes focus with no browser bubble when every invalid control of the form holds a rejected entry, unless the form's onInvalid cancels the event. A field that joins its form after it mounts, through a form attribute that changes or that names a form not yet in the page, can keep the browser's own bubble and focus move. A requestSubmit() or reportValidity() call from your own code, in a handler of the click or key itself or in a later task, keeps the browser's own bubble and focus move, and checkValidity() there moves no focus. The same holds after a click or key whose default action your code prevented, on a noValidate form, and from a formNoValidate button. Any other call in a listener of a later event in the task of that click or Enter, such as the change event that Enter fires, is handled as the browser's own validation. To submit anyway and validate in your own code, set noValidate on the form or formNoValidate on a submit button, or call form.submit(); the input's validity and validationMessage still report the rejection, unless your own setCustomValidity() call on that input replaced it.",
      },
      {
        guidance: true,
        description:
          'Set min, max, and step to guide users toward valid values.',
      },
      {
        guidance: true,
        description:
          'Show units (e.g. "%" or "GB") so users know what the number represents.',
      },
      {
        guidance: true,
        description:
          'Set isWheelEnabled={false} when the input appears in a scrolling surface where wheel gestures should always scroll the page.',
      },
      {
        guidance: false,
        description:
          'Use NumberInput for free-form text that happens to contain numbers; use TextInput instead.',
      },
      {
        guidance: false,
        description: 'Set both isOptional and isRequired on the same field.',
      },
      {
        guidance: false,
        description:
          "Wrap a disabled NumberInput in Tooltip to explain why it's disabled. Use the disabledMessage prop, which attaches the reason to the field itself.",
      },
    ],
    anatomy: [
      {
        name: 'Label',
        required: true,
        description: 'The label for the number input.',
      },
      {
        name: 'Description',
        required: false,
        description: 'Additional description text below the label.',
      },
      {
        name: 'Icon',
        required: false,
        description: 'An optional icon within the input.',
      },
      {
        name: 'Placeholder',
        required: false,
        description: 'Placeholder text shown when the input is empty.',
      },
      {
        name: 'Number steppers',
        required: false,
        description:
          'Optional buttons that increment or decrement by the configured step.',
      },
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docsZh = {
  name: 'NumberInput',
  displayName: 'Number Input',
  props: [
    {
      name: 'label',
      type: 'string',
      description: '输入框的标签文本（始终渲染以确保无障碍访问）。',
      required: true,
    },
    {
      name: 'value',
      type: 'number | null | undefined',
      description: '输入框的当前值。',
      required: true,
    },
    {
      name: 'onChange',
      type: '(value: number) => void',
      description:
        '有效文本编辑在失焦或按 Enter 时提交；步进或清除控件更改值时也会触发回调。',
      required: true,
    },
    {
      name: 'size',
      type: "'sm' | 'md' | 'lg'",
      description: '尺寸变体。未设置时使用外层尺寸（来自 SizeProvider、ButtonGroup、Toolbar 或 InputGroup），否则为 md。',
      default: "'md'",
    },
    {
      name: 'isLabelHidden',
      type: 'boolean',
      description: '视觉隐藏标签（屏幕阅读器仍可访问）。',
    },
    {
      name: 'description',
      type: 'string',
      description: '显示在标签和输入框之间的描述文本。',
    },
    {
      name: 'isOptional',
      type: 'boolean',
      description: '字段是否可选（与 isRequired 互斥）。',
    },
    {
      name: 'isRequired',
      type: 'boolean',
      description: '字段是否必填（与 isOptional 互斥）。',
    },
    {
      name: 'isDisabled',
      type: 'boolean',
      description: '输入框是否禁用。',
    },
    {
      name: 'isReadOnly',
      type: 'boolean',
      description:
        '将输入框设为只读：值以完整不透明度显示并仍随表单提交，但无法编辑。与 isDisabled 不同，只读输入框不会变暗，并保留其表单值。只读时所有步进方式均被禁用：方向键、滚轮和步进按钮。同时设置时 isDisabled 优先。',
      default: 'false',
    },
    {
      name: 'disabledMessage',
      type: 'string',
      description:
        '说明输入框被禁用的原因。与 isDisabled 一起使用时，在悬停/键盘聚焦时显示工具提示，并通过 aria-disabled 保持输入框可聚焦（字段变为只读）。请使用此属性，而不是用 Tooltip 包裹已禁用的 NumberInput。',
    },
    {
      name: 'placeholder',
      type: 'string',
      description: '占位符文本。',
    },
    {
      name: 'labelTooltip',
      type: 'string',
      description: '在标签末尾的信息图标中显示的工具提示文本。',
    },
    {
      name: 'startIcon',
      type: 'ReactNode | IconType',
      description: '显示在输入框起始位置的图标；可传内置含义（如 \'search\'，见 `astryx docs icons`）、图标组件或图标元素。',
    },
    {
      name: 'labelIcon',
      type: 'ReactNode | IconType',
      description: '显示在标签文本前的图标；可传内置含义（如 \'search\'，见 `astryx docs icons`）、图标组件或图标元素。',
    },
    {
      name: 'status',
      type: "{type: 'error' | 'warning' | 'success', message?: string}",
      description:
        '带可选消息的验证状态。输入过程中不会显示拒绝：输入的数字只有在提交时才算完整。按 Enter 或失焦时，若文本不是数字、在仅限整数的字段中带有小数，或 min 大于 max 时输入了任何数字，文本会保留在字段中，字段显示自身的错误消息以替代 status。带消息的 error 状态会替代该消息，拒绝仍会被播报并将字段标记为无效。warning 或 success 状态，以及不带消息的 error 状态，不会替代拒绝消息。超出普通范围的数字会被限制到边界值。在 InputGroup 内，字段自身的错误消息显示在组的下方，作为该组的状态；若该组已有带消息的 error 状态，或组内更靠前的字段已在此显示其拒绝消息，则不显示。',
    },
    {
      name: 'onEntryErrorChange',
      type: "(error: {kind: 'unreadable' | 'fractional' | 'outOfRange', text: string, value?: number} | null) => void",
      description:
        "每当字段对输入文本的拒绝发生变化时调用，拒绝结束时传入 null。拒绝只在按 Enter 或失焦时开始。kind 为 'unreadable'（不是数字的文本）、'fractional'（启用 isIntegerOnly 时的小数）或 'outOfRange'（min 大于 max 时的任何数字）；text 为输入的文本；value 为文本所指的数字，用于 'fractional' 和 'outOfRange'。编辑使文本有效或为空时、新的 value、min、max 或 isIntegerOnly 改变或结束拒绝时、禁用字段丢弃文本时也会调用；同一拒绝不会重复调用；拒绝仍存在时字段卸载会传入 null。传入带消息的 error 状态即可自行措辞拒绝消息。",
    },
    {
      name: 'entryErrorBehavior',
      type: "'complete' | 'blur-or-enter'",
      description:
        "字段何时显示自身的输入错误：即字段拒绝的输入文本，也就是 onEntryErrorChange 报告的拒绝。它设定错误何时显示，而不是何时校验，因此不同于 React Aria 的 validationBehavior（原生校验与 ARIA 校验之分），也不会改变调用方的 status。输入的数字只有在按 Enter 或失焦时才算完整，因此 'complete' 和 'blur-or-enter' 的行为相同：消息、aria-invalid、无效样式、播报和 onEntryErrorChange 报告都在按 Enter 或失焦时一起出现，输入过程中从不出现；使文本有效或清空文本的编辑会立即清除错误。可将其设为与表单中其他字段一致；字段自身的取值优先于最近的 FormLayout 的 defaultEntryErrorBehavior。",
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
      name: 'min',
      type: 'number | null',
      description: '允许的最小值。更小的输入会在失焦或按 Enter 时提交为该值。',
    },
    {
      name: 'max',
      type: 'number | null',
      description: '允许的最大值。更大的输入会在失焦或按 Enter 时提交为该值。',
    },
    {
      name: 'step',
      type: 'number | null',
      description:
        '步长。ArrowUp 和 ArrowDown、滚轮和步进按钮沿 step 的倍数网格移动一格，网格从 min 起算（未设置 min，或输入框只接受整数而 min 不是整数时，从 0 起算），因此 step 为 2 时 5 会变为 6，结果始终保持在 min 和 max 之间。不是有限正数的 step，以及只接受整数的输入框上的小数 step，都按 1 计算。输入框为空时，向上变为 min，向下变为 max，未设置该边界时变为 0；只接受整数的输入框从 min 向上取整、从 max 向下取整，会得到小数的步进不起作用。',
      default: '1',
    },
    {
      name: 'formatValue',
      type: '(value: number) => string',
      description:
        '输入框未聚焦时格式化已提交的值。聚焦编辑时显示使用当前语言小数分隔符的普通数值，并通过 aria-valuetext 提供格式化值。',
    },
    {
      name: 'isWheelEnabled',
      type: 'boolean',
      description:
        '是否允许在已聚焦的输入框上滚动滚轮来步进数值。当页面滚动应始终优先时请禁用。',
      default: 'true',
    },
    {
      name: 'hasNumberSteppers',
      type: 'boolean',
      description:
        '在精细指针设备上于输入框末尾显示递增和递减按钮。粗指针设备（例如触摸屏）上隐藏按钮；仍可直接输入数值或使用键盘步进。',
      default: 'false',
    },
    {
      name: 'units',
      type: 'string | null',
      description: '在输入框末尾显示的单位文本（例如"%"或"GB"）。',
    },
    {
      name: 'isIntegerOnly',
      type: 'boolean',
      description: '仅允许整数值（不允许浮点数）。',
    },
    {
      name: 'hasClear',
      type: 'boolean',
      description:
        '输入有值且可编辑（未禁用、非只读）时显示清除 (×) 按钮。启用后， onChange 回调还接受 null 表示用户已清空输入。',
      default: 'false',
    },
    {
      name: 'htmlName',
      type: 'string',
      description:
        '用于表单提交的 HTML name 属性。失焦后保留被拒绝的文本时，表单提交已提交的数字，直到用户编辑该文本或新的 value 替换它。',
    },
    {
      name: 'autoComplete',
      type: 'string',
      description: 'HTML autocomplete 属性。',
    },
    {
      name: 'hasAutoFocus',
      type: 'boolean',
      description: '是否在挂载时聚焦输入框。',
    },
    {
      name: 'onFocus',
      type: '(e: FocusEvent<HTMLInputElement>) => void',
      description: '输入框获得焦点时触发的回调。',
    },
    {
      name: 'onBlur',
      type: '(e: FocusEvent<HTMLInputElement>) => void',
      description: '输入框失去焦点时触发的回调。',
    },
    {
      name: 'onEnter',
      type: '() => void',
      description: '用户按下 Enter 键时触发的回调。',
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
    {name: 'onKeyDown', type: '(e: KeyboardEvent<HTMLInputElement>) => void', description: '输入框 keydown 事件的回调。'},
    {name: 'width', type: 'SizeValue', description: '字段宽度（数字为像素，字符串原样使用，如 "100%"）。设置整个字段（标签、控件和状态）的宽度，使三者保持对齐。'},
  ],
  theming: {
    targets: [
      {
        className: 'astryx-number-input',
        visualProps: ['size', 'status'],
        states: ['disabled', 'readonly'],
      },
      {className: 'astryx-number-input-stepper', states: ['direction']},
    ],
    derived: [
      // 任何写法的 `padding`（简写、`paddingBlock`，或单独的
      // `paddingBlockStart`）都由共享的 container 展开解析，并输出为规范化的
      // 每侧 `--astryx-number-input-padding-*` 令牌。容器与数字步进器列都读取
      // 这些令牌，因此在主题化内边距下步进器仍与字段边缘齐平。
      {property: 'padding', expand: 'container'},
      // 作用域限于该组件自身的子树：步进器列的外角跟随字段圆角，因此主题化的
      // `number-input` borderRadius 必须传到步进器读取的变量，而不只是容器
      // 自身的 `border-radius`。
      {property: 'borderRadius', vars: ['--_field-radius']},
    ],
  },
  usage: {
    description:
      'A form input for numeric values with built-in validation, min/max constraints, and step controls. Use NumberInput for quantities, measurements, percentages, and similar inputs.',
    bestPractices: [
      {
        guidance: true,
        description:
          '可以直接粘贴带格式的数字：粘贴 1,234,234,234 会按字段所在区域设置解析，失去焦点时提交为 1234234234。输入过程中不会拦截按键。',
      },
      {
        guidance: true,
        description:
          '在原生表单中，被拒绝的输入会阻止提交。字段显示错误并保留文本期间，提交按钮、Enter 和 requestSubmit() 都不会调用 onSubmit。用户自己按下表单的提交按钮或在字段中按 Enter 后，如果表单中每个无效控件都保留着被拒绝的输入，第一个这样的字段会获得焦点，且不显示浏览器气泡，除非表单的 onInvalid 取消了该事件。在挂载之后才加入表单的字段（通过之后改变的 form 属性，或指向当时尚不在页面中的表单的 form 属性），可能仍由浏览器显示气泡并移动焦点。由你自己的代码在该次点击或按键自身的处理函数中、或在之后的任务中调用的 requestSubmit() 或 reportValidity()，仍由浏览器显示气泡并移动焦点，此时 checkValidity() 不会移动焦点。在你的代码阻止了该次点击或按键的默认行为之后、在 noValidate 表单上，或由 formNoValidate 按钮触发时也是如此。除此之外，在该次点击或 Enter 的同一任务中由后续事件的监听器（如 Enter 触发的 change 事件）发起的调用，按浏览器自身的验证处理。若要照常提交并在自己的代码中校验，请在表单上设置 noValidate、在提交按钮上设置 formNoValidate，或调用 form.submit()；输入框的 validity 和 validationMessage 仍会报告该拒绝，除非你自己对该输入框调用的 setCustomValidity() 已将其替换。',
      },
      {
        guidance: true,
        description:
          'Set min, max, and step to guide users toward valid values.',
      },
      {
        guidance: true,
        description:
          'Show units (e.g. "%" or "GB") so users know what the number represents.',
      },
      {
        guidance: true,
        description:
          'Set isWheelEnabled={false} when the input appears in a scrolling surface where wheel gestures should always scroll the page.',
      },
      {
        guidance: false,
        description:
          'Use NumberInput for free-form text that happens to contain numbers; use TextInput instead.',
      },
      {
        guidance: false,
        description: 'Set both isOptional and isRequired on the same field.',
      },
      {
        guidance: false,
        description:
          "Wrap a disabled NumberInput in Tooltip to explain why it's disabled. Use the disabledMessage prop, which attaches the reason to the field itself.",
      },
    ],
    anatomy: [
      {
        name: 'Label',
        required: true,
        description: 'The label for the number input.',
      },
      {
        name: 'Description',
        required: false,
        description: 'Additional description text below the label.',
      },
      {
        name: 'Icon',
        required: false,
        description: 'An optional icon within the input.',
      },
      {
        name: 'Placeholder',
        required: false,
        description: 'Placeholder text shown when the input is empty.',
      },
      {
        name: 'Number steppers',
        required: false,
        description:
          'Optional buttons that increment or decrement by the configured step.',
      },
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  description:
    'Number input component for collecting numeric user input w/ validation.',
  usage: {
    description:
      'A form input for numeric values with built-in validation, min/max constraints, and step controls. Use NumberInput for quantities, measurements, percentages, and similar inputs.',
    bestPractices: [
      {
        guidance: true,
        description:
          "Pasted formatted numbers parse: 1,234,234,234 commits as 1234234234 under the field's locale. Typing is never intercepted.",
      },
      {
        guidance: true,
        description:
          "In a native form a rejected entry stops submit (button, Enter, requestSubmit()); after a person's press on a submit button of the form, or Enter in a field, the first rejected field takes focus, no browser bubble, when every invalid control holds a rejected entry, unless the form's onInvalid cancels; a field that joins its form after it mounts can keep the browser's bubble + focus move. Script requestSubmit()/reportValidity() in the click/key's own handler or a later task keep the browser's bubble + focus move; checkValidity() there moves no focus; same after a prevented default, on a noValidate form, from a formNoValidate button; any other call in a later event's listener in that click/Enter task (the change event Enter fires) is handled as the browser's own. noValidate, formNoValidate, form.submit() still submit; validity/validationMessage still report it unless your own setCustomValidity() replaced it.",
      },
      {
        guidance: true,
        description:
          'Set min, max, and step to guide users toward valid values.',
      },
      {
        guidance: true,
        description:
          'Show units (e.g. "%" or "GB") so users know what the number represents.',
      },
      {
        guidance: true,
        description:
          'Set isWheelEnabled={false} when the input appears in a scrolling surface where wheel gestures should always scroll the page.',
      },
      {
        guidance: false,
        description:
          'Use NumberInput for free-form text that happens to contain numbers; use TextInput instead.',
      },
      {
        guidance: false,
        description: 'Set both isOptional and isRequired on the same field.',
      },
      {
        guidance: false,
        description:
          "Wrap a disabled NumberInput in Tooltip to explain why it's disabled. Use the disabledMessage prop, which attaches the reason to the field itself.",
      },
    ],
    anatomy: [
      {
        name: 'Label',
        required: true,
        description: 'The label for the number input.',
      },
      {
        name: 'Description',
        required: false,
        description: 'Additional description text below the label.',
      },
      {
        name: 'Icon',
        required: false,
        description: 'An optional icon within the input.',
      },
      {
        name: 'Placeholder',
        required: false,
        description: 'Placeholder text shown when the input is empty.',
      },
      {
        name: 'Number steppers',
        required: false,
        description:
          'Optional buttons that increment or decrement by the configured step.',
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
    label: 'Label text (always rendered for accessibility).',
    value: 'Current input value.',
    onChange:
      'Callback when a valid text edit commits on blur/Enter, or a step/clear control changes the value.',
    size: 'Size variant; else surrounding size (SizeProvider/ButtonGroup/Toolbar/InputGroup), else md.',
    isLabelHidden: 'Visually hide label (still accessible to screen readers).',
    description: 'Text between label + input.',
    isOptional: 'Field optional (mutually exclusive w/ isRequired).',
    isRequired: 'Field required (mutually exclusive w/ isOptional).',
    isDisabled: 'Input disabled.',
    isReadOnly:
      'Read-only: value visible + still submits, but not editable. Unlike isDisabled: not dimmed.',
    disabledMessage:
      'Explains why input is disabled. With isDisabled, shows tooltip on hover/focus + keeps input focusable via aria-disabled (field becomes read-only). Use instead of wrapping a disabled NumberInput in Tooltip.',
    placeholder: 'Placeholder text.',
    labelTooltip: 'Tooltip text in info icon at label end.',
    startIcon: 'Icon at input start; built-in meaning OK, e.g. \'search\' (`astryx docs icons`), or icon component/element.',
    labelIcon: 'Icon before label text; built-in meaning OK, e.g. \'search\' (`astryx docs icons`), or icon component/element.',
    status:
      "Validation status w/ optional message; nothing shows while typing; at Enter/blur, unreadable text, a fraction when isIntegerOnly, or any number while min > max stays w/ the field's own error message in place of status, unless status is an error w/ message (still announced + aria-invalid); warning/success never hide it; out-of-range numbers clamp. In InputGroup, the own error shows as the group status, unless the group has an error w/ message or an earlier field shows its rejection there.",
    onEntryErrorChange:
      "(error|null) on each typed-rejection change, starting only at Enter/blur: kind 'unreadable'|'fractional' (isIntegerOnly)|'outOfRange' (min > max), text, value (fractional/outOfRange); also on an edit to valid/empty, new value/min/max/isIntegerOnly, disable; never twice for one rejection; null on unmount mid-rejection; word it via an error status w/ message",
    entryErrorBehavior:
      "'complete'|'blur-or-enter': when the field's own rejection shows (not when validation runs; not React Aria validationBehavior; never changes status). A typed number is complete only at Enter/blur, so both values behave the same: message, aria-invalid, styling, announcement and onEntryErrorChange report wait for Enter/blur; valid or emptied text clears at once. Default: nearest FormLayout defaultEntryErrorBehavior, else complete",
    statusVariant:
      'How status message is placed: attached overlaps below input; detached floats below w/ spacing; tooltip hides the box and shows it on the status icon.',
    min: 'Minimum value allowed.',
    max: 'Maximum value allowed.',
    step: 'Step size: arrows, wheel and steppers move one point on the step grid from min (else 0; also 0 when integer-only with a fractional min): 5 with step 2 goes to 6; stays within min/max. Non-finite or non-positive step, or fractional when integer-only, = 1. Empty field: up to min, down to max, else 0; integer-only rounds up from min, down from max; an integer-only step that would leave a fraction does nothing.',
    formatValue:
      'Formats committed value at rest; plain number (locale decimal separator) is shown while editing.',
    isWheelEnabled:
      'Allow focused wheel gestures to step value. Defaults to true.',
    hasNumberSteppers:
      'Show increment + decrement buttons on fine pointers; hidden on coarse pointers. Defaults to false.',
    units: 'Units suffix (e.g. "%" or "GB").',
    isIntegerOnly: 'Only allow integer values.',
    hasClear:
      'Shows clear button when input has a value and is editable. onChange also accepts null on clear.',
    htmlName:
      'HTML name for form submissions; while blur keeps rejected text, posts the committed number until an edit or a new value.',
    autoComplete: 'HTML autocomplete attribute.',
    hasAutoFocus: 'Focus input on mount.',
    onFocus: 'Callback on focus.',
    onBlur: 'Callback on blur.',
    onEnter: 'Callback on Enter key.',
    onKeyDown: 'keydown callback on the input',
    width: 'field width: number=px, string as-is (e.g. "100%"); sizes label+control+status together',
  },
};
