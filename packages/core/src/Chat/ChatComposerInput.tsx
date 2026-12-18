// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file ChatComposerInput.tsx
 * @input Uses React, StyleX, useTriggerMenu, SearchSource
 * @output Exports ChatComposerInput rich input + trigger types
 * @position Core implementation; consumed by index.ts, ChatComposer;
 *   forwards DOM ref and exposes editor control via handleRef
 *
 * ContentEditable-based rich input for the chat composer.
 * Supports trigger menus (@ mentions, / commands) via SearchSource,
 * inline token rendering, serialization, Enter-to-submit with
 * IME-composition guarding and an onKeyDown seam for platform-specific
 * key handling, message history, paste/drop file handling, and
 * mobile-safe touch typography.
 *
 *
 * SYNC: When modified, update:
 * - /packages/core/src/Chat/ChatComposerInput.test.tsx
 * - /packages/core/src/Chat/ChatComposerInput.doc.mjs
 * - /docs/specs/components/Chat/ChatComposerInput.spec.md
 * - /apps/storybook/stories/ChatComposerInput.stories.tsx
 * - /packages/core/src/Chat/index.ts
 * - /apps/storybook/stories/ChatComposer.stories.tsx
 * - /packages/cli/assets/templates/blocks/components/ChatComposerInput/ (block examples)
 */

import {
  use,
  useRef,
  useState,
  useCallback,
  useEffect,
  useImperativeHandle,
  type ReactNode,
  type KeyboardEvent,
  type ClipboardEvent,
  type DragEvent,
} from 'react';
import {createPortal} from 'react-dom';
import {useCommittedRefInto} from '../hooks/useCommittedRef';
import type {BaseProps} from '../BaseProps';
import type {SearchableItem, SearchSource} from '../Typeahead/types';
import * as stylex from '@stylexjs/stylex';
import {
  colorVars,
  spacingVars,
  typeScaleVars,
  typographyVars,
} from '../theme/tokens.stylex';
import {mergeProps, isImeKeyEvent} from '../utils';
import {useTriggerMenu} from './useTriggerMenu';
import {
  useChatComposerTokensInternal,
  isCustomToken,
} from './useChatComposerTokens';
import {
  ensureCaretInside,
  insertTextAtCursor,
  isSelectionAtStart,
  isSelectionAtEnd,
  placeCaretAtEnd,
  getSelectionRangeInside,
  restoreSelectionRange,
} from './chatComposerSelection';
import {ChatPastedTextToken} from './ChatPastedTextToken';
import {
  useChatPasteAsToken,
  type UseChatPasteAsTokenReturn,
} from './useChatPasteAsToken';
import {Badge, type BadgeProps} from '../Badge';
import {useChatComposerContext} from './ChatContext';
import {
  KeyboardSurfaceContext,
  focusInKeyboardSurface,
} from './keyboardSurface';
import {themeProps} from '../utils/themeProps';
import {withholdCallerHandlers} from '../utils/disabledInteraction';
import type {EnterKeyHint} from '../Field/textEntryTraits';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import english from '../i18n/generated-english/Chat/ChatComposerInput.generated';

registerEnglishFallback(english);

const EDITABLE_OBSERVER_OPTIONS: MutationObserverInit = {
  childList: true,
  subtree: true,
  characterData: true,
};

type EditableSnapshot = {
  value: string;
  isEmpty: boolean;
};

// =============================================================================
// Types
// =============================================================================

/** Imperative handle exposed by ChatComposerInput via handleRef */
export interface ChatComposerInputHandle {
  /** Insert a token (badge chip) at the current cursor position */
  insertToken: (token: ChatComposerToken) => string | undefined;
  /** Expand a token — replace the token span with its serialized text value */
  expandToken: (id: string) => void;
  /** Insert plain text at the current cursor position */
  insertText: (text: string) => void;
  /** Focus the input */
  focus: () => void;
  /** Get the current serialized value */
  getValue: () => string;
}

/** Badge config for the common case \u2014 structured, simple, autocomplete-friendly */
export type ChatComposerTokenBadge = {
  /** Serialized value \u2014 what this token becomes in the onSubmit string */
  value: string;
} & Omit<BadgeProps, 'ref' | 'xstyle' | 'className' | 'style'>;

/** Custom render for the escape hatch \u2014 tooltips, hovercards, rich content */
export type ChatComposerTokenCustom = {
  /** Serialized value \u2014 what this token becomes in the onSubmit string */
  value: string;
  /** Full control over the token\u2019s rendered content */
  render: () => ReactNode;
};

/**
 * Token inserted into the contentEditable by a trigger menu.
 *
 * Two forms:
 * - **Badge config** (recommended): `{ value, label, variant?, icon? }` \u2014
 *   renders an Badge. Structured, themeable, autocomplete-friendly.
 * - **Custom render**: `{ value, render }` \u2014 full control via ReactNode.
 *   Use for tooltips, hovercards, or any content beyond a badge.
 */
