// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Card",
  displayName: "Card",
  import: "@astryxdesign/react-native",
  group: "Card",
  category: "Container",
  keywords: [
    "card",
    "surface",
    "panel",
    "container",
    "elevated",
    "shadow",
    "box",
    "paper",
    "tile",
    "well",
  ],
  usage: {
    description: "Card is a bordered, elevated container for discrete, self-contained items: things you could reorder, remove, or interact with independently. Cards are NOT the default layout tool. Most content groups don't need a container at all; spacing and alignment create visual grouping naturally. Only reach for a Card when items need clear interaction boundaries or visual comparison in a grid.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- padding defaults to spacing step 4 under every theme: the RN token set has no theme card-padding token (core: the theme’s card padding)\n- width, height, maxWidth and minHeight are web-only (CSS lengths); a card takes the size of its track or parent",
    bestPractices: [
      {
        guidance: true,
        description: "Ask \"could I reorder or remove this independently?\" If yes, it's a card. If no, it's just a section of the page: use a heading + Stack or Section.",
      },
      {
        guidance: true,
        description: "Use cards for discrete items: a single user profile, a single notification, a single metric, a product in a grid. Each card represents one \"thing\" with clear interaction boundaries.",
      },
      {
        guidance: true,
        description: "Spacing and alignment alone create visual grouping. Not everything needs a container; try removing the card and see if the grouping is still clear from whitespace and typography.",
      },
      {
        guidance: true,
        description: "Keep padding consistent across sibling cards so they align visually in a grid or list.",
      },
      {
        guidance: true,
        description: "Pair a card with Layout when you need a structured header, scrollable content, and footer with actions.",
      },
      {
        guidance: true,
        description: "Let cards share a row or grid on a phone: a card shrinks to fit its track and clips content that cannot wrap at its edge. Truncate long IDs, hashes, and URLs with Text maxLines={1} (the full value shows in a tooltip), and give wide content its own scroll region: Table scrolls by itself; put code or other wide content in a ScrollableArea.",
      },
      {
        guidance: false,
        description: "Default to cards for visual grouping. A heading + Stack with proper spacing creates hierarchy without adding borders everywhere. Cards should be the exception, not the default.",
      },
      {
        guidance: false,
        description: "Wrap page sections in cards. \"General Settings\", \"Notification Preferences\", form groups: these are page regions, use Section or heading + stack.",
      },
      {
        guidance: false,
        description: "Create identical card grids (icon + heading + text, repeated). Vary the layout or question whether cards are needed at all.",
      },
      {
        guidance: false,
        description: "Nest cards inside other cards; flatten the hierarchy or use spacing and dividers instead.",
      },
      {
        guidance: false,
        description: "Use color variants for status; use Banner or Badge for that. Color cards are for categorization.",
      },
    ],
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "Content to render inside the card.",
    },
    {
      name: "padding",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Internal padding using the spacing scale. Omit it and the card takes the theme's card padding rather than a step, so passing a step is a decision to override the theme, not a way to restate the default.",
    },
    {
      name: "variant",
      type: "'default' | 'transparent' | 'muted' | 'blue' | 'cyan' | 'gray' | 'green' | 'orange' | 'pink' | 'purple' | 'red' | 'teal' | 'yellow' | 'body' | 'surface'",
      description: "Background color variant. `default` uses the standard card background. `transparent` drops the background entirely. `muted` uses the muted background for de-emphasised cards. The non-semantic variants use the corresponding `--color-background-<name>` token.",
      default: "'default'",
    },
    {
      name: "elevation",
      type: "'none' | 'low' | 'med' | 'high'",
      description: "Resting shadow depth. `none` is flat; `low`/`med`/`high` map to the shadow token scale. Raise a card only when it needs to float above surrounding content.",
      default: "'none'",
    },
  ],
  examples: [
    {
      label: "Cards sharing a row on a phone, with long content",
      code: `
import {Card, Grid, Heading, Text, VStack} from '@astryxdesign/react-native';

<Grid
  columns={2}
  gap={3}
>
  <Card>
    <VStack gap={1}>
      <Heading level={3}>Weekly payout</Heading>
      <Text hasTabularNumbers>$1,240</Text>
      <Text type="supporting">
        Sent to the checking account ending 4821 on Monday
      </Text>
      <Text type="supporting" maxLines={1}>
        po_1Q8ZK4X7M2N5P3R6T9V1W4YB
      </Text>
    </VStack>
  </Card>
  <Card>
    <VStack gap={1}>
      <Heading level={3}>Card refund</Heading>
      <Text hasTabularNumbers>-$86</Text>
      <Text type="supporting">
        Returned to the card used for order 10482
      </Text>
      <Text type="supporting" maxLines={1}>
        re_3NfK9Lm2Qx7Vb4Tz8Rw1Hy6C
      </Text>
    </VStack>
  </Card>
</Grid>
`,
    },
    {
      label: "A card with a structured header, content and footer",
      code: `
import {Button, Card, Heading, Layout, LayoutContent, LayoutFooter, LayoutHeader, Text} from '@astryxdesign/react-native';

<Card
  padding={3}
  elevation="low"
>
  <Layout
    height="auto"
    header={
      <LayoutHeader hasDivider>
        <Heading level={3}>Weekly report</Heading>
      </LayoutHeader>
    }
    content={
      <LayoutContent isScrollable={false}>
        <Text>Active users rose 4% on last week.</Text>
      </LayoutContent>
    }
    footer={
      <LayoutFooter>
        <Button label="Open report" variant="secondary" />
      </LayoutFooter>
    }
  />
</Card>
`,
    },
  ],
};
