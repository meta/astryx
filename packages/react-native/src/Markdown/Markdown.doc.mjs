// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Markdown",
  displayName: "Markdown",
  import: "@astryxdesign/react-native",
  category: "Content",
  keywords: [
    "markdown",
    "rich text",
    "prose",
    "renderer",
    "streaming",
    "markup",
    "formatted text",
    "md",
    "markdown renderer",
  ],
  usage: {
    description: "Renders a markdown string as Astryx-styled components. Use Markdown for user-generated content, AI responses, and documentation; it handles headings, lists, tables, code blocks, and citations with consistent styling.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Syntax read by the library parser: CommonMark headings (ATX and setext), paragraphs, hard and soft breaks, emphasis and strong, code spans, fenced and indented code, blockquotes, ordered and bullet lists, thematic breaks, inline and reference links and images, angle autolinks, backslash escapes and character references; GFM tables, task items, strikethrough and literal autolinks (autolink=\"gfm\"). Not read: footnotes, math (`$…$` stays written text; its renderer prop is web-only), citations (`sources` is web-only, so [id] markers stay written), frontmatter and every plugin (`plugins`, `inlinePlugins`, `components`, `codeLanguages` are web-only).\n- Raw HTML is never rendered or executed: an HTML block (up to the next blank line, for every kind of block) and inline tags are shown as the text they were written with.\n- A link inside a sentence is a pressable span of the paragraph’s RN Text: it has the link role but no hit-floor padding, no target-audit entry, no focus ring and no title tooltip. A link that is the whole paragraph is the library’s Link, which has all of them (its title becomes the tooltip).\n- onLinkClick receives the href and runs before the link opens; core’s return-false to stop navigation is not offered (type override). Wrap Markdown in LinkProvider to route links or to open nothing.\n- Streaming re-parses the whole source on each change (no incremental parse state); a block that arrives later fades in (not under Reduce Motion), text growing inside an existing block does not fade, and an unfinished trailing marker (an unclosed ** or [) shows as written until it closes.\n- Tables are the library’s own drawing (Views, not the library’s Table component): equal-width columns, no horizontal scrolling, no table semantics for screen readers (React Native has no table role), cells read row by row.\n- Images: only a paragraph made of images draws them (RN Image, a 16:9 frame until the image reports its size). An image inside a sentence shows its alt words; a `data:` or rejected URL, or one that fails to load (relative paths have no base here), shows its alt words.\n- Heading levels are not conveyed to screen readers (React Native has no heading-level property, a gap Heading shares); a title with formatting or a link is an RN Text with Heading’s styles and the header role.\n- Lists set the list role on their container; React Native conveys no item count or position. Bullets are hidden from screen readers; task boxes are read-only checkboxes (checked, disabled).\n- Named character references cover a common subset (amp, lt, gt, quot, nbsp, copy, dashes, quotes, arrows, accents …); other names stay as written. Numeric references decode in full.\n- Parser simplifications: lazy continuation lines are approximated; a link inside a link label is read as text and the outer link kept (CommonMark keeps the inner one), and a link inside an image’s label stays as written in the image’s alt text, brackets and destination included (CommonMark keeps only the link’s words); link labels match case-insensitively without full Unicode case folding.\n- display=\"inline\" draws one RN Text in the body style, or in the style a SurroundingText owner publishes; placed inside a caller’s own RN Text it does not take that Text’s font.\n- contentWidth takes dp only; core’s CSS length strings are not offered (type override).\n- Code blocks are the library’s CodeBlock and keep its gaps: Copy is drawn only with a clipboard engine (React Native core has no clipboard API; onCodeCopy reports a copy) and highlighting is approximate.\n- isSelectable selects across headings, paragraphs and list items only with the selectable text engine (the platform’s NativeSelectableTextView; one native view per run of prose blocks); code, tables, dividers, block images and task lists end a run, and without the engine each prose Text is selectable on its own (React Native `selectable`). It conflicts with a long-press ContextMenu around the document (one hold cannot open both), so offer a “Select Text” menu row instead.\n\nNative additions: selectable text, windowed.",
    bestPractices: [
      {
        guidance: true,
        description: "Set headingLevelStart to match the page hierarchy, e.g. start at 3 if the markdown sits inside an h2 section.",
      },
      {
        guidance: true,
        description: "Use contentWidth to keep prose at a readable line length in wide layouts.",
      },
      {
        guidance: true,
        description: "Emphasis and strong pair as CommonMark specifies, so *see **bold** more* puts the bold inside the emphasis. ***text*** renders as strong around emphasis, the order RichText draws, and is announced as both. Emphasis nested more than 100 levels deep stays as written text.",
      },
      {
        guidance: true,
        description: "Use plugins created by createMarkdownPlugin for reusable syntax, immutable AST transforms, and typed extension rendering. Keep the ordered list stable while its syntax configuration is unchanged.",
      },
      {
        guidance: true,
        description: "Core’s plugin-node renderer (getMarkdownPluginCapabilities, MarkdownPluginNodeRenderer) is not offered here: plugins are web-only.",
      },
      {
        guidance: true,
        description: "Add markdownSoftBreaksPlugin when single line endings are meaningful. It matches remark-breaks for supported Markdown, including multiline link labels, while code and other opaque content stay unchanged.",
      },
      {
        guidance: true,
        description: "Core’s markdownSourceLinesPlugin, which maps rendered blocks back to Markdown source lines, is not offered here: plugins are web-only.",
      },
      {
        guidance: true,
        description: "Use createMarkdownTextTransform for prose matching; it preserves code, links, images, citations, math, and accepted extension syntax as protected contexts. Provide requiredSubstrings only when they conservatively cover every possible match.",
      },
      {
        guidance: true,
        description: "Use createMarkdownFenceTransform for declared code-fence languages with semantic data. createNode returns an owned block extension node; its standard plugin renderer and toText own presentation. A claimed fence renders through that plugin even when components.code is supplied; components.code renders every unclaimed fence and is the fallback when the plugin renderer declines, throws, or suspends, and without it the accessible, copyable CodeBlock is that fallback.",
      },
      {
        guidance: true,
        description: "Use createMarkdownSourceDecoration to attach non-visual metadata — search hits, review annotations — to the blocks a source range touches, and getMarkdownSourceDecorations to read it back in a later plugin. Decorations appear on the settled document rather than on partial streaming chunks, and never change rendering, copyable text, accessible names, ids, focus order, or navigation.",
      },
      {
        guidance: true,
        description: "Core’s parser entry points (parseMarkdownAst, parseInlineAst) and its plugin pipeline are not offered here: plugins are web-only.",
      },
      {
        guidance: true,
        description: "Core’s decodeMarkdownCharacterReferences helper is not offered here. Markdown itself renders character references:",
      },
      {
        guidance: true,
        description: "Use createMarkdownFrontmatter for typed document metadata. Its parse() method gives the host metadata directly; its plugin removes a complete leading block before rendering and withholds an unfinished block during streaming.",
      },
      {
        guidance: true,
        description: "Core’s createMarkdownRemarkTransform (reusing a Remark plugin) is not offered here: plugins are web-only.",
      },
      {
        guidance: true,
        description: "Core’s inlinePlugins (for prefixed identifiers, mentions and other prose-only shorthand) are web-only: here such shorthand stays plain words.",
      },
      {
        guidance: true,
        description: "Provide components.math only for documents that use dollar-delimited math. The renderer owns typesetting and accessible output; Astryx passes the expression as text and never executes raw HTML.",
      },
      {
        guidance: true,
        description: "For direct parsing, use MathParseOptions and handle InlineNodeWithMath or BlockNodeWithMath. Incremental math parsing also uses createIncrementalState<true>() and IncrementalParseState<true>; default calls and ParseOptions annotations keep the legacy unions.",
      },
      {
        guidance: true,
        description: "Core’s createMarkdownHeadingLinks() plugin (copyable heading permalinks) is not offered here: plugins are web-only, so headings render without permalink buttons.",
      },
      {
        guidance: true,
        description: "Core’s per-document heading-links plugins (with headingIdPrefix, shared with useOutlineFromMarkdown) are not offered here.",
      },
      {
        guidance: false,
        description: "Use Markdown for hand-authored layouts; use Text and Heading directly when you control the content.",
      },
      {
        guidance: false,
        description: "Do not pass plugins from a Server Component into Markdown: function-bearing plugin entries cannot cross the client boundary. Create them in client code. parseMarkdownAst can run plugins on the server, but it returns a parsed tree, and Markdown renders only a source string.",
      },
      {
        guidance: false,
        description: "Do not rely on Markdown to sanitize what a custom renderer, a plugin renderer, or components.math returns. Markdown passes them inert text and parsed nodes; each renderer owns its own output and its accessible semantics.",
      },
    ],
  },
  props: [
    {
      name: "children",
      type: "string",
      description: "The markdown string to render.",
      required: true,
    },
    {
      name: "display",
      type: "'block' | 'inline'",
      description: "Display type. Markdown defaults to block. Use 'inline' for markdown spans embedded inside text.",
      default: "'block'",
    },
    {
      name: "density",
      type: "'default' | 'compact'",
      description: "Controls spacing between block-level elements.",
      default: "'default'",
    },
    {
      name: "headingLevelStart",
      type: "1 | 2 | 3 | 4 | 5 | 6",
      description: "The HTML heading level that markdown # maps to. Shifts all heading levels down to fit the surrounding page hierarchy. Levels exceeding h6 are clamped to h6.",
      default: "1",
    },
    {
      name: "isStreaming",
      type: "boolean",
      description: "Enables streaming mode; it uses incremental parsing and a smooth fade-in animation for chunk-by-chunk text delivery.",
      default: "false",
    },
    {
      name: "onLinkClick",
      type: "(href: string) => void",
      description: "Handler for link presses. Return false to prevent the default navigation behavior. Link destinations in the markdown follow the shared navigation rule described on the Link `href` prop, and Markdown also rejects every data: URL in a link or an image: a rejected destination renders as plain text and never reaches this handler or a custom link renderer. A custom link renderer replaces the default link and does not receive this handler.",
    },
    {
      name: "contentWidth",
      type: "number",
      description: "Max width for prose content (paragraphs, headings, lists, blockquotes). Tables and code blocks are unconstrained and can expand to the full container width. Use for readable line lengths in wide layouts.",
      default: "680",
    },
    {
      name: "contentAlign",
      type: "'start' | 'center'",
      description: "Alignment of prose content within the container when contentWidth is narrower than the available space.",
      default: "'start'",
    },
    {
      name: "autolink",
      type: "'gfm'",
      description: "Opt-in autolinking of bare URLs and emails. 'gfm' applies GitHub-Flavored Markdown autolink-literal rules: bare https?://..., www...., <scheme:url>, <email>, and user@host all become links. Trailing sentence punctuation and unbalanced trailing close-parens are excluded; matches inside code spans, code blocks, existing links, and image alt text are skipped. Default behavior (option unset) is unchanged.",
    },
    {
      name: "images",
      type: "'load' | 'alt'",
      description: "How image nodes draw. ‘load’ (default) loads a block image whose source passes the image URL policy (inline images always keep their alt words); ‘alt’ draws every image node — block, inline, reference, any source — as its alt words in place and makes no request of any kind (no Image, no size query, no prefetch), in the plain, windowed and selectable paths alike. ‘alt’ is the safe choice for content-authored Markdown: an app then matches a renderer that never fetches content-chosen URLs without re-parsing the Markdown itself.",
    },
    {
      name: "isSelectable",
      type: "boolean",
      description: "Lets the reader select and copy the prose. with the platform’s selectable text view (NativeSelectableTextView) each run of headings, paragraphs and list items is one native text view, so a selection crosses blocks and copies as one text; code, tables, dividers, block images and task lists end a run. Without it, React Native `selectable` on each paragraph, heading, list item and table cell (whole blocks, not across them). A hold then belongs to the system’s selection: a link span consumes it and opens nothing. Do not put a selectable Markdown inside a ContextMenu (one touch-and-hold cannot open both); offer a “Select Text” menu row that turns this on instead.",
    },
    {
      name: "onCodeCopy",
      type: "(code: string) => void",
      description: "Called with a fenced code block’s text after its Copy button put it on the clipboard (the clipboard capability; Copy is drawn only when an engine is available).",
    },
    {
      name: "isWindowed",
      type: "boolean",
      description: "Default on. Inside a screen whose scroll view feeds the screen’s chrome scroll source (ScreenScroll, useScreenScrollProps, or a ChromeScrollProvider around the scroll view), a document of more than one group of blocks composes only the groups near the viewport and holds the others’ space at their measured height (an estimate until measured), so a long document costs what is on screen; a group that nears the viewport composes before it arrives. Nothing is refused or trimmed, every block is reached by scrolling. A text selection crosses paragraphs, headings and list items within a group, not from one group into the next. With a screen reader running every block mounts. False composes every block. Without a scroll source the document composes whole.",
    },
  ],
  examples: [
    {
      label: "Markdown",
      code: `
import {Markdown} from '@astryxdesign/react-native';

<Markdown
  children={"## Getting started\\n\\nOpen the settings screen:\\n\\n~~~tsx\\nnavigate(\\n  'Settings',\\n);\\n~~~\\n\\nThen turn on offline drafts:\\n\\n~~~tsx\\nenable(\\n  'drafts',\\n);\\n~~~\\n\\n**Bold**, *italic* and ~~struck~~ words all work."}
/>
`,
    },
    {
      label: "Lists, tasks, quotes, tables and links",
      code: `
import {Markdown} from '@astryxdesign/react-native';

<Markdown
  children={"## Release checklist\\n\\nShip **0.7** after the *final* review. Read the [migration guide](https://example.com/migrate \\"Migration guide\\") first; ~~the old flag~~ is gone.\\n\\n- [x] Contracts generated\\n- [ ] Captures reviewed\\n- Nested work\\n  1. Theme check\\n  2. Type check\\n\\n> Tokens decide every value.\\n> Components never hard-code one.\\n\\n| Check | Result |\\n| :---- | -----: |\\n| verify | \`PASS\` |\\n| coverage | \`PASS\` |\\n\\n---\\n\\nA link that is the whole paragraph:\\n\\n[Open the release notes](https://example.com/notes)\\n\\nA rejected destination stays plain words: [run script](javascript:alert(1))."}
/>
`,
    },
    {
      label: "Inline display",
      code: `
import {Markdown} from '@astryxdesign/react-native';

<Markdown display="inline" children="\`inline code\` and **bold text**" />
`,
    },
    {
      label: "Frontmatter read by the app",
      code: `
import {Badge, HStack, Heading, Markdown, VStack} from '@astryxdesign/react-native';

<VStack
  gap={3}
>
  <HStack gap={2} vAlign="center">
    <Heading level={3}>Release notes</Heading>
    <Badge label="Draft" variant="warning" />
  </HStack>
  <Markdown>
    {\`Shipped this week:

- Offline drafts
- Faster search\`}
  </Markdown>
</VStack>
`,
    },
    {
      label: "Selectable answer with code Copy",
      code: `
import {Markdown} from '@astryxdesign/react-native';

<Markdown
  isSelectable
  children={"## Debounce\\n\\nWait until calls **stop**, then run once.\\n\\n- Calls inside the window restart it\\n- The last call wins\\n\\n\`\`\`ts\\nconst run = debounce(save, 300);\\n\`\`\`"}
/>
`,
    },
    {
      label: "Streaming",
      code: `
import {Button, Markdown, VStack} from '@astryxdesign/react-native';

<VStack
  gap={3}
>
  <Markdown isStreaming>
    {\`## Streaming reply

The answer arrives **in chunks**, and each new block fades in.

\`}
  </Markdown>
  <Button label="Add chunk" onClick={handleClick} />
</VStack>
`,
    },
  ],
};