export type ChatComposerToken =
  ChatComposerTokenBadge | ChatComposerTokenCustom;

export interface ChatComposerTokenElementProps extends BaseProps<HTMLSpanElement> {
  /** Ref forwarded to the token wrapper. */
  ref?: React.Ref<HTMLSpanElement>;
  /** Token rendered as a Badge or by its custom render function. */
  token: ChatComposerToken;
}

export type ChatComposerTriggerItem = SearchableItem;

export type ChatComposerTrigger = {
  /** Character that activates this trigger menu (e.g. '@', '/') */
  character: string;
  /**
   * Search source providing items for this trigger.
   * Reuses the same SearchSource interface as Typeahead \u2014
   * supports sync/async search, bootstrap, and cancel().
   *
   * Use `createStaticSource()` for static item lists,
   * or implement SearchSource for API-backed search.
   *
   * @example
   * ```
   * import {createStaticSource} from '@astryxdesign/core/Typeahead';
   * const mentionTrigger = {
   *   character: '@',
   *   searchSource: createStaticSource(users),
   *   onSelect: (item) => ({ value: `@${item.id}`, render: () => ... }),
   * };
   * ```
   */
  searchSource: SearchSource;
  /** How to render each item in the trigger menu */
  renderItem?: (item: SearchableItem) => ReactNode;
  /**
   * What to insert when an item is selected.
   * Return a string for plain text, or a Token for an inline chip.
   */
  onSelect: (item: SearchableItem) => string | ChatComposerToken;
  /**
   * Parse serialized tokens back into rendered tokens.
   * Used when loading a previous message for editing.
   */
  deserialize?: (value: string) => ChatComposerToken | null;
  /**
   * Content shown when the query matched nothing (`spec:AST-056` FR1).
   * Takes a `ReactNode`, so a dead end can carry a link or a create row.
   *
   * `null` means "not given", exactly as `undefined` does, so it falls
   * through to the default. Pass an empty string to render nothing.
   * @default 'No results'
   */
  emptySearchText?: ReactNode;
  /** Text shown during async search. @default 'Searching\u2026' */
  loadingText?: string;
  /** Accessible label for the menu. @default 'Suggestions' */
  menuLabel?: string;
  /**
   * Whether the query continues past spaces, for suggestions whose names have
   * spaces (e.g. "@María José García", "@Design Review: Q4"). The query then
   * runs until a line break or about 64 characters, and when nothing matches
   * the menu hides unless `emptySearchText` is set. When false, the query ends
   * at the first space.
   * @default false
   */
  hasMultiWordQuery?: boolean;
};

export interface ChatComposerInputProps extends Omit<
  BaseProps<HTMLDivElement>,
  'onChange' | 'onPaste' | 'onSubmit'
> {
  /** Ref forwarded to the root element. */
  ref?: React.Ref<HTMLDivElement>;
  /** Imperative handle ref for programmatic control. */
  handleRef?: React.Ref<ChatComposerInputHandle>;
  /** Controlled value */
  value?: string;
  /** Change handler */
  onChange?: (value: string) => void;
  /** Placeholder text. @default 'Type a message\u2026' */
  placeholder?: string;
  /** Max rows before scrolling. @default 8 */
  maxRows?: number;
  /** Trigger definitions for @ menus, / commands, etc. */
  triggers?: ChatComposerTrigger[];
  /**
   * Debounce delay in ms before triggering async search.
   * Set to 0 for immediate search.
   * @default 150
   */
  debounceMs?: number;
  /** Enable message history recall. @default true */
  hasHistory?: boolean;
  /** Accessible label. @default 'Message input' */
  label?: string;
  /** Disabled state. @default false */
  isDisabled?: boolean;
  /** Paste handler. Called with the plain text before insertion. Return true to handle the paste yourself (e.g. insert a token instead). */
  onPaste?: (
    event: ClipboardEvent<HTMLDivElement>,
    text: string,
  ) => boolean | void; // eslint-disable-line @typescript-eslint/no-invalid-void-type
  /**
   * Paste-as-token behavior. Defaults to converting pastes over 200 chars
   * into token chips. Pass a custom useChatPasteAsToken result to override,
   * or false to disable.
   */
  pasteAsToken?: UseChatPasteAsTokenReturn | false;
  /** File drop/paste handler */
  onFiles?: (files: File[]) => void;
  /** Submit handler (Enter without Shift) */
  onSubmit?: (value: string) => void;
  /**
   * Key-down handler invoked before the built-in Enter/history behavior
   * (but after an open trigger menu consumes the event).
   *
   * This is the seam for platform- or app-specific key handling:
   * - Call `event.preventDefault()` to suppress the default submit (e.g.
   *   let Enter insert a newline on a touch keyboard).
   * - Add behavior by acting on the event yourself (e.g. submit on
   *   Cmd/Ctrl+Enter) without calling `preventDefault()`, so the default
   *   handling still runs for other keys.
   *
   * IME composition is always respected regardless of this handler: Enter
   * never submits while a composition is in progress.
   */
  onKeyDown?: (event: KeyboardEvent<HTMLDivElement>) => void;
  /**
   * What the Return key of a touch keyboard says (the native
   * `enterkeyhint`). Enter sends the message, so the key says so: iOS shows
   * its Send key. When `onKeyDown` makes Enter insert a line break on touch
   * keyboards, pass `'enter'` so the key shows Return again.
   * @default 'send'
   */
  enterKeyHint?: EnterKeyHint;
}

