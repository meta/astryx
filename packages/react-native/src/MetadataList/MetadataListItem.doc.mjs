// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "MetadataListItem",
  displayName: "Metadata List Item",
  import: "@astryxdesign/react-native",
  group: "MetadataList",
  category: "Table & List",
  usage: {
    description: "One labelled value in a MetadataList.\n\nOn React Native (iOS and Android): it matches the web component.",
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
