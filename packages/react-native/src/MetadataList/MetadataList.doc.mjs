// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "MetadataList",
  displayName: "Metadata List",
  import: "@astryxdesign/react-native",
  group: "MetadataList",
  category: "Table & List",
  keywords: [
    "metadata",
    "description",
    "definition",
    "keyvalue",
    "properties",
    "details",
    "attributes",
    "summary",
    "descriptionlist",
    "descriptions",
  ],
  usage: {
    description: "MetadataList displays key-value pairs for object attributes like quality, condition, and status, in a structured layout. Use it for detail panels, settings summaries, and record information.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- columns as a number (an exact column count) is not offered: the mixed union keeps its 'single' | 'multi' arm (a mixed number-or-name union has no portable form)\n- label.width takes dp only; CSS length strings are not offered\n- the title is not linked to the entries as their name (React Native has no aria-labelledby); it is read first\n- at the largest text sizes labels sit above their values whatever label.position asks (core keeps the start column)",
    bestPractices: [
      {
        guidance: true,
        description: "Choose label position based on content: \"start\" for short values, \"top\" for long or complex values.",
      },
      {
        guidance: true,
        description: "Collapse long lists with `maxNumOfItems` to keep the page scannable.",
      },
      {
        guidance: true,
        description: "Give each MetadataListItem a short label that names its value. Assistive technology reads each label with its value as a term and its definition.",
      },
      {
        guidance: true,
        description: "The title does not name the list or add a heading. Pass a heading element as the title when the list needs a place in the page outline.",
      },
      {
        guidance: false,
        description: "Use for extensive form input; use a form layout instead.",
      },
      {
        guidance: false,
        description: "Use for data that doesn't have a clear key-value structure.",
      },
    ],
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "Metadata items (MetadataListItem components).",
      required: true,
    },
    {
      name: "columns",
      type: "'multi' | 'single'",
      description: "Column layout mode.",
      default: "'single'",
    },
    {
      name: "label",
      type: "{position?: 'start' | 'top'; width?: number}",
      description: "Label display configuration. position controls label placement, width sets a custom label column width. Defaults to { position: 'top' } for multi-column layouts. Position is ignored in horizontal mode, which always uses { position: 'top' }.",
    },
    {
      name: "maxNumOfItems",
      type: "number",
      description: "Maximum items to show before collapsing with a show more/less toggle.",
    },
    {
      name: "orientation",
      type: "'vertical' | 'horizontal'",
      description: "Layout orientation. Horizontal mode flows items in a row with flex-wrap.",
      default: "'vertical'",
    },
    {
      name: "title",
      type: "React.ReactNode",
      description: "Optional title or heading above the list.",
    },
  ],
  examples: [
    {
      label: "Metadata list",
      code: `
import {MetadataList, MetadataListItem} from '@astryxdesign/react-native';

<MetadataList>
  <MetadataListItem label="Status">Active</MetadataListItem>
  <MetadataListItem label="Owner">
    Release team
  </MetadataListItem>
  <MetadataListItem label="Region">
    North America
  </MetadataListItem>
  <MetadataListItem label="Updated">
    Mar 21, 2025
  </MetadataListItem>
</MetadataList>
`,
    },
    {
      label: "Title, icons and rich values",
      code: `
import {Badge, HStack, Icon, Link, MetadataList, MetadataListItem, StatusDot, Text} from '@astryxdesign/react-native';

<MetadataList
  title="Deployment"
>
  <MetadataListItem
    label="Status"
    icon={<Icon icon="success" size="sm" />}
  >
    <Badge label="Healthy" variant="success" />
  </MetadataListItem>
  <MetadataListItem
    label="Alerts"
    icon={<Icon icon="warning" size="sm" />}
  >
    <HStack gap={2} vAlign="center">
      <StatusDot variant="warning" label="Warning" />
      <Text>2 open</Text>
    </HStack>
  </MetadataListItem>
  <MetadataListItem
    label="Runbook"
    icon={<Icon icon="externalLink" size="sm" />}
  >
    <Link
      href="https://example.com/runbook"
      hasUnderline
    >
      Open the runbook
    </Link>
  </MetadataListItem>
  <MetadataListItem label="Started">
    Mar 21, 2025, 2:51 PM
  </MetadataListItem>
</MetadataList>
`,
    },
    {
      label: "Collapse long lists",
      code: `
import {MetadataList, MetadataListItem} from '@astryxdesign/react-native';

<MetadataList
  maxNumOfItems={3}
>
  <MetadataListItem label="Status">Active</MetadataListItem>
  <MetadataListItem label="Owner">
    Release team
  </MetadataListItem>
  <MetadataListItem label="Region">
    North America
  </MetadataListItem>
  <MetadataListItem label="Updated">
    Mar 21, 2025
  </MetadataListItem>
  <MetadataListItem label="Version">2.4.1</MetadataListItem>
  <MetadataListItem label="Visibility">
    Internal
  </MetadataListItem>
</MetadataList>
`,
    },
  ],
};
