// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file RichTextEditorSelectionToolbar.tsx
 * @input Uses React, @lexical/react (composer context), @lexical/link,
 *   @lexical/table, lexical, core Layer, Toolbar, ToggleButton,
 *   isImeKeyEvent, and useTranslator, plus the glyphs and inline formats
 *   RichTextEditorToolbar shares, the link popover in ToolbarLinkPopover, and
 *   the shared reposition scheduler (editorReposition).
 * @output Exports RichTextEditorSelectionToolbar, the toolbar a non-collapsed
 *   selection shows while the editor is editable, and its props.
 * @position @astryxdesign/richtext. Rendered in RichTextEditor's `plugins`
 *   slot, beside the editable text. Its surface is an anchored layer: a
 *   one-pixel anchor sits at the selection inside the positioned element
 *   that holds the editable text, and CSS anchor positioning keeps the
 *   toolbar on it, so the toolbar scrolls with the text and is never clipped.
 *
 * SYNC: When modified, update:
 * - /packages/richtext/src/index.ts (exports)
 * - /packages/richtext/src/publicSurface.test.ts (export list)
 * - /packages/richtext/src/RichTextEditorSelectionToolbar.test.tsx (tests)
 * - /packages/richtext/src/RichTextEditor.doc.mjs (usage notes)
 * - /packages/richtext/README.md (overview)
 * - /apps/storybook/stories/RichTextEditor.stories.tsx (story)
 */

import * as stylex from '@stylexjs/stylex';
import {
  useCallback,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type Ref,
} from 'react';
import {useLexicalComposerContext} from '@lexical/react/LexicalComposerContext';
import {$isLinkNode} from '@lexical/link';
import {
  $isTableCellNode,
  $isTableSelection,
  type TableSelection,
} from '@lexical/table';
import {mergeRegister} from '@lexical/utils';
import {
  $getSelection,
  $isRangeSelection,
  $setSelection,
  COMMAND_PRIORITY_HIGH,
  COMMAND_PRIORITY_LOW,
  KEY_DOWN_COMMAND,
  type BaseSelection,
  type LexicalEditor,
} from 'lexical';
import type {BaseProps} from '@astryxdesign/core';
import {useLayer, type LayerPlacement} from '@astryxdesign/core/Layer';
import {useMergedRefs} from '@astryxdesign/core/hooks';
import {Toolbar} from '@astryxdesign/core/Toolbar';
import {ToggleButton} from '@astryxdesign/core/ToggleButton';
import {HStack} from '@astryxdesign/core/Layout';
import {isImeKeyEvent} from '@astryxdesign/core/utils';
import {useTranslator} from '@astryxdesign/core/i18n';
import {
  colorVars,
  radiusVars,
  shadowVars,
  spacingVars,
} from '@astryxdesign/core/theme/tokens.stylex';
import {
  $inlineFormatsOf,
  INLINE_FORMAT_ACTIONS,
  formatSelection,
  inlineFormatLabels,
  useToolbarIcon,
  type InlineFormat,
} from './RichTextEditorToolbar';
import {
  ToolbarLinkPopover,
  isInsertLink,
  useToolbarLink,
} from './internal/ToolbarLinkPopover';
import {useEditorFocusAndDrag} from './useEditorFocusAndDrag';
import {
  CaretLineMarker,
  useCaretLineMarker,
  type MarkerBox,
} from './internal/caretLineMarker';

export interface RichTextEditorSelectionToolbarProps extends BaseProps<HTMLDivElement> {
  /**
   * Ref to the toolbar's root element. Base props pass through to the
   * underlying Astryx `Toolbar`: the ref, `className`, `style`, and `xstyle`
   * reach its root, and `data-*`, other `aria-*` attributes, and DOM
   * handlers reach the `role="toolbar"` element inside it. The toolbar names
   * itself "Selected text", translated for the active locale.
   */
  ref?: Ref<HTMLDivElement>;
  /**
   * Whether links created here open in a new tab: `target="_blank"` and
   * `rel="noopener noreferrer"` are written into the link node's data. Match
   * the value given to `RichTextEditorToolbar`.
   * @default true
   */
  hasNewTabLinks?: boolean;
}

