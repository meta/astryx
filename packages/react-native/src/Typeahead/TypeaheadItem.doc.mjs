// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "TypeaheadItem",
  displayName: "Typeahead Item",
  import: "@astryxdesign/react-native",
  group: "Typeahead",
  category: "Form Controls",
  usage: {
    description: "Default dropdown item renderer for typeahead results. Shows label with optional icon, description, and avatar. Exported for use in custom renderItem implementations.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Core places TypeaheadItem through renderItem, which is web-only here (a render function returning web UI); typeahead result rows draw the same Item from the item’s label and auxiliaryData.description, so this part is placed directly.\n- item is a SearchableItem ({id, label, auxiliaryData?}); core’s generic item type has no portable form.",
  },
  props: [
    {
      name: "item",
      type: "SearchableItem",
      description: "The search result item to render.",
      required: true,
    },
    {
      name: "icon",
      type: "React.ReactNode",
      description: "Icon or avatar to display before the label.",
    },
    {
      name: "description",
      type: "string",
      description: "Description text displayed below the label.",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Whether this item is visually disabled.",
      default: "false",
    },
    {
      name: "group",
      type: "string",
      description: "This prop has no effect. Set `item.auxiliaryData.group` on search-source items to group results in Typeahead or BaseTypeahead.",
    },
  ],
  examples: [
    {
      label: "Result row",
      code: `
import {TypeaheadItem} from '@astryxdesign/react-native';

<TypeaheadItem item={{"id":"ada","label":"Ada Lovelace"}} />
`,
    },
    {
      label: "Icon or avatar",
      code: `
import {Avatar, Icon, TypeaheadItem, VStack} from '@astryxdesign/react-native';

<VStack
  gap={1}
>
  <TypeaheadItem
    item={{id: "ada", label: "Ada Lovelace"}}
    description="Analyst"
    icon={<Avatar name="Ada Lovelace" size="sm" />}
  />
  <TypeaheadItem
    item={{id: "cal", label: "Team calendar"}}
    icon={<Icon icon="calendar" />}
  />
</VStack>
`,
    },
  ],
};
