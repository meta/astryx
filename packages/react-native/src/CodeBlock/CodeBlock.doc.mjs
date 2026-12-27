// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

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
    description: "A multi-line code snippet with syntax colours.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Copy button only with a clipboard engine: React Native core has no clipboard API (its Clipboard module is extracted and deprecated) and the library adds no dependency, so hasCopyButton draws a button (and onCopy is called) only under an AstryxCapabilitiesProvider whose clipboard engine is available (the Astryx platform package); otherwise nothing is drawn.\n- Highlighting comes from this library's own lexer for the built-in language names, an approximation of core's tokenizers; another name renders as plain text under its own label (core's language objects and the tokenizer prop are web-only).\n- Without isWrapped the line-number gutter scrolls sideways with the code instead of staying pinned.\n- An unset width is `fill` (core: `fit-content`) when container is `section` or isWrapped is set, so an embedded block and its header rule span the panel it sits in; a `card` block without isWrapped keeps core's default, and an explicit width always wins.\n- Lines mount in chunks near what is in view only inside a chrome scroll source (the screen's, which the router's screen hosts provide, or an app scroller's through useChromeScrollSource), its own maxHeight scroller, or with scrollable; elsewhere every line mounts. A screen reader does not change this.\n- The code is one adjustable accessibility element (language and line count; the value is one page and its place, 40 lines or 4,000 characters whichever comes first, a long line in character windows, paged with increment / decrement, with \"First lines\" / \"Last lines\" actions): a screen reader reads it a page at a time, not line by line as its own elements (core sets no per-line semantics either).\n\nNative additions: scrollProps.",
    bestPractices: [],
  },
  props: [
    {
      name: "code",
      type: "string",
      description: "code.",
      required: true,
    },
    {
      name: "language",
      type: "string",
      description: "Core’s imported language values and createCodeLanguage are not offered here: another name renders as plain text under its own label.",
      default: "'plaintext'",
    },
    {
      name: "title",
      type: "string",
      description: "title.",
    },
    {
      name: "hasLanguageLabel",
      type: "boolean",
      description: "hasLanguageLabel.",
      default: "true",
    },
    {
      name: "hasLineNumbers",
      type: "boolean",
      description: "hasLineNumbers.",
      default: "false",
    },
    {
      name: "highlightLines",
      type: "ReadonlyArray<number>",
      description: "1-indexed line numbers to highlight, in the same file coordinates as the gutter (see firstLineNumber).",
    },
    {
      name: "isDiff",
      type: "boolean",
      description: "isDiff.",
      default: "false",
    },
    {
      name: "hasCopyButton",
      type: "boolean",
      description: "hasCopyButton.",
      default: "true",
    },
    {
      name: "onCopy",
      type: "() => void",
      description: "onCopy.",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "endContent.",
    },
    {
      name: "isWrapped",
      type: "boolean",
      description: "isWrapped.",
      default: "false",
    },
    {
      name: "maxHeight",
      type: "number",
      description: "maxHeight.",
    },
    {
      name: "size",
      type: "'sm' | 'md'",
      description: "size.",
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
      description: "container.",
      default: "'card'",
    },
    {
      name: "syntaxTheme",
      type: "SyntaxThemeDefinition",
      description: "Accepts one of the library’s syntaxThemes presets or a SyntaxThemeDefinition object.",
    },
    {
      name: "isCollapsible",
      type: "boolean",
      description: "Starts expanded; a visible header becomes pressable when the code exceeds collapsibleThreshold lines.",
      default: "false",
    },
    {
      name: "collapsibleThreshold",
      type: "number",
      description: "collapsibleThreshold.",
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
