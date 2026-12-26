# @astryxdesign/richtext

Astryx rich text — a Lexical-based rich text editor and read-only viewer, styled
with Astryx design tokens.

```tsx
import {RichTextEditor, RichTextView} from '@astryxdesign/richtext';

<RichTextEditor label="Notes" onChange={setState} />;
<RichTextView value={serializedState} />;
```

The editor is deliberately minimal and extensible: pass `nodes` and `plugins` to
layer richer behaviour (toolbars, mentions, hover cards) on top without forking.
`RichTextEditorToolbar` is a composable formatting toolbar for the editor's
`toolbar` slot, `RichTextEditorSelectionToolbar` shows the same formatting
beside selected text from the `plugins` slot, and
`markdownToEditorStateJSON` / `editorStateJSONToMarkdown`
convert Markdown to and from serialized editor state headlessly (no mounted
editor required). The server-safe serializers are also available from
`@astryxdesign/richtext/markdown`.

`validateUrl` and `sanitizeUrl` check and clean a user-entered link URL with
the rules the toolbar applies, for your own link UI: only `http`, `https`, `mailto` and
`tel` URLs pass, and `sanitizeUrl` returns `about:blank` for any other.

`RichTextView` and core `Markdown` render the same document the same way, and
Markdown imported into the editor exports back byte for byte when nothing was
edited.

Tables are GFM tables. Content made elsewhere can hold merged cells
(`colSpan`, `rowSpan`), and the editor and the view keep them; pass
`plugins={{table: <RichTextEditorTablePlugin hasCellMerge={false} />}}` to
split them into single cells. Markdown has no merged cells, so the Markdown
export writes a merged cell's content in its top-left cell and leaves the
cells it covers empty; that Markdown reads back with the cells split.

Server rendering outputs no document content: `RichTextView` and
`RichTextEditor` fill their blocks on the client. For content that must be in
the server HTML, render it with core `Markdown`, which renders the same
Markdown document on the server (affordances only RichText draws appear in
their Markdown form), or convert it with `@astryxdesign/richtext/markdown`.

## Built on Lexical

RichText is built on [Lexical](https://lexical.dev) and does not hide it:
`nodes` and `transformers` take Lexical types, `plugins` takes Lexical React
plugins, and `onChange(editorState, editor)` and the editor ref's
`getEditorState()` report Lexical types, so you extend the editor with Lexical
directly. The value you store is serialized Lexical editor state;
`markdownToEditorStateJSON` and `editorStateJSONToMarkdown` convert it to and
from Markdown.

Some plugins are built in. To use your own in place of one, pass `plugins` as
an object and name the built-in by its key: `history` (undo history), `list`,
`link`, `markdownShortcuts`, `table` or `tabIndentation` in `RichTextEditor`,
and `table` in `RichTextView`. Only a React element is an entry: an absent,
`null`, `false` or other value keeps the built-in, and an empty fragment entry,
such as `plugins={{markdownShortcuts: <></>}}`, leaves it out. A
`markdownShortcuts` entry replaces the list-item shortcuts too, so bring your
own if you need them. `hasMarkdownShortcuts` is deprecated in favor of the
`markdownShortcuts` key. `RichTextEditorTablePlugin` is the built-in table plugin, so
pass it to change a table setting and keep RichText's table layout:

```tsx
<RichTextEditor
  label="Notes"
  plugins={{
    history: <HistoryPlugin delay={300} externalHistoryState={historyState} />,
    table: <RichTextEditorTablePlugin hasCellMerge={false} />,
    autoLink: <RichTextEditorAutoLinkPlugin />,
  }}
/>
```

Other entries render after the built-in plugins, in the object's key order.

When the plugin in the `history` slot changes to another component or key, the
toolbar's Undo and Redo turn off until the new history announces steps, which
Lexical's `HistoryPlugin` does when it records an edit. RichText cannot see a
history's saved steps, so a history that brings saved steps (such as
`HistoryPlugin` with an `externalHistoryState` that already has some), or whose
`externalHistoryState` you switch, announces them itself:
`editor.dispatchCommand(CAN_UNDO_COMMAND, state.undoStack.length > 0)`, and the
same for `CAN_REDO_COMMAND`. Run it from an Effect in a plugin you render inside
the editor, so it runs after RichText's reset in the same commit.

