// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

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
    description: "Pick a number, or a lower and an upper number, by dragging thumbs.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- A range is always drawn, also where the platform's slider was asked for: UISlider has one thumb.\n- formatValue is web-only (a callback that returns words); valueText takes the current value's words instead (a pair for a range; shown and read in place of the number).\n- A release does not coast before onChangeEnd (core tracks UISlider's coast); onChangeEnd fires at the release.\n- Vertical sliders draw no mark labels, and the length of a vertical slider is a fixed token multiple (core sizes it from the container).\n- disabledMessage shows on a long press of the track and is the accessibility hint; core shows it on hover/keyboard focus.",
    bestPractices: [],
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
      type: "number | [number, number]",
      description: "value.",
      required: true,
    },
    {
      name: "onChange",
      type: "((value: number) => void) | ((value: [number, number]) => void)",
      description: "onChange.",
    },
    {
      name: "onChangeEnd",
      type: "((value: number) => void) | ((value: [number, number]) => void)",
      description: "onChangeEnd.",
    },
    {
      name: "min",
      type: "number",
      description: "min.",
      default: "0",
    },
    {
      name: "max",
      type: "number",
      description: "max.",
      default: "100",
    },
    {
      name: "step",
      type: "number",
      description: "step.",
      default: "1",
    },
    {
      name: "minStepsBetweenThumbs",
      type: "number",
      description: "How many steps the two thumbs of a range stay apart.",
      default: "0",
    },
    {
      name: "orientation",
      type: "'horizontal' | 'vertical'",
      description: "orientation.",
      default: "'horizontal'",
    },
    {
      name: "valueDisplay",
      type: "'tooltip' | 'text' | 'none'",
      description: "valueDisplay.",
      default: "'tooltip'",
    },
    {
      name: "marks",
      type: "ReadonlyArray<{value: number; label?: string}>",
      description: "marks.",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "isDisabled.",
      default: "false",
    },
    {
      name: "disabledMessage",
      type: "string",
      description: "With isDisabled, shows a tooltip and keeps the thumb focusable (value changes stay blocked).",
    },
    {
      name: "isOptional",
      type: "boolean",
      description: "isOptional.",
      default: "false",
    },
    {
      name: "isRequired",
      type: "boolean",
      description: "isRequired.",
      default: "false",
    },
    {
      name: "isLabelHidden",
      type: "boolean",
      description: "isLabelHidden.",
      default: "false",
    },
    {
      name: "description",
      type: "string",
      description: "description.",
    },
    {
      name: "status",
      type: "{type: 'warning' | 'error' | 'success'; message?: string}",
      description: "status.",
    },
    {
      name: "labelTooltip",
      type: "string",
      description: "labelTooltip.",
    },
    {
      name: "accessibilityStep",
      type: "number",
      description: "How far one screen-reader adjustment (VoiceOver swipe up or down, TalkBack volume keys) moves the value, when it should be coarser than `step`: a playback position moves by its skip interval, not one second. The result still snaps to `step`. Omitted: `step`.",
    },
    {
      name: "valueText",
      type: "string | [string, string]",
      description: "The words for the current value, shown by valueDisplay and read by screen readers in place of the number, such as a time for a playback position; a range takes a pair, the lower value's words first. Update it with value. Omitted: the number.",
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
