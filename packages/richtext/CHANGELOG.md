# @astryxdesign/richtext

# 0.7.37

#### New Features

- Themes can style the box of every input with one key, `field-box`, for example `'field-box': {base: {borderRadius: '4px'}}`. It covers the text, number, date, time, file, typeahead and tokenizer inputs, PowerSearch, RichTextEditor, and selectors with the `input` variant, and takes `size` and `status` rules. An input's own key, such as `text-input`, wins over an equally specific `field-box` rule. A focused input keeps its focus paint over a `field-box` border or shadow, also when the theme removes the border. In forced colors, a focused FileInput now takes the system highlight color, as other inputs do. Before, a theme had to name every input.

#### Fixes

- RichTextEditorSelectionToolbar and RichTextEditorToolbar: a format button pressed from the keyboard keeps focus on the button. Before, focus moved back to the text with the words still selected, so the next key replaced them. A pointer press on a button that does not already have keyboard focus still leaves focus in the text.
- RichTextEditorLinkPopoverPlugin: Enter or Space on the popover's Edit button opens the link form with focus in its address field, as a click on Edit and Cmd/Ctrl+K do. Before, the key press closed the popover and focus left the editor.
- RichTextEditor, RichTextView: in Safari, a table wider than the editor keeps its column widths and scrolls inside its wrapper, as in other browsers and core Markdown, instead of squeezing to the editor's width and breaking its words one letter per line.

#### Contributors

Thanks to everyone who contributed to this release:

- @cixzhang

---

# 0.7.36

---

# 0.7.35

#### New Features

- RichTextEditor and RichTextView: `plugins` also takes an object of named plugins. An entry keyed `history`, `list`, `link`, `markdownShortcuts`, `table` or `tabIndentation` replaces that built-in plugin in RichTextEditor (only a React element is an entry, so an absent, `null`, `false` or other value keeps it, and an empty fragment (`<></>`) entry leaves it out; a `markdownShortcuts` entry also replaces the list-item shortcuts), and a `table` entry replaces the built-in table plugin in RichTextView, so a product can bring Lexical's `HistoryPlugin` with its own settings. The new `RichTextEditorTablePlugin` is the built-in table plugin; pass it with `hasCellMerge={false}` to split merged cells while keeping RichText's table layout. Other entries render after the built-in plugins, in the object's key order. Plugin JSX still works and now renders after every built-in plugin, including the character counter. When the plugin in the `history` slot changes to another component or key, the toolbar's Undo and Redo turn off until the new history announces steps, which Lexical's `HistoryPlugin` does when it records an edit. `hasMarkdownShortcuts` is deprecated: shortcuts stay on by default, `plugins={{markdownShortcuts: <></>}}` turns them off, and the prop keeps working as released.
- New opt-in `RichTextEditorLinkPopoverPlugin`, passed through `RichTextEditor`'s `plugins` prop. With the caret in a link while the editor has focus, it shows a popover under the caret's line (under the link itself inside a table): the address without its web scheme (which opens the link in a new tab), then Open in new tab, Edit, and Remove. Edit, or Cmd/Ctrl+K with the caret in a link, shows the same link form as the toolbar's link popover; an empty address removes the link and keeps its text. With the caret in a link, Alt+F10 (Option+F10 on a Mac) moves focus into the popover, and Escape returns focus to the text with the caret kept; Tab in the text keeps its editor meaning. The popover overlays the document without reflowing it and renders beside the editable text, not inside it. Without the plugin, nothing changes. Only addresses with an `http`, `https`, `mailto`, or `tel` scheme open.
- New `RichTextEditorSelectionToolbar`, rendered in `RichTextEditor`'s `plugins` slot, shows formatting beside a selection with visible text while the editor is editable and focused: bold, italic, underline, strikethrough, inline code, and Link, with the same commands, glyphs, and link popover as `RichTextEditorToolbar`. It never takes focus when it appears. Alt+F10 (⌥F10) moves focus into it, arrow keys move along it, and Escape returns focus to the editor with the selection kept. It sits beside the selection as an anchored layer: it overlays the document without reflowing it, scrolls with the text, is never clipped by the field, and hides while the selection is scrolled out of view. Read-only and disabled editors show none.
  Link is always on, except in a selection of table cells or while a `link` entry of `<></>` turns the editor's built-in link plugin off. Its one prop, `hasNewTabLinks` (default `true`), matches the toolbar's, and it takes base props and a `ref` as the toolbar does. To turn the bar off, leave the plugin out. It names itself "Selected text", translated.