RichText supports one Lexical minor at a time, named by its `lexical` and
`@lexical/*` peer ranges. Those are **optional** peer dependencies, so your
package manager does not add them: install them at that minor alongside
richtext. See the RFC:
[meta/astryx#3899](https://github.com/meta/astryx/issues/3899).

### Collaborative editing

RichText is a form field, not a document host, so collaboration stays with
your app: wrap the editor in Lexical's `LexicalCollaboration`, pass Lexical's
`CollaborationPlugin` as a named plugin, and turn the built-in undo history off
with an empty `history` entry, because the collaboration plugin brings its own
shared undo. Your app owns the Yjs document and its provider (such as
`y-websocket`), and installs `yjs` itself.

```tsx
import {LexicalCollaboration} from '@lexical/react/LexicalCollaborationContext';
import {CollaborationPlugin} from '@lexical/react/LexicalCollaborationPlugin';
import {WebsocketProvider} from 'y-websocket';
import * as Y from 'yjs';

<LexicalCollaboration>
  <RichTextEditor
    label="Notes"
    plugins={{
      history: <></>,
      collaboration: (
        <CollaborationPlugin
          id="notes"
          providerFactory={(id, yjsDocMap) => {
            const doc = new Y.Doc();
            yjsDocMap.set(id, doc);
            return new WebsocketProvider('wss://example.com', id, doc);
          }}
          shouldBootstrap={false}
        />
      ),
    }}
  />
</LexicalCollaboration>;
```

Seed the shared document with content before people edit it, outside the
editor, such as on your server. RichText starts with its own empty paragraph,
so a client-side bootstrap writes nothing to a new shared document, and what
someone types into that paragraph stays on their screen. Pass
`shouldBootstrap={false}`.

## Install

```bash
npm install @astryxdesign/richtext @astryxdesign/core
```

Then install every `lexical` and `@lexical/*` package listed in richtext's
`peerDependencies`, at the range shown there (`npm view @astryxdesign/richtext
peerDependencies` prints them).

`@astryxdesign/richtext` is released together with `@astryxdesign/core` at the
same version; install matching versions. `lexical` and the `@lexical/*` packages
are optional peer dependencies, so a project that only uses the headless
Markdown serializers installs just those.

RichText ships prebuilt CSS and JS, like `@astryxdesign/core`: import its
stylesheet beside Core's and your theme's, with no StyleX or Babel setup. Never
compile richtext's source.

```tsx
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import '@astryxdesign/theme-neutral/theme.css'; // or your theme's CSS
import '@astryxdesign/richtext/richtext.css';
```

`richtext.css` emits into `@layer astryx-base`, the layer `astryx.css` opens,
so your theme's token overrides (`@layer astryx-theme`) win over it, as long
as Core's `reset.css` (or a `@layer reset, astryx-base, astryx-theme;` line,
if your app has its own reset) loads first.

## Editing code blocks

In a code block, Tab and Shift+Tab indent and outdent every line the selection
touches, by the indent the block already uses: a tab when one of its lines
starts with a tab, otherwise the fewest leading spaces of any indented line,
kept between 2 and 8, otherwise 2 spaces. Press Escape, then Tab, to move focus
out of the editor.

Backspace at the very start of a code block turns it into a paragraph of its
lines, instead of merging the code into the block above.

Pasting rich content into a code block inserts its plain text, one line per
block: headings, lists, tables, and formatting never land inside the code.

## Examples

Interactive examples live in Storybook under **RichText/RichTextEditor**
(`apps/storybook/stories/RichTextEditor.stories.tsx`).
