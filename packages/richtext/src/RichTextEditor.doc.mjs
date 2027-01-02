// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'RichTextEditor',
  displayName: 'Rich Text Editor',
  category: 'Form Controls',
  keywords: [
    'richtext',
    'rich text',
    'wysiwyg',
    'editor',
    'lexical',
    'formatting',
    'contenteditable',
    'prose',
  ],
  props: [
    {
      name: 'label',
      type: 'string',
      description:
        'Label text for the editor. Always rendered for accessibility.',
      required: true,
    },
    {
      name: 'isLabelHidden',
      type: 'boolean',
      description:
        'Visually hide the label (still accessible to screen readers).',
      default: 'false',
    },
    {
      name: 'description',
      type: 'string',
      description: 'Description text displayed between the label and editor.',
    },
    {
      name: 'isOptional',
      type: 'boolean',
      description:
        'Displays an "Optional" indicator next to the label. Mutually exclusive with isRequired.',
      default: 'false',
    },
    {
      name: 'isRequired',
      type: 'boolean',
      description:
        'Displays a "Required" indicator next to the label and sets aria-required on the editable surface. Mutually exclusive with isOptional.',
      default: 'false',
    },
    {
      name: 'labelTooltip',
      type: 'string',
      description:
        'Tooltip text displayed in an info icon at the end of the label.',
    },
    {
      name: 'defaultValue',
      type: 'string',
      description:
        'Initial serialized editor state (JSON string from editorState.toJSON()). Read once on mount; the editor is uncontrolled.',
    },
    {
      name: 'onChange',
      type: '(editorState: EditorState, editor: LexicalEditor) => void',
      description:
        'Fired when content changes. Serialize with editorState.toJSON() for persistence.',
    },
    {
      name: 'placeholder',
      type: 'string',
      description:
        'Placeholder text shown when the editor is empty. Uses the same responsive body typography and text inset as the editable content.',
    },
    {
      name: 'isReadOnly',
      type: 'boolean',
      description:
        'Whether the editor is read-only (non-editable). Content stays at full opacity, in the tab order, and announced as read-only. Takes effect when changed after mount.',
      default: 'false',
    },
    {
      name: 'isDisabled',
      type: 'boolean',
      description:
        'Whether the editor is disabled: non-editable, dimmed, and announced as disabled. It stays in the tab order, so people can find it and hear why it takes no input. Its links do not navigate and are not tab stops. Wins when isReadOnly is also set. Takes effect when changed after mount.',
      default: 'false',
    },
    {
      name: 'status',
      type: '{ type: "warning" | "error" | "success"; message?: string }',
      description:
        'Validation status. Shows a colored border and status icon; an optional message follows the statusVariant placement. Error also sets aria-invalid.',
    },
    {
      name: 'statusVariant',
      type: "'attached' | 'detached' | 'tooltip'",
      description:
        'How the status is presented: attached keeps the icon in the editor and overlaps the message below; detached floats the message below with its own icon; tooltip hides the message box and reveals it from the focusable in-editor status icon.',
      default: "'attached'",
    },
    {
      name: 'size',
      type: "'sm' | 'md' | 'lg'",
      description: 'The size of the editor, affecting internal padding.',
      default: "'md'",
    },
    {
      name: 'nodes',
      type: 'ReadonlyArray<Klass<LexicalNode>>',
      description:
        'Additional Lexical nodes to register beyond the default OSS set (Heading, Quote, List, Link, Code). Extension point for custom nodes (mentions, images) without forking.',
    },
    {
      name: 'toolbar',
      type: 'ReactNode',
      description:
        'Toolbar content rendered edge-to-edge at the top of the field, before the padded editing surface. Pass RichTextEditorToolbar here for correct visual and keyboard order.',
    },
    {
      name: 'plugins',
      type: 'ReactNode | RichTextEditorPlugins',
      description:
        "Additional Lexical plugins rendered inside the composer. Compose mentions, autolink, and other editor behavior on top of the base editor. Pass an object of named plugins to replace a built-in plugin: an entry keyed history (undo history), list, link, markdownShortcuts, table or tabIndentation takes the place of that built-in (only a React element is an entry: an absent, null, false or other value keeps it, and an empty fragment (<></>) entry leaves it out; a markdownShortcuts entry also replaces the list-item shortcuts), for example Lexical's HistoryPlugin with your own delay, or RichTextEditorTablePlugin with hasCellMerge={false}. Every other entry renders after the built-in plugins, in the object's key order.",
    },
    {
      name: 'hasMarkdownShortcuts',
      type: 'boolean',
      description:
        'Deprecated: shortcuts are on by default; to replace them pass a markdownShortcuts entry in named plugins, and to turn them off pass an empty fragment entry: plugins={{markdownShortcuts: <></>}}. Still works as released, and a markdownShortcuts entry wins when both are set. Enable Markdown shortcut typing (e.g. "# " for a heading). Uses the transformers prop (by default the Astryx set described there). The same markers work at the start of a list item: "- ", "1. ", or "[ ] " switches its list between bullets, numbers, and tasks (so "- [ ] " typed in a paragraph makes a task item), and "# " or "> " takes a top-level item out of its list as a heading or a quote, the rest of the list continuing after it. Each change is one undo step, back to the marker as typed.',
      default: 'true',
    },
    {
      name: 'markdownExtensions',
      type: 'ReadonlyArray<RichTextMarkdownExtension>',
      description:
        'Markdown plugins whose nodes the editor draws, each adopted with createRichTextExtension. A plugin node renders exactly as core Markdown renders it and edits as one unit; a node whose plugin is not given here shows its source. Pass the extensions the content was converted with, and create them in a client module. RichTextView takes the same prop.',
    },
    {
      name: 'codeLanguages',
      type: 'ReadonlyArray<CodeLanguage>',
      description:
        'CodeBlock language values a fence may name, each imported on its own (e.g. graphql from @astryxdesign/core/CodeBlock/languages/graphql) or made with createCodeLanguage. Pass the same list as Markdown codeLanguages so a matched fence paints and labels the same while reading and editing. RichTextView takes the same prop.',
    },
    {
      name: 'transformers',
      type: 'ReadonlyArray<Transformer>',
      description:
        'Markdown transformers: the single source of truth for markdown behaviour. The default is the Astryx set, not the @lexical/markdown TRANSFORMERS array: thematic breaks, task list items, ~~~ code fences, the standard TRANSFORMERS changed to keep the source form of lists, links, code, quotes and headings (each nested list is written at the content column of the item above it, so it reads back nested), hard line breaks (a line break typed with Shift+Enter exports as a backslash before the line ending, so it reads back as a line break), and GFM tables. A custom array replaces the whole default: passing @lexical/markdown TRANSFORMERS drops tables, task lists and thematic breaks. The array drives shortcut typing and getMarkdown(); pass the same array to markdownToEditorStateJSON and editorStateJSONToMarkdown so a document converts the same way everywhere. Pass a custom array to support additional node types (e.g. transformers layered in via the nodes extension point). Shortcut typing uses it while the built-in Markdown shortcuts are on.',
      default: 'the Astryx default set (see description)',
    },
    {
      name: 'hasAutoFocus',
      type: 'boolean',
      description: 'Automatically focus the editor on mount.',
      default: 'false',
    },
    {
      name: 'tabEscapeHint',
      type: 'string',
      description:
        'Screen-reader hint describing how to move focus out of the editor, since Tab is bound to indentation (press Escape, then Tab). Visually hidden, wired via aria-describedby. Translated for the active locale; override to change the text, or pass "" to omit.',
      default:
        "'Press Escape then Tab to move focus out of the editor.' (translated)",
    },
    {
      name: 'maxLength',
      type: 'number',
      description:
        'Maximum number of characters. When set, a character counter (current/max) is displayed below the editor. Like TextArea, does not enforce the limit natively; the counter shows error styling when the plain-text length exceeds the limit. It counts user-perceived characters, so an emoji counts once, and like TextArea it announces when an edit enters the last 20% of the limit (politely) or goes over it (assertively). The first edit after mount announces the near or over zone it lands in, even when the mounted value was already there. The counter itself reads only current/max.',
    },
    {
      name: 'width',
      type: 'number | string',
      description:
        'Width of the field. Numbers are pixels, strings used as-is (e.g. "100%").',
    },
    {
      name: 'minHeight',
      type: 'SizeValue',
      description:
        'Minimum height of the editable content surface. Numbers are pixels; strings are used as CSS lengths. Content continues growing beyond this height.',
      default: "'4.5rem'",
    },
    {
      name: 'namespace',
      type: 'string',
      description: 'The Lexical composer namespace, used for editor identity.',
      default: "'astryx-editor'",
    },
    {
      name: 'xstyle',
      type: 'StyleXStyles',
      description:
        'StyleX styles for layout customization. Must be a stylex.create() value, not an inline style object.',
    },
  ],
  theming: {
    targets: [
      {
        className: 'astryx-rich-text-editor',
        // RichTextEditor.tsx reflects both through
        // themeProps('rich-text-editor', {size, status}) as `data-size` and
        // `data-status`, the same axes TextArea declares for the input visuals
        // this field container shares.
        visualProps: ['size', 'status'],
      },
      {className: 'astryx-field-box', visualProps: ['size', 'status']},
    ],
  },
  usage: {
    description:
      'A WYSIWYG rich-text editor built on Lexical, styled with Astryx design tokens. Its field container shares TextArea input visuals for the resting border, hover ring, focus-within ring, disabled state, and status colors. Ships from @astryxdesign/richtext; lexical and @lexical/* are optional peer dependencies. The editor is deliberately minimal and extensible: pass toolbar, nodes, and plugins to layer richer behaviour (formatting, mentions, hover cards) on top without forking. Use RichTextView to render serialized content read-only.',
    bestPractices: [
      {
        guidance: true,
        description:
          'RichText is built on Lexical and exposes it: nodes and transformers take Lexical types, plugins takes Lexical React plugins, and onChange and getEditorState() report Lexical types. Install the lexical and @lexical/* peers (optional peers) at the Lexical minor named in the package peer ranges before importing from @astryxdesign/richtext.',
      },
      {
        guidance: true,
        description:
          'Persist content by serializing editorState.toJSON() in onChange; rehydrate via defaultValue / RichTextView value.',
      },
      {
        guidance: true,
        description:
          'Register custom node types via the nodes prop on BOTH the editor and the RichTextView so serialized content round-trips.',
      },
      {
        guidance: true,
        description:
          'Use a ref (RichTextEditorRef) to imperatively focus(), clear(), read the state via getEditorState(), serialize to Markdown via getMarkdown() or HTML via getHTML(), or reach the LexicalEditor via getEditor(). The handle is available after mount. getMarkdown() uses the same transformers prop the editor is configured with, and returns imported content as it was written: blocks nobody changed come back byte for byte, and only blocks that were edited or added are written in canonical Markdown. focus() and clear() are no-ops when the editor is read-only or disabled, and clear() resets to a single empty paragraph.',
      },
      {
        guidance: true,
        description:
          'An editor.update() you run through getEditor() that changes the content or a format while focus is elsewhere, such as an autosave or a remote change, moves focus into the editor, as it does in Lexical. To keep focus where the person is, pass {tag: SKIP_DOM_SELECTION_TAG} from lexical; SKIP_SELECTION_FOCUS_TAG alone is not enough, because writing the DOM selection into the editor moves focus too.',
      },
      {
        guidance: true,
        description:
          'GFM pipe tables import, edit, and export by default. The first row renders as header cells, delimiter-row colons set each column alignment, rows shorter than the widest row gain empty cells, and a wide table scrolls inside its own wrapper. Arrow keys move between cells; Tab keeps its editor meaning, so Escape then Tab still leaves the editor. Pasting a table into a table fills its cells one by one from the cell holding the caret, or within the selected cells, adding rows and columns as needed; a cell the paste does not fill keeps its text, and a table pasted with other content goes into the cell as text. Tables export in the canonical form: outer pipes and three-dash delimiters. RichTextView renders the same tables. Install @lexical/table with the other lexical peers.',
      },
      {
        guidance: true,
        description:
          'In a code block, Tab and Shift+Tab indent and outdent every line the selection touches, by the indent the block already uses: a tab when one of its lines starts with a tab, otherwise the fewest spaces an indented line starts with (2 to 8), otherwise 2 spaces. The selection stays on the same characters, and each press is one undo step. Escape then Tab still moves focus out of the editor.',
      },
      {
        guidance: true,
        description:
          'Backspace at the very start of a code block turns it into a paragraph holding its lines, each on its own line, with the caret at its start. The code never merges into the block above, so a heading above keeps its own text. Backspace anywhere else in a code block deletes as usual.',
      },
      {
        guidance: true,
        description:
          'Pasting into a code block inserts plain code. Rich content, such as a web page, a word processor document, or blocks copied from another editor, goes in as the plain text on the clipboard; when the clipboard has no plain text, each pasted block goes in as one line of its text. Headings, lists, tables, and formatting never land inside a code block.',
      },
      {
        guidance: true,
        description:
          'Cmd+A (Ctrl+A on other platforms) in a code block or a table cell selects the code or the cell text first; pressing it again selects the whole document. Anywhere else it selects the whole document at once.',
      },
      {
        guidance: true,
        description:
          'Thematic breaks (---, ***, ___, with or without spaces between) import as horizontal rules and export as ---. A dash line directly under a paragraph line stays with that paragraph, as in Markdown. Click a rule or arrow onto it to select it; Backspace removes it. RichTextView draws the same rules. Install @lexical/extension with the other lexical peers.',
      },
      {
        guidance: true,
        description:
          'To produce a defaultValue from Markdown without mounting an editor (e.g. on the server), use markdownToEditorStateJSON(markdown). Convert the other way with editorStateJSONToMarkdown(json). Both parse no HTML, create no DOM and need no @lexical/headless; they import lexical, @lexical/markdown, @lexical/code, @lexical/extension, @lexical/link, @lexical/list, @lexical/rich-text, @lexical/table and @lexical/utils, and accept the same transformers/nodes options as the editor. The round trip keeps the Markdown as written: exporting unchanged content returns the input exactly, including indentation, escapes, character references, fence metadata, and constructs the editor shows as plain text, and an edit regenerates only the blocks it changed. On the server or in Node, import them from @astryxdesign/richtext/markdown, which loads no React or client code.',
      },
      {
        guidance: true,
        description:
          "To recognize a Markdown plugin made with createMarkdownPlugin, adopt it with createRichTextExtension(plugin) and pass the result in the extensions option of markdownToEditorStateJSON. Core's parser finds the plugin's syntax, and each node keeps its exact source, which is what it exports; base Markdown inside plugin source stays part of the node. A plugin that declares a transform is refused with a RichTextExtensionError, and so is a configuration that adopts one plugin twice. Without the extension, plugin syntax stays text. createRichTextExtension and the serializers are also exported from @astryxdesign/richtext/markdown for server code. Pass the same extensions to the markdownExtensions prop of RichTextEditor and RichTextView to draw the nodes: each renders as core Markdown renders it, edits as one unit (the caret steps over it; Backspace, cut, copy, and paste take it whole), and exports its exact source.",
      },
      {
        guidance: true,
        description:
          'Add a formatting toolbar with toolbar={<RichTextEditorToolbar />}. The dedicated slot places it edge-to-edge at the top of the field, before the padded editing surface, with a RichText-owned 4px control gutter and correct keyboard order. It uses small Astryx Toolbar controls: undo/redo, a divided block-format Selector for paragraphs/headings/lists/quotes, then divided inline ToggleButtons for bold/italic/underline/strikethrough/code and links. The complete action row scrolls horizontally when space is tight, keeping every control directly available without a More menu. The Selector keeps its default adaptive placement. Compose extra controls via endContent.',
      },
      {
        guidance: true,
        description:
          'Links: the toolbar Link button (on by default; disable with hasLink={false}) and Cmd/Ctrl+K open a non-modal Astryx Popover anchored to the button. It holds one URL field, applied with Enter, and Apply, Remove (when the selection is in a link), and Cancel icon buttons with tooltips. It keeps the Lexical selection while focus is in the field: Escape or Cancel closes it and returns focus and the selection to the editor, and a URL that cannot be linked shows an error under the field, which keeps focus. Pass promptForUrl only when integrating an existing synchronous URL flow; it replaces the popover. For a popover on the link at the caret, pass the opt-in RichTextEditorLinkPopoverPlugin through plugins: with the caret in a link it shows the address (opening the link in a new tab), Open in new tab, Edit (the same link form, also Cmd/Ctrl+K in the link) and Remove; Alt+F10 (Option+F10 on a Mac) moves focus into it and Escape returns to the text; Cmd-click (Ctrl-click off Apple platforms) opens a link in a new tab; hovering a link does nothing. Entered URLs are sanitized (only http/https/mailto/tel are written; javascript:/data: are rejected). Links open in a new tab by default: target=_blank and rel=noopener noreferrer are written into the link node data; set hasNewTabLinks={false} for same-tab links. The toolbar takes base props and passes them to the Astryx Toolbar it renders: ref, className, style and xstyle on its root; data-*, other aria-* attributes and DOM handlers on the toolbar element (name it with label, not aria-label).',
      },
      {
        guidance: true,
        description:
          'Selection toolbar: render RichTextEditorSelectionToolbar in the plugins slot (plugins={<RichTextEditorSelectionToolbar />}) for formatting beside selected text. While the editor is editable and focused, a selection with visible text shows it: bold, italic, underline, strikethrough, inline code, and Link, with the same commands, glyphs, and link popover as RichTextEditorToolbar. Link is always on; give hasNewTabLinks the toolbar\'s value. To turn the bar off, leave the plugin out; Link itself follows the built-in link plugin key. It never takes focus when it appears: Alt+F10 (Option+F10 on a Mac) moves focus into it, arrow keys move along it, and Escape returns focus to the editor with the selection kept. It sits beside the selection as an anchored layer: it overlays the document without reflowing it, scrolls with the text, is never clipped by the field, and hides while the selection is scrolled out of view. A selection of table cells gets the formats without Link. Read-only and disabled editors show none. It takes base props and passes them to the Astryx Toolbar it renders, as RichTextEditorToolbar does; it names itself "Selected text".',
      },
      {
        guidance: true,
        description:
          'Auto-linking: render RichTextEditorAutoLinkPlugin in the plugins slot to turn typed/pasted URLs and emails into links automatically. Created links open in a new tab by default (target=_blank, rel=noopener noreferrer, baked into the node). Pass matchers to recognize other patterns (build them with createLinkMatcherWithRegExp); the array replaces the URL and email defaults, so spread DEFAULT_LINK_MATCHERS into it to keep them. Links from a custom matcher open in the same tab unless the matcher returns its own target, for example NEW_TAB_LINK_ATTRIBUTES.',
      },
      {
        guidance: true,
        description:
          "Your own link UI: check and clean a user-entered URL with the rules the toolbar applies, using helpers imported from @astryxdesign/richtext. validateUrl(url: string): boolean returns true when the trimmed URL parses and its scheme is http, https, mailto or tel. sanitizeUrl(url: string): string returns that URL's normalized href, or 'about:blank' when the URL is empty, does not parse, or has another scheme, such as javascript: or data:. Both read a URL with no scheme, such as example.com, as https://example.com.",
      },
      {
        guidance: true,
        description:
          "The toolbar's glyphs are themeable. Each control resolves its icon from the theme icons, else the `registerIcons()` registry, under a stable richtext:* key (see RICHTEXT_ICON_KEYS), falling back to a bundled inline SVG. A theme restyles any glyph without forking the toolbar by naming its key: defineTheme({icons: {'richtext:bold': <MyBoldIcon />}}). Undo and redo mirror under right-to-left direction, whichever glyph draws them.",
      },
      {
        guidance: true,
        description:
          "To switch between reading (Markdown or RichTextView) and editing the same document in place, give the editor's field its inset and border outside the reading width, so every paragraph keeps its line count across the switch. Define the frame with stylex.create, for example const inPlace = stylex.create({editorFrame: {marginInline: `calc(-1 * (${spacingVars['--spacing-2']} + ${borderVars['--border-width']}))`}}), with spacingVars and borderVars from @astryxdesign/core/theme/tokens.stylex, and pass xstyle={inPlace.editorFrame} to the RichTextEditor. The recipe assumes no status: a status icon reserves another spacing-6 at the inline end. The field then extends past the column on both sides; leave room for it in the surrounding padding. A standalone editor in a form keeps its default width, so its border lines up with the fields around it.",
      },
      {
        guidance: false,
        description:
          'Use for single-line input or plain text; use TextInput or TextArea for those.',
      },
    ],
  },
};
