// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "SideNavHeading",
  displayName: "Side Nav Heading",
  import: "@astryxdesign/react-native",
  group: "Navigation",
  category: "Navigation",
  usage: {
    description: "Product/suite/account heading with smart interaction boundary logic for links and a menu popover.\n\nOn React Native (iOS and Android): it matches the web component, with the platform differences below.\n\nDifferences from the web component:\n- The menu is a Popover (anchored, or a bottom sheet on a compact screen) holding the given content. NavHeadingMenu rows close it on selection (the close context core injects); other controls inside it do not, as in core.\n- With links, the menu opens from a separate chevron button rather than from the empty part of the row.",
  },
  props: [
    {
      name: "heading",
      type: "string",
      description: "Product/app name.",
      required: true,
    },
    {
      name: "icon",
      type: "React.ReactNode",
      description: "Product/app icon.",
    },
    {
      name: "headingHref",
      type: "string",
      description: "Link for the heading.",
    },
    {
      name: "superheading",
      type: "string",
      description: "Text above the heading.",
    },
    {
      name: "superheadingHref",
      type: "string",
      description: "Link for the superheading.",
    },
    {
      name: "subheading",
      type: "string",
      description: "Text below the heading.",
    },
    {
      name: "subheadingHref",
      type: "string",
      description: "Link for the subheading.",
    },
    {
      name: "menu",
      type: "React.ReactNode",
      description: "Menu content rendered inside a popover.",
    },
    {
      name: "headerEndContent",
      type: "React.ReactNode",
      description: "Content rendered at the trailing edge of the heading row, between text and chevron. Useful for badges, status indicators, or compact action buttons. Hidden when collapsed.",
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
