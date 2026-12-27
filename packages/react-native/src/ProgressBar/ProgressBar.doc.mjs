// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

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
    description: "A horizontal bar for the progress of a task, or an animated bar when progress is unknown.\n\nOn React Native (iOS and Android): it matches the web component, with the platform differences below.\n\nDifferences from the web component:\n- Mark labels are not revealed by a tooltip (core shows them on hover/focus); on touch they are read only as part of the bar's value words.",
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
      type: "number",
      description: "value.",
      default: "0",
    },
    {
      name: "max",
      type: "number",
      description: "max.",
      default: "100",
    },
    {
      name: "isLabelHidden",
      type: "boolean",
      description: "isLabelHidden.",
      default: "false",
    },
    {
      name: "hasValueLabel",
      type: "boolean",
      description: "hasValueLabel.",
      default: "false",
    },
    {
      name: "variant",
      type: "'accent' | 'success' | 'warning' | 'error' | 'neutral'",
      description: "variant.",
      default: "'accent'",
    },
    {
      name: "isIndeterminate",
      type: "boolean",
      description: "isIndeterminate.",
      default: "false",
    },
    {
      name: "marks",
      type: "ReadonlyArray<{value: number; label: string}>",
      description: "Each mark requires a label: it is the mark's accessible name, read as part of the bar's value words (no tooltip shows it).",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "isDisabled.",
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