#### Fixes

- RichTextEditor and RichTextView keep merged table cells. Before, a table with merged cells (`colSpan`, `rowSpan`) from content made elsewhere was split into single cells when it opened or was pasted, so saving it lost the merges. To split them as before, pass `plugins={{table: <RichTextEditorTablePlugin hasCellMerge={false} />}}`. Pasting cells onto a merged cell keeps every pasted cell, and the Markdown export writes every row at full width, with a merged cell's content in its top-left cell and the cells it covers empty; that Markdown reads back with the cells split. Spans above 1,000 export as 1,000.
- With the caret in an unlinked auto-link, RichTextEditorToolbar's Link button is no longer pressed, and its link form opens as Insert link with no Remove, as for the plain text the auto-link shows. Before, the button looked pressed and the form opened as Edit link. Applying an address there still links the auto-link's own words.

#### Contributors

Thanks to everyone who contributed to this release:

- @cixzhang
- @emilyhorsman
- @ernestt

---

# 0.7.34

#### New Features

- RichTextEditor and RichTextView: `plugins` also takes an object of named plugins. An entry keyed `history`, `list`, `link`, `markdownShortcuts`, `table` or `tabIndentation` replaces that built-in plugin in RichTextEditor (only a React element is an entry, so an absent, `null`, `false` or other value keeps it, and an empty fragment (`<></>`) entry leaves it out; a `markdownShortcuts` entry also replaces the list-item shortcuts), and a `table` entry replaces the built-in table plugin in RichTextView, so a product can bring Lexical's `HistoryPlugin` with its own settings. The new `RichTextEditorTablePlugin` is the built-in table plugin; pass it with `hasCellMerge` to keep merged cells while keeping RichText's table layout. Other entries render after the built-in plugins, in the object's key order. Plugin JSX still works and now renders after every built-in plugin, including the character counter. When the plugin in the `history` slot changes to another component or key, the toolbar's Undo and Redo turn off until the new history announces steps, which Lexical's `HistoryPlugin` does when it records an edit. `hasMarkdownShortcuts` is deprecated: shortcuts stay on by default, `plugins={{markdownShortcuts: <></>}}` turns them off, and the prop keeps working as released.

#### Fixes

- RichTextEditor and RichTextView render a link whose destination Markdown would not link as plain text however it enters the document: a paste or drop, the Markdown link shortcut, an auto-link match, an editor `defaultValue`, or a view `value`, a caller's own `LinkNode` subclass included. Such an auto-link renders as text: it stays in the document unlinked and without its destination, or becomes plain text when `RichTextEditorAutoLinkPlugin` no longer recognizes it. A typed link like that stays as the typed text, as a Markdown load keeps its source. The editor and the view then show the same links. Applying an address from the toolbar's link form to any unlinked auto-link, one a person unlinked included, now makes it a link to that address; before, the address was saved and the text stayed plain.

#### Other Changes

- The Markdown helpers (`markdownToEditorStateJSON`, `editorStateJSONToMarkdown`) no longer need `@lexical/headless`, and it is no longer a peer dependency, so installing RichText's peers for these helpers no longer brings in `happy-dom`. The helpers return the same output as before, and an app that keeps `@lexical/headless` installed is not affected.

#### Contributors

Thanks to everyone who contributed to this release:

- @cixzhang
- @emilyhorsman
- @ernestt

---

# 0.7.33

#### Fixes

- The rich text link popover now marks the text its address will reach while the URL field has focus, in the system selection colors. Before, the field took the page's selection and the editor showed nothing selected, so you could not see which words the address would apply to.

