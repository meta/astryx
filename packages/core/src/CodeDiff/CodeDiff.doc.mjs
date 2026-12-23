// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentAnatomyElement[]} */
const anatomy = [
  {
    name: 'Frame',
    required: true,
    description:
      'Root that holds the file header and the hunk area. Reflects `viewMode`.',
  },
  {
    name: 'File header',
    required: false,
    description:
      'Row above the hunks with the disclosure, the path, the status token, the line counts, and endContent. Renders when the file has a path or endContent renders something.',
  },
  {
    name: 'Disclosure toggle',
    required: false,
    description:
      'Button around the chevron and the path that hides and shows the hunks. Renders when collapsible is on and the file has a path.',
  },
  {
    name: 'Chevron',
    required: false,
    description:
      'Icon in the disclosure toggle. It points down while the hunks show, and its collapsed direction mirrors in right-to-left pages.',
  },
  {
    name: 'File path',
    required: false,
    description:
      'The given `path`, else the new path, else the old path (a deleted file with no `path`), or "old → new" for a rename. It reads left to right in every page direction.',
  },
  {
    name: 'Status token',
    required: false,
    description: 'Token that marks an added, deleted, or renamed file.',
  },
  {
    name: 'Line counts',
    required: false,
    description:
      'Added and removed line counts, with one visually hidden sentence for screen readers.',
  },
  {
    name: 'End content',
    required: false,
    description:
      'Caller content at the end of the header, such as a "Viewed" checkbox.',
  },
  {
    name: 'Hunk area',
    required: true,
    description:
      'Scroll area with the hunks: one table in unified view, two side-by-side panes in split view. Hunk headers, line numbers, change indicators, and row tints take the syntax theme diff slots. A binary file, or a file with no line changes, shows a message here instead.',
  },
  {
    name: 'Annotation row',
    required: false,
    description:
      'Full-width row under a line that holds what renderLineAnnotation returns for it.',
  },
  {
    name: 'Large-change fold',
    required: false,
    description:
      'Row that folds a change too large to compare line by line, or a file with more than 2,000 other changed lines, with a Show full diff button.',
  },
];

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'CodeDiff',
  displayName: 'Code Diff',
  group: 'CodeDiff',
  category: 'Content',
  keywords: [
    'diff',
    'patch',
    'changes',
    'split',
    'unified',
    'side by side',
    'compare',
    'word diff',
    'inline highlight',
  ],

  theming: {
    targets: [
      {className: 'astryx-code-diff', visualProps: ['viewMode']},
      {className: 'astryx-code-diff-header'},
      {className: 'astryx-code-diff-path'},
    ],
  },

  usage: {
    anatomy,
    description:
      'Read-only, syntax-highlighted diff of one file for code review surfaces. Renders a file header (path, Added/Deleted/Renamed token, +/− line counts, an endContent slot, and an optional disclosure) over the file\'s hunks in unified or split (side-by-side) view. Every code and diff-marking colour in the hunk area (code tokens, row tints, line numbers, change glyphs and bars, hunk headers, and inline change marks) comes from the CodeBlock syntax-theme slots, so a syntax theme styles CodeDiff and a CodeBlock with isDiff alike. Borders use the border colour and annotation rows use page colours. Going from one syntax theme to another repaints the rows without a remount; adding or removing syntaxTheme remounts them and their annotation content. renderLineAnnotation adds a full-width row under any line (for review comments) and onLineNumberClick turns line numbers into buttons. Pass the file as one source: its two versions, {before, after} (null for the side of an added or deleted file), or one file\'s unified diff, the text git diff prints, {patch}; each with an optional path and oldPath. CodeDiff diffs again only when a source field changes. For a whole git diff, splitUnifiedDiff(text) returns one entry per file, a source as it stands, with its kind of change and +/− line counts. Display options cover how a change is marked (classic +/− glyphs, bars, or none), whether changed rows are tinted, and word- or character-level highlighting of what changed inside each removed/added line pair. Each changed line carries a visually hidden "Added"/"Removed" label, so the change reads without colour in every mode. Unwrapped, line numbers and change indicators stay pinned while the code scrolls; in split view each side is its own scroller, so the split stays fixed at half and half, the sides scroll sideways in lockstep, and a row is as tall as its taller side. While a split pane\'s code overflows sideways, its sideways overscroll is contained, so a trackpad neither swipes the browser back nor scrolls the page sideways from that pane. In right-to-left pages the hunk area stays left-to-right, like a code editor: annotation content reads in the page direction, and annotation rows scroll with the code. When two texts differ too much to compare line by line within a bounded amount of work, CodeDiff lists every old line as removed and every new line as added. CodeDiff folds those lines behind a "Large change: N lines" row, where N counts the block\'s removed plus added lines, with a Show full diff button. A file with more than 2,000 other changed lines starts folded the same way, because every row costs render time. Its line diff is still there when the reader opens it. A fold opens by itself when a line it would hide has an annotation, so no review comment is hidden. Rows are plain DOM with no virtualization: collapse or window very large files.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Render one CodeDiff per file and lay out the list yourself; for a whole git diff, splitUnifiedDiff(text).map(file => <CodeDiff key={file.path ?? file.oldPath} source={file} />) is the multi-file case.',
      },
      {
        guidance: true,
        description:
          'Anchor review comments with the CodeDiffLineRef side + lineNumber pair: it is the same in unified and split view.',
      },
      {
        guidance: true,
        description:
          'Put file-level actions such as a "Viewed" checkbox in endContent, and drive collapsible={{isOpen, onOpenChange}} from the same state if viewed files should fold away.',
      },
      {
        guidance: false,
        description:
          'Use CodeDiff for a short diff inside prose or a chat message; a CodeBlock with isDiff (or a ```diff fence in Markdown) is the lighter fit there.',
      },
    ],
  },

  examples: [
    {
      label: 'Diff two versions of a text',
      code: `<CodeDiff source={{before, after, path: 'src/app.ts'}} viewMode="split" />`,
    },
    {
      label: "One file's patch",
      code: '<CodeDiff source={{patch}} />',
    },
    {
      label: 'A whole git diff',
      code: `splitUnifiedDiff(gitDiff).map((file) => (
  <CodeDiff key={file.path ?? file.oldPath} source={file} />
))`,
    },
    {
      label: 'Bars, character highlighting, no row tint',
      code: `<CodeDiff
  source={{patch}}
  viewMode="split"
  changeIndicator="bars"
  inlineHighlight="char"
  hasChangeBackground={false}
/>`,
    },
    {
      label: 'Review comments',
      code: `<CodeDiff
  source={{patch}}
  onLineNumberClick={(ref) => startComment(ref.side, ref.lineNumber)}
  renderLineAnnotation={(ref) => {
    const thread = threads.get(\`\${ref.side}:\${ref.lineNumber}\`);
    return thread ? <CommentThread comment={thread} /> : null;
  }}
/>`,
    },
  ],

  props: [
    {
      name: 'source',
      type: 'CodeDiffSource',
      required: true,
      description:
        "The file to show, as one value: {before, after} (two versions, diffed; null for the side of an added or deleted file; contextLines, default 3, sets the unchanged lines kept around each change) or {patch} (one file's unified diff, read as written; paths, status, and binary come from the header), each with an optional path (shown in the header, used to infer the language) and oldPath (one that differs from path marks a rename; with patch, both win over the header). CodeDiff diffs again only when a field value changes, so a new object with the same values costs nothing. A splitUnifiedDiff entry is a source as it stands. A patch with more than one file shows its first file and warns in development.",
    },
    {
      name: 'viewMode',
      type: "'unified' | 'split'",
      description:
        "'unified' shows one column with removed lines above their replacements; 'split' shows the old file on the left and the new file on the right, pairing each removed line with the added line that replaced it.",
      default: "'unified'",
    },
    {
      name: 'language',
      type: 'string | CodeLanguage',
      description:
        'Syntax-highlighting language: a built-in identifier, or a CodeBlock language value imported on its own (e.g. graphql from @astryxdesign/core/CodeBlock/languages/graphql) or made with createCodeLanguage. Defaults to one inferred from the file name or extension among the built-ins and codeLanguages; an unmatched file renders as plain text.',
    },
    {
      name: 'codeLanguages',
      type: 'ReadonlyArray<CodeLanguage>',
      description:
        'Language values the file name or extension may infer, such as [graphql, dockerfile]; a later entry wins. Pass the same list to every CodeDiff on a review page.',
    },
    {
      name: 'hasLineNumbers',
      type: 'boolean',
      description: 'Show the old and new line-number gutters.',
      default: 'true',
    },
    {
      name: 'isWrapped',
      type: 'boolean',
      description:
        "Wrap long lines instead of scrolling them horizontally. Unwrapped, line numbers and change indicators stay pinned while the code scrolls; in split view each side is its own scroller, the split stays fixed at half and half, and the two sides scroll sideways in lockstep. While a split pane's code overflows sideways, its sideways overscroll is contained: no back/forward swipe and no scroll chaining.",
      default: 'false',
    },
    {
      name: 'changeIndicator',
      type: "'classic' | 'bars' | 'none'",
      description:
        "How changed lines are marked beside their code: 'classic' +/− glyphs, 'bars' (a solid bar for added lines, a dashed bar for removed lines), or 'none'. Screen readers hear \"Added\"/\"Removed\" in every mode.",
      default: "'classic'",
    },
    {
      name: 'inlineHighlight',
      type: "'word' | 'char' | 'none'",
      description:
        'Highlight the changed words (or characters) inside each removed line and the added line that replaced it, paired as in split view. A changed run made only of whitespace gets no inline mark. Lines that share nothing but whitespace or less than half of the shorter line (whitespace aside), and a pair too long to compare (more than 250,000 token pairs or 10,000 token edits) get no inline highlight.',
      default: "'word'",
    },
    {
      name: 'hasChangeBackground',
      type: 'boolean',
      description:
        'Tint the rows of added and removed lines. Without it only the change indicator, the line numbers, and the inline highlight mark a change.',
      default: 'true',
    },
    {
      name: 'collapsible',
      type: 'boolean | {defaultIsOpen?: boolean; isOpen?: boolean; onOpenChange?: (isOpen: boolean) => void}',
      description:
        'Whether the file header is a disclosure that hides and shows the hunks. Applies when the file has a path to name the control. On by default, starting open. `false` opts out: the hunks always show and the path is plain text. `{defaultIsOpen: false}` starts collapsed; `{isOpen, onOpenChange}` is controlled. Takes the same CollapsibleConfig as Collapsible.',
      default: 'true',
    },
    {
      name: 'endContent',
      type: 'ReactNode',
      description:
        'Content at the end of the file header, such as a "Viewed" checkbox or a file actions menu.',
    },
    {
      name: 'renderLineAnnotation',
      type: '(ref: CodeDiffLineRef) => ReactNode',
      description:
        "Render content in a full-width row under a line, such as review comments; return null for lines with nothing to show. In split view the row sits under the line's own side. The ref names the side ('old' or 'new'), the line number, the kind ('added', 'removed', or 'context'), and the line's text without its diff glyph.",
    },
    {
      name: 'onLineNumberClick',
      type: '(ref: CodeDiffLineRef, event: MouseEvent<HTMLButtonElement>) => void',
      description:
        "Makes each line's number a button, for example to start a comment on that line. The button is the number the line is anchored to: the original number of a removed line, and the changed-file number of an added or unchanged line (an unchanged line's original number stays plain text). Each line number is its own Tab stop. The ref names the side ('old' or 'new'), the line number, the kind ('added', 'removed', or 'context'), and the line's text without its diff glyph.",
    },
    {
      name: 'maxHeight',
      type: 'number | string',
      description: 'Maximum height of the hunk area before it scrolls.',
    },
    {
      name: 'syntaxTheme',
      type: 'SyntaxThemeDefinition',
      description:
        'Per-instance syntax theme, as on CodeBlock. Without it the nearest SyntaxTheme or the theme syntax colors apply.',
    },
    {
      name: 'ref',
      type: 'Ref<HTMLDivElement>',
      description: 'Ref forwarded to the root element.',
    },
    {
      name: 'xstyle',
      type: 'StyleXStyles',
      description: 'StyleX styles for layout customization.',
    },
  ],
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  description: 'read-only, syntax-highlighted diff of one file for code review',
  usage: {
    description:
      'One file per CodeDiff: a header (path, Added/Deleted/Renamed token, +/− counts, endContent, optional disclosure) over its hunks in unified or split view. Input: one source, {before, after} texts (null for an added or deleted side) or one file\'s unified diff {patch}, each with optional path/oldPath; splitUnifiedDiff(text) splits a whole git diff into sources with change kind and +/− counts. Every code and diff-marking colour in the hunk area comes from the CodeBlock syntax-theme slots. renderLineAnnotation adds a row under a line (review comments); onLineNumberClick makes line numbers buttons. Every changed line carries a hidden "Added"/"Removed" label. The hunk area stays left-to-right in RTL. A change too large to compare, and a file with more than 2,000 other changed lines, start folded. No virtualization: window or collapse very large files.',
    bestPractices: [
      {
        guidance: true,
        description:
          'One CodeDiff per file; lay out the list yourself: splitUnifiedDiff(text).map(file => <CodeDiff key={file.path ?? file.oldPath} source={file} />).',
      },
      {
        guidance: true,
        description:
          'Anchor review comments on CodeDiffLineRef side + lineNumber: the same in unified and split view.',
      },
      {
        guidance: true,
        description:
          'Put a "Viewed" checkbox in endContent; drive collapsible={{isOpen, onOpenChange}} from the same state to fold viewed files.',
      },
      {
        guidance: false,
        description:
          'Use for a short diff in prose or chat; a CodeBlock with isDiff (or a ```diff fence in Markdown) fits there.',
      },
    ],
  },
  propDescriptions: {
    source:
      '{before, after, path?, oldPath?, contextLines?} or {patch, path?, oldPath?}; re-diffs only when a field changes',
    viewMode: 'unified (one column) | split (old left, new right)',
    language:
      'built-in id or CodeBlock language value; default inferred from the path',
    codeLanguages: 'language values the path may infer; later entry wins',
    hasLineNumbers: 'show old and new line-number gutters',
    isWrapped: 'wrap long lines instead of scrolling sideways',
    changeIndicator: 'classic +/− glyphs | bars | none',
    inlineHighlight: 'highlight changed words | chars | none in paired lines',
    hasChangeBackground: 'tint added and removed rows',
    collapsible:
      'header disclosure for the hunks; default true=starts open. false=no disclosure. {defaultIsOpen:false}=starts collapsed, {isOpen,onOpenChange}=controlled',
    endContent: 'content at the end of the file header',
    renderLineAnnotation:
      'content for a full-width row under a line; null for none',
    onLineNumberClick: "makes each line's anchor-side number a button",
    maxHeight: 'max height of the hunk area before it scrolls',
    syntaxTheme: 'per-instance syntax theme, as on CodeBlock',
  },
};
