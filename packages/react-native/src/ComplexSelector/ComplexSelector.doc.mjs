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
    description: "It is intentionally one component: ComplexSelector owns the field, trigger, popover and focus restore, while the content render prop owns the selector-specific accessible structure.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- children is plain content: core’s render function (value, onChange, close, state) returns web UI, and the package exports no hook that passes value, onChange and close to the content.\n- value is a string: core’s generic Value has no portable form.\n- changeAction is web-only (it returns a promise), so there is no optimistic value or pending state.\n- renderTrigger and handleRef are web-only: the trigger is always the selector’s own field control, opened by a tap or a screen reader’s activation.\n- Screen-reader focus does not move into the panel when it opens (its content is the caller’s); it returns to the trigger on close.\n- Without a LayerProvider the panel is drawn in place under the control: no flip, no clamp, no outside-tap dismissal.\n- Not offered here: `disabledMessage`, `useGridFocus`, `useListFocus`, `useTreeFocus` (web only).",
    bestPractices: [
      {
        guidance: true,
        description: "Use the provided onChange helper from children; it calls onChange. Core’s changeAction (an optimistic, pending save) is not offered here.",
      },
      {
        guidance: false,
        description: "Do not rebuild the trigger’s accessibility or the popover’s focus handling in product code.",
      },
    ],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "label.",
      required: true,
    },
    {
      name: "value",
      type: "string",
      description: "value.",
      required: true,
    },
    {
      name: "onChange",
      type: "(value: string) => void",
      description: "onChange.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
      required: true,
    },
    {
      name: "triggerLabel",
      type: "string",
      description: "Label shown in the closed trigger.",
    },
    {
      name: "placeholder",
      type: "string",
      description: "placeholder.",
      default: "'Select...'",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "isDisabled.",
    },
    {
      name: "isLoading",
      type: "boolean",
      description: "isLoading.",
    },
    {
      name: "status",
      type: "{type: 'warning' | 'error' | 'success'; message?: string}",
      description: "status.",
    },
    {
      name: "statusVariant",
      type: "'attached' | 'detached' | 'tooltip'",
      description: "statusVariant.",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "size.",
      default: "'md'",
    },
    {
      name: "variant",
      type: "'input' | 'secondary' | 'ghost'",
      description: "variant.",
      default: "'input'",
    },
    {
      name: "startIcon",
      type: "IconName",
      description: "startIcon.",
    },
    {
      name: "placement",
      type: "'above' | 'below' | 'start' | 'end'",
      description: "placement.",
      default: "'below'",
    },
    {
      name: "alignment",
      type: "'start' | 'center' | 'end'",
      description: "alignment.",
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
