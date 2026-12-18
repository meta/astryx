// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "ComplexSelector",
  displayName: "Complex Selector",
  import: "@astryxdesign/react-native",
  group: "Selector",
  category: "Form Controls",
  keywords: [
    "selector",
    "picker",
    "popover",
    "dialog",
    "custom",
    "rich",
    "matrix",
    "grid",
  ],
  usage: {
    description: "Use ComplexSelector when a selection needs richer custom content than a Selector option row. It is intentionally one component: ComplexSelector owns the field, trigger, popover and focus restore, while the content render prop owns the selector-specific accessible structure.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- children is plain content: core’s render function (value, onChange, close, state) returns web UI, so the content reads value/onChange/close through useComplexSelectorContext() (exported from the ComplexSelector folder).\n- value is a string: core’s generic Value has no portable form.\n- changeAction is web-only (it returns a promise), so there is no optimistic value or pending state.\n- renderTrigger and handleRef are web-only: the trigger is always the selector’s own field control, opened by a tap or a screen reader’s activation.\n- Screen-reader focus does not move into the panel when it opens (its content is the caller’s); it returns to the trigger on close.\n- Without a LayerProvider the panel is drawn in place under the control: no flip, no clamp, no outside-tap dismissal.",
    bestPractices: [
      {
        guidance: true,
        description: "Use variant=\"secondary\" beside secondary buttons, or variant=\"ghost\" beside ghost buttons; add a startIcon when it helps identify the trigger. Use alignment=\"end\" when a wide surface should align its end edge to the trigger.",
      },
      {
        guidance: true,
        description: "For staged editors, keep draft state in the composed content and call the provided onChange helper only from Apply. Cancel or dismiss without committing.",
      },
      {
        guidance: true,
        description: "Compose the dialog content from the appropriate accessible structure for the job: RadioList for a simple choice, Calendar/date inputs for date picking, TreeList or a searchable list for hierarchy, or a custom grid when two-dimensional arrow navigation is useful.",
      },
      {
        guidance: true,
        description: "Use the provided onChange helper from children; it calls onChange. Core’s changeAction (an optimistic, pending save) is not offered here.",
      },
      {
        guidance: true,
        description: "Call close() from custom content when a selection should dismiss the popup. Keep it open for multi-step content or freeform entry flows.",
      },
      {
        guidance: true,
        description: "Use Astryx focus hooks for custom content: useGridFocus for two-dimensional grids, useTreeFocus through TreeList for hierarchies, and useListFocus for custom linear collections.",
      },
      {
        guidance: true,
        description: "Evaluate custom content against WCAG 2.2: keyboard operation, focus visible/not obscured, names and roles, labels/instructions, target size, and contrast/non-text contrast are especially relevant for selector popovers.",
      },
      {
        guidance: false,
        description: "Do not rebuild the trigger’s accessibility or the popover’s focus handling in product code.",
      },
      {
        guidance: false,
        description: "Do not use ComplexSelector for a plain single-column text list; use Selector instead.",
      },
      {
        guidance: false,
        description: "Wrap a disabled ComplexSelector in Tooltip to explain why it is disabled; the text would not describe the trigger.",
      },
    ],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "Label text for accessibility and the field label.",
      required: true,
    },
    {
      name: "value",
      type: "string",
      description: "Current controlled value.",
      required: true,
    },
    {
      name: "onChange",
      type: "(value: string) => void",
      description: "Called when custom content commits a new value.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Custom dialog content. Receives positional value, onChange, close, and state helpers.",
      required: true,
    },
    {
      name: "triggerLabel",
      type: "string",
      description: "Label/content shown in the closed trigger.",
    },
    {
      name: "placeholder",
      type: "string",
      description: "Placeholder shown when triggerLabel is omitted.",
      default: "'Select...'",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Disables the selector.",
    },
    {
      name: "isLoading",
      type: "boolean",
      description: "Shows loading state on the trigger.",
    },
    {
      name: "status",
      type: "{type: 'warning' | 'error' | 'success'; message?: string}",
      description: "Validation status.",
    },
    {
      name: "statusVariant",
      type: "'attached' | 'detached' | 'tooltip'",
      description: "How the status message is placed relative to the input. attached overlaps directly below the input (bordered treatment; detached when variant is secondary or ghost); detached floats below as a separate element with spacing; tooltip reveals the message in an info-tip button.",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "Exact trigger height: sm 28 dp, md 32 dp, or lg 36 dp.",
      default: "'md'",
    },
    {
      name: "variant",
      type: "'input' | 'secondary' | 'ghost'",
      description: "Visual trigger style. Input is the bordered form treatment; secondary matches the secondary buttons of the active theme (borderless and neutral-filled by default); ghost is borderless and transparent to match ghost buttons.",
      default: "'input'",
    },
    {
      name: "startIcon",
      type: "IconName",
      description: "Icon displayed at the start of the trigger.",
    },
    {
      name: "placement",
      type: "'above' | 'below' | 'start' | 'end'",
      description: "Popup placement.",
      default: "'below'",
    },
    {
      name: "alignment",
      type: "'start' | 'center' | 'end'",
      description: "Popup alignment along the placement axis.",
      default: "'start'",
    },
    {
      name: "onOpenChange",
      type: "(isOpen: boolean) => void",
      description: "Called whenever the surface opens or closes, however it happened — trigger, light dismiss, Android back or the VoiceOver escape gesture, close(), or the imperative handle.",
    },
  ],
  examples: [
    {
      label: "Custom panel content",
      code: `
import {ComplexSelector} from '@astryxdesign/react-native';

// RangePanel is this example’s panel content (a grid of range buttons that commit and close through the selector), not a library component.
<ComplexSelector
  label="Date range"
  value="7d"
  placeholder="Pick a range"
  onChange={setValue}
  triggerLabel="Last 7 days"
>
  <RangePanel />
</ComplexSelector>
`,
    },
    {
      label: "Toolbar trigger",
      code: `
import {ComplexSelector} from '@astryxdesign/react-native';

// RangePanel is this example’s panel content (a grid of range buttons that commit and close through the selector), not a library component.
<ComplexSelector
  label="Range"
  value="30d"
  variant="ghost"
  size="sm"
  startIcon="calendar"
  onChange={setValue}
  triggerLabel="Last 30 days"
>
  <RangePanel />
</ComplexSelector>
`,
    },
  ],
};