/** Room between the toolbar and the selection. */
const GAP = 8;

const ALL_FORMATS: ReadonlyArray<InlineFormat> = INLINE_FORMAT_ACTIONS.map(
  action => action.format,
);

/** The selection the toolbar is for: its identity, formats, and link. */
interface SelectionFacts {
  readonly key: string;
  readonly isTable: boolean;
  readonly isLink: boolean;
  readonly formats: ReadonlySet<InlineFormat>;
}

/** The inline formats every selected cell's text carries. */
function $tableFormatsOf(selection: TableSelection): Set<InlineFormat> {
  return new Set(ALL_FORMATS.filter(format => selection.hasFormat(format)));
}

function $readFacts(): SelectionFacts | null {
  const selection = $getSelection();
  if ($isTableSelection(selection)) {
    if (!selection.getNodes().some($isTableCellNode)) {
      return null;
    }
    return {
      key: `table:${selection.tableKey}:${selection.anchor.key}:${selection.focus.key}`,
      isTable: true,
      isLink: false,
      formats: $tableFormatsOf(selection),
    };
  }
  if (
    !$isRangeSelection(selection) ||
    selection.isCollapsed() ||
    selection.getTextContent().trim() === ''
  ) {
    return null;
  }
  const node = selection.anchor.getNode();
  const {anchor, focus} = selection;
  return {
    key: `${anchor.key}:${anchor.offset}:${focus.key}:${focus.offset}`,
    isTable: false,
    isLink: $isLinkNode(node) || $isLinkNode(node.getParent()),
    formats: $inlineFormatsOf(selection),
  };
}

function sameFacts(a: SelectionFacts | null, b: SelectionFacts | null) {
  if (a == null || b == null) {
    return a === b;
  }
  return (
    a.key === b.key &&
    a.isLink === b.isLink &&
    a.formats.size === b.formats.size &&
    [...a.formats].every(format => b.formats.has(format))
  );
}

function isBackward(selection: Selection): boolean {
  const {anchorNode, anchorOffset, focusNode, focusOffset} = selection;
  if (anchorNode == null || focusNode == null) {
    return false;
  }
  if (anchorNode === focusNode) {
    return focusOffset < anchorOffset;
  }
  return (
    (anchorNode.compareDocumentPosition(focusNode) &
      Node.DOCUMENT_POSITION_PRECEDING) !==
    0
  );
}

/* Where the selection's focus is drawn: a caret-wide box at its focus, else
   the line box at that end of the selection. */
function focusRect(
  selection: Selection,
  rects: ReadonlyArray<DOMRect>,
  backward: boolean,
): DOMRect {
  const {focusNode, focusOffset} = selection;
  if (focusNode != null) {
    const probe = focusNode.ownerDocument?.createRange();
    try {
      probe?.setStart(focusNode, focusOffset);
      probe?.collapse(true);
      const caret = Array.from(probe?.getClientRects() ?? []).find(
        rect => rect.height > 0,
      );
      if (caret != null) {
        return caret;
      }
    } catch {
      // A focus the editor has just moved: the line box decides.
    }
  }
  return backward ? rects[0] : rects[rects.length - 1];
}

