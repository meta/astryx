// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "ChatComposerTokenElement",
  displayName: "Chat Composer Token Element",
  import: "@astryxdesign/react-native",
  group: "Chat",
  usage: {
    description: "Renders a single token chip outside the composer input, from a badge config or a custom render function, so it looks the same as a token in the composer.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Custom-render tokens ({value, render}) are not offered: a renderer returning web elements has no portable form, so only the badge config is accepted.\n- There is no contentEditable editor to serialize into: the chip is display-only and carries no data-astryx-token marker; the token value stays in the caller’s message string.",
  },
  props: [
    {
      name: "token",
      type: "ChatComposerToken",
      description: "The token to render. Pass a badge config ({ value, label, variant?, icon? }) for the common case, or a custom render ({ value, render }) for full control.",
      required: true,
    },
  ],
  examples: [
    {
      label: "Mention token",
      code: `
import {ChatComposerTokenElement} from '@astryxdesign/react-native';

<ChatComposerTokenElement
  token={{"value":"@astryx","label":"@astryx","variant":"blue"}}
/>
`,
    },
    {
      label: "Mentions, commands, tags and an attachment",
      code: `
import {ChatComposerTokenElement} from '@astryxdesign/react-native';

<>
  <ChatComposerTokenElement
    token={{value: "@astryx", label: "@astryx", variant: "blue"}}
  />
  <ChatComposerTokenElement
    token={{
      value: "/summarize",
      label: "/summarize",
      variant: "purple",
    }}
  />
  <ChatComposerTokenElement
    token={{value: "#design", label: "#design"}}
  />
  <ChatComposerTokenElement
    token={{
      value: "[[file:spec]]",
      label: "design-spec.pdf",
      icon: "upload",
      variant: "neutral",
    }}
  />
</>
`,
    },
  ],
};
