// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "ChatComposerDrawer",
  displayName: "Chat Composer Drawer",
  import: "@astryxdesign/react-native",
  group: "Chat",
  usage: {
    description: "Use ChatComposerDrawer in the ChatComposer drawer slot for supplementary content such as attachments, context chips, or previews. Provide count only when people should be able to collapse that content.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [
      {
        guidance: true,
        description: "Give label a concrete plural noun such as \"Attachments\" so the expand and collapse actions have a useful accessible name.",
      },
      {
        guidance: true,
        description: "Use controlled isCollapsed with onCollapsedChange when another part of the page owns drawer state; otherwise use defaultIsCollapsed.",
      },
      {
        guidance: false,
        description: "Put primary composer actions in the drawer; use ChatComposer footer or send-action slots so those controls remain available when the drawer is collapsed.",
      },
    ],
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "Content to render inside the drawer: tokens, chips, previews, or any React elements.",
      required: true,
    },
    {
      name: "count",
      type: "number",
      description: "Total item count shown in the collapsed badge. When provided, the drawer gains a collapse/expand toggle.",
    },
    {
      name: "label",
      type: "string",
      description: "Label shown next to the count in the default collapsed summary and used to name the expand/collapse action.",
      default: "'Items'",
    },
    {
      name: "collapsedSummary",
      type: "React.ReactNode",
      description: "Visual content for the complete Collapsed summary anatomy part. When count enables collapse, this replaces the default neutral Badge and label while the component retains disclosure behavior and accessible naming.",
    },
    {
      name: "isCollapsed",
      type: "boolean",
      description: "Controlled collapsed state. Use with `onCollapsedChange` for external control.",
    },
    {
      name: "defaultIsCollapsed",
      type: "boolean",
      description: "Initial collapsed state for uncontrolled usage.",
      default: "false",
    },
    {
      name: "onCollapsedChange",
      type: "(isCollapsed: boolean) => void",
      description: "Callback fired when the user toggles the drawer.",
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
