// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Heading",
  displayName: "Heading",
  import: "@astryxdesign/react-native",
  group: "Text",
  category: "Content",
  usage: {
    description: "Heading component with the header role, themed styling, themed sizing via type scale tokens, and truncation after maxLines lines.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- level and accessibilityLevel are not conveyed to screen readers: React Native 0.88 has no heading-level accessibility property, so VoiceOver and TalkBack get the header role only\n- maxLines truncation shows no tooltip with the full words (core shows one on hover; touch has no hover); the full words stay the accessible text\n- justify='end' moves the heading block to the end edge, but the lines of a wrapped multi-line heading keep natural alignment: React Native textAlign has no logical end value",
  },
  props: [
    {
      name: "level",
      type: "1 | 2 | 3 | 4 | 5 | 6",
      description: "Heading level. Determines the semantic HTML element (h1-h6) and the visual styling from the theme (unless `type` is set).",
      required: true,
    },
    {
      name: "type",
      type: "'display-1' | 'display-2' | 'display-3'",
      description: "Display type variant. Overrides the visual styling from `level` with display-scale sizing (larger, lighter weight, tighter line-height). Themes may add custom visual types. The `level` still determines the HTML element for accessibility. Use for hero banners, marketing headlines, and data callouts.",
    },
    {
      name: "weight",
      type: "'normal' | 'medium' | 'semibold' | 'bold'",
      description: "Explicit font-weight override. Wins over the selected visual type or heading-level default.",
    },
    {
      name: "children",
      type: "string",
      description: "Heading content.",
      required: true,
    },
    {
      name: "accessibilityLevel",
      type: "1 | 2 | 3 | 4 | 5 | 6",
      description: "Accessibility level override. When set and different from `level`, applies `aria-level` so the document outline differs from the visual style.",
    },
    {
      name: "color",
      type: "'primary' | 'secondary' | 'disabled' | 'placeholder' | 'accent' | 'inherit'",
      description: "Text color. Themes may add custom colors.",
      default: "'primary'",
    },
    {
      name: "maxLines",
      type: "number",
      description: "Maximum lines before truncation. 0 means no truncation. When set, shows a tooltip if content is truncated.",
      default: "0",
    },
    {
      name: "justify",
      type: "'start' | 'center' | 'end'",
      description: "Text alignment (justification). Uses logical values (start/end) for i18n/RTL compatibility.",
      default: "'start'",
    },
    {
      name: "hasStrikethrough",
      type: "boolean",
      description: "Apply strikethrough text decoration.",
      default: "false",
    },
  ],
  examples: [
    {
      label: "Section heading",
      code: `
import {Heading} from '@astryxdesign/react-native';

<Heading
  level={2}
>
  Plan your week
</Heading>
`,
    },
    {
      label: "Levels 1–6",
      code: `
import {Heading} from '@astryxdesign/react-native';

<>
  <Heading
    level={1}
  >
    Workspace guide
  </Heading>
  <Heading
    level={2}
  >
    Plan your week
  </Heading>
  <Heading
    level={3}
  >
    Review priorities
  </Heading>
  <Heading
    level={4}
  >
    Team rituals
  </Heading>
  <Heading
    level={5}
  >
    Meeting notes
  </Heading>
  <Heading
    level={6}
  >
    Reference details
  </Heading>
</>
`,
    },
    {
      label: "Display types",
      code: `
import {Heading} from '@astryxdesign/react-native';

<>
  <Heading
    level={1}
    type="display-1"
  >
    Make space.
  </Heading>
  <Heading
    level={1}
    type="display-2"
  >
    Make space.
  </Heading>
  <Heading
    level={1}
    type="display-3"
  >
    Make space.
  </Heading>
</>
`,
    },
    {
      label: "Visual level differs from the outline",
      code: `
import {Heading} from '@astryxdesign/react-native';

<Heading
  level={4}
  accessibilityLevel={2}
>
  Team rituals
</Heading>
`,
    },
    {
      label: "Colour and weight",
      code: `
import {Heading} from '@astryxdesign/react-native';

<>
  <Heading
    level={3}
    weight="normal"
    color="primary"
  >
    primary heading
  </Heading>
  <Heading
    level={3}
    weight="normal"
    color="secondary"
  >
    secondary heading
  </Heading>
  <Heading
    level={3}
    weight="normal"
    color="disabled"
  >
    disabled heading
  </Heading>
  <Heading
    level={3}
    weight="normal"
    color="placeholder"
  >
    placeholder heading
  </Heading>
  <Heading
    level={3}
    weight="normal"
    color="accent"
  >
    accent heading
  </Heading>
</>
`,
    },
    {
      label: "Justification",
      code: `
import {Heading} from '@astryxdesign/react-native';

<>
  <Heading
    level={4}
    justify="start"
  >
    start aligned
  </Heading>
  <Heading
    level={4}
    justify="center"
  >
    center aligned
  </Heading>
  <Heading
    level={4}
    justify="end"
  >
    end aligned
  </Heading>
</>
`,
    },
  ],
};
