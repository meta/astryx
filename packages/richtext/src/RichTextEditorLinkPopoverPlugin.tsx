// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file RichTextEditorLinkPopoverPlugin.tsx
 * @input The editor's caret link, focus and editable state
 * @output RichTextEditorLinkPopoverPlugin, an opt-in plugin for the
 *   `plugins` prop, and its props type
 * @position The popover renders beside the editable text, never inside it,
 *   so it never reflows the document.
 */

import * as stylex from '@stylexjs/stylex';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type JSX,
  type Ref,
} from 'react';
import {createPortal} from 'react-dom';
import {useLexicalComposerContext} from '@lexical/react/LexicalComposerContext';
import {mergeRegister} from '@lexical/utils';
import {
  $getNearestNodeFromDOMNode,
  COMMAND_PRIORITY_HIGH,
  IS_APPLE,
  KEY_DOWN_COMMAND,
  type LexicalEditor,
  type NodeKey,
} from 'lexical';
import type {BaseProps} from '@astryxdesign/core';
import {useMergedRefs} from '@astryxdesign/core/hooks';
import {mergeProps} from '@astryxdesign/core/utils';
import {Link} from '@astryxdesign/core/Link';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Text} from '@astryxdesign/core/Text';
import {HStack, StackItem} from '@astryxdesign/core/Layout';
import {Icon} from '@astryxdesign/core/Icon';
import {useLayer, useLayerDismissal} from '@astryxdesign/core/Layer';
import {useTranslator} from '@astryxdesign/core/i18n';
import {
  colorVars,
  radiusVars,
  shadowVars,
  spacingVars,
} from '@astryxdesign/core/theme/tokens.stylex';
import {
  $caretLink,
  $linkOf,
  displayUrl,
  openLinkInNewTab,
  removeLinkAt,
  setLinkUrlAt,
} from './linkEditing';
import {LinkForm, REMOVE_LINK_GLYPH} from './linkForm';
import {isOpenableUrl} from './linkUtils';
import {
  useEditorFocusAndDrag,
  type EditorFocusAndDrag,
} from './useEditorFocusAndDrag';
import {isInsertLink} from './internal/ToolbarLinkPopover';
import {
  CaretLineMarker,
  useCaretLineMarker,
  type MarkerBox,
} from './internal/caretLineMarker';

/** Whether the primary modifier is held: Cmd on Apple platforms, else Ctrl. */
function isPrimaryModifier(event: {metaKey: boolean; ctrlKey: boolean}) {
  return IS_APPLE ? event.metaKey : event.ctrlKey;
}

const SIZE = 'sm';

/**
 * Edit's glyph. No shared icon name means "edit", so it is fixed component
 * artwork, as Remove's is.
 */
