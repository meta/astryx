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
`toolbar` slot, and `markdownToEditorStateJSON` / `editorStateJSONToMarkdown`
convert Markdown to and from serialized editor state headlessly (no mounted
editor required). The server-safe serializers are also available from
`@astryxdesign/richtext/markdown`.

`validateUrl` and `sanitizeUrl` check and clean a user-entered link URL with
the rules the toolbar applies, for your own link UI: only `http`, `https`, `mailto` and
`tel` URLs pass, and `sanitizeUrl` returns `about:blank` for any other.

`RichTextView` and core `Markdown` render the same document the same way, and
Markdown imported into the editor exports back byte for byte when nothing was
edited.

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

RichText supports one Lexical minor at a time, named by its `lexical` and
`@lexical/*` peer ranges. Those are **optional** peer dependencies, so your
package manager does not add them: install them at that minor alongside
richtext. See the RFC:
[meta/astryx#3899](https://github.com/meta/astryx/issues/3899).

## Collaborative editing

`RichTextEditor` can be driven by a collaborative binding instead of by
`defaultValue`. The binding stays in your app, so richtext itself depends on no
CRDT library and an app that never collaborates pays nothing for this.

Set `isCollaborative` and pass the binding in. A binding that ships as a React
plugin goes through `plugins`:

```tsx
<RichTextEditor
  label="Notes"
  isCollaborative
  plugins={
    <CollaborationPlugin
      id={documentID}
      providerFactory={providerFactory}
      shouldBootstrap={false}
    />
  }
/>
```

A binding that ships as a Lexical extension goes through `extensions`, because
an extension is read while the editor is built and cannot be a React child of
one:

```tsx
<RichTextEditor
  label="Notes"
  isCollaborative
  extensions={[configExtension(YCollabExtension, {doc, schemaVersion: 1})]}
/>
```

`isCollaborative` turns off the editor's own undo history, because the binding
owns undo and two history stacks over one editor fight each other. `hasHistory`
controls that on its own if you need to.

Your app owns the transport, the provider's lifecycle and presence. At most one
client may seed a new document; prefer seeding it server-side.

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