#### Contributors

Thanks to everyone who contributed to this release:

- @potatowagon

---

# 0.7.32

#### Fixes

- A disabled RichTextEditor stays in the tab order and is announced as disabled, so keyboard and screen-reader users can find it and hear why it takes no input. Under keyboard focus it shows the field's focus ring. It still refuses input, and its links still do not navigate and are not tab stops.

#### Contributors

Thanks to everyone who contributed to this release:

- @cixzhang

---

# 0.7.31

#### Other Changes

- Source comments in @astryxdesign/richtext move header claim citations beside the code they govern, and drop the citations a record now links and one pull request reference. Published source and declarations change only in comment text; no behavior change.

#### Contributors

Thanks to everyone who contributed to this release:

- @cixzhang

---

# 0.7.30

---

# 0.7.29

---

# 0.7.28

---

# 0.7.27

---

# 0.7.26

---

# 0.7.25

---

# 0.7.24

---

# 0.7.23

#### Fixes

- CodeBlock: a screen reader no longer reads the line numbers between the lines of code; they stay visible. A wrapped line now breaks at its ordinary break points (a space, after a hyphen, between CJK characters), and inside a word only when that word alone is wider than the line, instead of splitting words midway. RichText's editor wraps its code blocks the same way, so a code block is as tall while editing as while reading.

#### Documentation