// =============================================================================
// Styles
// =============================================================================

const LINE_HEIGHT_PX = 22;

const styles = stylex.create({
  root: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    minHeight: `${LINE_HEIGHT_PX}px`,
  },
  editable: {
    // The editable is a flex item that scrolls, so its automatic minimum
    // height is 0. An empty one can then lay out at 0px after a restyle,
    // and a click on the input no longer reaches it.
    minHeight: `${LINE_HEIGHT_PX}px`,
    outline: 'none',
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
    overflowY: 'auto',
    // The 16px floor is iOS-only: iOS Safari zooms the page when a focused
    // control sits under 16px, and only iOS WebKit implements
    // -webkit-touch-callout to key the coarse-pointer floor to it.
    fontSize: {
      default: typeScaleVars['--text-body-size'],
      '@media (pointer: coarse)': {
        '@supports (-webkit-touch-callout: none)': `max(1rem, ${typeScaleVars['--text-body-size']})`,
      },
    },
    lineHeight: `${LINE_HEIGHT_PX}px`,
    fontFamily: typographyVars['--font-family-body'],
    color: colorVars['--color-text-primary'],
    caretColor: colorVars['--color-accent'],
    paddingInline: spacingVars['--spacing-1'],
  },
  placeholder: {
    position: 'absolute',
    top: 0,
    insetInlineStart: 0,
    insetInlineEnd: 0,
    pointerEvents: 'none',
    color: colorVars['--color-text-secondary'],
    // Same iOS-only floor as the editable region it stands in for.
    fontSize: {
      default: typeScaleVars['--text-body-size'],
      '@media (pointer: coarse)': {
        '@supports (-webkit-touch-callout: none)': `max(1rem, ${typeScaleVars['--text-body-size']})`,
      },
    },
    lineHeight: `${LINE_HEIGHT_PX}px`,
    fontFamily: typographyVars['--font-family-body'],
    userSelect: 'none',
    paddingInline: spacingVars['--spacing-1'],
  },
  disabled: {
    opacity: 0.5,
    pointerEvents: 'none' as const,
  },
  tokenSpan: {
    display: 'inline-flex',
    alignItems: 'center',
    height: '1lh',
    verticalAlign: 'top',
  },
});

// =============================================================================
// Helpers
// =============================================================================

/** Select all text in a contentEditable element. */
function selectAll(el: HTMLElement): void {
  const selection = window.getSelection();
  if (!selection) {
    return;
  }
  const range = document.createRange();
  range.selectNodeContents(el);
  selection.removeAllRanges();
  selection.addRange(range);
}

function serialize(node: Node): string {
  let result = '';
  for (const child of Array.from(node.childNodes)) {
    if (child.nodeType === Node.TEXT_NODE) {
      result += child.textContent ?? '';
    } else if (child instanceof HTMLElement) {
      if (child.hasAttribute('data-astryx-token')) {
        result += child.getAttribute('data-astryx-token-value') ?? '';
      } else if (child.tagName === 'BR') {
        result += '\n';
      } else {
        result += serialize(child);
      }
    }
  }
  return result;
}

function readEditableSnapshot(editable: HTMLDivElement): EditableSnapshot {
  const text = serialize(editable);
  const hasTokens =
    editable.querySelector(
      '[data-astryx-token], [data-astryx-dictation-interim]',
    ) != null;
  const isEmpty = text.trim().length === 0 && !hasTokens;
  return {
    value: isEmpty ? '' : text,
    isEmpty,
  };
}

// =============================================================================
// Component
// =============================================================================

