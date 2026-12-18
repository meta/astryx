// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "TreeList",
  displayName: "Tree List",
  import: "@astryxdesign/react-native",
  group: "TreeList",
  category: "Table & List",
  keywords: [
    "tree",
    "hierarchy",
    "nested",
    "accordion",
    "folder",
    "expand",
    "collapse",
    "treeview",
    "outline",
  ],
  usage: {
    description: "Use it for file explorers, nested category lists, or any interface that visualizes parent-child relationships.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- animatedLayout is web-only (no portable AnimatedLayout handle): expanding and collapsing replace the rows at once, without a glide\n- nesting level and position in the set are not announced: React Native has no aria-level or aria-posinset for rows\n- no hardware-keyboard tree navigation (arrow keys to move between rows, expand and collapse)\n- a row has no action beyond expanding or collapsing a parent: the doc names no row action and core’s source is not vendored",
    bestPractices: [
      {
        guidance: true,
        description: "Rely on this rather than nudging indentation with custom styles.",
      },
    ],
  },
  props: [
    {
      name: "items",
      type: "ReadonlyArray<TreeListItemData>",
      description: "items.",
      required: true,
    },
    {
      name: "density",
      type: "'compact' | 'balanced' | 'spacious'",
      description: "density.",
      default: "'balanced'",
    },
    {
      name: "variant",
      type: "'lineGuides' | 'noGuides'",
      description: "variant.",
      default: "'lineGuides'",
    },
    {
      name: "header",
      type: "React.ReactNode",
      description: "Header content, read before the tree.",
    },
  ],
  examples: [
    {
      label: "Pre-expanded branches with guides",
      code: `
import {Heading, TreeList} from '@astryxdesign/react-native';

<TreeList
  header={<Heading level={4}>Project</Heading>}
  items={items}
/>
`,
    },
    {
      label: "Descriptions, content and states",
      code: `
import {TreeList} from '@astryxdesign/react-native';

<TreeList
  items={items}
/>
`,
    },
  ],
};
