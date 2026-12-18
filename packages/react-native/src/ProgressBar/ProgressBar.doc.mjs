// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "ProgressBar",
  displayName: "Progress Bar",
  import: "@astryxdesign/react-native",
  category: "Feedback & Status",
  keywords: [
    "progressbar",
    "progress",
    "loader",
    "loading",
    "linear",
    "determinate",
    "indeterminate",
    "meter",
    "linearprogress",
  ],
  usage: {
    description: "A horizontal bar showing the completion progress of a task. Use it for operations where the duration is known, or as an animated indicator when progress can't be calculated. Supports semantic color variants, value labels, and custom formatting. Under a finger a new value animates as on iOS: linearly, in proportion to how far it moves (a full track takes one second at the theme's default tempo), and the fill keeps a minimum visible length above zero.\n\nOn React Native (iOS and Android): it matches the web component, with the platform differences below.\n\nDifferences from the web component:\n- Mark labels are not revealed by a tooltip (core shows them on hover/focus); on touch they are read only as part of the bar's value words.",
    bestPractices: [
      {
        guidance: true,
        description: "Use a determinate bar when the total amount of work is known, and indeterminate when it's not.",
      },
      {
        guidance: true,
        description: "Choose a color variant that matches the context: accent for general progress, success for completion, warning or error for alerts.",
      },
      {
        guidance: true,
        description: "Always provide a label, even if hidden; screen readers need it to announce what's loading.",
      },
      {
        guidance: false,
        description: "Place icons or labels inside the bar; compose them alongside it using layout components.",
      },
      {
        guidance: false,
        description: "Use a progress bar for instant actions; it's meant for operations that take noticeable time.",
      },
      {
        guidance: false,
        description: "Use multiple progress bars stacked together for the same operation; use one bar with a value label instead.",
      },
    ],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "accessible label",
      required: true,
    },
    {
      name: "value",
      type: "number",
      description: "Current value (ignored when indeterminate).",
      default: "0",
    },
    {
      name: "max",
      type: "number",
      description: "Maximum value.",
      default: "100",
    },
    {
      name: "isLabelHidden",
      type: "boolean",
      description: "Visually hide the label (remains accessible).",
      default: "false",
    },
    {
      name: "hasValueLabel",
      type: "boolean",
      description: "Show formatted value text (ignored when indeterminate).",
      default: "false",
    },
    {
      name: "variant",
      type: "'accent' | 'success' | 'warning' | 'error' | 'neutral'",
      description: "Semantic color variant.",
      default: "'accent'",
    },
    {
      name: "isIndeterminate",
      type: "boolean",
      description: "Animated loading indicator for unknown progress. Under reduced motion it pulses in place instead of sliding.",
      default: "false",
    },
    {
      name: "marks",
      type: "ReadonlyArray<{value: number; label: string}>",
      description: "Fixed target marks drawn on the track at values in the same 0..max scale as value (e.g. a goal line). They stay visible whether progress is below or past them, and take their color from what they sit on: a mark inside the filled area uses the fill variant's on-color (on-accent, on-warning, on-error, and so on), a mark still out on the bare track uses the primary text color (the secondary one on a disabled bar, which dims everything it draws). Each mark requires a label: it is the mark's accessible name, read as part of the bar's value words (no tooltip shows it). Ignored when indeterminate.",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Visually disabled state: grays out the fill and text. Use for canceled or inactive operations.",
      default: "false",
    },
    {
      name: "valueText",
      type: "string",
      description: "The value words drawn beside the label and read as the value, in place of the percentage (\"3 of 5 steps\"); only with hasValueLabel, and not while indeterminate. Formatted by the caller (core's formatValueLabel, as a string).",
    },
  ],
  examples: [
    {
      label: "Progress bar",
      code: `
import {ProgressBar} from '@astryxdesign/react-native';

<ProgressBar label="Uploading files" value={40} />
`,
    },
    {
      label: "Semantic variants",
      code: `
import {ProgressBar, VStack} from '@astryxdesign/react-native';

<VStack
  gap={4}
>
  <ProgressBar
    hasValueLabel
    label="Syncing library"
    value={30}
    variant="accent"
  />
  <ProgressBar
    hasValueLabel
    label="Backup complete"
    value={100}
    variant="success"
  />
  <ProgressBar
    hasValueLabel
    label="Storage almost full"
    value={88}
    variant="warning"
  />
  <ProgressBar
    hasValueLabel
    label="Import failed"
    value={52}
    variant="error"
  />
  <ProgressBar
    hasValueLabel
    label="Queued"
    value={20}
    variant="neutral"
  />
</VStack>
`,
    },
    {
      label: "Target marks",
      code: `
import {ProgressBar} from '@astryxdesign/react-native';

<ProgressBar
  label="Monthly goal"
  value={62}
  hasValueLabel
  marks={[{"value":50,"label":"Halfway"},{"value":80,"label":"Stretch goal"}]}
/>
`,
    },
  ],
};