const EDIT_LINK_GLYPH = (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true">
    <path
      d="M4 20h4L19 9a2.83 2.83 0 0 0-4-4L4 16zM13.5 6.5l4 4"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/** Room between the caret's line and the popover. */
const GAP = 4;

const styles = stylex.create({
  popover: {
    boxSizing: 'border-box',
    // Its own width wherever it sits, so the width it is placed by holds.
    width: 'max-content',
    maxWidth: 'min(100%, 25rem)',
    padding: spacingVars['--spacing-2'],
    backgroundColor: colorVars['--color-background-popover'],
    borderRadius: radiusVars['--radius-container'],
    boxShadow: shadowVars['--shadow-med'],
  },
  // The form is as wide as the popover may be, so its field has room.
  editing: {
    width: 'min(100%, 25rem)',
  },
  // A long address ends in an ellipsis; the tooltip carries all of it.
  address: {
    display: 'block',
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
});

interface LinkTarget {
  readonly key: NodeKey;
  readonly url: string;
}

/** The line box of the link `key` that holds the caret, else its last. */
function caretLineOf(editor: LexicalEditor, key: NodeKey): DOMRect | null {
  const link = editor.getElementByKey(key);
  if (link == null) {
    return null;
  }
  const rects = Array.from(link.getClientRects());
  if (rects.length === 0) {
    rects.push(link.getBoundingClientRect());
  }
  const last = rects[rects.length - 1];
  const selection = link.ownerDocument.getSelection();
  const range =
    selection != null && selection.rangeCount > 0
      ? selection.getRangeAt(0)
      : null;
  if (range == null || !link.contains(range.startContainer)) {
    return last;
  }
  const caret = range.getClientRects()[0] ?? range.getBoundingClientRect();
  return (
    rects.find(
      rect => caret.top >= rect.top - 1 && caret.bottom <= rect.bottom + 1,
    ) ?? last
  );
}

/** The caret's link, as `{key, url}`, read from the editor state. */
function readCaretLink(editor: LexicalEditor): LinkTarget | null {
  return editor.getEditorState().read(() => {
    const link = $caretLink();
    return link == null ? null : {key: link.getKey(), url: link.getURL()};
  });
}

function LinkDetails({
  url,
  onEdit,
  onRemove,
}: {
  readonly url: string;
  readonly onEdit: () => void;
  readonly onRemove: () => void;
}) {
  const t = useTranslator();
  const isOpenable = isOpenableUrl(url);
  const openLabel = t('@astryx.richTextEditor.linkPopover.openInNewTab');
  const editLabel = t('@astryx.richTextEditor.linkPopover.edit');
  const removeLabel = t('@astryx.richTextEditor.link.remove');
  return (
    <HStack gap={1} vAlign="center">
      <StackItem size="fill">
        {isOpenable ? (
          <Link
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            tooltip={url}
            isStandalone
            xstyle={styles.address}
            onClick={event => {
              event.preventDefault();
              openLinkInNewTab(url);
            }}>
            {displayUrl(url)}
          </Link>
        ) : (
          <Text maxLines={1}>{url}</Text>
        )}
      </StackItem>
      {isOpenable && (
        <IconButton
          label={openLabel}
          icon={<Icon icon="externalLink" />}
          variant="ghost"
          size={SIZE}
          tooltip={openLabel}
          onClick={() => openLinkInNewTab(url)}
        />
      )}
      <IconButton
        label={editLabel}
        icon={EDIT_LINK_GLYPH}
        variant="ghost"
        size={SIZE}
        tooltip={editLabel}
        onClick={onEdit}
      />
      <IconButton
        label={removeLabel}
        icon={REMOVE_LINK_GLYPH}
        variant="ghost"
        size={SIZE}
        tooltip={removeLabel}
        onClick={onRemove}
      />
    </HStack>
  );
}

function EditLink({
  editor,
  target,
  hasNewTabLinks,
  onDone,
}: {
  readonly editor: LexicalEditor;
  readonly target: LinkTarget;
  readonly hasNewTabLinks: boolean;
  readonly onDone: () => void;
}) {
  const t = useTranslator();
  const [url, setUrl] = useState(target.url);
  const [error, setError] = useState('');
  return (
    <LinkForm
      url={url}
      error={error}
      isEditing
      size={SIZE}
      // The popover is no Popover, so the field focuses itself as Edit opens.
      hasAutoFocus
      onUrlChange={next => {
        setUrl(next);
        setError('');
      }}
      onApply={() => {
        if (!setLinkUrlAt(editor, target.key, url, {hasNewTabLinks})) {
          setError(t('@astryx.richTextEditor.link.invalidUrl'));
          return false;
        }
        onDone();
        return true;
      }}
      onRemove={() => {
        removeLinkAt(editor, target.key);
        onDone();
      }}
      onCancel={onDone}
    />
  );
}

export interface RichTextEditorLinkPopoverPluginProps extends BaseProps<HTMLDivElement> {
  /**
   * Ref to the popover's surface. Base props reach the same element: the
   * ref, `className`, `style` and `xstyle` after the popover's own styles,
   * and `data-*`, other `aria-*` attributes and DOM handlers beside them. The
   * popover keeps its own role and name ("Link", translated).
   */
  ref?: Ref<HTMLDivElement>;
  /**
   * Whether a link the popover edits opens in a new tab: `target="_blank"`
   * and `rel="noopener noreferrer"`, as `RichTextEditorToolbar`'s
   * `hasNewTabLinks` writes them. Off, an edited link has neither.
   * @default true
   */
  hasNewTabLinks?: boolean;
}

/**
 * Opens a link in a new tab on a Cmd-click (Ctrl-click off Apple platforms)
 * in an editable editor, until the returned function detaches.
 */
function followLinkClicks(
  editor: LexicalEditor,
  root: HTMLElement,
): () => void {
  const follow = (event: MouseEvent) => {
    if (!editor.isEditable() || !isPrimaryModifier(event)) {
      return;
    }
    const anchor =
      event.target instanceof Element ? event.target.closest('a[href]') : null;
    if (anchor == null || !root.contains(anchor)) {
      return;
    }
    const url = editor.read(
      () => $linkOf($getNearestNodeFromDOMNode(anchor))?.getURL() ?? null,
    );
    if (url != null) {
      event.preventDefault();
      openLinkInNewTab(url);
    }
  };
  root.addEventListener('click', follow);
  return () => root.removeEventListener('click', follow);
}

/** The caret's link. */
interface CaretLink extends LinkTarget {
  /**
   * A new object each time the caret enters a link. Escape and an edit keep
   * it, so they end when the caret leaves that link or the link goes.
   */
  readonly visit: object;
}

/** What the plugin reads from the editor: its caret link, editability, root. */
interface EditorFacts {
  readonly caret: CaretLink | null;
  readonly isEditable: boolean;
  readonly root: HTMLElement | null;
}

const NO_EDITOR: EditorFacts = {caret: null, isEditable: false, root: null};

interface EditorFactsStore {
  readonly subscribe: (notify: () => void) => () => void;
  readonly getSnapshot: () => EditorFacts;
}

/**
 * The editor as an external store. A snapshot changes only when the caret's
 * link, its address, the editability or the root changes, so typing outside
 * a link renders nothing.
 */
function createEditorFactsStore(editor: LexicalEditor): EditorFactsStore {
  let facts = NO_EDITOR;
  let readFrom: unknown = null;
  return {
    subscribe: notify =>
      mergeRegister(
        editor.registerUpdateListener(notify),
        editor.registerEditableListener(notify),
        editor.registerRootListener(notify),
      ),
    getSnapshot: () => {
      const state = editor.getEditorState();
      const isEditable = editor.isEditable();
      const root = editor.getRootElement();
      if (
        state === readFrom &&
        isEditable === facts.isEditable &&
        root === facts.root
      ) {
        return facts;
      }
      readFrom = state;
      const link = readCaretLink(editor);
      const previous = facts.caret;
      const caret =
        link == null
          ? null
          : previous?.key !== link.key
            ? {...link, visit: {}}
            : previous.url === link.url
              ? previous
              : {...previous, url: link.url};
      if (
        caret !== facts.caret ||
        isEditable !== facts.isEditable ||
        root !== facts.root
      ) {
        facts = {caret, isEditable, root};
      }
      return facts;
    },
  };
}

const getServerFacts = () => NO_EDITOR;

/** The link being edited, with the caret visit and focus stay it began in. */
interface Editing extends LinkTarget {
  readonly visit: object;
  readonly focusEntry: object;
}

function isAltF10(event: KeyboardEvent): boolean {
  return (
    event.key === 'F10' &&
    event.altKey &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.shiftKey
  );
}

/**
 * Cmd-click (Ctrl-click off Apple platforms) on a link opens it in a new
 * tab, and Cmd/Ctrl+K with the caret in a link calls `onEditCaretLink`.
 * Pass a stable callback.
 */
function useLinkShortcuts(
  editor: LexicalEditor,
  onEditCaretLink: () => boolean,
): void {
  // Syncs with Lexical's root element and key commands. Both keep working
  // while the popover is closed or dismissed, and the plugin renders no
  // element of its own then, so no ref callback or CSS can hold them.
  useEffect(() => {
    let detach: (() => void) | null = null;
    return mergeRegister(
      editor.registerRootListener(root => {
        detach?.();
        detach = root == null ? null : followLinkClicks(editor, root);
      }),
      () => detach?.(),
      editor.registerCommand(
        KEY_DOWN_COMMAND,
        event => {
          if (!isInsertLink(event) || !onEditCaretLink()) {
            return false;
          }
          event.preventDefault();
          return true;
        },
        COMMAND_PRIORITY_HIGH,
      ),
    );
  }, [editor, onEditCaretLink]);
}

/**
 * The link's element when a scroller inside the editable text holds it, such
 * as a wide table's scroll region.
 */
function scrolledLink(
  editor: LexicalEditor,
  key: NodeKey,
  root: HTMLElement,
): HTMLElement | null {
  const link = editor.getElementByKey(key);
  for (
    let node = link?.parentElement ?? null;
    node != null && node !== root;
    node = node.parentElement
  ) {
    const {overflowX} = getComputedStyle(node);
    if (overflowX === 'auto' || overflowX === 'scroll') {
      return link;
    }
  }
  return null;
}

/**
 * Where the popover anchors: the caret's line box in viewport coordinates, at
 * its start edge, or the link's own element inside a scroller, whose
 * scrolling the browser then follows.
 */
function caretLineBox(
  editor: LexicalEditor,
  key: NodeKey,
): MarkerBox | HTMLElement | null {
  const root = editor.getRootElement();
  if (root == null) {
    return null;
  }
  const scrolled = scrolledLink(editor, key, root);
  if (scrolled != null) {
    return scrolled;
  }
  const line = caretLineOf(editor, key);
  if (line == null) {
    return null;
  }
  const isRtl = getComputedStyle(root).direction === 'rtl';
  return {
    top: line.top,
    bottom: line.bottom,
    left: isRtl ? line.right - 1 : line.left,
  };
}

/**
 * An opt-in plugin for `RichTextEditor`'s `plugins` prop. With the caret in a
 * link (a click on it, or arrowing into it) while the editor has focus, it
 * shows a popover under the caret's line (under the link itself inside a
 * table) with the link's address (which
 * opens it in a new tab), Open in new tab, Edit, and Remove. Edit, or
 * Cmd/Ctrl+K with the caret in a link, shows the link form the toolbar's link
 * popover uses. Alt+F10 (Option+F10 on a Mac) moves focus to the popover's
 * first control. Escape closes the popover, returns focus to the text with
 * the caret kept, and keeps it away until the caret is in another link. Cmd-click (Ctrl-click off Apple platforms) on a link opens it
 * in a new tab. Resting the pointer on a link does nothing.
 *
 * @example
 * ```
 * <RichTextEditor label="Notes" plugins={<RichTextEditorLinkPopoverPlugin />} />
 * ```
 */
export function RichTextEditorLinkPopoverPlugin({
  hasNewTabLinks = true,
  xstyle,
  className,
  style,
  ref,
  onMouseDown,
  ...rest
}: RichTextEditorLinkPopoverPluginProps = {}): JSX.Element | null {
  const [editor] = useLexicalComposerContext();
  const t = useTranslator();

  const factsStore = useMemo(() => createEditorFactsStore(editor), [editor]);
  const {caret, isEditable, root} = useSyncExternalStore(
    factsStore.subscribe,
    factsStore.getSnapshot,
    getServerFacts,
  );
  const focus: EditorFocusAndDrag = useEditorFocusAndDrag(editor);
  // The caret visit Escape dismissed.
  const [dismissed, setDismissed] = useState<object | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);

  // The form shows while the caret is still in the link it began on and
  // focus has stayed in the editor and the popover since it began.
  const editingTarget =
    editing != null &&
    isEditable &&
    caret?.visit === editing.visit &&
    focus.focusEntry === editing.focusEntry
      ? editing
      : null;
  const caretTarget =
    isEditable &&
    focus.isFocusWithin &&
    !focus.isDragging &&
    caret != null &&
    caret.visit !== dismissed
      ? caret
      : null;
  const target = editingTarget ?? caretTarget;
  const container = root?.parentElement ?? null;
  const isEditing = editingTarget != null;

  const editCaretLink = useCallback((): boolean => {
    const current = factsStore.getSnapshot().caret;
    const entry = focus.focusEntry;
    if (current == null || entry == null) {
      return false;
    }
    setEditing({...current, focusEntry: entry});
    return true;
  }, [factsStore, focus.focusEntry]);
  useLinkShortcuts(editor, editCaretLink);

  const layer = useLayer({mode: 'context'});
  const {ref: anchorTo, show: showLayer, hide: hideLayer} = layer;
  const targetKey = target?.key ?? null;
  const measure = useCallback(
    () => (targetKey == null ? null : caretLineBox(editor, targetKey)),
    [editor, targetKey],
  );
  const markerRef = useCaretLineMarker(editor, measure, anchorTo);

  // As the surface mounts, the layer shows, and Alt+F10 in the text moves
  // focus to the popover's first control. Both end as it unmounts.
  const surfaceKeysRef = useCallback(
    (surface: HTMLDivElement | null) => {
      if (surface == null) {
        return;
      }
      showLayer();
      const unregister = editor.registerCommand(
        KEY_DOWN_COMMAND,
        event => {
          if (!isAltF10(event)) {
            return false;
          }
          const first = surface.querySelector<HTMLElement>(
            'a[href], button:not([disabled]), input',
          );
          if (first == null) {
            return false;
          }
          event.preventDefault();
          // A key with Alt held is no keyboard navigation to Chromium's
          // focus heuristic, so the focus ring is asked for.
          const options: FocusOptions = {focusVisible: true};
          first.focus(options);
          return true;
        },
        COMMAND_PRIORITY_HIGH,
      );
      return () => {
        unregister();
        hideLayer();
      };
    },
    [editor, showLayer, hideLayer],
  );
  const popoverRef = useRef<HTMLDivElement>(null);
  const surfaceRef = useMergedRefs(surfaceKeysRef, popoverRef, ref);

  const returnToEditor = () => {
    editor.getRootElement()?.focus({preventScroll: true});
    editor.focus();
  };
  const close = () => {
    if (editingTarget != null) {
      setEditing(null);
    } else if (caret != null) {
      setDismissed(caret.visit);
    }
    returnToEditor();
  };

  useLayerDismissal({
    isActive: target != null,
    onDismiss: close,
    getContainer: () => popoverRef.current,
  });

  if (target == null || container == null) {
    return null;
  }
  return createPortal(
    <>
      <CaretLineMarker markerRef={markerRef} />
      {layer.render(
        <div
          {...rest}
          ref={surfaceRef}
          role="group"
          aria-label={t('@astryx.richTextEditor.linkPopover.label')}
          // eslint-disable-next-line @astryx/no-hardcoded-i18n-string -- aria-keyshortcuts takes ARIA key names, which are not translated
          aria-keyshortcuts="Alt+F10"
          {...mergeProps(
            stylex.props(styles.popover, isEditing && styles.editing, xstyle),
            className,
            style,
          )}
          // Keeps the editor's focus and selection, except in the field.
          onMouseDown={event => {
            onMouseDown?.(event);
            if (!(event.target instanceof HTMLInputElement)) {
              event.preventDefault();
            }
          }}>
          {isEditing ? (
            <EditLink
              key={target.key}
              editor={editor}
              target={target}
              hasNewTabLinks={hasNewTabLinks}
              onDone={() => {
                setEditing(null);
                returnToEditor();
              }}
            />
          ) : (
            <LinkDetails
              url={target.url}
              onEdit={() => {
                if (caret != null && focus.focusEntry != null) {
                  setEditing({...caret, focusEntry: focus.focusEntry});
                }
              }}
              onRemove={() => {
                removeLinkAt(editor, target.key);
                returnToEditor();
              }}
            />
          )}
        </div>,
        {placement: 'below', alignment: 'start', offset: GAP},
      )}
    </>,
    container,
  );
}