/** The selection's line boxes and focus, read from the page. */
function measureSelection(
  editor: LexicalEditor,
  root: HTMLElement,
  facts: SelectionFacts,
): {
  rects: DOMRect[];
  focus: DOMRect;
  isBackward: boolean;
} | null {
  if (facts.isTable) {
    const cells = editor.getEditorState().read(() => {
      const selection = $getSelection();
      return $isTableSelection(selection)
        ? selection
            .getNodes()
            .filter($isTableCellNode)
            .map(cell => cell.getKey())
        : [];
    });
    const rects = cells
      .map(key => editor.getElementByKey(key)?.getBoundingClientRect())
      .filter((rect): rect is DOMRect => rect != null);
    if (rects.length === 0) {
      return null;
    }
    return {rects, focus: rects[rects.length - 1], isBackward: false};
  }
  const selection = root.ownerDocument.getSelection();
  if (
    selection == null ||
    selection.rangeCount === 0 ||
    !root.contains(selection.anchorNode)
  ) {
    // The page's selection is elsewhere, in the link field: keep the place.
    return null;
  }
  const range = selection.getRangeAt(0);
  const drawn = Array.from(range.getClientRects()).filter(
    rect => rect.width > 0 || rect.height > 0,
  );
  const rects = drawn.length > 0 ? drawn : [range.getBoundingClientRect()];
  const backward = isBackward(selection);
  return {
    rects,
    focus: focusRect(selection, rects, backward),
    isBackward: backward,
  };
}

/**
 * The anchor's box for a measured selection: one pixel wide at its focus, as
 * tall as the selected lines. Also the side to prefer: below a selection made
 * downwards over lines, above any other.
 */
function anchorBoxOf(measured: {
  rects: ReadonlyArray<DOMRect>;
  focus: DOMRect;
  isBackward: boolean;
}): {box: MarkerBox; placement: LayerPlacement} {
  const {rects, focus, isBackward} = measured;
  const top = Math.min(...rects.map(rect => rect.top));
  const bottom = Math.max(...rects.map(rect => rect.bottom));
  const isMultiline = bottom - top > focus.height * 1.5;
  return {
    box: {top, bottom, left: focus.left},
    placement: isMultiline && !isBackward ? 'below' : 'above',
  };
}

/** What the toolbar reads from the editor: the selection's facts, editability. */
interface ToolbarFacts {
  readonly facts: SelectionFacts | null;
  readonly isEditable: boolean;
}

const NO_FACTS: ToolbarFacts = {facts: null, isEditable: false};

/**
 * The editor as an external store. A snapshot changes only when the
 * selection's facts or the editability change.
 */
function createToolbarFactsStore(editor: LexicalEditor) {
  let snapshot = NO_FACTS;
  let readFrom: unknown = null;
  return {
    subscribe: (notify: () => void) =>
      mergeRegister(
        editor.registerUpdateListener(notify),
        editor.registerEditableListener(notify),
      ),
    getSnapshot: (): ToolbarFacts => {
      const state = editor.getEditorState();
      const isEditable = editor.isEditable();
      if (state === readFrom && isEditable === snapshot.isEditable) {
        return snapshot;
      }
      readFrom = state;
      const next = state.read($readFacts);
      const facts = sameFacts(snapshot.facts, next) ? snapshot.facts : next;
      if (facts !== snapshot.facts || isEditable !== snapshot.isEditable) {
        snapshot = {facts, isEditable};
      }
      return snapshot;
    },
  };
}

const getServerFacts = () => NO_FACTS;

const styles = stylex.create({
  // The link popover's anchor: a box around the Link button that takes no
  // space of its own.
  linkAnchor: {
    display: 'inline-flex',
    flexShrink: 0,
  },
  surface: {
    boxSizing: 'border-box',
    width: 'max-content',
    maxWidth: 'min(100vw, 40rem)',
    padding: spacingVars['--spacing-0-5'],
    backgroundColor: colorVars['--color-background-popover'],
    borderRadius: radiusVars['--radius-container'],
    boxShadow: shadowVars['--shadow-med'],
  },
});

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
 * A toolbar beside a non-collapsed selection while the editor is editable:
 * bold, italic, underline, strikethrough, inline code, and Link, the
 * formatting `RichTextEditorToolbar` offers, with the same commands, glyphs,
 * and link popover. It never takes focus when
 * it appears. Alt+F10 (⌥F10) moves focus into it, arrow keys move along it,
 * and Escape returns focus to the editor with the selection kept. Read-only
 * and disabled editors show none.
 *
 * Render it in the editor's `plugins` slot: it uses
 * `useLexicalComposerContext()` to reach the editor.
 *
 * @example
 * ```
 * import {
 *   RichTextEditor,
 *   RichTextEditorSelectionToolbar,
 * } from '@astryxdesign/richtext';
 *
 * <RichTextEditor
 *   label="Notes"
 *   plugins={<RichTextEditorSelectionToolbar />}
 * />
 * ```
 */
