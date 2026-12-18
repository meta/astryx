// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
    description: "Token is a small, inline element for representing discrete pieces of associated data, like tags, categories, or selections. Use it to label content, show active filters, or represent removable items like selected recipients in a compose field.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [
      {
        guidance: true,
        description: "Use color to distinguish categories (for example, green for \"Active\", red for \"Blocked\", blue for \"In Review\") so users can scan status at a glance.",
      },
      {
        guidance: true,
        description: "Provide an onRemove callback when tokens represent user selections that can be undone, like filters or multi-select values.",
      },
      {
        guidance: true,
        description: "Add a leading icon when it helps identify the token type faster, like a person icon for user tokens or a tag icon for labels.",
      },
      {
        guidance: true,
        description: "Keep labels short: one to three words. Tokens truncate with ellipsis when the text overflows.",
      },
      {
        guidance: true,
        description: "Labels keep their character order under right-to-left, so `@alice`, `C++` and `example.com` read as written; a right-to-left label still reads right to left.",
      },
      {
        guidance: false,
        description: "Don't use tokens for primary actions or navigation; use Button or Link instead. Tokens are for displaying metadata, not triggering workflows.",
      },
      {
        guidance: false,
        description: "Don't hide the label unless the icon alone is universally understood. A color dot without text is ambiguous.",
      },
      {
        guidance: false,
        description: "Don't mix too many colors in one token group. Stick to two or three meaningful colors so the palette stays scannable.",
      },
    ],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "Text label displayed inside the token.",
      required: true,
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "The size of the token.",
      default: "'md'",
    },
    {
      name: "color",
      type: "'default' | 'red' | 'orange' | 'yellow' | 'green' | 'teal' | 'cyan' | 'blue' | 'purple' | 'pink' | 'gray'",
      description: "Color variant of the token.",
      default: "'default'",
    },
    {
      name: "icon",
      type: "IconName",
      description: "Optional icon rendered before the label.",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Whether the token is disabled; reduces opacity and blocks interactions.",
      default: "false",
    },
    {
      name: "onRemove",
      type: "() => void",
      description: "Callback fired when the remove button is pressed. When provided, an X button is rendered inside the token.",
    },
    {
      name: "onClick",
      type: "() => void",
      description: "Press handler. When provided, the token renders as a <span> container with an invisible <button> inside for accessibility.",
    },
    {
      name: "href",
      type: "string",
      description: "Link URL. When provided, the token renders as an <a> element. The destination follows the shared navigation rule described on the Link `href` prop.",
    },
    {
      name: "description",
      type: "string",
      description: "Accessible description applied via aria-description on the root element.",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "Content rendered after the label and before the remove button.",
    },
    {
      name: "isLabelHidden",
      type: "boolean",
      description: "Visually hides the label using a screen-reader-only clip technique; the label remains accessible.",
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
