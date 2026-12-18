// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "SyntaxTheme",
  displayName: "Syntax Theme",
  import: "@astryxdesign/react-native",
  group: "Utilities",
  category: "Utility",
  keywords: [
    "syntax",
    "highlighting",
    "code",
    "theme",
    "codeblock",
    "prism",
    "shiki",
  ],
  usage: {
    description: "Applies syntax highlighting colors to CodeBlock and any code component in the subtree. By default, code components use the theme-level syntax colors (set via defineTheme({ syntax:... })), which derive from the palette (--color-text-accent for keywords, --color-text-green for strings, etc.). SyntaxTheme lets you override those per-region. The system uses 14 semantic tokens (keyword, string, comment, number, function, type, variable, operator, constant, tag, attribute, property, punctuation, background) validated against 11 community themes. Custom themes are created with defineSyntaxTheme() and can use [light, dark] tuples for automatic light and dark adaptation. Built-in presets: oneDarkPro, dracula, monokai, nord, tokyoNight, catppuccinMocha, githubLight, githubDark, solarizedLight, oneLight (the library’s syntaxThemes).\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [
      {
        guidance: true,
        description: "Use the syntax field in defineTheme() for app-wide code styling. Use SyntaxTheme only when a specific section needs a different look.",
      },
      {
        guidance: true,
        description: "Pick from built-in presets or create a custom theme with defineSyntaxTheme() for brand-specific colors.",
      },
      {
        guidance: true,
        description: "Syntax themes support [light, dark] tuples: each token can have different values for light and dark mode, resolved automatically by the color scheme.",
      },
      {
        guidance: true,
        description: "For a single CodeBlock, pass the syntaxTheme prop directly: it is shorthand for wrapping that block in SyntaxTheme. Use the SyntaxTheme wrapper when theming a whole region of code components.",
      },
    ],
  },
  props: [
    {
      name: "theme",
      type: "SyntaxThemeDefinition",
      description: "Syntax highlighting theme: a preset from",
      required: true,
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Content subtree. All CodeBlock components within will use this syntax theme.",
      required: true,
    },
  ],
  examples: [
    {
      label: "GitHub Light preset",
      code: `
import {SyntaxTheme} from '@astryxdesign/react-native';

// CodeSample is the doc site’s line of code coloured by syntax role, not a library component.
<SyntaxTheme
  theme={{
    name: "github-light",
    tokens: {
      "added-marker": "#24292fff",
      attribute: "#0550aeff",
      background: "#ffffffff",
      comment: "#6e7781ff",
      constant: "#0550aeff",
      "diff-header": "#00000000",
      function: "#8250dfff",
      keyword: "#cf222eff",
      number: "#0550aeff",
      operator: "#cf222eff",
      property: "#0550aeff",
      punctuation: "#24292fff",
      "removed-marker": "#24292fff",
      string: "#0a3069ff",
      tag: "#116329ff",
      type: "#953800ff",
      variable: "#24292fff",
    },
  }}
>
  <CodeSample
    parts={[
      ["keyword", "const "],
      ["variable", "status"],
      ["operator", " = "],
      ["variable", "response"],
      ["punctuation", "."],
      ["property", "ok"],
      ["operator", " ? "],
      ["string", "'success'"],
      ["operator", " : "],
      ["string", "'error'"],
      ["punctuation", ";"],
      ["comment", " // status.ts"],
    ]}
  />
</SyntaxTheme>
`,
    },
    {
      label: "Theme syntax colours beside a preset",
      code: `
import {SyntaxTheme} from '@astryxdesign/react-native';

// CodeSample is the doc site’s line of code coloured by syntax role, not a library component.
<>
  <CodeSample
    parts={[
      ["keyword", "const "],
      ["variable", "status"],
      ["operator", " = "],
      ["variable", "response"],
      ["punctuation", "."],
      ["property", "ok"],
      ["operator", " ? "],
      ["string", "'success'"],
      ["operator", " : "],
      ["string", "'error'"],
      ["punctuation", ";"],
      ["comment", " // status.ts"],
    ]}
  />
  <SyntaxTheme
    theme={{
      name: "dracula",
      tokens: {
        "added-marker": "#f8f8f2ff",
        attribute: "#50fa7bff",
        background: "#282a36ff",
        comment: "#6272a4ff",
        constant: "#bd93f9ff",
        "diff-header": "#00000000",
        function: "#50fa7bff",
        keyword: "#ff79c6ff",
        number: "#bd93f9ff",
        operator: "#ff79c6ff",
        property: "#66d9efff",
        punctuation: "#f8f8f2ff",
        "removed-marker": "#f8f8f2ff",
        string: "#f1fa8cff",
        tag: "#ff79c6ff",
        type: "#8be9fdff",
        variable: "#f8f8f2ff",
      },
    }}
  >
    <CodeSample
      parts={[
        ["keyword", "const "],
        ["variable", "status"],
        ["operator", " = "],
        ["variable", "response"],
        ["punctuation", "."],
        ["property", "ok"],
        ["operator", " ? "],
        ["string", "'success'"],
        ["operator", " : "],
        ["string", "'error'"],
        ["punctuation", ";"],
        ["comment", " // status.ts"],
      ]}
    />
  </SyntaxTheme>
</>
`,
    },
    {
      label: "Custom theme with light/dark pairs",
      code: `
import {SyntaxTheme} from '@astryxdesign/react-native';

// CodeSample is the doc site’s line of code coloured by syntax role, not a library component.
<SyntaxTheme
  theme={{
    name: "example-custom",
    tokens: {
      keyword: ["#7a2e8eff", "#e0a8f0ff"],
      string: ["#1f6f3aff", "#9fe0b0ff"],
      comment: ["#6b6b6bff", "#a0a0a0ff"],
      number: ["#9a4a00ff", "#ffc08aff"],
      function: ["#0b4f9cff", "#9cc8ffff"],
      type: ["#7a2e8eff", "#e0a8f0ff"],
      variable: ["#1b1b1bff", "#f1f1f1ff"],
      operator: ["#6b6b6bff", "#a0a0a0ff"],
      constant: ["#9a4a00ff", "#ffc08aff"],
      tag: ["#9c1020ff", "#ffb0a8ff"],
      attribute: ["#6a5000ff", "#f0d070ff"],
      property: ["#005e52ff", "#90d8c8ff"],
      punctuation: ["#6b6b6bff", "#a0a0a0ff"],
      background: ["#ffffffff", "#141414ff"],
    },
  }}
>
  <CodeSample
    parts={[
      ["keyword", "const "],
      ["variable", "status"],
      ["operator", " = "],
      ["variable", "response"],
      ["punctuation", "."],
      ["property", "ok"],
      ["operator", " ? "],
      ["string", "'success'"],
      ["operator", " : "],
      ["string", "'error'"],
      ["punctuation", ";"],
      ["comment", " // status.ts"],
    ]}
  />
</SyntaxTheme>
`,
    },
  ],
};
