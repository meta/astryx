// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'Step',
  subComponentOf: 'Stepper',
  displayName: 'Step',
  group: 'Stepper',
  category: 'Navigation',
  isHiddenFromOverview: true,
  description:
    "Individual step within a Stepper. Renders a progress-bar segment, an indicator, and a label with optional description. Progress (completed/active/not-started) is derived from the parent Stepper's activeStep and this step's step index.",
  usage: {
    description:
      "Use one Step per stage inside a Stepper. Each step reads its progress from its `step` index against the Stepper's `activeStep`; give the Stepper `onStepClick` to make steps buttons that ask to go to their stage (a compact horizontal Stepper renders no step buttons).",
    bestPractices: [
      {
        guidance: true,
        description:
          'Keep labels short. A label stays on one line and ellipsizes when its step is narrow; the full label stays in the accessible name.',
      },
      {
        guidance: true,
        description:
          "Give a disabled step a `description` that says why. In a clickable Stepper outside compact mode the description describes the step's button, so the reason reaches assistive technology.",
      },
      {
        guidance: false,
        description:
          'Do not rely on `status` color with `indicator="number"`, a custom indicator, or `indicator="none"`. Only the default \'auto\' indicator adds a status glyph, and not on the current step, which keeps its ring; there and in the other modes status shows by color or only in the hidden status word.',
      },
      {
        guidance: false,
        description:
          "Do not put information a user needs only in `isOptional` or `endContent` of a clickable step. A clickable step's accessible name is its number, label and status word, so the Optional cue and end content do not reach assistive technology.",
      },
    ],
  },
  props: [
    {
      name: 'step',
      type: 'number',
      description:
        'Zero-based index of this step. Used to derive progress (completed/active/not-started) relative to the parent activeStep.',
      required: true,
    },
    {
      name: 'label',
      type: 'string',
      description:
        'Step label text. Kept to a single line and ellipsized when the step is narrower than the label, so a row of horizontal steps stays the same height and the track under them stays straight. The full string is still read out as part of the step, so a truncated label costs nothing in the accessible name — but short labels survive narrow layouts better.',
      required: true,
    },
    {
      name: 'description',
      type: 'string',
      description:
        'Optional description shown below the label for additional context.',
    },
    {
      name: 'children',
      type: 'ReactNode',
      description:
        'Content rendered below the label and description. Useful in vertical steppers for form fields or detailed step content. In a compact horizontal Stepper, the content remains mounted to preserve local state while it is hidden with the expanded step details.',
    },
    {
      name: 'status',
      type: "'accent' | 'success' | 'warning' | 'error'",
      description:
        "Semantic status for the step, drawn with the global Astryx semantic tokens. With indicator 'auto', success, warning and error replace the number or check with a matching status glyph on every step except the current one, which keeps its ring; accent changes nothing there. With indicator 'number', a reached step fills its badge in the status color, and a custom indicator takes the status color. In every indicator mode, screen readers hear the status with the step: error reads as 'error', warning as 'warning', and success as 'completed'. Leave unset for the progress-derived default coloring.",
    },
    {
      name: 'indicator',
      type: "'auto' | 'number' | 'none' | ReactNode",
      description:
        "What to show as the step indicator. 'auto' shows the step number until the step is reached, a ring on the current step, and a check once it is completed; 'number' always shows a numbered badge; 'none' hides it; or pass any ReactNode (e.g. an Icon) for a fully custom indicator. The indicator is hidden from assistive technology.",
      slotElements: [{__element: 'Icon', props: {icon: 'check', size: 'sm'}}],
      default: "'auto'",
    },
    {
      name: 'isDisabled',
      type: 'boolean',
      description:
        'Dims the step indicator and label and blocks activation. In a clickable Stepper outside compact mode the step keeps its button, focusable and announced as disabled, so keyboard users still reach it.',
      default: 'false',
    },
    {
      name: 'isOptional',
      type: 'boolean',
      description:
        'Marks the step as optional, appending an "Optional" affordance after the label.',
      default: 'false',
    },
    {
      name: 'endContent',
      type: 'ReactNode',
      description: 'Trailing content rendered at the end of the label row.',
    },
    {
      name: 'density',
      type: "'compact' | 'balanced' | 'spacious'",
      description:
        "Controls the step's padding: block padding in every layout, inline padding too for 'spacious' separated steps, and both axes for vertical on-track steps. Falls back to the stepper-level density when unset.",
    },
  ],
  // A Step reads its progress from the parent Stepper's context and throws
  // without one, so the preview needs a real Stepper around it. Without this
  // block Step inherits Stepper's playground, which renders it bare and hands
  // it the parent's `activeStep`. The wrapper is vertical because that is the
  // orientation where one step shows its whole anatomy — indicator, label, and
  // description stacked — and `step` matches the wrapper's `activeStep` so the
  // preview opens on the current step rather than an inert upcoming one.
  playground: {
    wrapper: {
      component: 'Stepper',
      props: {activeStep: 1, orientation: 'vertical'},
    },
    defaults: {
      step: 1,
      label: 'Billing address',
      description: 'Used for invoices and tax',
    },
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  name: 'Step',
  displayName: 'Step',
  description: 'individual step w/ progress bar, indicator, label',
  propDescriptions: {
    step: 'zero-based step index',
    label: 'step label text',
    description: 'supporting text below label',
    children:
      'content below label + description; stays mounted while a compact horizontal Stepper hides it',
    status:
      "semantic status: 'auto' swaps in a success/warning/error glyph on every step but the current one (accent shows nothing); 'number' fills reached badges in the status color; custom indicators take the color; every mode reads the status (error/warning/completed) to screen readers",
    indicator: "'auto' | 'number' | 'none' | custom node",
    isDisabled:
      'block activation; a clickable step outside compact mode stays focusable (aria-disabled)',
    isOptional: 'append Optional affordance',
    endContent: 'trailing content in label row',
    density: 'per-step padding override',
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docsZh = {
  name: 'Step',
  subComponentOf: 'Stepper',
  isHiddenFromOverview: true,
  displayName: 'Step',
  description: '步骤器中的单个步骤。渲染进度条、指示器和带可选描述的标签。',
  props: [
    {
      name: 'step',
      type: 'number',
      description: '此步骤的从零开始的索引。',
      required: true,
    },
    {
      name: 'label',
      type: 'string',
      description: '步骤标签文本。',
      required: true,
    },
    {
      name: 'description',
      type: 'string',
      description: '标签下方的可选描述。',
    },
    {
      name: 'children',
      type: 'ReactNode',
      description:
        '渲染在标签和描述下方的内容。适合在垂直步骤器中放置表单字段或详细的步骤内容。在紧凑的水平步骤器中，内容保持挂载以保留本地状态，并随展开的步骤详情一起隐藏。',
    },
    {
      name: 'status',
      type: "'accent' | 'success' | 'warning' | 'error'",
      description:
        "步骤的语义状态，使用全局 Astryx 语义令牌绘制。indicator 为 'auto' 时，success、warning 和 error 会在除当前步骤外的每个步骤上用对应的状态图标替换数字或对勾，当前步骤保留其圆环；accent 在此模式下没有可见变化。indicator 为 'number' 时，已到达的步骤以状态颜色填充其徽标；自定义指示器使用状态颜色。在任何指示器模式下，屏幕阅读器都会随步骤读出状态：error 读作 'error'，warning 读作 'warning'，success 读作 'completed'。",
    },
    {
      name: 'indicator',
      type: "'auto' | 'number' | 'none' | ReactNode",
      description: '指示器显示内容。',
      default: "'auto'",
    },
    {
      name: 'isDisabled',
      type: 'boolean',
      description:
        '阻止激活并使步骤指示器和标签变暗。在非紧凑模式的可点击步骤器中，步骤仍可获得焦点，并被读作已禁用（aria-disabled）。',
      default: 'false',
    },
    {
      name: 'isOptional',
      type: 'boolean',
      description: '标记步骤为可选。',
      default: 'false',
    },
    {
      name: 'endContent',
      type: 'ReactNode',
      description: '标签行末尾的尾随内容。',
    },
    {
      name: 'density',
      type: "'compact' | 'balanced' | 'spacious'",
      description: '步骤的内边距覆盖。',
    },
  ],
};