export function ChatComposerInput(props: ChatComposerInputProps) {
  const t = useComponentTranslator();
  const composerCtx = useChatComposerContext();
  const hasControlledValueProp = props.value !== undefined;

  const {
    ref,
    handleRef,
    value: controlledValue = composerCtx?.value,
    onChange: onChangeProp,
    placeholder: placeholderFromProps,
    maxRows = 8,
    triggers,
    debounceMs = 150,
    hasHistory = true,
    label: labelFromProps,
    isDisabled = composerCtx?.isDisabled ?? false,
    onPaste: onPasteProp,
    pasteAsToken: pasteAsTokenProp,
    onFiles,
    onSubmit = composerCtx?.onSubmit,
    onKeyDown: onKeyDownProp,
    enterKeyHint = 'send',
    xstyle,
    className,
    style,
    ...rest
  } = props;
  // Keep focus/blur observation available, but do not forward activation or
  // editing callbacks from the disabled root (including capture handlers).
  const rootProps = withholdCallerHandlers(rest, isDisabled);
  const label = labelFromProps ?? t('@astryx.chat.composerInput.label');
  const placeholder =
    placeholderFromProps ??
    composerCtx?.placeholder ??
    t('@astryx.chat.composer.placeholder');

  const composerOnChange = composerCtx?.onChange;
  const onChange = useCallback(
    (nextValue: string) => {
      if (hasControlledValueProp) {
        onChangeProp?.(nextValue);
        return;
      }
      composerOnChange?.(nextValue);
      if (onChangeProp !== composerOnChange) {
        onChangeProp?.(nextValue);
      }
    },
    [composerOnChange, hasControlledValueProp, onChangeProp],
  );

  const editableRef = useRef<HTMLDivElement>(null);
  const selfRef = useRef<ChatComposerInputHandle>(null);
  const [isEmpty, setIsEmpty] = useState(true);
  const historyRef = useRef<string[]>([]);
  const historyIndexRef = useRef(-1);
  const currentDraftRef = useRef('');
  // Emitted values that the parent has not committed yet, oldest first.
  // A parent commits them in order, so a value equal to the oldest one is
  // its echo, also after newer keystrokes. A resync then would move the
  // caret and drop the newer text. Only the oldest one matches, because a
  // parent can also set a later one on purpose, such as an empty draft.
  const pendingEchoesRef = useRef<string[]>([]);
  const controlledValueRef = useRef<string | undefined>(undefined);
  const queueEcho = useCallback((value: string) => {
    const committedValue = controlledValueRef.current;
    // Only a controlled parent echoes; an uncontrolled input keeps no queue.
    if (committedValue === undefined) {
      return;
    }
    const pendingEchoes = pendingEchoesRef.current;
    // A value equal to the one before it brings the parent no new render,
    // so it brings no echo.
    const valueBefore =
      pendingEchoes.length > 0
        ? pendingEchoes[pendingEchoes.length - 1]
        : committedValue;
    if (value !== valueBefore) {
      pendingEchoes.push(value);
    }
  }, []);
  // Trigger identity changes must not resync the DOM before a controlled echo.
  const restoreValueRef = useRef<(value: string) => void>(() => {});

  // Stable refs for imperative handle callbacks (avoid re-creating handle on every render)
  const insertTokenRef = useRef<
    (token: ChatComposerToken) => string | undefined
  >(() => undefined);
  const insertTextRef = useRef<(text: string) => void>(() => {});
  const expandTokenRef = useRef<(id: string) => void>(() => {});

  // Inside ChatLayout's keyboard surface, every touch route into the text
  // skips the browser's reveal. Elsewhere the browser's own focus applies.
  const isKeyboardSurface = use(KeyboardSurfaceContext);

  // A single handle object shared between the forwarded ref (via
  // `useImperativeHandle`) and `selfRef` (used by internal consumers
  // like paste-as-token). We can't rely on `useImperativeHandle`'s
  // factory to populate `selfRef` because React only runs that factory
  // when a parent attaches a ref — without this, paste-as-token would
  // silently no-op whenever `ChatComposerInput` is rendered without
  // a forwarded ref (e.g. inside `ChatComposer`).
  /**
   * Focus the editable and put the caret after the draft.
   *
   * A bare `focus()` is not enough: Chromium collapses the caret to the
   * start of the content, which is the one position where ArrowUp means
   * "recall history" — so focusing a composer that already holds a draft
   * would arm the next ArrowUp to replace it. Landing after the text is
   * also what a click on the composer's trailing space means.
   */
  /**
   * Focus the editable, keeping a caret or selection the user already has
   * inside it.
   *
   * A bare `focus()` is not enough on its own: Chromium collapses the caret
   * to the start of the content, which is the one position where ArrowUp
   * means "recall history" — so focusing a composer that already holds a
   * draft would arm the next ArrowUp to replace it. But a consumer calling
   * `focus()` to return the user to where they were must not have their
   * caret moved either, so an existing in-editor selection is captured
   * before focusing and restored after. Only when there is none does the
   * caret land after the draft.
   */
  const focusEditable = useCallback(() => {
    const editable = editableRef.current;
    if (!editable) {
      return;
    }
    // Read before focusing: `focus()` itself creates the offset-0 caret, so
    // asking afterwards cannot tell the user's own caret from the engine's.
    const existing = getSelectionRangeInside(editable);
    focusInKeyboardSurface(editable, isKeyboardSurface);
    if (existing) {
      restoreSelectionRange(existing);
      return;
    }
    placeCaretAtEnd(editable);
  }, [isKeyboardSurface]);

  /**
   * Focus the editable and put the caret after the draft, whatever the
   * selection was.
   *
   * This is the composer shell's click-to-focus path: clicking the empty
   * space after a draft means "put me after the text", so it overrides a
   * stale caret rather than restoring one.
   */
  const focusEditableAtEnd = useCallback(() => {
    const editable = editableRef.current;
    if (!editable) {
      return;
    }
    focusInKeyboardSurface(editable, isKeyboardSurface);
    placeCaretAtEnd(editable);
  }, [isKeyboardSurface]);

  const handle: ChatComposerInputHandle = {
    insertToken: (token: ChatComposerToken) => insertTokenRef.current(token),
    expandToken: (id: string) => expandTokenRef.current(id),
    insertText: (text: string) => insertTextRef.current(text),
    focus: focusEditable,
    getValue: () =>
      serialize(editableRef.current ?? document.createElement('div')),
  };
  selfRef.current = handle;
  useImperativeHandle(handleRef, () => handle);

  // Register a focus control with the composer shell so body-click-to-focus
  // works without the shell sniffing the input's DOM shape. Cleared on
  // unmount so the shell falls back cleanly if the input goes away.
  const inputControlRef = composerCtx?.inputControlRef;
  useEffect(() => {
    if (!inputControlRef) {
      return;
    }
    inputControlRef.current = {focus: focusEditableAtEnd};
    return () => {
      inputControlRef.current = null;
    };
  }, [inputControlRef, focusEditableAtEnd]);

  // Syncs the contentEditable DOM with the controlled `value`. The callback
  // changes with the value, so React calls it at each commit that changes the
  // value, before paint. The text and the empty state then change in the same
  // frame, and the placeholder never shows over the text.
  // React attaches the same node with the same callback again on a Suspense
  // or Activity reveal and in a StrictMode replay. Nothing changed then. A
  // sync would write the old value over an uncommitted draft.
  const mutationObserverRef = useRef<MutationObserver | null>(null);
  const isComposingRef = useRef(false);
  const hasDroppedMutationsRef = useRef(false);
  const lastExternalCompositionSnapshotRef = useRef<EditableSnapshot | null>(
    null,
  );
  const lastSnapshotRef = useRef<EditableSnapshot>({
    value: '',
    isEmpty: true,
  });
  const syncExternalMutationRef = useRef<() => boolean>(() => false);

  const lastSyncRef = useRef<{
    editable: HTMLDivElement | null;
    callback: unknown;
  }>({editable: null, callback: null});
  const editableCallbackRef = useCallback(
    (editable: HTMLDivElement | null) => {
      editableRef.current = editable;
      if (editable == null) {
        return;
      }
      const lastSync = lastSyncRef.current;
      if (
        lastSync.editable !== editable ||
        lastSync.callback !== editableCallbackRef
      ) {
        const isNewEditable = lastSync.editable !== editable;
        if (isNewEditable) {
          isComposingRef.current = false;
          hasDroppedMutationsRef.current = false;
          lastExternalCompositionSnapshotRef.current = null;
        }
        lastSyncRef.current = {editable, callback: editableCallbackRef};
        if (controlledValue !== undefined) {
          const pendingEchoes = pendingEchoesRef.current;
          if (pendingEchoes[0] === controlledValue) {
            pendingEchoes.shift();
          } else if (serialize(editable) !== controlledValue) {
            pendingEchoes.length = 0;
            isComposingRef.current = false;
            lastExternalCompositionSnapshotRef.current = null;
            const wasFocused = document.activeElement === editable;
            restoreValueRef.current(controlledValue);
            // Replacing the children moves any caret in the editable to offset 0.
            // If the editable had focus, put the caret at the end.
            // The next keystroke then appends.
            if (wasFocused) {
              placeCaretAtEnd(editable);
            }
            setIsEmpty(controlledValue.length === 0);
            lastSnapshotRef.current = readEditableSnapshot(editable);
            hasDroppedMutationsRef.current = false;
          } else {
            pendingEchoes.length = 0;
            lastSnapshotRef.current = readEditableSnapshot(editable);
          }
        } else if (isNewEditable) {
          lastSnapshotRef.current = readEditableSnapshot(editable);
        }
      }

      if (typeof MutationObserver === 'undefined') {
        return () => {
          editableRef.current = null;
        };
      }

      let observer = mutationObserverRef.current;
      if (observer == null) {
        observer = new MutationObserver(() => {
          syncExternalMutationRef.current();
        });
        mutationObserverRef.current = observer;
      }
      observer.observe(editable, EDITABLE_OBSERVER_OPTIONS);

      if (hasDroppedMutationsRef.current) {
        hasDroppedMutationsRef.current = false;
        queueMicrotask(() => {
          syncExternalMutationRef.current();
        });
      }

      return () => {
        if (observer.takeRecords().length > 0) {
          hasDroppedMutationsRef.current = true;
        }
        observer.disconnect();
        editableRef.current = null;
      };
    },
    [controlledValue],
  );

  const cleanupPortalsRef = useRef<(() => void) | null>(null);
  const emitChangeVersionRef = useRef(0);

  const emitChange = useCallback(() => {
    if (isDisabled || !editableRef.current) {
      return;
    }
    lastExternalCompositionSnapshotRef.current = null;
    const snapshot = readEditableSnapshot(editableRef.current);
    lastSnapshotRef.current = snapshot;
    queueEcho(snapshot.value);
    setIsEmpty(snapshot.isEmpty);
    emitChangeVersionRef.current += 1;
    mutationObserverRef.current?.takeRecords();
    onChange?.(snapshot.value);
    cleanupPortalsRef.current?.();
    mutationObserverRef.current?.takeRecords();
  }, [isDisabled, onChange, queueEcho]);

  // --- Token management (via hook) ---
  const tokens = useChatComposerTokensInternal({
    editableRef,
    onEmitChange: emitChange,
  });
  cleanupPortalsRef.current = tokens.cleanupPortals;
  const handleTokenKeyDown = tokens.handleKeyDown;
  useCommittedRefInto(controlledValueRef, controlledValue);
  useCommittedRefInto(restoreValueRef, (value: string) =>
    tokens.restoreValue(value, triggers),
  );

  // --- Paste-as-token (internal default) ---
  const defaultPasteAsToken = useChatPasteAsToken({inputRef: selfRef});
  const pasteAsToken: UseChatPasteAsTokenReturn | null =
    pasteAsTokenProp === false
      ? null
      : (pasteAsTokenProp ?? defaultPasteAsToken);

  const insertTextWithoutEmit = useCallback((text: string) => {
    const editable = editableRef.current;
    if (!editable) {
      return;
    }
    insertTextAtCursor(editable, text);
  }, []);

  const insertText = useCallback(
    (text: string) => {
      insertTextWithoutEmit(text);
      emitChange();
    },
    [emitChange, insertTextWithoutEmit],
  );

  const insertTokenWithoutEmit = tokens.insertToken;
  const insertToken = useCallback(
    (token: ChatComposerToken) => {
      const id = insertTokenWithoutEmit(token);
      if (id != null) {
        emitChange();
      }
      return id;
    },
    [emitChange, insertTokenWithoutEmit],
  );

  // A caller may retain a handle across renders. Resolve mutation permission
  // through the latest callbacks rather than the render that created it.
  insertTokenRef.current = isDisabled ? () => undefined : insertToken;
  insertTextRef.current = isDisabled ? () => {} : insertText;
  expandTokenRef.current = isDisabled ? () => {} : tokens.expandToken;

  // --- Trigger menu ---
  const triggerMenu = useTriggerMenu({
    triggers,
    editableRef,
    onInsertToken: tokens.insertToken,
    onInsertText: insertTextWithoutEmit,
    onEmitChange: emitChange,
    debounceMs,
  });

  const editorAriaProps =
    isDisabled && triggerMenu.ariaProps.role === 'combobox'
      ? {
          ...triggerMenu.ariaProps,
          'aria-expanded': false,
          'aria-controls': undefined,
          'aria-activedescendant': undefined,
        }
      : triggerMenu.ariaProps;

  // Syncs the trigger menu's pending searches with `isDisabled`.
  useEffect(() => {
    if (isDisabled && triggerMenu.state.isActive) {
      // Reset also cancels pending searches, so late results cannot reopen
      // suggestions after disablement or a subsequent re-enable.
      triggerMenu.reset();
    }
  }, [isDisabled, triggerMenu]);

  const handleInput = useCallback(() => {
    if (isDisabled) {
      return;
    }
    const externalCompSnapshot = lastExternalCompositionSnapshotRef.current;
    lastExternalCompositionSnapshotRef.current = null;
    if (externalCompSnapshot && editableRef.current) {
      const snapshot = readEditableSnapshot(editableRef.current);
      if (
        snapshot.value === externalCompSnapshot.value &&
        snapshot.isEmpty === externalCompSnapshot.isEmpty
      ) {
        triggerMenu.handleInput();
        return;
      }
    }
    emitChange();
    triggerMenu.handleInput();
  }, [isDisabled, emitChange, triggerMenu]);

  const syncExternalMutation = useCallback((): boolean => {
    const editable = editableRef.current;
    if (editable == null || isComposingRef.current) {
      return false;
    }
    const snapshot = readEditableSnapshot(editable);
    if (isDisabled) {
      lastSnapshotRef.current = snapshot;
      return false;
    }
    const prev = lastSnapshotRef.current;
    if (snapshot.value === prev.value) {
      if (snapshot.isEmpty !== prev.isEmpty) {
        lastSnapshotRef.current = snapshot;
        setIsEmpty(snapshot.isEmpty);
      }
      return false;
    }
    emitChange();
    if (document.activeElement === editable) {
      triggerMenu.handleInput();
    }
    return true;
  }, [emitChange, isDisabled, triggerMenu]);
  useCommittedRefInto(syncExternalMutationRef, syncExternalMutation);

  const handleCompositionStart = useCallback(() => {
    isComposingRef.current = true;
    lastExternalCompositionSnapshotRef.current = null;
  }, []);

  const handleCompositionEnd = useCallback(() => {
    isComposingRef.current = false;
    queueMicrotask(() => {
      if (isComposingRef.current || isDisabled || editableRef.current == null) {
        return;
      }
      syncExternalMutationRef.current();
      lastExternalCompositionSnapshotRef.current = lastSnapshotRef.current;
    });
  }, [isDisabled]);

  // A click inside the editor keeps the menu open, but it can move the caret
  // out of the query; the trigger is checked again at the new caret.
  const handleEditorClick = useCallback(() => {
    if (!isDisabled && triggerMenu.state.isActive) {
      triggerMenu.handleInput();
    }
  }, [isDisabled, triggerMenu]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (isDisabled) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
        }
        // Native selection, copying, and Tab navigation remain available.
        return;
      }
      // Let trigger menu consume the event first
      if (triggerMenu.handleKeyDown(e)) {
        return;
      }

      // Consumer passthrough — runs before built-in Enter/history handling.
      // A consumer can preventDefault() to fully own the keystroke.
      onKeyDownProp?.(e);
      if (e.defaultPrevented) {
        return;
      }

      if (handleTokenKeyDown(e)) {
        return;
      }

      if (e.key === 'Enter' && !e.shiftKey) {
        // Never submit mid-composition — an IME uses Enter to commit a
        // candidate. See utils/ime.ts for the full rationale.
        if (isImeKeyEvent(e.nativeEvent)) {
          return;
        }

        e.preventDefault();
        if (!editableRef.current) {
          return;
        }
        const text = serialize(editableRef.current).trim();
        if (!text) {
          return;
        }

        if (hasHistory) {
          historyRef.current.push(text);
          historyIndexRef.current = -1;
          currentDraftRef.current = '';
        }

        // Submitting ends any trigger query, including one dismissed with
        // Escape: no menu stays open, and no dismissal carries into the next
        // message.
        triggerMenu.reset();
        onSubmit?.(text);
        restoreValueRef.current('');
        setIsEmpty(true);
        queueEcho('');
        onChange?.('');
        return;
      }

      // History navigation (only when trigger menu is not active).
      // Recall only at the text boundaries so the caret can still move
      // between lines in a multi-line draft: ArrowUp recalls the
      // previous message when the caret is at the very start, ArrowDown
      // steps forward when it's at the very end. A recalled message is
      // shown fully selected (see `selectAll` below); that spans both
      // boundaries at once, so repeated presses keep stepping through
      // history. Mid-text, we bail before `preventDefault` and let the
      // browser move the caret up/down a line.
      if (hasHistory && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        if (!editableRef.current) {
          return;
        }
        const editable = editableRef.current;
        // Last-resort fallback for a caret we never placed: an engine that
        // leaves no Range inside the editable on focus, or a consumer that
        // focused the DOM node directly instead of through our focus
        // control. Place it where the focus control would have, so a
        // pending draft is never mistaken for a caret at the start. A no-op
        // whenever a real caret exists — including one the user moved.
        ensureCaretInside(editable);
        const isCollapsed = window.getSelection()?.isCollapsed ?? true;
        const atStart = isSelectionAtStart(editable);
        const atEnd = isSelectionAtEnd(editable);
        const canRecallPrev = atStart && (isCollapsed || atEnd);
        const canRecallNext = atEnd && (isCollapsed || atStart);
        if (e.key === 'ArrowUp' ? !canRecallPrev : !canRecallNext) {
          return;
        }

        const text = serialize(editable);
        const history = historyRef.current;
        if (history.length === 0) {
          return;
        }

        if (e.key === 'ArrowUp') {
          if (historyIndexRef.current === -1) {
            currentDraftRef.current = text;
          }
          const nextIndex =
            historyIndexRef.current === -1
              ? history.length - 1
              : Math.max(0, historyIndexRef.current - 1);
          historyIndexRef.current = nextIndex;
          restoreValueRef.current(history[nextIndex]);
          selectAll(editableRef.current);
          emitChange();
          e.preventDefault();
        } else if (e.key === 'ArrowDown' && historyIndexRef.current !== -1) {
          const nextIndex = historyIndexRef.current + 1;
          if (nextIndex >= history.length) {
            historyIndexRef.current = -1;
            restoreValueRef.current(currentDraftRef.current);
            if (currentDraftRef.current) {
              selectAll(editableRef.current);
            }
          } else {
            historyIndexRef.current = nextIndex;
            restoreValueRef.current(history[nextIndex]);
            selectAll(editableRef.current);
          }
          emitChange();
          e.preventDefault();
        }
      }
    },
    [
      isDisabled,
      hasHistory,
      onSubmit,
      onChange,
      emitChange,
      queueEcho,
      triggerMenu,
      onKeyDownProp,
      handleTokenKeyDown,
    ],
  );

  const handlePaste = useCallback(
    (e: ClipboardEvent<HTMLDivElement>) => {
      if (isDisabled) {
        e.preventDefault();
        return;
      }
      const editable = editableRef.current;
      if (!editable) {
        return;
      }

      // Place a caret at the end of the editable if the Selection has
      // no Range inside it — programmatic focus alone doesn't create
      // one in Chromium/Firefox.
      ensureCaretInside(editable);

      // Handle paste near/into tokens first
      if (tokens.handlePaste(e)) {
        return;
      }

      const files = Array.from(e.clipboardData.files);
      if (files.length > 0) {
        e.preventDefault();
        onFiles?.(files);
        return;
      }

      e.preventDefault();
      const text = e.clipboardData.getData('text/plain');

      // Consumer onPaste gets first refusal over plain text. Return true after
      // handling it so the built-in insertion paths do not run. A consumer may
      // use the observable imperative handle while handling the event; emit only
      // if that path did not already publish the change.
      const versionBeforeConsumer = emitChangeVersionRef.current;
      const handled = onPasteProp?.(e, text);
      if (handled) {
        if (emitChangeVersionRef.current === versionBeforeConsumer) {
          emitChange();
        }
        return;
      }

      // Paste-as-token: convert long pastes to token chips. The default
      // converter inserts through the handle, which publishes the change.
      const versionBeforeToken = emitChangeVersionRef.current;
      if (pasteAsToken?.onPaste(e, text)) {
        if (emitChangeVersionRef.current === versionBeforeToken) {
          emitChange();
        }
        return;
      }

      insertTextAtCursor(editable, text);
      emitChange();
    },
    [isDisabled, onFiles, onPasteProp, emitChange, tokens, pasteAsToken],
  );

  const handleDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    if (Array.from(e.dataTransfer.types).includes('Files')) {
      e.preventDefault();
    }
  }, []);

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      if (isDisabled) {
        e.preventDefault();
        return;
      }
      const files = Array.from(e.dataTransfer.files);
      if (files.length === 0) {
        return;
      }
      // File drops navigate the page by default. The input owns that drop
      // target even when no callback is supplied, so keep the user in place.
      e.preventDefault();
      onFiles?.(files);
    },
    [isDisabled, onFiles],
  );

  const maxHeight = maxRows * LINE_HEIGHT_PX;

  return (
    <div
      ref={ref}
      {...mergeProps(
        themeProps('chat-composer-input'),
        stylex.props(styles.root, isDisabled && styles.disabled, xstyle),
        className,
        style,
      )}
      {...rootProps}>
      {isEmpty && (
        <div {...stylex.props(styles.placeholder)} aria-hidden="true">
          {placeholder}
        </div>
      )}
      <div
        ref={editableCallbackRef}
        aria-label={label}
        aria-describedby={rest['aria-describedby']}
        // Explicit in both states: losing editability must not lose focus.
        tabIndex={0}
        contentEditable={!isDisabled}
        enterKeyHint={enterKeyHint}
        suppressContentEditableWarning
        onInput={handleInput}
        onCompositionStart={handleCompositionStart}
        onCompositionEnd={handleCompositionEnd}
        onClick={handleEditorClick}
        onKeyDown={handleKeyDown}
        onPaste={handlePaste}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        {...editorAriaProps}
        aria-disabled={isDisabled || undefined}
        {...mergeProps(stylex.props(styles.editable), {
          style: {maxHeight: `${maxHeight}px`},
        })}
      />
      {!isDisabled && triggerMenu.renderMenu()}
      {tokens.tokenPortals
        .filter(({span}) => span.isConnected)
        .map(({id, span, token}) =>
          createPortal(
            isCustomToken(token) ? (
              <span key={id}>{token.render()}</span>
            ) : token.value.length >
              (pasteAsToken === null ? Infinity : 200) ? (
              <ChatPastedTextToken
                key={id}
                text={token.value}
                onExpand={() => expandTokenRef.current(id)}
              />
            ) : (
              <Badge
                key={id}
                label={token.label}
                variant={token.variant}
                icon={token.icon}
              />
            ),
            span,
          ),
        )}
    </div>
  );
}

ChatComposerInput.displayName = 'ChatComposerInput';

// =============================================================================
// Token element helper (for custom rendering in stories/consumers)
// =============================================================================

export function ChatComposerTokenElement(props: ChatComposerTokenElementProps) {
  const {token, ref, xstyle, className, style, ...rest} = props;

  return (
    <span
      ref={ref}
      {...mergeProps(stylex.props(styles.tokenSpan, xstyle), className, style)}
      {...rest}
      data-astryx-token=""
      data-astryx-token-value={token.value}
      contentEditable={false}>
      {isCustomToken(token) ? (
        token.render()
      ) : (
        <Badge label={token.label} variant={token.variant} icon={token.icon} />
      )}
    </span>
  );
}

ChatComposerTokenElement.displayName = 'ChatComposerTokenElement';
