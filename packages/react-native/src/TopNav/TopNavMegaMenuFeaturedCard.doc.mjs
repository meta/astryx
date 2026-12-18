// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "TopNavMegaMenuFeaturedCard",
  displayName: "Top Nav Mega Menu Featured Card",
  import: "@astryxdesign/react-native",
  group: "Navigation",
  category: "Navigation",
  usage: {
    description: "Standard featured card for the TopNavMegaMenu featured slot. Provides a consistent card with optional image, title, description, and CTA link.\n\nOn React Native (iOS and Android): it matches the web component.",
  },
  props: [
    {
      name: "title",
      type: "string",
      description: "Card title.",
      required: true,
    },
    {
      name: "description",
      type: "string",
      description: "Description text below the title.",
    },
    {
      name: "image",
      type: "string",
      description: "Optional image URL displayed above the body.",
    },
    {
      name: "imageAlt",
      type: "string",
      description: "Alt text for the image. When omitted, the image is explicitly decorative (alt=\"\", role=\"presentation\", aria-hidden), usually correct since the card already has a visible title. Provide it only when the image conveys information beyond the title and description.",
    },
    {
      name: "linkLabel",
      type: "string",
      description: "CTA link text.",
    },
    {
      name: "linkHref",
      type: "string",
      description: "CTA link URL.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Custom content rendered below the standard body.",
    },
  ],
  examples: [
    {
      label: "Featured release",
      code: `
import {TopNavMegaMenuFeaturedCard} from '@astryxdesign/react-native';

<TopNavMegaMenuFeaturedCard
  title="New in Analytics"
  description="Funnels now compare cohorts side by side."
  image={SAMPLE_SKY}
  linkLabel="Read the release notes"
  linkHref="https://example.com/notes"
/>
`,
    },
    {
      label: "Words only, with custom content",
      code: `
import {TopNavMegaMenuFeaturedCard} from '@astryxdesign/react-native';

<TopNavMegaMenuFeaturedCard title="Webinar" description="Thursday at 10:00" />
`,
    },
    {
      label: "An image that carries information",
      code: `
import {TopNavMegaMenuFeaturedCard} from '@astryxdesign/react-native';

<TopNavMegaMenuFeaturedCard
  title="Uptime this month"
  image={SAMPLE_SKY}
  imageAlt="Uptime chart: no incidents this month"
/>
`,
    },
  ],
};
