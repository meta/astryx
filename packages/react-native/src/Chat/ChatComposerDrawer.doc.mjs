// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "ChatComposerDrawer",
  displayName: "Chat Composer Drawer",
  import: "@astryxdesign/react-native",
  group: "Chat",
  usage: {
    description: "The collapsible panel above the composer input: attachments, context chips.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [],
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
      required: true,
    },
    {
      name: "count",
      type: "number",
      description: "count.",
    },
    {
      name: "label",
      type: "string",
      description: "label.",
      default: "'Items'",
    },
    {
      name: "collapsedSummary",
      type: "React.ReactNode",
      description: "collapsedSummary.",
    },
    {
      name: "isCollapsed",
      type: "boolean",
      description: "isCollapsed.",
    },
    {
      name: "defaultIsCollapsed",
      type: "boolean",
      description: "defaultIsCollapsed.",
      default: "false",
    },
    {
      name: "onCollapsedChange",
      type: "(isCollapsed: boolean) => void",
      description: "onCollapsedChange.",
    },
  ],
  examples: [
    {
      label: "Custom collapsed summary",
      code: `
import {ChatComposerDrawer, Text, Token} from '@astryxdesign/react-native';

<ChatComposerDrawer
  count={2}
  label="Context"
  defaultIsCollapsed
  collapsedSummary={
    <Text type="supporting">
      2 files from this repository
    </Text>
  }
>
  <Token label="README.md" />
  <Token label="package.json" />
</ChatComposerDrawer>
`,
    },
    {
      label: "Without a count",
      code: `
import {ChatComposerDrawer, Token} from '@astryxdesign/react-native';

<ChatComposerDrawer>
  <Token label="notes.txt" onRemove={handleRemove} />
</ChatComposerDrawer>
`,
    },
  ],
};
