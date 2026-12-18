// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "MetadataListItem",
  displayName: "Metadata List Item",
  import: "@astryxdesign/react-native",
  group: "MetadataList",
  category: "Table & List",
  usage: {
    description: "Metadata List Item.\n\nOn React Native (iOS and Android): it matches the web component.",
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
      required: true,
    },
    {
      name: "label",
      type: "string",
      description: "label.",
      required: true,
    },
    {
      name: "icon",
      type: "React.ReactNode",
      description: "icon.",
    },
  ],
  examples: [
    {
      label: "Metadata list item",
      code: `
import {MetadataList, MetadataListItem} from '@astryxdesign/react-native';

<MetadataList>
  <MetadataListItem label="Status">Active</MetadataListItem>
</MetadataList>
`,
    },
    {
      label: "Icon before the label",
      code: `
import {Badge, Icon, MetadataList, MetadataListItem} from '@astryxdesign/react-native';

<MetadataList>
  <MetadataListItem
    label="Verified"
    icon={<Icon icon="check" size="sm" />}
  >
    <Badge label="Yes" variant="success" />
  </MetadataListItem>
</MetadataList>
`,
    },
  ],
};
