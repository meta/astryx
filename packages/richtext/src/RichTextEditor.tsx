// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file RichTextEditor.tsx
 * @input Uses React, useId, a declared DOM boundary, Lexical (lexical + @lexical/react, composed through
 *   LexicalExtensionComposer), Field, VisuallyHidden, useInputStatusIcon,
 *   mergeProps, design tokens
 * @output Exports an accessibly labelled RichTextEditor component with a flush
 *   top toolbar slot, configurable editable-surface minimum height, and distinct
 *   read-only and disabled states that follow prop changes, RichTextEditorProps,
 *   RichTextEditorPlugins, RichTextEditorStatus, RichTextEditorStatusType,
 *   RichTextEditorSize
 * @position @astryxdesign/richtext implementation; consumed by the package index.ts and
 *   re-exported from @astryxdesign/richtext. Tested by RichTextEditor.test.tsx.
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/richtext/src/RichTextEditor.doc.mjs (props table, features, implementation notes)
 * - /packages/richtext/src/RichTextEditor.test.tsx (tests for new/changed behavior)
 * - /packages/richtext/src/index.ts (exports if types change)
 * - /apps/storybook/stories/RichTextEditor.stories.tsx (storybook stories)
 *
 * NOTE: `lexical` and `@lexical/*` are OPTIONAL peer dependencies — install them to
 * use this component.
 */

