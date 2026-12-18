// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "DrawerHeader",
  displayName: "Drawer Header",
  import: "@astryxdesign/react-native",
  group: "Drawer",
  category: "Overlay",
  usage: {
    description: "Compose DrawerHeader in the header slot of a Layout inside the Drawer, as DialogHeader is composed in Dialog, for a title row and, when you pass onOpenChange, a close button. The Layout keeps the header on the drawer inset instead of padding it twice. Drawer renders no close button of its own. Unlike DialogHeader it does not take focus on open and does not name the drawer (Drawer label does).\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- An omitted hasDivider draws the divider: core defaults it to the parent Layout’s defaultHasDividers, which this header does not read.",
  },
  props: [
    {
      name: "title",
      type: "React.ReactNode",
      description: "Drawer title, drawn as the drawer's heading. Keep it inline and non-interactive. It does not name the drawer; pass Drawer a label.",
      required: true,
    },
    {
      name: "subtitle",
      type: "React.ReactNode",
      description: "Subtitle below the title. Accepts inline content such as a Link; avoid block elements.",
    },
    {
      name: "onOpenChange",
      type: "(isOpen: boolean) => void",
      description: "Close button callback, called with false (no button if omitted). Pass the Drawer's own onOpenChange.",
    },
    {
      name: "startContent",
      type: "React.ReactNode",
      description: "Content before the title (e.g., a back button).",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "Content after the title, before the close button.",
    },
    {
      name: "endContentEdgeCompensation",
      type: "'inline' | 'block' | 'all'",
      description: "Selects compensation axes for the end-content slot. Omit to preserve automatic close-action compensation.",
    },
    {
      name: "hasDivider",
      type: "boolean",
      description: "Adds a border at the bottom edge. Omitted, the divider is drawn (the parent Layout's defaultHasDividers is not read).",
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
