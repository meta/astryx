// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Slider",
  displayName: "Slider",
  import: "@astryxdesign/react-native",
  category: "Form Controls",
  keywords: [
    "slider",
    "range",
    "slidebar",
    "trackbar",
    "scrubber",
    "knob",
    "thumb",
    "rangeslider",
  ],
  usage: {
    description: "A draggable control for selecting a numeric value or range within defined bounds. Supports single value and range selection, tick marks, custom value formatting, and vertical orientation. Use it when users need to explore a continuous range, such as volume, price, or percentage. Under a finger it tracks the thumb: the value follows the finger’s travel, and a tap on the track or a mark sets the value (see the gaps for what differs from core).\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Range mode (`value: [number, number]`, minStepsBetweenThumbs) is not offered: core's mixed number | tuple type has no portable form, so the RN contract keeps the single-thumb form (type override).\n- formatValue is web-only (a callback that returns words); valueText takes the current value's words instead (shown and read in place of the number).\n- A release does not coast before onChangeEnd (core tracks UISlider's coast); onChangeEnd fires at the release.\n- Vertical sliders draw no mark labels, and the length of a vertical slider is a fixed token multiple (core sizes it from the container).\n- disabledMessage shows on a long press of the track and is the accessibility hint; core shows it on hover/keyboard focus.",
    bestPractices: [
      {
        guidance: true,
        description: "Always provide a label, even if visually hidden, so the slider is accessible to screen readers.",
      },
      {
        guidance: true,
        description: "Format values with meaningful units like \"$50\" or \"75%\" instead of raw numbers.",
      },
      {
        guidance: false,
        description: "Use for precise numeric entry; pair with a text input or use NumberInput instead.",
      },
      {
        guidance: false,
        description: "Set a step size so large that only a few positions are possible; use SegmentedControl or radio buttons instead.",
      },
      {
        guidance: false,
        description: "Wrap a disabled slider in Tooltip to explain why it is disabled. Use the disabledMessage prop instead.",
      },
    ],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "Label text (always rendered for accessibility).",
      required: true,
    },
    {
      name: "value",
      type: "number",
      description: "Current value: a `number` for single thumb mode or `[number, number]` for range mode.",
      required: true,
    },
    {
      name: "onChange",
      type: "(value: number) => void",
      description: "Callback fired on value change during drag.",
    },
    {
      name: "onChangeEnd",
      type: "(value: number) => void",
      description: "Callback fired when drag ends.",
    },
    {
      name: "min",
      type: "number",
      description: "Minimum value.",
      default: "0",
    },
    {
      name: "max",
      type: "number",
      description: "Maximum value.",
      default: "100",
    },
    {
      name: "step",
      type: "number",
      description: "Step increment.",
      default: "1",
    },
    {
      name: "orientation",
      type: "'horizontal' | 'vertical'",
      description: "Orientation of the slider.",
      default: "'horizontal'",
    },
    {
      name: "valueDisplay",
      type: "'tooltip' | 'text' | 'none'",
      description: "How the current value is displayed.",
      default: "'tooltip'",
    },
    {
      name: "marks",
      type: "ReadonlyArray<{value: number; label?: string}>",
      description: "Tick marks at specified positions with optional labels. Unfilled marks use the track color; marks inside the filled region (at or behind the thumb, or between the thumbs in range mode) use the fill color.",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Whether the slider is disabled.",
      default: "false",
    },
    {
      name: "disabledMessage",
      type: "string",
      description: "Explains why the slider is disabled. With isDisabled, shows a tooltip and keeps the thumb focusable (value changes stay blocked). Use this instead of wrapping a disabled Slider in Tooltip.",
    },
    {
      name: "isOptional",
      type: "boolean",
      description: "Whether the field is optional.",
      default: "false",
    },
    {
      name: "isRequired",
      type: "boolean",
      description: "Whether the field is required.",
      default: "false",
    },
    {
      name: "isLabelHidden",
      type: "boolean",
      description: "Whether to visually hide the label.",
      default: "false",
    },
    {
      name: "description",
      type: "string",
      description: "Description text rendered below the label.",
    },
    {
      name: "status",
      type: "{type: 'warning' | 'error' | 'success'; message?: string}",
      description: "Status indicator object (`{ type, message }`) for validation feedback.",
    },
    {
      name: "labelTooltip",
      type: "string",
      description: "Tooltip text for an info icon displayed next to the label.",
    },
    {
      name: "accessibilityStep",
      type: "number",
      description: "How far one screen-reader adjustment (VoiceOver swipe up or down, TalkBack volume keys) moves the value, when it should be coarser than `step`: a playback position moves by its skip interval, not one second. The result still snaps to `step`. Omitted: `step`.",
    },
    {
      name: "valueText",
      type: "string",
      description: "The words for the current value, shown by valueDisplay and read by screen readers in place of the number, such as a time for a playback position. Update it with value. Omitted: the number.",
    },
    {
      name: "backGesture",
      type: "'always' | 'atLeadingEdge' | 'never'",
      description: "When the back gesture may begin on a drag that starts on the slider. Unset: a horizontal slider keeps its horizontal drags, also at the screen edge. 'always' or 'atLeadingEdge' give a drag toward the back direction to the back gesture (the other way still moves the thumb); 'never' keeps both directions. The slider keeps the screen edge unset and under 'never' (a thumb at the edge stays draggable); 'always' and 'atLeadingEdge' hand it over with the back direction. A vertical slider is unaffected.",
    },
  ],
  examples: [
    {
      label: "Steps with labelled marks",
      code: `
import {Slider} from '@astryxdesign/react-native';

<Slider
  label="Quality"
  value={50}
  step={25}
  valueDisplay="text"
  marks={[{"value":0,"label":"Low"},{"value":25},{"value":50,"label":"Medium"},{"value":75},{"value":100,"label":"High"}]}
/>
`,
    },
    {
      label: "Vertical",
      code: `
import {Slider} from '@astryxdesign/react-native';

<Slider
  label="Brightness"
  value={70}
  orientation="vertical"
  valueDisplay="text"
/>
`,
    },
  ],
};
