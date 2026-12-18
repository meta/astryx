// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "CodeBlock",
  displayName: "Code Block",
  import: "@astryxdesign/react-native",
  category: "Content",
  keywords: [
    "code",
    "syntax",
    "highlight",
    "snippet",
    "prism",
    "shiki",
    "pre",
    "monospace",
    "codeblock",
    "inline",
  ],
  usage: {
    description: "CodeBlock renders syntax-highlighted code with line numbers, a copy button, and optional collapsible sections. Use CodeBlock for multi-line snippets like source files, terminal commands, and configuration examples. Use Code for inline references to function names, variables, or CLI flags within body text.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Copy button only with a clipboard engine: React Native core has no clipboard API (its Clipboard module is extracted and deprecated) and the library adds no dependency, so hasCopyButton draws a button (and onCopy is called) only under an AstryxCapabilitiesProvider whose clipboard engine is available (the Astryx platform package); otherwise nothing is drawn.\n- Highlighting comes from this library's own lexer for the built-in language names, an approximation of core's tokenizers; another name renders as plain text under its own label (core's language objects and the tokenizer prop are web-only).\n- Without isWrapped the line-number gutter scrolls sideways with the code instead of staying pinned.\n- An unset width is `fill` (core: `fit-content`) when container is `section` or isWrapped is set, so an embedded block and its header rule span the panel it sits in; a `card` block without isWrapped keeps core's default, and an explicit width always wins.\n- Lines mount in chunks near what is in view only inside a chrome scroll source (the screen's, which the router's screen hosts provide, or an app scroller's through useChromeScrollSource), its own maxHeight scroller, or with scrollable; elsewhere every line mounts. A screen reader does not change this.\n- The code is one adjustable accessibility element (language and line count; the value is one page and its place, 40 lines or 4,000 characters whichever comes first, a long line in character windows, paged with increment / decrement, with \"First lines\" / \"Last lines\" actions): a screen reader reads it a page at a time, not line by line as its own elements (core sets no per-line semantics either).\n\nNative additions: scrollProps.",
    bestPractices: [
      {
        guidance: true,
        description: "Set the language prop to match the code content so syntax highlighting is accurate. Use \"plaintext\" when the language is unknown.",
      },
      {
        guidance: true,
        description: "Add a title when the code represents a file. It gives readers context and appears in the header bar alongside the copy button.",
      },
      {
        guidance: true,
        description: "Use Code for short inline references like function names or CLI flags, and CodeBlock for standalone multi-line snippets.",
      },
      {
        guidance: false,
        description: "Enable line numbers on short snippets (under 5 lines) where they add clutter without helping navigation.",
      },
      {
        guidance: false,
        description: "Nest a code block inside a scrollable container. Use the maxHeight prop instead, which handles overflow natively.",
      },
    ],
  },
  props: [
    {
      name: "code",
      type: "string",
      description: "The code string to display.",
      required: true,
    },
    {
      name: "language",
      type: "string",
      description: "Language for syntax highlighting. A string selects a built-in: ts, js, tsx, jsx, json, html, xml, svg, css, scss, less, python, bash/sh/zsh/shell, php, hack, yaml, markdown, c, cpp (c++, cc, cxx, hpp, hh), sql, rust, kotlin, swift, go. Core’s imported language values and createCodeLanguage are not offered here: another name renders as plain text under its own label. Use \"plaintext\" to disable.",
      default: "'plaintext'",
    },
    {
      name: "title",
      type: "string",
      description: "Filename or label shown in the header bar.",
    },
    {
      name: "hasLanguageLabel",
      type: "boolean",
      description: "Show the language name in the header bar. Hidden when language is \"plaintext\".",
      default: "true",
    },
    {
      name: "hasLineNumbers",
      type: "boolean",
      description: "Show a line number gutter.",
      default: "false",
    },
    {
      name: "highlightLines",
      type: "ReadonlyArray<number>",
      description: "1-indexed line numbers to highlight, in the same file coordinates as the gutter (see firstLineNumber). Out-of-range entries render no highlight.",
    },
    {
      name: "isDiff",
      type: "boolean",
      description: "Render the code as a unified diff over `language`: lines starting with + are added, - removed, @@ is a hunk header (a `--- `/`+++ ` file-header pair directly before one is a header too), anything else is context. The language label reads `diff` or `<language> diff`. The glyph sits in its own column and the rest of each line keeps syntax highlighting; copy returns the exact source. Markdown ```diff and ```diff-<lang> fences set this.",
      default: "false",
    },
    {
      name: "hasCopyButton",
      type: "boolean",
      description: "Show a copy-to-clipboard button.",
      default: "true",
    },
    {
      name: "onCopy",
      type: "() => void",
      description: "Callback after the code is copied.",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "Your own controls, shown just before Copy: in the header when the block has one, otherwise beside the code in the top inline-end corner, never over it. It never creates a header and never collapses the block. Ghost sm IconButtons match Copy’s size and variant.",
    },
    {
      name: "isWrapped",
      type: "boolean",
      description: "Wrap long lines instead of enabling horizontal scroll.",
      default: "false",
    },
    {
      name: "maxHeight",
      type: "number",
      description: "Max height before the block scrolls vertically.",
    },
    {
      name: "size",
      type: "'sm' | 'md'",
      description: "Text size variant.",
      default: "'md'",
    },
    {
      name: "width",
      type: "'content' | 'fill'",
      description: "Width of the code block: 'content' (default) shrinks to the longest line; 'fill' fills the parent width. Native values: `content` is the web's `\"fit-content\"`, `fill` is the web's `\"100%\"`.",
      default: "'content'",
    },
    {
      name: "container",
      type: "'card' | 'section'",
      description: "Container presentation style. 'card' (default): border and radius with the muted syntax background for a standalone card look. 'section': no border or radius and a transparent background so the block blends into the card or panel it's embedded in.",
      default: "'card'",
    },
    {
      name: "syntaxTheme",
      type: "SyntaxThemeDefinition",
      description: "Per-instance syntax theme override. Shorthand for wrapping the block in <SyntaxTheme theme={...}>. Accepts one of the library’s syntaxThemes presets or a SyntaxThemeDefinition object. Defaults to the nearest SyntaxTheme ancestor or the theme-level syntax colors.",
    },
    {
      name: "isCollapsible",
      type: "boolean",
      description: "Allow collapsing the code body into just the header bar. Starts expanded; a visible header becomes pressable when the code exceeds collapsibleThreshold lines. Headerless blocks never collapse, and removing the header expands a previously collapsed block.",
      default: "false",
    },
    {
      name: "collapsibleThreshold",
      type: "number",
      description: "Minimum number of lines before the collapse toggle appears. Below this threshold the code block renders normally even when isCollapsible is true.",
      default: "10",
    },
    {
      name: "scrollable",
      type: "boolean",
      description: "Fill the parent and be its vertical scroller: the header and the lines scroll together inside the block, and only the lines near what is in view mount (the block's line window follows its own scroll). For a screen whose whole body is one block (a source or JSON viewer): drop the screen's own ScrollView and give its props through `scrollProps`. `maxHeight` does not apply. Default false: the block sits in its parent's flow.",
    },
    {
      name: "scrollProps",
      type: "CodeBlockScrollProps",
      description: "With `scrollable`: the scroll-view props a screen gives its body scroller (`contentInset`, `scrollIndicatorInsets`, `contentInsetAdjustmentBehavior`, `alwaysBounceVertical`, `refreshControl`, `contentContainerStyle`, `onScroll`, `onLayout` … and a ref to the scroll view; the router's `useScreenScrollProps()` result fits). The block's own scroll handling runs beside the given `onScroll`, `onLayout`, `onContentSizeChange`, `scrollEventThrottle` and ref, which all keep working.",
    },
    {
      name: "firstLineNumber",
      type: "number",
      description: "The number of the first line (default 1): line numbers, `highlightLines` and diff rows count from it, so blocks that split one long file keep its numbering.",
    },
  ],
  examples: [
    {
      label: "Code block",
      code: `
import {CodeBlock} from '@astryxdesign/react-native';

<CodeBlock
  code={"import {Button} from './ui';\\n\\nexport function App() {\\n  return <Button label=\\"Hello\\" variant=\\"primary\\" />;\\n}"}
/>
`,
    },
    {
      label: "A file with a title",
      code: `
import {CodeBlock} from '@astryxdesign/react-native';

<CodeBlock
  code={"import {Button} from './ui';\\n\\nexport function App() {\\n  return <Button label=\\"Hello\\" variant=\\"primary\\" />;\\n}"}
  language="tsx"
  title="App.tsx"
  hasLineNumbers
  highlightLines={[4]}
  width="fill"
/>
`,
    },
    {
      label: "Unified diff",
      code: `
import {CodeBlock} from '@astryxdesign/react-native';

<CodeBlock
  code={"--- a/greet.ts\\n+++ b/greet.ts\\n@@ -1,3 +1,3 @@\\n export function greet(name: string) {\\n-  return 'Hello ' + name;\\n+  return \`Hello, \${name}!\`;\\n }"}
  language="ts"
  isDiff
  width="fill"
/>
`,
    },
    {
      label: "Your own controls",
      code: `
import {CodeBlock, IconButton, VStack} from '@astryxdesign/react-native';

<VStack
  gap={3}
>
  <CodeBlock
    code="npm run verify"
    language="bash"
    endContent={
      <IconButton
        icon="externalLink"
        label="Run in terminal"
        variant="ghost"
        size="sm"
      />
    }
  />
  <CodeBlock
    code="npm run verify"
    language="bash"
    hasLanguageLabel={false}
    endContent={
      <IconButton
        icon="externalLink"
        label="Run in terminal"
        variant="ghost"
        size="sm"
      />
    }
  />
</VStack>
`,
    },
    {
      label: "Per-instance syntax theme",
      code: `
import {CodeBlock} from '@astryxdesign/react-native';

<CodeBlock
  code={"import {Button} from './ui';\\n\\nexport function App() {\\n  return <Button label=\\"Hello\\" variant=\\"primary\\" />;\\n}"}
  language="tsx"
  width="fill"
/>
`,
    },
  ],
};