export function RichTextEditorSelectionToolbar({
  hasNewTabLinks = true,
  xstyle,
  ref,
  ...rest
}: RichTextEditorSelectionToolbarProps) {
  const [editor] = useLexicalComposerContext();
  const t = useTranslator();
  const icon = useToolbarIcon();
  const label = t('@astryx.richTextEditor.selectionToolbar.label');
  const formatLabels = inlineFormatLabels(t);

  const factsStore = useMemo(() => createToolbarFactsStore(editor), [editor]);
  const {facts, isEditable} = useSyncExternalStore(
    factsStore.subscribe,
    factsStore.getSnapshot,
    getServerFacts,
  );
  const {isFocusWithin, isDragging} = useEditorFocusAndDrag(editor);
  const [placement, setPlacement] = useState<LayerPlacement>('above');
  const surfaceRef = useRef<HTMLDivElement>(null);
  const linkButtonRef = useRef<HTMLButtonElement>(null);
  const linkAnchorRef = useRef<HTMLSpanElement>(null);
  // The selection as it was when focus left the editor for the toolbar,
  // which Escape gives back.
  const heldSelectionRef = useRef<BaseSelection | null>(null);
  const link = useToolbarLink(editor, {
    buttonRef: linkButtonRef,
    hasNewTabLinks,
  });
  const {toggle: toggleLink} = link;
  const layer = useLayer({mode: 'context'});
  const {ref: anchorLayerTo, show: showLayer, hide: hideLayer} = layer;

  const isShown =
    isEditable &&
    facts != null &&
    !isDragging &&
    (isFocusWithin || link.isOpen);

  // The anchor's box at the selection. A selection the page no longer shows
  // in the editor (focus is in the link field) keeps the anchor where it is.
  const measure = useCallback((): MarkerBox | null => {
    const current = factsStore.getSnapshot().facts;
    const editorRoot = editor.getRootElement();
    if (current == null || editorRoot == null) {
      return null;
    }
    const measured = measureSelection(editor, editorRoot, current);
    if (measured == null) {
      return null;
    }
    const {box, placement: side} = anchorBoxOf(measured);
    setPlacement(side);
    return box;
  }, [editor, factsStore]);
  const markerRef = useCaretLineMarker(editor, measure, anchorLayerTo);

  // As the surface mounts, the layer shows and the toolbar's keys register
  // with the editor. Both end as it unmounts.
  const surfaceKeysRef = useCallback(
    (surface: HTMLDivElement | null) => {
      if (surface == null) {
        return;
      }
      showLayer();
      const unregister = mergeRegister(
        // Alt+F10 (⌥F10), the ARIA toolbar key, moves focus from the
        // selection into the toolbar.
        editor.registerCommand(
          KEY_DOWN_COMMAND,
          event => {
            if (!isAltF10(event)) {
              return false;
            }
            const toolbar = surface.querySelector('[role="toolbar"]');
            const target =
              toolbar?.querySelector<HTMLElement>('[tabindex="0"]') ??
              toolbar?.querySelector<HTMLElement>('button:not([disabled])');
            if (target == null) {
              return false;
            }
            heldSelectionRef.current = editor
              .getEditorState()
              .read(() => $getSelection()?.clone() ?? null);
            // A key with Alt held is no keyboard navigation to Chromium's
            // focus heuristic, so the focus ring is asked for.
            const options: FocusOptions = {focusVisible: true};
            target.focus(options);
            event.preventDefault();
            return true;
          },
          COMMAND_PRIORITY_HIGH,
        ),
        // Cmd/Ctrl+K opens this toolbar's link popover only when nothing else
        // took it first: RichTextEditorToolbar and its link card do.
        editor.registerCommand(
          KEY_DOWN_COMMAND,
          event => {
            if (
              factsStore.getSnapshot().facts?.isTable !== false ||
              !isInsertLink(event)
            ) {
              return false;
            }
            event.preventDefault();
            toggleLink();
            return true;
          },
          COMMAND_PRIORITY_LOW,
        ),
      );
      return () => {
        unregister();
        hideLayer();
      };
    },
    [editor, factsStore, showLayer, hideLayer, toggleLink],
  );
  const mergedSurfaceRef = useMergedRefs(surfaceKeysRef, surfaceRef);

  const returnToEditor = () => {
    const held = heldSelectionRef.current;
    heldSelectionRef.current = null;
    if (held != null) {
      editor.update(() => {
        $setSelection(held.clone());
      });
    }
    editor.getRootElement()?.focus({preventScroll: true});
    editor.focus();
  };

  const isTable = facts?.isTable === true;
  return (
    <>
      {isShown && <CaretLineMarker markerRef={markerRef} />}
      {isShown &&
        layer.render(
          <div
            ref={mergedSurfaceRef}
            // Focus that comes from the text keeps its selection, which
            // Escape gives back.
            onFocus={event => {
              const from = event.relatedTarget;
              if (
                from instanceof Node &&
                editor.getRootElement()?.contains(from) === true
              ) {
                heldSelectionRef.current = editor
                  .getEditorState()
                  .read(() => $getSelection()?.clone() ?? null);
              }
            }}
            // Pressing a control keeps the editor's focus and selection.
            onMouseDown={event => {
              if (!(event.target instanceof HTMLInputElement)) {
                event.preventDefault();
              }
            }}
            onKeyDown={event => {
              // Escape that ends an IME composition is the input method's,
              // and one the link form claimed is the form's.
              if (
                event.key !== 'Escape' ||
                event.defaultPrevented ||
                isImeKeyEvent(event.nativeEvent)
              ) {
                return;
              }
              event.preventDefault();
              returnToEditor();
            }}
            {...stylex.props(styles.surface)}>
            <Toolbar
              {...rest}
              ref={ref}
              label={label}
              size="sm"
              xstyle={xstyle}
              // eslint-disable-next-line @astryx/no-hardcoded-i18n-string -- aria-keyshortcuts takes ARIA key names, which are not translated
              aria-keyshortcuts="Alt+F10"
              startContent={
                <HStack gap={1}>
                  {ALL_FORMATS.map(format => (
                    <ToggleButton
                      key={format}
                      label={formatLabels[format]}
                      icon={icon(format)}
                      size="sm"
                      isIconOnly
                      isPressed={facts?.formats.has(format) ?? false}
                      onPressedChange={() => formatSelection(editor, format)}
                    />
                  ))}
                  {!isTable && (
                    // The link popover anchors to this wrapper, which a press
                    // never scales, and finds the button inside it.
                    <span
                      ref={linkAnchorRef}
                      {...stylex.props(styles.linkAnchor)}>
                      <ToggleButton
                        ref={linkButtonRef}
                        label={t('@astryx.richTextEditor.toolbar.link')}
                        icon={icon('link')}
                        size="sm"
                        isIconOnly
                        isPressed={facts?.isLink === true || link.isOpen}
                      />
                    </span>
                  )}
                </HStack>
              }
            />
            {/* A sibling of the toolbar, not inside it: the toolbar is one
                roving tab stop, which would leave the form's controls out of
                Tab. */}
            {!isTable && (
              <ToolbarLinkPopover
                link={link}
                anchorRef={linkAnchorRef}
                size="sm"
              />
            )}
          </div>,
          {placement, alignment: 'center', offset: GAP},
        )}
    </>
  );
}

RichTextEditorSelectionToolbar.displayName = 'RichTextEditorSelectionToolbar';
