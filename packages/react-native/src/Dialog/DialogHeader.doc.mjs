// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "DialogHeader",
  displayName: "Dialog Header",
  import: "@astryxdesign/react-native",
  group: "Dialog",
  category: "Overlay",
  usage: {
    description: "Use DialogHeader to give a dialog a labelled title area and optional close control.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- The title does not name the dialog (no aria-labelledby in React Native) and is not given focus by the library; the system Modal focuses its first element.",
  },
  props: [
    {
      name: "title",
      type: "React.ReactNode",
      description: "Dialog title, rendered inside the focusable h2 (receives focus on open; its text content labels the dialog via aria-labelledby unless the Dialog has an explicit aria-label/aria-labelledby). Keep it inline, non-interactive, and non-empty.",
    },
    {
      name: "subtitle",
      type: "React.ReactNode",
      description: "Subtitle below the title. Accepts inline content such as a Link; avoid block elements.",
    },
    {
      name: "onOpenChange",
      type: "(isOpen: boolean) => void",
      description: "Close button callback (no button if omitted).",
    },
    {
      name: "startContent",
      type: "React.ReactNode",
      description: "Content before the title (e.g., a back button).",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "Content after the title, before close button.",
    },
    {
      name: "endContentEdgeCompensation",
      type: "'inline' | 'block' | 'all'",
      description: "Selects compensation axes for the end-content slot. Omit to preserve automatic close-action compensation.",
    },
    {
      name: "hasDivider",
      type: "boolean",
      description: "Adds border at the bottom edge.",
      default: "true",
    },
  ],
  examples: [
    {
      label: "With close button",
      code: `
import {DialogHeader} from '@astryxdesign/react-native';

<DialogHeader title="Settings" />
`,
    },
    {
      label: "With inline content in the subtitle",
      code: `
import {DialogHeader, Text} from '@astryxdesign/react-native';

<DialogHeader
  title="Share conversation"
  subtitle={
    <Text type="supporting" color="secondary">
      Anyone with the link can view it. Review the sharing policy first.
    </Text>
  }
/>
`,
    },
    {
      label: "With start and end content",
      code: `
import {Badge, DialogHeader, Icon} from '@astryxdesign/react-native';

<DialogHeader
  title="Notifications"
  startContent={<Icon icon="chevronLeft" size="sm" />}
  endContent={<Badge label="3" />}
/>
`,
    },
  ],
};