import {
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from 'react';
import * as stylex from '@stylexjs/stylex';
import {
  colorVars,
  spacingVars,
  typographyVars,
  typeScaleVars,
} from '@astryxdesign/core/theme/tokens.stylex';
import {sharedEditorTheme} from './editorTheme';
import {
  Field,
  inputWrapperStyles,
  inputStatusBorderStyles,
  inputStatusHoverShadowStyles,
  inputStatusFocusWithinStyles,
  type FieldStatusVariant,
} from '@astryxdesign/core/Field';
import type {BaseProps} from '@astryxdesign/core';
import {useAnnounce, useInputStatusIcon} from '@astryxdesign/core/hooks';
import {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';
import {useTranslator} from '@astryxdesign/core/i18n';
import {
  characterCount,
  isRenderable,
  mergeProps,
  themeProps,
  type SizeValue,
} from '@astryxdesign/core/utils';
import {useSize} from '@astryxdesign/core/SizeContext';

import {LexicalExtensionComposer} from '@lexical/react/LexicalExtensionComposer';
import {useLexicalComposerContext} from '@lexical/react/LexicalComposerContext';
import {RichTextPlugin} from '@lexical/react/LexicalRichTextPlugin';
import {ContentEditable} from '@lexical/react/LexicalContentEditable';
import {LexicalErrorBoundary} from '@lexical/react/LexicalErrorBoundary';
import {HistoryPlugin} from '@lexical/react/LexicalHistoryPlugin';
import {ListPlugin} from '@lexical/react/LexicalListPlugin';
import {LinkPlugin} from '@lexical/react/LexicalLinkPlugin';
import {TabIndentationPlugin} from '@lexical/react/LexicalTabIndentationPlugin';
import {MarkdownShortcutPlugin} from '@lexical/react/LexicalMarkdownShortcutPlugin';
import {OnChangePlugin} from '@lexical/react/LexicalOnChangePlugin';
// Where Lexical's TablePlugin was imported, so the bundle keeps its order.
import {RichTextEditorTablePlugin} from './RichTextEditorTablePlugin';
import {HorizontalRuleExtension} from '@lexical/extension';
import {TableArrowDirectionExtension} from './tableArrowDirection';
import {TextSemanticsExtension} from './textSemantics';
import {refusedLinksExtension} from './markdownCharacterReferences';
import {TableColumnFloorPlugin} from './internal/TableColumnFloorPlugin';
import {
  isBuiltInPluginOff,
  LinkPluginOnContext,
  pickBuiltInPlugin,
  renderAddedPlugins,
} from './internal/namedPlugins';
import {TablePastePlugin} from './internal/TablePastePlugin';
import {CodeBackspacePlugin} from './internal/CodeBackspacePlugin';
import {CodeBlockHeaderPlugin} from './internal/CodeBlockHeaderPlugin';
import {CodePastePlugin} from './internal/CodePastePlugin';
import {CodeSyntaxPlugin} from './internal/CodeSyntaxPlugin';
import {BlockDirectionPlugin} from './internal/BlockDirectionPlugin';
import {CodeTabPlugin} from './internal/CodeTabPlugin';
import {MarkdownExtensionsPlugin} from './internal/MarkdownExtensionsPlugin';
import type {RichTextMarkdownExtension} from './markdownExtensions';
import type {CodeLanguage} from '@astryxdesign/core/CodeBlock';
import {TaskCheckboxPlugin} from './internal/TaskCheckboxPlugin';
import {ListItemShortcutsPlugin} from './internal/ListItemShortcutsPlugin';
import {DisabledLinkGuardPlugin} from './internal/DisabledLinkGuardPlugin';
import {SelectAllScopePlugin} from './internal/SelectAllScopePlugin';
import {ImageSourceCaretPlugin} from './internal/ImageSourceCaretPlugin';
import {type Transformer} from '@lexical/markdown';
import {$generateHtmlFromNodes} from '@lexical/html';
import {DEFAULT_NODES} from './editorNodes';
import {$exportMarkdownKeepingSource} from './markdownSource';
import {DEFAULT_TRANSFORMERS} from './markdownTable';
import {
  BLUR_COMMAND,
  CAN_REDO_COMMAND,
  CAN_UNDO_COMMAND,
  COMMAND_PRIORITY_LOW,
  defineExtension,
  KEY_DOWN_COMMAND,
  KEY_ESCAPE_COMMAND,
  KEY_TAB_COMMAND,
  mergeRegister,
  type AnyLexicalExtension,
  type EditorState,
  type Klass,
  type LexicalEditor,
  type LexicalNode,
  type EditorThemeClasses,
} from 'lexical';
import {rendererManagedRootProps} from './privateAttributes/layerPortalBoundary.stylex';

/**
 * Serialized state for an empty editor: a root containing a single empty
 * paragraph. Used by the imperative `clear()` handle.
 *
 * We deliberately reset the editor via `editor.setEditorState(...)` rather than
 * an `editor.update(() => { $getRoot()... })` callback, because `$getRoot` /
 * `$createParagraphNode` are *runtime value* imports from the top-level
 * `lexical` package. In the sandbox's Next build a top-level `lexical` value
 * import forces Babel to transpile lexical's raw `src/*.ts` (which uses
 * `declare` class fields) and fails the build. `parseEditorState` /
 * `setEditorState` are methods on the editor instance, so no top-level
 * `lexical` value import is needed. Setting a fresh state still notifies update
 * listeners, so `onChange` fires.
 */
const EMPTY_EDITOR_STATE_JSON = JSON.stringify({
  root: {
    children: [
      {
        children: [],
        direction: null,
        format: '',
        indent: 0,
        type: 'paragraph',
        version: 1,
      },
    ],
    direction: null,
    format: '',
    indent: 0,
    type: 'root',
    version: 1,
  },
});

const styles = stylex.create({
  wrapper: {
    // Forced colors drop the focus ring, so this repeats the focus border over
    // the border, which a `field-box` theme rule can remove, as Core's inputs do.
    // No `none` default: an app's own `outline: none` would share its class and
    // win over the forced-colors rule.
    outline: {
      default: null,
      '@media (forced-colors: active)': '1px solid var(--_field-focus-border)',
    },
    outlineOffset: -1,
    // Establish a new container boundary so Toolbar's Section does not escape
    // padding inherited from an ancestor Section outside the editor field.
    '--container-padding-inline-start': '0px',
    '--container-padding-inline-end': '0px',
    '--container-padding-block-start': '0px',
    '--container-padding-block-end': '0px',
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: spacingVars['--spacing-0'],
    paddingBlock: spacingVars['--spacing-0'],
    paddingInline: spacingVars['--spacing-0'],
    minHeight: 'auto',
  },
  editorBody: {
    position: 'relative',
    boxSizing: 'border-box',
    width: '100%',
    paddingBlock: spacingVars['--spacing-1'],
    paddingInline: spacingVars['--spacing-2'],
  },
  editorBodyWithToolbar: {
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: colorVars['--color-border'],
  },
  editorBodyWithStatus: {
    // Reserve the same trailing space as TextArea: the normal text inset plus
    // room for the 20px status icon and its gap.
    paddingInlineEnd: `calc(${spacingVars['--spacing-2']} + ${spacingVars['--spacing-6']})`,
  },
  contentEditable: {
    display: 'block',
    width: '100%',
    borderWidth: 0,
    borderStyle: 'none',
    padding: 0,
    outline: 'none',
    color: colorVars['--color-text-primary'],
  },
  placeholder: {
    position: 'absolute',
    top: spacingVars['--spacing-0'],
    insetInlineStart: 0,
    pointerEvents: 'none',
    userSelect: 'none',
    color: colorVars['--color-text-secondary'],
  },
  editorRoot: {
    // The document's own direction, read where the surface sits. A block
    // whose text decides nothing reads this rather than inheriting, so a
    // list or table that reads the other way cannot change it.
    '--_richtext-document-direction': {default: 'ltr', ':dir(rtl)': 'rtl'},
    position: 'relative',
    width: '100%',
    // ContentEditable and Lexical's sibling placeholder inherit one shared
    // text style. This keeps their leading and coarse-pointer sizing identical
    // to TextInput/TextArea without duplicating placeholder typography. The
    // 16px floor is iOS-only: iOS Safari zooms the page when a focused
    // control sits under 16px, and only iOS WebKit implements
    // -webkit-touch-callout to key the coarse-pointer floor to it.
    fontFamily: typographyVars['--font-family-body'],
    fontSize: {
      default: typeScaleVars['--text-body-size'],
      '@media (pointer: coarse)': {
        '@supports (-webkit-touch-callout: none)': `max(1rem, ${typeScaleVars['--text-body-size']})`,
      },
    },
    lineHeight: typeScaleVars['--text-body-leading'],
  },
  statusIcon: {
    position: 'absolute',
    top: spacingVars['--spacing-2'],
    insetInlineEnd: spacingVars['--spacing-2'],
    zIndex: 1,
    display: 'flex',
    alignItems: 'center',
  },
  disabled: {
    // `default`, not `not-allowed`. A disabled control already has its own
    // visual treatment. The library cannot paint `not-allowed` on the part
    // sealed behind `pointer-events: none`, so it cannot promise it.
    cursor: {
      default: 'default',
      ':is(:disabled,[aria-disabled="true"])': 'default',
    },
  },
  // The shared disabled style drops the field's focus ring, but a disabled
  // editor stays a tab stop. Restore the ring while its editing surface,
  // nested below the toolbar and body, has keyboard focus. A focused toolbar
  // button keeps only its own outline.
  disabledFocusRing: {
    borderColor: {
      default: colorVars['--color-border-control'],
      ':has([contenteditable][aria-disabled="true"]:focus-visible)': {
        default: colorVars['--color-accent'],
        // Forced colors repaint author borders in one system color and drop
        // the inset shadow. Highlight keeps the focused editor visible.
        '@media (forced-colors: active)': 'Highlight',
      },
    },
    boxShadow: {
      default: 'none',
      ':has([contenteditable][aria-disabled="true"]:focus-visible)': `inset 0px 0px 0px 2px ${colorVars['--color-accent-muted']}`,
    },
    '--_field-focus-border': {
      default: 'initial',
      ':has([contenteditable][aria-disabled="true"]:focus-visible)': {
        default: colorVars['--color-accent'],
        '@media (forced-colors: active)': 'Highlight',
      },
    },
    '--_field-focus-ring': {
      default: 'initial',
      ':has([contenteditable][aria-disabled="true"]:focus-visible)': `inset 0px 0px 0px 2px ${colorVars['--color-accent-muted']}`,
    },
  },
  counter: {
    display: 'flex',
    justifyContent: 'flex-end',
    marginTop: spacingVars['--spacing-1'],
    fontFamily: typographyVars['--font-family-body'],
    fontSize: typeScaleVars['--text-supporting-size'],
    color: colorVars['--color-text-secondary'],
  },
  counterError: {
    color: colorVars['--color-text-error'],
  },
});

const dynamicStyles = stylex.create({
  contentEditableMinHeight: (minHeight: SizeValue) => ({minHeight}),
});

const editorBodySizeStyles = stylex.create({
  // Only `lg` adds block padding; `sm` and `md` take the base body spacing.
  // An empty entry each would read as deliberate size-specific styling.
  lg: {
    paddingBlock: spacingVars['--spacing-2'],
  },
});

/**
 * Fraction of `maxLength` at which the character counter begins announcing
 * remaining/over-limit characters to screen readers. Matches TextArea.
 */
const COUNTER_WARNING_THRESHOLD = 0.8;

export type RichTextEditorStatusType = 'warning' | 'error' | 'success';

export type RichTextEditorSize = 'sm' | 'md' | 'lg';

export interface RichTextEditorStatus {
  /** The type of status to display. */
  type: RichTextEditorStatusType;
  /** Optional message to display below the editor. */
  message?: string;
}

/**
 * Imperative handle exposed via `ref`. Lets callers focus, clear, and read the
 * editor without wiring a custom plugin. Available after mount.
 */
export interface RichTextEditorRef {
  /**
   * Move focus into the editor's editable surface. No-op when the editor is
   * read-only or disabled.
   */
  focus: () => void;
  /**
   * Remove all content, resetting the editor to a single empty paragraph.
   * No-op when the editor is read-only or disabled.
   */
  clear: () => void;
  /** Read the current `EditorState`. Serialize with `.toJSON()` to persist. */
  getEditorState: () => EditorState;
  /**
   * Serialize the current content to a Markdown string, using the same
   * `transformers` the editor is configured with (so custom transformers
   * layered in via the `transformers` prop are honored). Content imported
   * with `markdownToEditorStateJSON` comes back as written: blocks nobody
   * changed byte for byte, and only edited or added blocks in canonical
   * Markdown.
   */
  getMarkdown: () => string;
  /**
   * Serialize the current content to an HTML string via
   * `$generateHtmlFromNodes`. Requires a DOM (available in the browser and in
   * jsdom-based tests). Useful for copy/paste, email, or non-Lexical consumers.
   */
  getHTML: () => string;
  /**
   * Access the underlying `LexicalEditor` instance for advanced use cases
   * (custom commands, listeners, node transforms). An update you run through
   * it that changes the content or a format while focus is elsewhere moves
   * focus into the editor, as it does in Lexical. To keep focus where it is,
   * pass `{tag: SKIP_DOM_SELECTION_TAG}` from `lexical`;
   * `SKIP_SELECTION_FOCUS_TAG` alone is not enough.
   */
  getEditor: () => LexicalEditor;
}

/**
 * Named plugins for `RichTextEditor`. An entry whose key names a built-in
 * plugin takes that plugin's place: `history` (undo history), `list`, `link`,
 * `markdownShortcuts` (the Markdown shortcut plugins, including the list-item
 * shortcuts, so a replacement brings its own), `table` (see
 * `RichTextEditorTablePlugin`) and `tabIndentation`. Only a React element is
 * an entry: absent, `null`, `false` and other values keep the built-in plugin,
 * and an empty fragment (`<></>`) entry leaves it out. Every other entry is an
 * extra plugin, rendered after the built-in plugins in the object's key
 * order.
 */
export type RichTextEditorPlugins = Readonly<Record<string, ReactNode>> & {
  readonly history?: ReactNode;
  readonly list?: ReactNode;
  readonly link?: ReactNode;
  readonly markdownShortcuts?: ReactNode;
  readonly table?: ReactNode;
  readonly tabIndentation?: ReactNode;
};

export interface RichTextEditorProps extends Omit<
  BaseProps,
  'onChange' | 'defaultValue'
> {
  /**
   * Imperative handle for callers that manage the editor from outside. In
   * React 19 `ref` is an ordinary prop, so it is declared here rather than
   * supplied by a `forwardRef` wrapper.
   */
  ref?: Ref<RichTextEditorRef>;
  /** Label text for the editor (always rendered for accessibility). */
  label: string;
  /**
   * Whether to visually hide the label (still accessible to screen readers).
   * @default false
   */
  isLabelHidden?: boolean;
  /** Description text displayed between the label and editor. */
  description?: string;
  /**
   * Whether the field is optional. Mutually exclusive with isRequired.
   * @default false
   */
  isOptional?: boolean;
  /**
   * Whether the field is required. Mutually exclusive with isOptional.
   * @default false
   */
  isRequired?: boolean;
  /**
   * Initial serialized editor state (a JSON string produced by
   * `JSON.stringify(editorState.toJSON())`), used to seed the editor on mount.
   * The editor is uncontrolled: this is read once.
   */
  defaultValue?: string;
  /**
   * Callback fired when the editor content changes. Receives the current
   * `EditorState` and the `LexicalEditor` instance. Serialize with
   * `editorState.toJSON()` for persistence.
   */
  onChange?: (editorState: EditorState, editor: LexicalEditor) => void;
  /** Placeholder text shown when the editor is empty. */
  placeholder?: string;
  /**
   * Whether the editor is read-only (non-editable). The content stays at full
   * opacity, in the tab order, and announced as read-only, so people can still
   * reach, read, and copy it. Takes effect when changed after mount.
   * @default false
   */
  isReadOnly?: boolean;
  /**
   * Whether the editor is disabled: non-editable, dimmed, and announced as
   * disabled. It stays in the tab order, so people can find it and hear why
   * it takes no input. Its links do not navigate and are not tab stops.
   * Wins when `isReadOnly` is also set.
   * Takes effect when changed after mount.
   * @default false
   */
  isDisabled?: boolean;
  /**
   * Status indicator. When set, displays a colored border. If message is
   * provided, displays a message box below the editor.
   */
  status?: RichTextEditorStatus;
  /**
   * How the status message is placed relative to the editor.
   * - 'attached': message overlaps directly below the editor and the status
   *   icon remains inside the editing surface
   * - 'detached': message floats below with its own leading status icon
   * - 'tooltip': no message box; the in-editor status icon becomes a focusable
   *   info-tip button that reveals the message
   * @default 'attached'
   */
  statusVariant?: FieldStatusVariant | 'tooltip';
  /**
   * Width of the field. Numbers are treated as pixels, strings are used as-is
   * (e.g. `'100%'`).
   */
  width?: SizeValue;
  /**
   * Minimum height of the editable content surface. Numbers are treated as
   * pixels, strings are used as CSS lengths.
   * @default '4.5rem'
   */
  minHeight?: SizeValue;
  /** Tooltip text to display in an info icon at the end of the label. */
  labelTooltip?: string;
  /**
   * The size of the editor, affecting internal padding.
   * @default 'md'
   */
  size?: RichTextEditorSize;
  /**
   * Additional Lexical nodes to register beyond the default OSS set
   * (Heading, Quote, List, Link, Code). Use this extension point to plug in
   * custom nodes (e.g. mentions, images) without forking the editor.
   */
  nodes?: ReadonlyArray<Klass<LexicalNode>>;
  /**
   * Toolbar content rendered edge-to-edge at the top of the field, before the
   * padded editing surface. Pass `<RichTextEditorToolbar />` here so the
   * toolbar stays inside the Lexical composer while retaining correct visual
   * and keyboard order.
   */
  toolbar?: ReactNode;
  /**
   * Additional Lexical plugins to render inside the composer. Use this to
   * compose extra behaviour (mentions, autolink, etc.) on top of the base
   * editor. Plugins receive the editor via `useLexicalComposerContext()`.
   * Pass an object of named plugins instead to replace a built-in plugin by
   * its key (see `RichTextEditorPlugins`).
   */
  plugins?: ReactNode | RichTextEditorPlugins;
  /**
   * Whether to enable Markdown shortcut typing (e.g. `# ` for a heading,
   * `- ` for a list). Uses the `transformers` prop (by default the Astryx
   * set; see `transformers`). At the start of a list
   * item, `- `, `1. `, or `[ ] ` switches its list between bullets, numbers,
   * and tasks, and `# ` or `> ` takes a top-level item out of its list as a
   * heading or a quote.
   * @default true
   * @deprecated Shortcuts are on by default. To replace them, pass a
   * `markdownShortcuts` entry in named `plugins`; to turn them off, pass an
   * empty fragment entry: `plugins={{markdownShortcuts: <></>}}`.
   * Still works as released; a `markdownShortcuts` entry wins when both are
   * set.
   */
  hasMarkdownShortcuts?: boolean;
  /**
   * Markdown transformers — the single source of truth for markdown behaviour.
   * Defaults to the Astryx set: thematic breaks, task list items, `~~~`
   * fences, the standard `@lexical/markdown` `TRANSFORMERS` changed to keep
   * the source form, hard line breaks, and GFM tables. A custom array replaces
   * the whole default: passing `TRANSFORMERS` drops tables, task lists and
   * thematic breaks.
   *
   * The array drives shortcut typing and `getMarkdown()`. Pass the same array
   * to `markdownToEditorStateJSON` and `editorStateJSONToMarkdown` so a
   * document converts the same way everywhere. Pass a custom array to support
   * additional node types (e.g. custom transformers layered in via the `nodes`
   * extension point). Shortcut typing uses it while the built-in Markdown
   * shortcuts are on.
   */
  transformers?: ReadonlyArray<Transformer>;
  /**
   * Markdown plugins whose nodes this surface draws, each adopted with
   * `createRichTextExtension`. A plugin node renders exactly as
   * core `Markdown` renders it, and one whose plugin is not given here shows
   * its source. Pass the extensions the content was converted with. Create
   * them in a client module: they hold the plugins' functions, so they are not
   * serializable props.
   */
  markdownExtensions?: ReadonlyArray<RichTextMarkdownExtension>;
  /**
   * CodeBlock language values a fence may name, each imported on its own,
   * such as `graphql` from `@astryxdesign/core/CodeBlock/languages/graphql`,
   * or made with `createCodeLanguage`. Pass the same list as `Markdown`'s
   * `codeLanguages`, so reading and editing paint and label the same
   * languages.
   */
  codeLanguages?: ReadonlyArray<CodeLanguage>;
  /** Whether to automatically focus the editor on mount. @default false */
  hasAutoFocus?: boolean;
  /**
   * Screen-reader hint describing how to move focus out of the editor, since
   * Tab is bound to indentation (press Escape, then Tab). Rendered visually
   * hidden and referenced from the editor's `aria-describedby`. Override it
   * to change the text, or pass an empty string to omit the hint entirely
   * (e.g. when the host app provides its own instructions).
   * @default 'Press Escape then Tab to move focus out of the editor.', translated for the active locale
   */
  tabEscapeHint?: string;
  /**
   * Maximum number of characters. When set, a character counter
   * (current/max) is displayed below the editor. Like TextArea, this does
   * NOT enforce the limit natively — the counter shows error styling when the
   * plain-text length exceeds the limit. The count is in user-perceived
   * characters, so an emoji counts once.
   */
  maxLength?: number;
  /**
   * The Lexical composer namespace, used for editor identity.
   * @default 'astryx-editor'
   */
  namespace?: string;
}

// Named entries with these keys replace a built-in plugin instead of adding a
// plugin. Each key also appears in RichTextEditorPlugins.
const BUILT_IN_PLUGIN_KEYS: ReadonlySet<string> = new Set([
  'history',
  'list',
  'link',
  'markdownShortcuts',
  'table',
  'tabIndentation',
]);

/**
 * A WYSIWYG rich-text editor built on Lexical, styled with Astryx design
 * tokens. Ships from `@astryxdesign/richtext`. `lexical` and `@lexical/*` are
 * optional peer dependencies — install them to use this component.
 *
 * The editor is intentionally minimal and extensible: pass `toolbar`, `nodes`,
 * and `plugins` to layer richer behaviour (formatting, mentions, hover cards)
 * on top without forking.
 *
 * The forwarded `RichTextEditorRef` exposes imperative `focus()` and `clear()`
 * methods for callers that manage the editor from outside.
 *
 * @example
 * ```
 * import {RichTextEditor, type RichTextEditorRef} from '@astryxdesign/richtext';
 * const ref = useRef<RichTextEditorRef>(null);
 * <RichTextEditor
 *   ref={ref}
 *   label="Notes"
 *   placeholder="Write something..."
 *   onChange={state => save(JSON.stringify(state.toJSON()))}
 * />
 * ```
 */
export const RichTextEditor = function RichTextEditor({
  label,
  isLabelHidden = false,
  description,
  isOptional = false,
  isRequired = false,
  defaultValue,
  onChange,
  placeholder,
  isReadOnly = false,
  isDisabled = false,
  status,
  statusVariant = 'attached',
  width,
  minHeight = '4.5rem',
  labelTooltip,
  size: sizeProp,
  nodes,
  toolbar,
  plugins,
  hasMarkdownShortcuts = true,
  transformers = DEFAULT_TRANSFORMERS,
  markdownExtensions,
  codeLanguages,
  hasAutoFocus = false,
  tabEscapeHint: tabEscapeHintFromProps,
  maxLength,
  namespace = 'astryx-editor',
  xstyle,
  className,
  style,
  ref,
  ...rest
}: RichTextEditorProps) {
  const size = useSize(sizeProp, 'md');
  const t = useTranslator();
  const historyEntry = pickBuiltInPlugin(plugins, 'history', null);
  const tabEscapeHint =
    tabEscapeHintFromProps ?? t('@astryx.richTextEditor.tabEscapeHint');
  const inputID = useId();
  const labelID = useId();
  const descriptionID = useId();
  const statusMessageID = useId();
  const ownThemeProps = themeProps('rich-text-editor', {
    size,
    status: status?.type ?? null,
  });
  const placeholderID = useId();
  const counterID = useId();
  const tabEscapeHintID = useId();

  // Plain-text character count, tracked from inside the composer via
  // CharCountPlugin. Only used when maxLength is set.
  const [charCount, setCharCount] = useState(0);
  const announce = useAnnounce();
  // The counter zone the last edit landed in. Unset at mount, so the first
  // edit announces the near or over zone it lands in.
  const counterZoneRef = useRef<'under' | 'near' | 'over' | null>(null);
  // An edit announces the count only when it lands in a different zone than
  // the previous edit, as TextArea does. Over the limit is assertive; near
  // the limit is polite; back under announces nothing.
  const handleCountChange = useCallback(
    (count: number, isEdit: boolean) => {
      setCharCount(count);
      if (!isEdit || maxLength == null) {
        return;
      }
      const zone: 'under' | 'near' | 'over' =
        count > maxLength
          ? 'over'
          : count >= maxLength * COUNTER_WARNING_THRESHOLD
            ? 'near'
            : 'under';
      if (zone === counterZoneRef.current) {
        return;
      }
      counterZoneRef.current = zone;
      if (zone === 'over') {
        announce(
          t('@astryx.textArea.charactersOverLimit', {
            count: count - maxLength,
          }),
          'assertive',
        );
      } else if (zone === 'near') {
        announce(
          t('@astryx.textArea.charactersRemaining', {
            count: maxLength - count,
          }),
        );
      }
    },
    [announce, maxLength, t],
  );

  // Theme is stable per render; build once.
  const themeRef = useRef<EditorThemeClasses | null>(null);
  if (themeRef.current === null) {
    themeRef.current = sharedEditorTheme();
  }

  const editable = !isReadOnly && !isDisabled;

  // Stabilize the transformers array so MarkdownShortcutPlugin doesn't
  // re-register on every render. `[...transformers]` would allocate a new
  // array each time; memoize on the prop identity instead. (React Compiler
  // isn't running the transform in this repo, so this isn't auto-memoized.)
  const markdownTransformers = useMemo(() => [...transformers], [transformers]);

  // The extension replaces LexicalComposer's `initialConfig`: it carries the
  // same editor configuration (namespace, theme, nodes, editability, initial
  // state) in the shape LexicalBuilder consumes.
  //
  // LexicalExtensionComposer re-creates the editor whenever the extension's
  // identity changes, whereas LexicalComposer read `initialConfig` exactly once
  // on mount. Build it on first render and keep it, so the editor's lifetime —
  // and the content it holds — is unaffected by later renders (a consumer
  // passing an inline `nodes={[...]}` array would otherwise blow away the
  // editor's content on every render).
  const extensionRef = useRef<AnyLexicalExtension | null>(null);
  if (extensionRef.current === null) {
    const editorNodes = nodes
      ? [...DEFAULT_NODES, ...nodes]
      : [...DEFAULT_NODES];
    extensionRef.current = defineExtension({
      name: '@astryxdesign/richtext/RichTextEditor',
      namespace,
      theme: themeRef.current,
      editable,
      nodes: editorNodes,
      // Horizontal rules select on click and show their selection. Struck
      // text is a deletion. A link that core Markdown refuses renders as its
      // text. Arrow keys in a right-to-left table move to the cell on their
      // side.
      dependencies: [
        HorizontalRuleExtension,
        TextSemanticsExtension,
        refusedLinksExtension(editorNodes),
        TableArrowDirectionExtension,
      ],
      // `undefined` (not `null`) leaves Lexical's default initializer in place,
      // which seeds the empty document with one paragraph — what
      // LexicalComposer did when no `editorState` was given. `null` would mean
      // "start from a genuinely empty root".
      $initialEditorState: defaultValue ?? undefined,
      onError(error: Error) {
        // Surface errors to the host app rather than swallowing them.
        throw error;
      },
    });
  }

  const hasTabEscapeHint = editable && tabEscapeHint !== '';
  const hasToolbar = isRenderable(toolbar);

  const {statusIcon, describedBy: statusTooltipDescribedBy} =
    useInputStatusIcon({
      status,
      statusVariant,
    });

  const ariaDescribedBy =
    [
      description ? descriptionID : null,
      statusVariant !== 'tooltip' && status?.message ? statusMessageID : null,
      // Tooltip status renders no FieldStatus message box. Reference the
      // tooltip layer so assistive technology still receives the message.
      statusTooltipDescribedBy,
      placeholder ? placeholderID : null,
      maxLength != null ? counterID : null,
      hasTabEscapeHint ? tabEscapeHintID : null,
    ]
      .filter(Boolean)
      .join(' ') || undefined;

  return (
    <Field
      label={label}
      isLabelHidden={isLabelHidden}
      description={description}
      inputID={inputID}
      labelID={labelID}
      descriptionID={description ? descriptionID : undefined}
      isOptional={isOptional}
      isRequired={isRequired}
      isDisabled={isDisabled}
      status={
        status
          ? {
              type: status.type,
              message: status.message,
              messageID: status.message ? statusMessageID : undefined,
            }
          : undefined
      }
      statusVariant={statusVariant}
      labelTooltip={labelTooltip}
      width={width}>
      <div
        {...mergeProps(
          {
            ...ownThemeProps,
            // Repeats Core's internal `withFieldBox`, which this package cannot import.
            className: `${ownThemeProps.className} ${themeProps('field-box').className}`,
          },
          stylex.props(
            inputWrapperStyles.base,
            inputWrapperStyles.textField,
            styles.wrapper,
            // Only disabled is dimmed, matching TextArea: a read-only editor
            // keeps full-opacity text and stays keyboard-reachable.
            isDisabled && inputWrapperStyles.disabled,
            isDisabled && styles.disabled,
            isDisabled && styles.disabledFocusRing,
            status && inputStatusBorderStyles[status.type],
            status &&
              !isDisabled &&
              !isReadOnly &&
              inputStatusHoverShadowStyles[status.type],
            status && inputStatusFocusWithinStyles[status.type],
            xstyle,
          ),
          className,
          style,
        )}>
        <LexicalExtensionComposer
          extension={extensionRef.current}
          contentEditable={null}>
          {hasToolbar ? toolbar : null}
          <div
            {...stylex.props(
              styles.editorBody,
              hasToolbar && styles.editorBodyWithToolbar,
              !!statusIcon && styles.editorBodyWithStatus,
              size === 'lg' && editorBodySizeStyles.lg,
            )}>
            <div {...stylex.props(styles.editorRoot)} dir={rest.dir}>
              <RichTextPlugin
                contentEditable={
                  <EditorContentEditable
                    id={inputID}
                    ariaLabel={isLabelHidden ? label : undefined}
                    ariaLabelledBy={isLabelHidden ? undefined : labelID}
                    ariaDescribedBy={ariaDescribedBy}
                    ariaRequired={isRequired && !isOptional}
                    ariaInvalid={status?.type === 'error'}
                    isReadOnly={isReadOnly}
                    isDisabled={isDisabled}
                    placeholderText={placeholder}
                    placeholderID={placeholderID}
                    minHeight={minHeight}
                    rest={rest}
                  />
                }
                placeholder={null}
                ErrorBoundary={LexicalErrorBoundary}
              />
              {/* Before the plugins, so its Effect runs ahead of their mount
                  Effects in the same commit. */}
              <EditorRefBridge
                editorRef={ref}
                editable={editable}
                historyType={historyEntry?.type ?? null}
                historyKey={historyEntry?.key ?? null}
                transformers={markdownTransformers}
              />
              {/* The built-in's own key keeps an entry from taking over its
                  instance and its undo steps. */}
              {historyEntry ?? <HistoryPlugin key="built-in-history" />}
              {pickBuiltInPlugin(plugins, 'list', <ListPlugin />)}
              <TaskCheckboxPlugin isReadOnly={isReadOnly || isDisabled} />
              {pickBuiltInPlugin(plugins, 'link', <LinkPlugin />)}
              <DisabledLinkGuardPlugin isDisabled={isDisabled} />
              {pickBuiltInPlugin(
                plugins,
                'table',
                <RichTextEditorTablePlugin />,
              )}
              <TableColumnFloorPlugin />
              <TablePastePlugin />
              <CodeBlockHeaderPlugin codeLanguages={codeLanguages} />
              <CodeSyntaxPlugin codeLanguages={codeLanguages} />
              <BlockDirectionPlugin />
              {/* Backspace at the very start of a code block makes it a
                  paragraph, instead of merging it into the block above. */}
              <CodeBackspacePlugin />
              <CodePastePlugin />
              {markdownExtensions != null && markdownExtensions.length > 0 ? (
                <MarkdownExtensionsPlugin
                  extensions={markdownExtensions}
                  transformers={markdownTransformers}
                />
              ) : null}
              {/* In a code block, Tab indents the lines the selection
                  touches instead of inserting a tab character. */}
              <CodeTabPlugin />
              {pickBuiltInPlugin(
                plugins,
                'tabIndentation',
                <TabIndentationPlugin />,
              )}
              <TabFocusEscapePlugin />
              <SelectAllScopePlugin />
              <ImageSourceCaretPlugin />
              {pickBuiltInPlugin(
                plugins,
                'markdownShortcuts',
                hasMarkdownShortcuts ? (
                  <>
                    <MarkdownShortcutPlugin
                      transformers={markdownTransformers}
                    />
                    <ListItemShortcutsPlugin
                      transformers={markdownTransformers}
                    />
                  </>
                ) : null,
              )}
              {hasAutoFocus && <AutoFocusOnMount />}
              {onChange && (
                <OnChangePlugin
                  onChange={onChange}
                  ignoreHistoryMergeTagChange
                  ignoreSelectionChange
                />
              )}
              {maxLength != null && (
                <CharCountPlugin onCountChange={handleCountChange} />
              )}
              <LinkPluginOnContext value={!isBuiltInPluginOff(plugins, 'link')}>
                {renderAddedPlugins(plugins, BUILT_IN_PLUGIN_KEYS)}
              </LinkPluginOnContext>
            </div>
            {statusIcon && (
              <div {...stylex.props(styles.statusIcon)}>{statusIcon}</div>
            )}
          </div>
        </LexicalExtensionComposer>
        {hasTabEscapeHint && (
          <VisuallyHidden id={tabEscapeHintID}>{tabEscapeHint}</VisuallyHidden>
        )}
      </div>
      {/* eslint-disable-next-line @astryx/no-nullish-jsx-guard -- `maxLength` is a number; 0 still shows its counter */}
      {maxLength != null && (
        <div
          id={counterID}
          {...stylex.props(
            styles.counter,
            charCount > maxLength && styles.counterError,
          )}>
          {charCount}/{maxLength}
        </div>
      )}
    </Field>
  );
};

// Keeps the editor inside `@astryx/require-baseprops-passthrough`, which only
// checks components that assign a top-level `displayName`. Without it, a
// dropped `className`, `style` or `xstyle` on the root stops warning.
RichTextEditor.displayName = 'RichTextEditor';

/**
 * Keys that must not cancel an armed Tab escape: Escape (arming again),
 * Tab (the escape itself) and bare modifier presses — the Shift keydown that
 * precedes Shift+Tab must not disarm, or Escape → Shift+Tab could never
 * escape backwards.
 */
const ESCAPE_REARM_EXEMPT_KEYS = new Set([
  'Escape',
  'Tab',
  'Shift',
  'Control',
  'Alt',
  'Meta',
]);

/**
 * WCAG 2.1.2 (No Keyboard Trap) escape for TabIndentationPlugin.
 *
 * TabIndentationPlugin rebinds Tab to indent/outdent, which would otherwise
 * trap keyboard focus inside the editor. This plugin restores an exit: after
 * Escape is pressed, the next Tab (or Shift+Tab) performs native focus
 * movement instead of indenting; pressing any other non-modifier key — or
 * leaving the editor — re-arms indentation.
 *
 * Mechanics: TabIndentationPlugin handles KEY_TAB_COMMAND at
 * COMMAND_PRIORITY_EDITOR (0), the lowest priority, and Lexical runs command
 * listeners from the highest priority down, stopping at the first one that
 * returns true. Registering at COMMAND_PRIORITY_LOW (1) therefore runs first;
 * when the escape is armed we return true WITHOUT calling
 * `event.preventDefault()`, so the indentation handlers (TabIndentationPlugin,
 * and CodeTabPlugin at the front of the same priority) never see the event
 * and the browser performs its default Tab focus navigation.
 */
function TabFocusEscapePlugin(): null {
  const [editor] = useLexicalComposerContext();
  useEffect(() => {
    let escapeArmed = false;
    return mergeRegister(
      editor.registerCommand<KeyboardEvent>(
        KEY_ESCAPE_COMMAND,
        () => {
          escapeArmed = true;
          // Consumed: this supersedes @lexical/rich-text's default Escape
          // handler (COMMAND_PRIORITY_EDITOR), which blurs the editor and
          // drops focus on the document body — disorienting, and it would
          // immediately disarm via BLUR_COMMAND below. Consumer plugins that
          // handle Escape (e.g. to close a popover) register at a higher
          // priority and still run first.
          return true;
        },
        COMMAND_PRIORITY_LOW,
      ),
      editor.registerCommand<KeyboardEvent>(
        KEY_TAB_COMMAND,
        () => {
          if (!escapeArmed) {
            return false;
          }
          escapeArmed = false;
          // Consume the command (blocks indentation) but leave the event's
          // default alone so focus moves natively.
          return true;
        },
        COMMAND_PRIORITY_LOW,
      ),
      editor.registerCommand<KeyboardEvent>(
        KEY_DOWN_COMMAND,
        event => {
          if (escapeArmed && !ESCAPE_REARM_EXEMPT_KEYS.has(event.key)) {
            escapeArmed = false;
          }
          return false;
        },
        COMMAND_PRIORITY_LOW,
      ),
      editor.registerCommand(
        BLUR_COMMAND,
        () => {
          escapeArmed = false;
          return false;
        },
        COMMAND_PRIORITY_LOW,
      ),
    );
  }, [editor]);
  return null;
}

/**
 * Focuses the editor on mount. Split into its own plugin so it runs inside the
 * composer context.
 */
function AutoFocusOnMount(): null {
  const [editor] = useLexicalComposerContext();
  useEffect(() => {
    editor.focus();
  }, [editor]);
  return null;
}

/**
 * Wires the imperative `RichTextEditorRef` handle. Split into its own plugin so
 * it runs inside the composer context and can reach the `LexicalEditor` via
 * `useLexicalComposerContext()`. Renders nothing.
 *
 * `focus()` and `clear()` are gated on `editable` so a read-only or disabled
 * editor cannot be mutated or focused through the imperative handle — matching
 * the behaviour of the editable surface itself.
 */
function EditorRefBridge({
  editorRef,
  editable,
  historyType,
  historyKey,
  transformers,
}: {
  // Optional, matching the public `ref` prop: with `forwardRef` gone, React
  // no longer supplies `null` when the caller passes nothing.
  editorRef: Ref<RichTextEditorRef> | undefined;
  editable: boolean;
  // The entry in the history slot: its component and key. Both are null for
  // the built-in history, so an entry of the same component still differs.
  historyType: unknown;
  historyKey: string | null;
  transformers: Array<Transformer>;
}): null {
  const [editor] = useLexicalComposerContext();

  // Syncs the editor with two props, on a change only (the mount values are
  // already in place):
  // - `editable`: the extension applies it once, when the composer builds the
  //   editor, so a later isReadOnly/isDisabled change would leave
  //   contenteditable at its mount value while the wrapper styling and ARIA
  //   follow the props. Mount is skipped so a plugin that sets editability
  //   during its own mount keeps it.
  // - The history slot's component and key: Lexical's `HistoryPlugin`
  //   announces Undo and Redo when it records, replays or clears steps. It
  //   says nothing as it unmounts. RichText cannot read a history's steps, so
  //   when the slot's component or key changes, Undo and Redo turn off. This
  //   bridge renders before the plugins. So the reset runs after the old
  //   history unmounts, and before the new history's mount Effect can announce
  //   its own steps.
  const syncedEditableRef = useRef(editable);
  const syncedHistoryRef = useRef({type: historyType, key: historyKey});
  useEffect(() => {
    if (syncedEditableRef.current !== editable) {
      syncedEditableRef.current = editable;
      editor.setEditable(editable);
    }
    const synced = syncedHistoryRef.current;
    if (synced.type !== historyType || synced.key !== historyKey) {
      syncedHistoryRef.current = {type: historyType, key: historyKey};
      editor.dispatchCommand(CAN_UNDO_COMMAND, false);
      editor.dispatchCommand(CAN_REDO_COMMAND, false);
    }
  }, [editor, editable, historyType, historyKey]);

  useImperativeHandle(
    editorRef,
    () => ({
      focus: () => {
        if (!editable) {
          return;
        }
        editor.focus();
      },
      clear: () => {
        if (!editable) {
          return;
        }
        // Reset to a single empty paragraph via a fresh EditorState. Uses the
        // editor instance's own parse/set methods so we avoid a top-level
        // `lexical` value import (see EMPTY_EDITOR_STATE_JSON). This still
        // notifies update listeners, so `onChange` fires.
        editor.setEditorState(editor.parseEditorState(EMPTY_EDITOR_STATE_JSON));
      },
      getEditorState: () => editor.getEditorState(),
      getMarkdown: () =>
        // Untouched blocks export exactly as imported and changed blocks in
        // canonical form. Honors the same transformers the
        // editor uses for shortcuts, so custom transformers round-trip. Reads
        // the state without changing it.
        editor
          .getEditorState()
          .read(() => $exportMarkdownKeepingSource(transformers)),
      getHTML: () =>
        // $generateHtmlFromNodes serializes the whole document (null selection)
        // to HTML; must run in a read context and requires a DOM.
        // `@lexical/html` is a subpackage (built dist) — safe.
        editor
          .getEditorState()
          .read(() => $generateHtmlFromNodes(editor, null)),
      getEditor: () => editor,
    }),
    [editor, editable, transformers],
  );
  return null;
}

/**
 * Tracks the editor's plain-text length in user-perceived characters, so an
 * emoji counts once. Reports it to the host component once at mount, then as
 * an edit after each text change.
 * Split into its own plugin so it runs inside the composer context and can
 * read the editor state via `useLexicalComposerContext()`. Renders nothing.
 */
function CharCountPlugin({
  onCountChange,
}: {
  onCountChange: (count: number, isEdit: boolean) => void;
}): null {
  const [editor] = useLexicalComposerContext();
  useEffect(() => {
    // Report the initial count (e.g. seeded via defaultValue) from the mounted
    // root element's text, then track changes via registerTextContentListener,
    // which hands us the plain-text content directly.
    //
    // We deliberately avoid importing `$getRoot` from the top-level `lexical`
    // package: that is a *runtime value* import, and in the sandbox's Next
    // build it forces Babel to transpile lexical's raw `src/*.ts` (which uses
    // `declare` class fields) and fails. Both APIs used here are methods on the
    // editor instance, so no top-level `lexical` value import is needed.
    onCountChange(
      characterCount(editor.getRootElement()?.textContent ?? ''),
      false,
    );
    return editor.registerTextContentListener(textContent => {
      // Lexical's teardown reports the text once more after the root element
      // is gone. That report is no edit, so it must not announce.
      if (editor.getRootElement() == null) {
        return;
      }
      onCountChange(characterCount(textContent), true);
    });
  }, [editor, onCountChange]);
  return null;
}

/**
 * Renders the Lexical ContentEditable. Split out so the placeholder
 * discriminated union (`placeholder` + `aria-placeholder` present together, or
 * neither) is satisfied by two concrete branches rather than a spread.
 */
function EditorContentEditable({
  id,
  ariaLabel,
  ariaLabelledBy,
  ariaDescribedBy,
  ariaRequired,
  ariaInvalid,
  isReadOnly,
  isDisabled,
  placeholderText,
  placeholderID,
  minHeight,
  rest,
}: {
  id: string;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  ariaDescribedBy?: string;
  ariaRequired: boolean;
  ariaInvalid: boolean;
  isReadOnly: boolean;
  isDisabled: boolean;
  placeholderText?: string;
  placeholderID: string;
  minHeight: SizeValue;
  rest: Record<string, unknown>;
}) {
  const shared = {
    id,
    role: 'textbox' as const,
    'aria-multiline': 'true' as const,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    'aria-describedby': ariaDescribedBy,
    'aria-required': ariaRequired ? ('true' as const) : undefined,
    'aria-invalid': ariaInvalid ? ('true' as const) : undefined,
    // Lexical announces every non-editable surface as aria-readonly and
    // leaves it out of the tab order. Both states stay tab stops here. A
    // read-only editor is announced read-only. A disabled editor is announced
    // disabled, so a person can find it and hear why it takes no input. These
    // keys land after Lexical's computed attributes, so the disabled branch's
    // explicit `undefined` removes the wrong read-only announcement. With
    // neither prop set, no keys are passed, so a plugin that drives
    // editor.setEditable keeps Lexical's own aria-readonly.
    ...(isDisabled
      ? {
          tabIndex: 0,
          'aria-disabled': 'true' as const,
          'aria-readonly': undefined,
        }
      : isReadOnly
        ? {tabIndex: 0, 'aria-readonly': 'true' as const}
        : null),
    ...stylex.props(
      styles.contentEditable,
      dynamicStyles.contentEditableMinHeight(minHeight),
    ),
    ...rest,
    // Lexical reconciles this DOM, so Layer keeps corrective portals out.
    ...rendererManagedRootProps,
  };
  if (placeholderText) {
    return (
      <ContentEditable
        {...shared}
        aria-placeholder={placeholderText}
        placeholder={() => (
          <div
            id={placeholderID}
            aria-hidden="true"
            {...stylex.props(styles.placeholder)}>
            {placeholderText}
          </div>
        )}
      />
    );
  }
  return <ContentEditable {...shared} />;
}
