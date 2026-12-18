// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "DrawerHeader",
  displayName: "Drawer Header",
  import: "@astryxdesign/react-native",
  group: "Drawer",
  category: "Overlay",
  usage: {
    description: "A drawer's title row: title, optional subtitle, start/end content and a close button.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- An omitted hasDivider draws the divider: core defaults it to the parent Layout’s defaultHasDividers, which this header does not read.",
  },
  props: [
    {
      name: "title",
      type: "React.ReactNode",
      description: "Drawer title, drawn as the drawer's heading.",
      required: true,
    },
    {
      name: "subtitle",
      type: "React.ReactNode",
      description: "subtitle.",
    },
    {
      name: "onOpenChange",
      type: "(isOpen: boolean) => void",
      description: "onOpenChange.",
    },
    {
      name: "startContent",
      type: "React.ReactNode",
      description: "startContent.",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "endContent.",
    },
    {
      name: "endContentEdgeCompensation",
      type: "'inline' | 'block' | 'all'",
      description: "endContentEdgeCompensation.",
    },
    {
      name: "hasDivider",
      type: "boolean",
      description: "Omitted, the divider is drawn (the parent Layout's defaultHasDividers is not read).",
    },
  ],
  examples: [
    {
      label: "With close button",
      code: `
import {DrawerHeader} from '@astryxdesign/react-native';

<DrawerHeader title="Details" />
`,
    },
    {
      label: "With subtitle and end content",
      code: `
import {Badge, DrawerHeader} from '@astryxdesign/react-native';

<DrawerHeader
  title="web-prod-04"
  subtitle="us-east-1"
  endContent={<Badge label="Healthy" />}
/>
`,
    },
  ],
};