- The RichTextEditor transformers prop names its real default, the Astryx set, and says that it drives shortcut typing and getMarkdown(); sanitizeUrl and validateUrl are documented. (#14653)

#### Contributors

Thanks to everyone who contributed to this release:

- @cixzhang
- @imdreamrunner

---

# 0.7.22

---

# 0.7.21

#### Fixes

- RichTextEditorAutoLinkPlugin links a caller's matcher only to a relative URL or one with the http, https, mailto or tel scheme, the same schemes a link entered by hand may use. Text whose URL uses another scheme, `sms:` included, stays text.

#### Contributors

Thanks to everyone who contributed to this release:

- @cixzhang

---

# 0.7.20

#### New Features

- `RichTextMarkdownExtension` is a plain `{name, plugin}` object. `createRichTextExtension` still makes one and still refuses a plugin that declares a transform; an extension written by hand works too, and the editor, the view or `markdownToEditorStateJSON` refuses its plugin when it first uses it. A `RichTextEditor` or `RichTextView` swizzled from this release on accepts an extension the package made, and the reverse; swizzle a copy made from an earlier release again. Every extension that compiles today still compiles.

#### Contributors

Thanks to everyone who contributed to this release:

- @cixzhang

---

# 0.7.19

#### Documentation

- RichTextEditorAutoLinkPlugin: the `matchers` docs now say that an array you pass replaces the URL and email defaults, that spreading `DEFAULT_LINK_MATCHERS` into it keeps them, and that a custom matcher's links open in the same tab unless the matcher returns its own target, for example `NEW_TAB_LINK_ATTRIBUTES`. They said "additional patterns", so a caller who passed one matcher lost URL and email links.

#### Contributors

Thanks to everyone who contributed to this release:

- @cixzhang

---

# 0.7.18

#### New Features

- RichTextView takes a `ref`, which reaches the view's root element, including while it shows `errorFallback`.

#### Fixes

- RichTextEditorToolbar: the divider before `endContent` now spans the toolbar's controls, as its siblings do. It had no height, so extra controls such as insert buttons ran straight on from the Link button with no visible separator.

#### Documentation

- The RichTextEditor docs say the Markdown helpers parse no HTML and create no DOM, and tell apps that parse untrusted HTML with `withDOM` from `@lexical/headless/dom`, which creates a `happy-dom` window outside the browser when there is no global `window`, to override `happy-dom` to 21.0.4 or later, since earlier versions have security advisories for untrusted HTML.
- `astryx component RichTextEditor` names the toolbar's whole icon lookup: the theme icons, else the `registerIcons()` registry, falling back to a bundled SVG (was "the core icon registry").
- RichTextView: the docs now say to use RichTextEditor with isReadOnly when people need a labelled, read-only field, because the view is document content and takes no label. The `xstyle` entry says it takes a stylex.create() value, and the component's JSDoc names the wide-table scroll container as the group named "Table" that it is.

#### Other Changes

- RichTextView renames an internal ref to end in `Ref`. Behavior is unchanged.

#### Contributors

Thanks to everyone who contributed to this release:

- @cixzhang
- @josephfarina

---

# 0.7.17

#### New Features

- In `RichTextEditor`, a Markdown block marker typed at the start of a list item now re-marks it and keeps its text: `- `, `1. `, or `[ ] ` switches the item's list between bullets, numbers, and tasks, and `# ` or `> ` takes a top-level item out of its list as a heading or a quote, the rest of the list continuing after it. Each change is one undo step, back to the marker as typed.

#### Fixes

- In RichTextEditor and RichTextView, a code block's language label too long for its header wraps instead of being cut off, and the code starts below the taller header, as in Markdown, so a block is as tall in edit mode as in read mode.
- Apps that install the rich text package no longer see "Warning: @astryxdesign/richtext has N integration issue(s)" on `astryx search`, `component`, `template`, `theme`, `discover` and `upgrade`. The editor's internal plugins now live in a folder the CLI does not read as components, so the integration check reports no issues. The public components and imports are unchanged.
- RichText text reads the way it is written, in either document, and the shared first-strong classifier reads three Arabic marks, the Rumi numerals, and the digits of Devanagari, Bengali, Tamil, Thai and other scripts by their bidi class, which changes `Markdown` output too: a line opening `०१ שלום` now reads left-to-right where it read right-to-left before. `Badge`, `Token` and `InputGroupText` read the same strong set to decide whether their own text holds any right-to-left character, so the three Arabic marks — the semicolon, the question mark and tatweel — now count there too, wherever they sit in the label. A paragraph, heading, quote or list item takes the direction of its own text at any depth, so a Hebrew paragraph in an English document flushes right with its caret following the arrow keys instead of walking backwards, and an English paragraph, list item or table cell in a Hebrew document does the mirror. Each line of a fenced code block reads its own way too, so a Hebrew comment reads right-to-left while `const x = 1;` keeps its semicolon at the end. Top-level lists, tables and code blocks keep ordering their contents in the document's direction; a nested list follows the item that holds it. The stored value now drops a `dir` that arrives on them with pasted HTML or an older document.
- A line break typed with Shift+Enter at the end of a paragraph, list item or quote no longer saves as a backslash that comes back as a literal `\` the next time the Markdown loads. Markdown has no line break at the end of a block, so the editor leaves it out of the Markdown; a line break inside a block still saves and loads as a line break.

#### Documentation

- RichText: the README says that server rendering outputs no document content, because `RichTextView` and `RichTextEditor` fill their blocks on the client, and points server HTML at core `Markdown`, which renders the same Markdown document on the server (affordances only RichText draws appear in their Markdown form), or at `@astryxdesign/richtext/markdown`.

#### Other Changes

- Internal: the toolbar's link popover, its URL form, the link address rule, and the toolbar's inline-format helpers move into modules RichText shares internally. Apps see no change.

#### Contributors

Thanks to everyone who contributed to this release:

- @cixzhang
- @emilyhorsman
- @ernestt
- @josephfarina
- @potatowagon

---

# 0.7.16

#### New Features

- `RichTextEditorToolbar`'s Link button, and Cmd/Ctrl+K in the editor, open a popover anchored to the button instead of a modal dialog. The popover holds one URL field, applied with Enter, and Apply, Remove (when the selection is in a link), and Cancel icon buttons with tooltips. It is not modal: Escape or Cancel closes it and returns focus and the selection to the editor, and a URL that cannot be linked shows an error under the field, which keeps focus. The URL rules (`sanitizeUrl`), `hasNewTabLinks`, and `promptForUrl` are unchanged; with `promptForUrl` the Link button opens no popover, as it opened no dialog. ([#8717](https://github.com/meta/astryx/pull/8717))
  The popover opens above the toolbar and flips below it only when there is no room above. Apply and Cancel use the shared `check` and `close` icons, so a theme that restyles those icons restyles them too; Remove's glyph is fixed artwork. `RICHTEXT_ICON_KEYS` is unchanged.

#### Fixes

- Pasting into a `RichTextEditor` table no longer drops the paste or empties cells. A pasted table fills the cells one by one from the caret's cell, or within the selected cells. A merged cell in it fills only the cell where it starts instead of emptying the cells it covered, and a table whose rows differ in length arrives whole. A table pasted together with other content, as a web page copies it, goes into the cell as text instead of being discarded. ([#8577](https://github.com/meta/astryx/pull/8577))
- A link typed without a scheme, whose host has a dot or is `localhost`, followed by a port, such as `example.com:8080`, `www.example.com:8080/docs` or `localhost:3000`, now gets the default `https://` like `example.com` does, instead of being read as an unknown scheme and turned into `about:blank` ([#11042](https://github.com/meta/astryx/pull/11042))

#### Contributors

Thanks to everyone who contributed to this release:

- @emilyhorsman
- @ernestt
- @kevin9327

---

# 0.7.15

#### Fixes

- useLinkify and RichTextEditorAutoLinkPlugin: email detection now takes linear time. A long word with no email in it, such as a pasted hash or base64 string, no longer freezes the page for seconds. Valid email addresses link as before, with three exceptions. In the rich-text editor, an address directly after a period no longer links, and a quoted local part ends at the next quote. In useLinkify, a fragment glued to the end of an earlier address no longer links on its own. (#11306)
- RichTextEditor: importing Markdown no longer freezes the page on a block that has a backtick and, below its first line, a line with a `|`, a dash and a long run of spaces. The check for a table delimiter row now takes linear time; which lines count as delimiter rows is unchanged. (#11338)

#### Contributors

Thanks to everyone who contributed to this release:

- @ChenyangLi4288
- @cixzhang

---

# 0.7.14

---

# 0.7.13

---

# 0.7.12

#### New Features

- In `RichTextEditor`, Tab and Shift+Tab in a code block indent and outdent every line the selection touches, by the indent the block already uses (a tab when one of its lines starts with a tab, otherwise the fewest leading spaces of any indented line, kept between 2 and 8, otherwise 2 spaces). The selection stays on the same characters and each press is one undo step. Tab used to put a tab character in place of the selection, and Shift+Tab did the same. Escape then Tab still moves focus out of the editor. (#8579)

#### Fixes

- Declare renderer-owned DOM boundaries so decorator overlays mount outside managed content without changing safe inline hosting. RichTextEditor also mirrors its `dir` prop onto the wrapper around the editable surface, so the editing surface and its content blocks, the placeholder, UI rendered through `plugins`, and relocated overlays follow `dir`; the editing surface previously kept the surrounding direction. (#7633)
- `RichTextEditorAutoLinkPlugin` no longer turns a URL inside a code block into a link. A URL typed or pasted into a code block, or one in an imported fence, now stays code. Before, the link nested inside the code block, and the exported Markdown fence lost it. (#10664)
- In `RichTextEditor`, pasting rich content into a code block inserts plain text: the plain text on the clipboard, or, when there is none, each pasted block as one line of its text. Headings, lists, tables, and formatting used to land inside the code block, where the Markdown export wrote them as plain lines of the fence, so the document read back differently from what the editor showed. (#8580)
- A link inside a disabled `RichTextEditor` no longer navigates, shows no pointer cursor, and is not a tab stop. Before, a disabled editor's links acted as live links: a click or Enter opened them, and Tab stopped on each one. (#10679)
- TextInput, TextArea, NumberInput, DateInput, DateRangeInput, DateTimeInput, TimeInput, Tokenizer, Typeahead, PowerSearch, ChatComposer and RichTextEditor: when the primary pointer is coarse (a phone or tablet), the focus look shows at once, with no fade, so a tapped field repaints once while the keyboard rises. With a fine primary pointer, such as a mouse, a click and the Tab key keep the fade. ChatComposer's focus depth also shows at once under reduced motion, as the other fields' focus look already does. (#10611)

#### Documentation

- `RichTextView`, `RichTextEditorToolbar` and `RichTextEditorAutoLinkPlugin` each ship a doc file, so `astryx component`, `astryx discover` and the docs list their props, defaults and usage. (#10407)
- A source comment in the editor theme now says that core `Markdown` gives each block the direction of its own text, while the editor keeps blocks in the surface's direction. (#10293)
- RichTextEditor documents how to switch between reading and editing in place without reflow: set the field's inset and border outside the reading width with `xstyle`, so every paragraph keeps its line count across the switch. A standalone editor keeps its form width. (#10429)

#### Contributors

Thanks to everyone who contributed to this release:

- @cixzhang
- @emilyhorsman
- @ernestt
- @freddymeta
- @vjeux

---

# 0.7.11

#### Fixes

- In `RichTextEditor`, Backspace at the very start of a code block turns it into a paragraph holding its lines, with the caret at its start. It used to merge the code into the block above, so a heading above took the code in, and the Markdown read back as a longer heading and a stray paragraph. A code block with nothing above it, which already became a paragraph, now keeps its lines when its Markdown is read back. (#8581)
- RichText: an image in Markdown, inline (`![alt](url)`) or by reference (`![alt][ref]`), comes back exactly as written after you edit the text around it; a shortcut reference image (`![alt]`) followed directly by a link is written in its collapsed form (`![alt][]`), so the link stays a link. Before, an edit in an image's paragraph could escape its brackets (`!\[\](…)`), so other Markdown readers saw text instead of an image. RichText has no image node: an image shows as its Markdown source, one token that Backspace deletes whole and autolinking leaves alone. A caret placed inside it moves to its edge, so typing adds text beside the image instead of replacing it. Copying it, or splitting or joining its paragraph, keeps the source. (#10356)

#### Contributors

Thanks to everyone who contributed to this release:

- @cixzhang
- @emilyhorsman
- @ernestt

---

# 0.7.10

---

# 0.7.9

#### Fixes

- RichTextExtensionNode is constructible with no arguments, as a registered node class must be. A Yjs collaboration binding builds one instance of every registered node class, with no arguments, to read its default properties, so creating a binding over an editor with this package's default nodes threw `TypeError: Cannot read properties of undefined (reading 'display')` before any document was loaded. Its `facts` now default to the same empty values the class already reads for damaged stored state, so a no-argument node reports an empty inline extension instead of throwing. A node built with facts is unchanged.

#### Contributors

Thanks to everyone who contributed to this release:

- @potatowagon

---

# 0.7.8

#### New Features

- In `RichTextEditor`, Cmd+A (Ctrl+A on other platforms) in a code block or a table cell now selects the code or the cell text first, and the whole document on the next press. Anywhere else it still selects the whole document at once.

#### Contributors

Thanks to everyone who contributed to this release:

- @emilyhorsman
- @ernestt

---

# 0.7.7

#### Fixes

- RichTextEditorToolbar: Insert link with nothing selected did not insert a link at the caret. In an empty paragraph nothing was inserted, and with the caret inside text the whole text around it was linked, while the dialog closed as if it had worked. Now, with the caret outside a link, Insert link inserts the entered URL as link text at the caret; with a non-empty selection it links the selected text, and with the caret inside a link it updates that link, as before.

#### Performance

- Typing in a `RichTextEditor` code block no longer re-tokenizes the whole block. In TypeScript, JavaScript, Python, and shell code, an edit inside one line re-tokenizes that line, plus at most the line above it, and replaces only the color ranges inside the text node it edited, so a keystroke in a 2,000-line block tokenizes as little code as one in a short block. Edits that open or close a string or comment across lines, and other languages, still re-tokenize the whole block. Colors are unchanged, except that a block whose text nodes are replaced by others with the same text is now recolored instead of left uncolored.

#### Contributors

Thanks to everyone who contributed to this release:

- @cixzhang
- @emilyhorsman
- @ernestt

---

# 0.7.6

#### Fixes

- RichTextEditor's `toolbar` now treats `''` as empty, as it already treated `null`, `undefined` and booleans, so `toolbar=""` no longer adds the toolbar's top border to the editing surface. RichTextEditorToolbar's `endContent` treats `''`, `false` and `true` as empty, so it no longer adds a trailing separator. `0` still counts as content and shows "0". (#9265)
- Published packages no longer include repository test and benchmark files, reducing install size without changing exports. (#9153)

#### Other Changes

- RichTextEditor: `statusVariant` names `'tooltip'` in its own type, so it keeps accepting `statusVariant="tooltip"` after FieldStatus drops its deprecated `tooltip` variant in the next minor release. No behavior change. (#9196)

#### Contributors

Thanks to everyone who contributed to this release:

- @cixzhang
- @ernestt
- @parinith-web
- @potatowagon

---

# 0.7.5

#### New Features

- Status colors are readable everywhere they appear, and Info is a status of its own. Each status (info, success, warning, error) now has a strong fill (`--color-<status>`) with content on it (`--color-on-<status>`, at least 4.5:1), a pale fill (`--color-<status>-muted`) with its content (`--color-on-<status>-muted`), and readable text for the page and cards (`--color-text-<status>`). Status icons (`--color-icon-<status>`) and borders (`--color-border-<status>`) default to the readable text color. The Info roles (`--color-info`, `--color-on-info`, `--color-info-muted`, …) are new and no longer borrow your accent color.

  `--color-success`, `--color-warning`, and `--color-error` and `bg-<status>` keep their meaning as the strong fills. In Tailwind, `bg-info`, `bg-info-muted`, `text-on-<status>`, `text-on-<status>-muted`, and `text-status-<status>` are new; `text-`, `decoration-`, `placeholder-`, and `caret-<status>` now use the readable text shade, and `border-`, `divide-`, `outline-`, and `ring-<status>` use the border shade, while `bg-`, `accent-`, `fill-`, `stroke-<status>`, shadows, and gradients keep the strong fill. For example, Core's light `text-warning` is now `#753F07` instead of `#E9AF08`. To keep the fill color on text, write `text-[var(--color-warning)]`.

  What changes on screen:

  - Core's dark Error content (`--color-on-error`) is now `#0A1317` instead of white, so text on dark-mode error fills reaches 4.5:1. Core's Info Badge uses `#0064E0` instead of the accent (`#2694FE` in dark mode).
  - Status icons (Icon `color="info|success|warning|error"`), Stepper status glyphs, and Chat tool-call status icons use the readable shades. Core's light success icon is now `#09441F` instead of `#0D8626`.
  - Input and FileInput status borders use the border shades. Core's light warning border is now `#753F07` instead of `#E9AF08`, and Butter's light success and warning input borders reach 3:1.
  - Banner draws its title, description, icon, and controls in the on-muted colors, and fills Info with `--color-info-muted`.
  - Status fills keep a visible edge in forced-colors mode.
  - Content on Chocolate and Matcha success and error fills, and on Stone success, warning, and error fills, now reaches 4.5:1.
  - Every first-party theme sets a blue Info. Chocolate and Matcha Info Badges move from the accent to that blue; Butter keeps its own Info Badge colors.
  - Neutral's `--color-success`, `--color-warning`, and `--color-error` are now the fills its Badges already showed, and its `--color-info` is `#0074E2` (`#6D9CFE` in dark mode). Its Badges, StatusDots, progress fills, and Stepper badges look the same; its accent ProgressBar, StatusDot, and Stepper now use Neutral's accent instead of blue.
  - Neutral no longer defines its undocumented local status tokens. Use the standard roles instead: `--astryx-theme-neutral-color-status-fill-success`, `-status-fill-warning`, and `-status-fill-error` → `--color-success`, `--color-warning`, `--color-error`; `-status-muted-accent` → `--color-info-muted`; `-on-tint-neutral` → `--color-neutral`; the `-on-tint-overlay-*` and `-destructive-overlay-*` tokens → `--color-overlay-hover` and `--color-overlay-pressed`. `--astryx-theme-neutral-color-status-fill-accent` keeps its value but is deprecated.

  Custom themes get the content and text roles they don't set: they are derived from the theme's status fills. To keep a component's previous color, set the matching role, for example `--color-icon-success` to your old `--color-success`.

- `RichTextEditor` and `RichTextView` take `codeLanguages`, the same list `Markdown` takes, so code looks the same while reading and editing.

#### Fixes

- Type declarations resolve in projects that use `moduleResolution: NodeNext`.
- In `RichTextEditor` and `RichTextView`, a code block with no language leaves room for its Copy button, so long lines wrap before it. The block is as tall as in `Markdown`, so switching between reading and editing no longer shifts the page.

#### Documentation

- Package links now point to the project's GitHub home, `meta/astryx`.

#### Contributors

Thanks to everyone who contributed to this release:

- @cixzhang
- @harjothkhara
- @rubyycheung

---

# 0.7.4

---

# 0.7.3

---

# 0.7.2

#### New Features

- Tables draw a line on every cell edge, not only between rows, on both `Markdown` and the RichText surfaces, and the grid closes at the table's rim. A reader following one row across never needed vertical lines, but someone editing a table has to aim at a cell and judge where a selection stops, and the empty 3×3 a toolbar insert produces was three horizontal rules with no sign it had three columns. The line is the same `--color-border` already used between rows, the rim merges with it into one rule rather than doubling at the edge, and both surfaces move together — the read and edit renderings match block for block, more closely than before.

#### Documentation

- The `RichTextEditor` docs now list `isOptional`, `isRequired`, `labelTooltip` and `namespace`, four props the editor already accepted, so `astryx component RichTextEditor` and the docsite props table show the Required/Optional indicator, `aria-required`, the label tooltip and the Lexical namespace.

#### Contributors

Thanks to everyone who contributed to this release:

- @cixzhang
- @potatowagon

---

# 0.7.1

#### New Features

- `@astryxdesign/richtext` is now a stable package, released together with `@astryxdesign/core` at the same version. Install it without the `@canary` tag: `npm install @astryxdesign/richtext`. It provides `RichTextEditor`, `RichTextView`, `RichTextEditorToolbar`, `RichTextEditorAutoLinkPlugin`, the headless Markdown serializers (also at `@astryxdesign/richtext/markdown`), and Markdown plugin support through `createRichTextExtension`. `RichTextView` and core `Markdown` render the same document the same way, and Markdown that is imported and exported without edits comes back byte for byte. `lexical` and the `@lexical/*` packages remain optional peer dependencies. (#7224)

#### Fixes

- `@astryxdesign/richtext` (and the Lab and Charts packages) now declare their stylesheet as a side effect, so a bundler that removes side-effect-free imports keeps `import '@astryxdesign/richtext/richtext.css'` instead of dropping it and leaving the editor unstyled. JavaScript modules stay tree-shakable. (#7586)
- `astryx.css`, `reset.css`, and every other package stylesheet (`richtext.css`, `lab.css`, `charts.css`) now open with `@layer reset, astryx-base, astryx-theme;`, the same line theme stylesheets carry. The Astryx layer order holds whichever Astryx stylesheet loads first: loading `reset.css` after `astryx.css` no longer lets the reset override component styles, and theme overrides keep winning. Setups that already declare the order on their own first line are unchanged. (#7585)

#### Documentation

- The `@astryxdesign/richtext` README shows the full stylesheet setup: Core's `reset.css` and `astryx.css`, your theme's CSS, and `richtext.css`. It says the package ships prebuilt CSS, so you never compile its source, and that `richtext.css` sits in `@layer astryx-base`, so theme overrides win once `reset.css` (or the layer-order line) loads first. (#7582)

#### Contributors

Thanks to everyone who contributed to this release:

- @cixzhang

---

# 0.1.9
