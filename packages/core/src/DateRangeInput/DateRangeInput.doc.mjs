// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'DateRangeInput',
  displayName: 'Date Range Input',
  group: 'DateInput',
  category: 'Form Controls',
  keywords: [
    'daterangepicker',
    'daterange',
    'range',
    'calendar',
    'filter',
    'analytics',
    'period',
    'schedule',
  ],
  props: [
    {name: 'label', type: 'string', description: 'Label text.', required: true},
    {
      name: 'isLabelHidden',
      type: 'boolean',
      description: 'Visually hide the label.',
      default: 'false',
    },
    {
      name: 'description',
      type: 'string',
      description: 'Helper text displayed below the label.',
    },
    {
      name: 'isOptional',
      type: 'boolean',
      description: 'Show an "(optional)" indicator.',
      default: 'false',
    },
    {
      name: 'isRequired',
      type: 'boolean',
      description: 'Mark the field as required.',
      default: 'false',
    },
    {
      name: 'isDisabled',
      type: 'boolean',
      description:
        'Disable the trigger and picker. The trigger stays focusable and exposes `aria-disabled`; opening is blocked.',
      default: 'false',
    },
    {
      name: 'disabledMessage',
      type: 'string',
      description:
        'Explains why the input is disabled. With isDisabled, shows a tooltip on hover/keyboard focus and describes the trigger (activation stays blocked). Use this instead of wrapping a disabled DateRangeInput in Tooltip.',
    },
    {
      name: 'value',
      type: 'DateRange | null',
      description:
        'Selected date range or null. Import the `DateRange` type from `@astryxdesign/core/DateRangeInput`; it is `{start: ISODateString, end: ISODateString}`. Do NOT redeclare your own DateRange type; use the exported one so TypeScript structurally matches.',
      required: true,
    },
    {
      name: 'onChange',
      type: '(value: DateRange | null) => void',
      description:
        'Callback when the range changes. Called with null on clear.',
      required: true,
    },
    {
      name: 'changeAction',
      type: '(value: DateRange | null) => void | Promise<void>',
      description:
        'Async action fired after onChange. Drives optimistic UI updates via useTransition.',
    },
    {
      name: 'isLoading',
      type: 'boolean',
      description:
        'Whether the input is in a loading state. Disables interaction and shows a spinner.',
      default: 'false',
    },
    {
      name: 'min',
      type: 'ISODateString',
      description:
        'Minimum selectable date. `ISODateString` is a template literal type (`\\`${number}${number}${number}${number}-${number}${number}-${number}${number}\\``). Pass a string literal like `"2026-01-28"`, not a runtime string variable. Import it from `@astryxdesign/core/Calendar` or use `as ISODateString` if computing the value dynamically.',
    },
    {
      name: 'max',
      type: 'ISODateString',
      description:
        'Maximum selectable date. Same template literal type as `min`: use a YYYY-MM-DD string literal or cast with `as ISODateString`.',
    },
    {
      name: 'dateConstraints',
      type: 'ReadonlyArray<(date: Date) => boolean>',
      description:
        'Custom constraint functions. Each function returns true for an allowed date; a date is disabled when any function returns false. A preset with a disabled endpoint is disabled too.',
    },
    {
      name: 'maxRangeSpan',
      type: 'number',
      description:
        'Maximum days a selected range may span, counting both endpoints (`7` = a 7-day window, start + 6). Once a start is picked, days beyond this distance are disabled so the range cannot stretch past the cap. Rolling window relative to the start; for fixed calendar bounds use `min`/`max`. Constrains selection only; it never rewrites a `value` already wider than the cap (flag that with `status`).',
    },
    {
      name: 'minRangeSpan',
      type: 'number',
      description:
        'Minimum days a selected range must span, counting both endpoints (`2` forbids a single-day range). Once a start is picked, days closer than this are disabled. Clicking the start again commits a one-day range when allowed, or cancels the in-progress selection when the minimum is longer. Defaults to 1 (same-day start and end allowed).',
    },
    {
      name: 'presets',
      type: 'ReadonlyArray<DateRangePreset>',
      description:
        'Each preset is `{label: string, getRange: () => DateRange}`; import the `DateRangePreset` type from `@astryxdesign/core/DateRangeInput`. getRange runs each time the preset list renders, so a relative range such as "Last 7 days" stays current. Preset ranges shown as quick-select options beside the calendar, or above it when the two do not fit side by side. In the bottom sheet they show as one scrolling row of chips under the title; a chip fills the range, and Apply reports it. A preset is disabled when either endpoint violates min, max, or dateConstraints, or when its span violates minRangeSpan or maxRangeSpan.',
    },
    {
      name: 'hasClear',
      type: 'boolean',
      description: 'Shows a clear button when a range is selected.',
      default: 'true',
    },
    {
      name: 'placeholder',
      type: 'string',
      description: 'Placeholder text when no range is selected.',
      default: "'Select date range'",
    },
    {
      name: 'size',
      type: "'sm' | 'md' | 'lg'",
      description: 'Size of the trigger.',
      default: "'md'",
    },
    {
      name: 'status',
      type: "{type: 'warning' | 'error' | 'success', message?: string}",
      description: 'Status indicator for error, warning, or success states.',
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
      description: 'Tooltip text via info icon at label end.',
    },
    {
      name: 'numberOfMonths',
      type: '1 | 2',
      description:
        'Number of months in the popover calendar. The bottom sheet lays out its own months.',
      default: '2',
    },
    {
      name: 'presentation',
      type: "'popover' | 'bottom-sheet' | 'adaptive-bottom-sheet'",
      description:
        "The surface that collects the range. 'adaptive-bottom-sheet' opens a bottom sheet under a coarse primary pointer (a phone or a tablet, at any width) and the popover otherwise. 'popover' keeps the popover on every device; 'bottom-sheet' shows the sheet on every device. In the sheet, months scroll vertically under one weekday row on a compact screen and sit two side by side otherwise. The first tap marks a start and the second ends the range; Apply reports the range through onChange and closes the sheet, and closing the sheet without Apply keeps the value.",
      default: "'adaptive-bottom-sheet'",
    },
    {
      name: 'weekStartsOn',
      type: "0 | 1 | 2 | 3 | 4 | 5 | 6 | 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat'",
      description:
        'First day of week in the calendar. A number (0 = Sunday to 6 = Saturday) or a three-letter day name.',
      default: '0',
    },
    {
      name: 'calendar',
      type: "'gregory' | 'iso8601' | 'buddhist' | 'roc' | 'japanese' | 'persian' | 'indian' | 'hebrew' | 'chinese' | 'dangi' | 'coptic' | 'ethiopic' | 'ethioaa' | 'islamic-civil' | 'islamic-tbla' | 'islamic-umalqura'",
      description:
        "The calendar the trigger text and the popover calendar show, such as persian, hebrew, or buddhist. value, onChange, min, max, and presets stay Gregorian ISO dates. The field has no typed entry. Calendars other than gregory, iso8601, buddhist, roc, and japanese need Temporal, native or a polyfill the application loads; without it the field shows Gregorian dates and warns in development. Month starts in the Chinese and Dangi calendars come from the runtime's Temporal; when you render on the server, load the same Temporal implementation on the server and in the browser.",
      default: "the InternationalizationProvider's calendar, else 'gregory'",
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
        className: 'astryx-date-range-input',
        visualProps: ['size', 'status'],
        states: ['disabled'],
      },
      {className: 'astryx-date-range-input-toggle-icon', states: ['state']},
      {className: 'astryx-date-range-input-presets'},
      {
        className: 'astryx-date-range-input-preset',
        states: ['selected', 'disabled'],
        hover: 'primary-hover',
      },
    ],
  },
  usage: {
    description:
      'DateRangeInput lets users select a start and end date from a dual-month calendar popover, or from a bottom sheet of scrolling months on a phone or a tablet. Use it for filtering data by time period, report generation, analytics dashboards, and booking flows.',
    bestPractices: [
      {
        guidance: true,
        description:
          "Base props such as ref, id, data-*, aria-*, and DOM event handlers go to the range trigger, the element that is focused and announced. A DOM handler runs after DateRangeInput's own handler for the same event and still receives events it handled (including ones it called preventDefault on), so it cannot cancel built-in behavior.",
      },
      {
        guidance: true,
        description:
          'Use presets for common ranges like "Last 7 days" to speed up selection.',
      },
      {
        guidance: true,
        description:
          'Use min/max to constrain selectable dates to valid ranges.',
      },
      {
        guidance: true,
        description:
          'Keep hasClear enabled (default) so users can reset the filter.',
      },
      {
        guidance: true,
        description:
          'Provide clear labels and descriptions so users understand what the range controls.',
      },
      {
        guidance: true,
        description:
          'Keep the adaptive default so touch users pick in the bottom sheet. Set presentation="popover" only where the popover must show on every device.',
      },
      {
        guidance: false,
        description:
          'Use DateRangeInput when only a single date is needed; use DateInput instead.',
      },
      {
        guidance: false,
        description:
          'Hide the label without surrounding context that makes the purpose obvious.',
      },
      {
        guidance: false,
        description:
          'Wrap a disabled DateRangeInput in Tooltip to explain why it is disabled. Use the disabledMessage prop instead, which ties the reason to the field.',
      },
    ],
    anatomy: [
      {
        name: 'Label',
        required: true,
        description:
          'Text above the trigger describing what date range is expected.',
      },
      {
        name: 'Field surface',
        required: true,
        description:
          'Bordered control containing the calendar toggle, range trigger, and end affordances.',
      },
      {
        name: 'Trigger button',
        required: true,
        description:
          'A button showing the formatted range or placeholder. Clicking opens the popover.',
      },
      {
        name: 'Calendar icon',
        required: true,
        description:
          'A leading calendar icon button that also opens or closes the picker. It is not a tab stop.',
      },
      {
        name: 'Calendar popover',
        required: true,
        description:
          'A dual-month calendar grid with range selection and hover preview.',
      },
      {
        name: 'Touch sheet frame',
        required: false,
        description:
          "Under a coarse pointer, a bottom sheet titled with the label takes the popover's place: scrolling months, the preset chips and a pinned Apply button. It takes BottomSheet's theming.",
      },
      {
        name: 'Preset sidebar',
        required: false,
        description:
          'A list of preset range options beside the calendar, or above it when the two do not fit side by side. In the bottom sheet, one row of chips under the title that scrolls sideways.',
      },
      {
        name: 'Preset button',
        required: false,
        description:
          'A quick-select action for one preset range, reflecting current and disabled states.',
      },
      {
        name: 'Clear button',
        required: false,
        description: 'A × button that resets the range to null.',
      },
      {
        name: 'Status message',
        required: false,
        description: 'An error, warning, or success message below the trigger.',
      },
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsZh = {
  description:
    '日期范围选择器：双月日历弹出层（粗指针下为滚动月份的底部面板：紧凑屏幕上纵向滚动，否则两个月并排），并支持预设范围。',
  usage: {
    description:
      'DateRangeInput 让用户在双月日历弹出层中选择开始和结束日期；在手机或平板上，则在滚动月份的底部面板中选择。用于按时间段筛选数据、生成报表、分析看板和预订流程。',
    bestPractices: [
      {
        guidance: true,
        description:
          '基础属性（如 ref、id、data-*、aria-* 和 DOM 事件处理器）作用于范围触发器，即获得焦点并被朗读的元素。DOM 处理器在 DateRangeInput 自身对同一事件的处理之后运行，并且仍会收到已处理的事件（包括已调用 preventDefault 的事件），因此无法取消内置行为。',
      },
      {
        guidance: true,
        description: '为常用范围（如“最近 7 天”）提供预设，加快选择。',
      },
      {
        guidance: true,
        description: '使用 min/max 将可选日期限制在有效范围内。',
      },
      {
        guidance: true,
        description: '保持 hasClear 启用（默认），以便用户重置筛选。',
      },
      {
        guidance: true,
        description: '提供清晰的标签和描述，让用户明白该范围控制什么。',
      },
      {
        guidance: true,
        description:
          '保留自适应默认值，让触控用户在底部面板中选择。仅当弹出层必须在所有设备上显示时才设置 presentation="popover"。',
      },
      {
        guidance: false,
        description: '只需要单个日期时使用 DateRangeInput；请改用 DateInput。',
      },
      {
        guidance: false,
        description: '在没有上下文说明用途的情况下隐藏标签。',
      },
      {
        guidance: false,
        description:
          '将禁用的 DateRangeInput 包在 Tooltip 中来解释禁用原因。请改用 disabledMessage 属性，它会把原因关联到字段。',
      },
    ],
  },
  propDescriptions: {
    label: '标签文本。',
    isLabelHidden: '在视觉上隐藏标签。',
    description: '显示在标签下方的辅助文本。',
    isOptional: '显示“（可选）”标记。',
    isRequired: '将字段标记为必填。',
    isDisabled:
      '禁用触发器和选择器。触发器仍可获得焦点并暴露 `aria-disabled`；无法打开。',
    disabledMessage:
      '说明输入框被禁用的原因。与 isDisabled 一起使用时，在悬停或键盘聚焦时以提示显示原因，并用它描述触发器（仍无法激活）。请用它代替将禁用的 DateRangeInput 包在 Tooltip 中。',
    value:
      '已选日期范围或 null。从 `@astryxdesign/core/DateRangeInput` 导入 `DateRange` 类型，其形状为 `{start: ISODateString, end: ISODateString}`。不要自行声明 DateRange 类型；使用导出的类型，TypeScript 才能结构匹配。',
    onChange: '范围变化时的回调。清除时以 null 调用。',
    changeAction: '在 onChange 之后触发的异步操作，通过 useTransition 驱动乐观更新。',
    isLoading: '输入框是否处于加载状态。禁用交互并显示加载指示器。',
    min:
      '最小可选日期。`ISODateString` 是模板字面量类型（YYYY-MM-DD）。请传入 `"2026-01-28"` 这样的字符串字面量；动态计算的值从 `@astryxdesign/core/Calendar` 导入类型或使用 `as ISODateString`。',
    max: '最大可选日期。类型与 `min` 相同：使用 YYYY-MM-DD 字符串字面量，或用 `as ISODateString` 转换。',
    dateConstraints:
      '自定义约束函数。每个函数对允许的日期返回 true；任一函数返回 false 时该日期被禁用。端点被禁用的预设也会被禁用。',
    maxRangeSpan:
      '所选范围最多可跨越的天数，包含两个端点（`7` 表示 7 天窗口，即开始日期 + 6）。选定开始日期后，超出此距离的日期被禁用。窗口相对于开始日期滚动；固定的日历边界请用 `min`/`max`。只约束选择，不会改写已比上限更宽的 `value`（请用 `status` 标出）。',
    minRangeSpan:
      '所选范围至少需跨越的天数，包含两个端点（`2` 禁止单日范围）。选定开始日期后，距离更近的日期被禁用。再次点击开始日期时，若允许则提交单日范围，否则取消正在进行的选择。默认为 1（允许开始和结束为同一天）。',
    presets:
      '每个预设为 `{label: string, getRange: () => DateRange}`；从 `@astryxdesign/core/DateRangeInput` 导入 `DateRangePreset` 类型。每次预设列表渲染时都会调用 getRange，因此“最近 7 天”这类相对范围保持最新。预设显示在日历旁边，放不下时显示在日历上方；在底部面板中显示为标题下一行可横向滚动的标签，点击标签填入范围，点击“应用”后提交。任一端点违反 min、max 或 dateConstraints，或跨度违反 minRangeSpan、maxRangeSpan 时，预设被禁用。',
    hasClear: '已选范围时显示清除按钮。',
    placeholder: '未选择范围时的占位文本。',
    size: '触发器尺寸。',
    status: '错误、警告或成功状态。',
    statusVariant:
      '状态消息相对输入框的位置：attached 紧贴在输入框下方（带边框）；detached 作为独立元素浮在下方并留有间距；tooltip 隐藏消息框，改为在状态图标的提示中显示。',
    labelTooltip: '通过标签末尾信息图标显示的提示文本。',
    numberOfMonths: '弹出层日历中的月份数。底部面板自行排列月份。',
    presentation:
      "收集范围的界面。'adaptive-bottom-sheet' 在粗主指针（任何宽度的手机或平板）下打开底部面板，否则使用弹出层。'popover' 在所有设备上使用弹出层；'bottom-sheet' 在所有设备上使用底部面板。在底部面板中，紧凑屏幕上月份在同一星期行下纵向滚动，否则两个月并排显示。第一次点击标记开始日期，第二次结束范围；点击“应用”通过 onChange 提交范围并关闭面板，未点击“应用”就关闭面板会保留原值。",
    weekStartsOn: '日历中每周的第一天。数字（0 = 星期日到 6 = 星期六）或三个字母的星期名称。',
    calendar:
      "触发器文本和弹出层日历使用的历法，如 persian、hebrew 或 buddhist。value、onChange、min、max 和 presets 仍为公历 ISO 日期。该字段不支持键入。gregory、iso8601、buddhist、roc 和 japanese 以外的历法需要 Temporal（原生或应用加载的 polyfill）；缺少时字段显示公历日期并在开发环境中警告。农历和檀纪历的月初来自运行时的 Temporal；服务端渲染时，请在服务端和浏览器加载相同的 Temporal 实现。",
    width:
      '字段宽度（数字为像素，字符串按原样使用，如 "100%"）。作用于整个字段（标签、控件和状态），使它们保持对齐。',
    containerXstyle:
      '作用于包含标签、控件和状态的 Field 容器的 StyleX 样式；containerClassName 与 containerStyle 以类名和内联样式作用于同一容器。没有 Field 容器时（InputGroup 内或 horizontal-labels FormLayout 中）不生效，并在开发环境发出警告。',
    containerClassName: 'Field 容器的类名，作用目标同 containerXstyle。',
    containerStyle: 'Field 容器的内联样式，作用目标同 containerXstyle。',
    controlXstyle:
      '作用于可见控件框（带边框、包含文本、图标和末端控件的元素，而非原生 input）的 StyleX 样式；controlClassName 与 controlStyle 以类名和内联样式作用于同一元素。本组件不接受根级 xstyle、className 和 style。',
    controlClassName: '可见控件框的类名，作用目标同 controlXstyle。',
    controlStyle: '可见控件框的内联样式，作用目标同 controlXstyle。',
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  description:
    'date range picker with dual-month calendar popover (bottom sheet of scrolling months under a coarse pointer) and preset ranges',
  usage: {
    description:
      'DateRangeInput lets users select start+end dates from a dual-month calendar. Use for filtering, reports, analytics, and booking.',
    bestPractices: [
      {
        guidance: true,
        description:
          "Base props such as ref, id, data-*, aria-*, and DOM event handlers go to the range trigger, the element that is focused and announced. A DOM handler runs after DateRangeInput's own handler for the same event and still receives events it handled (including ones it called preventDefault on), so it cannot cancel built-in behavior.",
      },
      {
        guidance: true,
        description:
          'Use presets for common ranges like "Last 7 days" to speed up selection.',
      },
      {
        guidance: true,
        description:
          'Use min/max to constrain selectable dates to valid ranges.',
      },
      {
        guidance: true,
        description:
          'Keep hasClear enabled (default) so users can reset the filter.',
      },
      {
        guidance: true,
        description:
          'Provide clear labels + descriptions so users understand what the range controls.',
      },
      {
        guidance: true,
        description:
          'Keep the adaptive default so touch users pick in the bottom sheet. Set presentation="popover" only where the popover must show on every device.',
      },
      {
        guidance: false,
        description:
          'Use DateRangeInput when only a single date is needed; use DateInput instead.',
      },
      {
        guidance: false,
        description:
          'Hide the label without surrounding context that makes the purpose obvious.',
      },
      {
        guidance: false,
        description:
          'Wrap a disabled DateRangeInput in Tooltip to explain why it is disabled. Use the disabledMessage prop instead, which ties the reason to the field.',
      },
    ],
  },
  propDescriptions: {
    label: 'label text',
    isLabelHidden: 'visually hide label',
    description: 'helper text below label',
    isOptional: 'show "(optional)" indicator',
    isRequired: 'mark field required',
    isDisabled: 'disable trigger+picker',
    disabledMessage:
      'reason shown in a tooltip on hover/focus when disabled; describes the trigger',
    value:
      'selected range {start, end} or null; import DateRange type from @astryxdesign/core/DateRangeInput (do not redeclare)',
    onChange: 'callback on range change; null on clear',
    min: 'min selectable date: ISODateString template literal type (YYYY-MM-DD); use string literal or cast `as ISODateString`',
    max: 'max selectable date: ISODateString template literal type (YYYY-MM-DD); use string literal or cast `as ISODateString`',
    dateConstraints:
      'custom constraint fns; each returns true for an allowed date; any false disables the date',
    maxRangeSpan:
      'max days a range may span, both endpoints counted (7 = a 7-day window); caps the window from the picked start. Selection-only; does not rewrite an over-wide value',
    minRangeSpan:
      'min days a range must span, both endpoints counted (2 forbids a single-day range); repeated start click commits one day when allowed, otherwise cancels; default 1',
    presets:
      '{label, getRange: () => DateRange}[] (DateRangePreset from @astryxdesign/core/DateRangeInput); preset ranges as quick-select options (in the sheet: 1 scrolling chip row; a chip fills the range, Apply emits it); disabled when an endpoint or span violates the corresponding constraints',
    hasClear: 'clear button when range is set (default true)',
    placeholder: 'placeholder when empty',
    size: 'trigger size',
    status: 'error/warning/success status',
    statusVariant:
      'How status message is placed: attached overlaps below input; detached floats below w/ spacing; tooltip hides the box and shows it on the status icon.',
    labelTooltip: 'tooltip via info icon at label end',
    numberOfMonths: 'months in the popover calendar (default 2)',
    presentation:
      "surface: 'adaptive-bottom-sheet' (default; sheet under a coarse pointer, popover otherwise), 'popover', or 'bottom-sheet'; in the sheet taps pick a draft range; Apply emits it + closes; closing without Apply keeps the value",
    calendar:
      "calendar for the trigger text + popover calendar (default: provider's, else 'gregory'); values and presets stay Gregorian ISO; no typed entry; non-Gregorian-aligned calendars need Temporal (native or app-loaded polyfill), else Gregorian",
    weekStartsOn:
      'first day of week in calendar (0=Sunday, or name e.g. "mon")',
    changeAction:
      'async action fired after onChange; drives optimistic UI updates via useTransition',
    isLoading: 'loading state; disables interaction + shows a spinner',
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
