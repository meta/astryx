// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "SideNavHeading",
  displayName: "Side Nav Heading",
  import: "@astryxdesign/react-native",
  group: "Navigation",
  category: "Navigation",
  usage: {
    description: "The product, suite or account heading at the top of a SideNav.\n\nOn React Native (iOS and Android): it matches the web component, with the platform differences below.\n\nDifferences from the web component:\n- The menu is a Popover (anchored, or a bottom sheet on a compact screen) holding the given content. NavHeadingMenu rows close it on selection (the close context core injects); other controls inside it do not, as in core.\n- With links, the menu opens from a separate chevron button rather than from the empty part of the row.",
  },
  props: [
    {
      name: "heading",
      type: "string",
      description: "heading.",
      required: true,
    },
    {
      name: "icon",
      type: "React.ReactNode",
      description: "icon.",
    },
    {
      name: "headingHref",
      type: "string",
      description: "headingHref.",
    },
    {
      name: "superheading",
      type: "string",
      description: "superheading.",
    },
    {
      name: "superheadingHref",
      type: "string",
      description: "superheadingHref.",
    },
    {
      name: "subheading",
      type: "string",
      description: "subheading.",
    },
    {
      name: "subheadingHref",
      type: "string",
      description: "subheadingHref.",
    },
    {
      name: "menu",
      type: "React.ReactNode",
      description: "menu.",
    },
    {
      name: "headerEndContent",
      type: "React.ReactNode",
      description: "headerEndContent.",
    },
  ],
  examples: [
    {
      label: "Product and environment",
      code: `
import {SideNav, SideNavHeading, SideNavItem} from '@astryxdesign/react-native';

<SideNav
  header={
    <SideNavHeading
      heading="Acme Console"
      subheading="Production"
    />
  }
>
  <SideNavItem
    label="Dashboard"
    icon="viewColumns"
    isSelected
  />
</SideNav>
`,
    },
    {
      label: "Linked lines",
      code: `
import {SideNav, SideNavHeading} from '@astryxdesign/react-native';

<SideNav
  header={
    <SideNavHeading
      heading="Acme Console"
      headingHref="https://example.com/"
      superheading="Acme Inc."
      superheadingHref="https://example.com/org"
      subheading="Production"
    />
  }
/>
`,
    },
    {
      label: "With a menu",
      code: `
import {Button, Icon, NavIcon, SideNav, SideNavHeading, VStack} from '@astryxdesign/react-native';

<SideNav
  header={
    <SideNavHeading
      heading="Acme Console"
      subheading="Production"
      icon={<NavIcon icon={<Icon icon="wrench" />} />}
      menu={
        <VStack gap={1}>
          <Button
            label="Switch workspace"
            variant="ghost"
            size="sm"
          />
          <Button
            label="Account settings"
            variant="ghost"
            size="sm"
          />
        </VStack>
      }
    />
  }
/>
`,
    },
    {
      label: "A link and a menu",
      code: `
import {Button, SideNav, SideNavHeading, VStack} from '@astryxdesign/react-native';

<SideNav
  header={
    <SideNavHeading
      heading="Acme Console"
      headingHref="https://example.com/"
      menu={
        <VStack gap={1}>
          <Button
            label="Switch workspace"
            variant="ghost"
            size="sm"
          />
          <Button
            label="Account settings"
            variant="ghost"
            size="sm"
          />
        </VStack>
      }
    />
  }
/>
`,
    },
  ],
};
