// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "TopNavMegaMenu",
  displayName: "Top Nav Mega Menu",
  import: "@astryxdesign/react-native",
  group: "Navigation",
  category: "Navigation",
  usage: {
    description: "Navigation item that displays a full-width mega menu panel on a press. Uses a slots API with items and featured props. TopNavMegaMenuItem renders itself in both desktop and mobile drawer modes. Supports inline collapsible drawer via render mode context.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Compact form on a phone: a window narrower than 768 dp or shorter than 500 dp opens a bottom sheet with the items in one column and the featured content below (core’s mobile drawer layout); the full-width hover panel is drawn only on wider windows.\n- Opens on a press: touch screens send no hover. Hover opening (delay / hideDelay) follows React Native pointer events and was not observed on a device.\n- The wide panel spans the TopNav bar only inside a LayerProvider (measured when it opens, not re-measured on scroll or rotation); without one it opens below the trigger in one column.\n- No controlled open prop (core has none): the doc site cannot show the panel open without a press, so there is no open state.\n- No initial screen-reader focus is moved into the panel (focus returns to the trigger on close); no arrow-key navigation between items.",
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "Visible label for the trigger button.",
      required: true,
    },
    {
      name: "items",
      type: "React.ReactNode",
      description: "Menu items slot: typically TopNavMegaMenuItem components, but accepts any ReactNode.",
    },
    {
      name: "featured",
      type: "React.ReactNode",
      description: "Featured content slot: rendered in the right panel on desktop, below items in the mobile drawer.",
    },
    {
      name: "delay",
      type: "number",
      description: "Delay in milliseconds before showing the menu on hover.",
      default: "150",
    },
    {
      name: "hideDelay",
      type: "number",
      description: "Delay in milliseconds before hiding the menu after the mouse leaves.",
      default: "250",
    },
    {
      name: "onOpenChange",
      type: "(isOpen: boolean) => void",
      description: "Callback fired when the mega menu opens or closes. Useful for coordinating wrapper styles.",
    },
  ],
  examples: [
    {
      label: "Products mega menu in a TopNav",
      code: `
import {TopNav, TopNavHeading, TopNavMegaMenu, TopNavMegaMenuFeaturedCard, TopNavMegaMenuItem} from '@astryxdesign/react-native';

<TopNav
  heading={<TopNavHeading heading="Acme" />}
>
  <TopNavMegaMenu
    label="Products"
    items={
      <>
        <TopNavMegaMenuItem
          title="Analytics"
          description="Usage metrics and trends"
          icon="info"
          href="https://example.com/analytics"
        />
        <TopNavMegaMenuItem
          title="Automation"
          description="Workflows and rules"
          icon="wrench"
          href="https://example.com/automation"
        />
        <TopNavMegaMenuItem
          title="Search"
          description="Find anything"
          icon="search"
          href="https://example.com/search"
        />
        <TopNavMegaMenuItem
          title="Billing"
          icon="calendar"
          href="https://example.com/billing"
        />
      </>
    }
    featured={
      <TopNavMegaMenuFeaturedCard
        title="New in Analytics"
        description="Cohort comparison"
        image={SAMPLE_DUSK}
        linkLabel="Read more"
        linkHref="https://example.com/notes"
      />
    }
  />
</TopNav>
`,
    },
    {
      label: "Items without featured content",
      code: `
import {TopNav, TopNavHeading, TopNavMegaMenu, TopNavMegaMenuItem} from '@astryxdesign/react-native';

<TopNav
  heading={<TopNavHeading heading="Acme" />}
>
  <TopNavMegaMenu
    label="Solutions"
    items={
      <>
        <TopNavMegaMenuItem
          title="Analytics"
          description="Usage metrics and trends"
          icon="info"
          href="https://example.com/analytics"
        />
        <TopNavMegaMenuItem
          title="Automation"
          description="Workflows and rules"
          icon="wrench"
          href="https://example.com/automation"
        />
        <TopNavMegaMenuItem
          title="Search"
          description="Find anything"
          icon="search"
          href="https://example.com/search"
        />
        <TopNavMegaMenuItem
          title="Billing"
          icon="calendar"
          href="https://example.com/billing"
        />
      </>
    }
    onOpenChange={handleOpenChange}
  />
</TopNav>
`,
    },
  ],
};
