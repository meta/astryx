// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Token",
  displayName: "Token",
  import: "@astryxdesign/react-native",
  category: "Content",
  keywords: [
    "token",
    "chip",
    "tag",
    "pill",
    "label",
    "removable",
    "dismissible",
    "filter chip",
    "closable",
  ],
  usage: {
    description: "A small inline item for a tag, category or selection, optionally removable.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "label.",
      required: true,
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "size.",
      default: "'md'",
    },
    {
      name: "color",
      type: "'default' | 'red' | 'orange' | 'yellow' | 'green' | 'teal' | 'cyan' | 'blue' | 'purple' | 'pink' | 'gray'",
      description: "color.",
      default: "'default'",
    },
    {
      name: "icon",
      type: "IconName",
      description: "icon.",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "isDisabled.",
      default: "false",
    },
    {
      name: "onRemove",
      type: "() => void",
      description: "Callback fired when the remove button is pressed.",
    },
    {
      name: "onClick",
      type: "() => void",
      description: "Press handler. When provided, the token is pressable.",
    },
    {
      name: "href",
      type: "string",
      description: "When provided, the token is a link.",
    },
    {
      name: "description",
      type: "string",
      description: "Accessible description, read by screen readers as a hint.",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "endContent.",
    },
    {
      name: "isLabelHidden",
      type: "boolean",
      description: "isLabelHidden.",
      default: "false",
    },
    {
      name: "onPress",
      type: "() => void",
      description: "Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not.",
    },
    {
      name: "removeLabel",
      type: "string",
      description: "The remove button's spoken name, in place of \"Remove,\" and the label (\"Remove filter Category\"). Only with onRemove.",
    },
  ],
  examples: [
    {
      label: "Token",
      code: `
import {Token} from '@astryxdesign/react-native';

<Token label="Design" />
`,
    },
    {
      label: "Colours for categories",
      code: `
import {HStack, Token} from '@astryxdesign/react-native';

<HStack
  gap={1}
  wrap="wrap"
>
  <Token color="default" label="default" />
  <Token color="red" label="red" />
  <Token color="orange" label="orange" />
  {/* …and 8 more Token like these */}
</HStack>
`,
    },
    {
      label: "Active filters",
      code: `
import {HStack, Icon, Token} from '@astryxdesign/react-native';

<HStack
  gap={1}
  wrap="wrap"
>
  <Token
    color="blue"
    label="In review"
    onClick={handleClick}
    onRemove={handleRemove}
  />
  <Token
    color="blue"
    label="Assigned to me"
    onClick={handleClick}
    onRemove={handleRemove}
    description="Filter by assignee"
  />
  <Token
    color="blue"
    label="Docs"
    href="https://example.com/tags/docs"
    endContent={<Icon icon="externalLink" />}
  />
</HStack>
`,
    },
    {
      label: "Trailing content",
      code: `
import {Badge, HStack, Icon, Token} from '@astryxdesign/react-native';

<HStack
  gap={2}
>
  <Token label="Reviewers" endContent={<Badge label="3" />} />
  <Token
    label="Sort"
    endContent={<Icon icon="chevronDown" />}
    onClick={handleClick}
  />
</HStack>
`,
    },
  ],
};
