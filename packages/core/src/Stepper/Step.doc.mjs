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
        "Semantic status for the step, colored with the global Astryx semantic tokens. With indicator 'auto', success, warning and error also replace the number or check with a matching status glyph on every step except the current one, and add hidden status text ('completed', 'warning' or 'error') that screen readers read with the step. accent only changes the color. Leave unset for the progress-derived default coloring.",
    },
    {
      name: 'indicator',
      type: "'auto' | 'number' | 'none' | ReactNode",
      description:
        "What to show as the step indicator. 'auto' shows a number until completed then a check, 'number' always shows a numbered badge, 'none' hides it, or pass any ReactNode (e.g. an Icon) for a fully custom indicator.",
      slotElements: [{__element: 'Icon', props: {icon: 'check', size: 'sm'}}],
      default: "'auto'",
    },
    {
      name: 'isDisabled',
      type: 'boolean',
      description:
        'Disables interaction and dims the step indicator and label.',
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
        'Controls vertical padding of the step. Falls back to the stepper-level density when unset.',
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
  isHiddenFromOverview: true,
  displayName: 'Step',
  description: 'individual step w/ progress bar, indicator, label',
  propDescriptions: {
    step: 'zero-based step index',
    label: 'step label text',
    description: 'supporting text below label',
    children:
      'content below label + description; stays mounted while a compact horizontal Stepper hides it',
    status:
      "semantic color: accent/success/warning/error; in indicator 'auto', success/warning/error also swap in a status glyph (not on the current step) and add hidden status text; accent is color only",
    indicator: "'auto' | 'number' | 'none' | custom node",
    isDisabled: 'disable interaction',
    isOptional: 'append Optional affordance',
    endContent: 'trailing content in label row',
    density: 'per-step padding override',
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docsZh = {
  name: 'Step',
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
        "步骤的语义状态，使用全局 Astryx 语义令牌着色。indicator 为 'auto' 时，success、warning 和 error 还会在除当前步骤外的每个步骤上用对应的状态图标替换数字或对勾，并添加屏幕阅读器随步骤读出的隐藏状态文本（'completed'、'warning' 或 'error'）。accent 只改变颜色。",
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
      description: '禁用交互并使步骤指示器和标签变暗。',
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
