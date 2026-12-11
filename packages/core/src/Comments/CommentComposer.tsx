// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file CommentComposer.tsx
 * @input Uses React, StyleX, ChatComposer, ChatComposerInput, ChatSendButton,
 *   Popover, IconButton, Card, EmojiPicker, Typeahead's static source
 * @output Exports CommentComposer and its props, and the
 *   internal CommentComposerBase the family's threads and comments use
 * @position A comment's two-row composer: the input (growing to five lines,
 *   with typeahead triggers and pasted or dropped images) above its footer
 *   and Post. Standalone it is controlled; inside a CommentsProvider it is
 *   the new-comment composer, and inside a CommentThread the reply composer.
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Comments/index.ts (exports)
 * - /packages/core/src/Comments/CommentComposer.doc.mjs
 * - /packages/core/src/Comments/CommentComposerFooter.doc.mjs
 * - /packages/core/src/Comments/CommentComposerEmojiButton.doc.mjs
 */

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from 'react';
import {CommentComposerFooter} from './CommentComposerFooter';
import {ComposerContext, type ComposerScope} from './useCommentComposer';
import {isRenderable} from '../utils/isRenderable';
import * as stylex from '@stylexjs/stylex';
import type {BaseProps} from '../BaseProps';
import {Avatar} from '../Avatar/Avatar';
import {Card} from '../Card/Card';
import {ChatComposer} from '../Chat/ChatComposer';
import {
  ChatComposerInput,
  type ChatComposerInputHandle,
  type ChatComposerTrigger,
  type ChatComposerTriggerItem,
} from '../Chat/ChatComposerInput';
import {ChatSendButton} from '../Chat/ChatSendButton';
import {Icon} from '../Icon/Icon';
import {IconButton} from '../IconButton/IconButton';
import {HStack} from '../HStack/HStack';
import {StackItem} from '../Stack/StackItem';
import {VStack} from '../VStack/VStack';
import {Text} from '../Text/Text';
import {createStaticSource} from '../Typeahead/createStaticSource';
import {radiusVars, spacingVars} from '../theme/tokens.stylex';
import {mergeProps} from '../utils/mergeProps';
import {themeProps} from '../utils/themeProps';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import english from '../i18n/generated-english/Comments/CommentComposer.generated';
import {agentToken} from './CommentMarkdown';
import {
  AvatarSpacer,
  CommentAvatarFrame,
  ErrorBanner,
  MetadataActionLink,
  MetadataSeparator,
  QuotedPassage,
  type ErrorBannerContent,
} from './CommentParts';
import {
  hasBehavior,
  useOptionalCommentsContext,
  type CommentsBehavior,
} from './CommentsScope';
import {useOptionalCommentThreadContext} from './CommentThreadContext';
import {
  appendDraftBlock,
  appendDraftInline,
  imagesToMarkdown,
  replyComposerId,
} from './utils';
import type {
  CommentAgentCommand,
  CommentAnchor,
  CommentComposerContext,
  CommentHighlightColor,
  CommentUploadedImage,
} from './CommentsTypes';

registerEnglishFallback(english);

const styles = stylex.create({
  // Concentric with the composer: its container radius less its compact
  // padding is the inner radius.
  quoteCard: {
    borderRadius: radiusVars['--radius-inner'],
  },
  // A reply composer sits a wide gap under the thread's last row; the rows
  // above it already keep a narrow one.
  replyRow: {
    marginBlockStart: `calc(${spacingVars['--spacing-8']} - ${spacingVars['--spacing-2']})`,
  },
});

// ChatComposer's themeable radius variable, set on its frame so the body and
// its concentric inner radius both follow: comment composers use the
// container radius instead of the rounder chat radius.
const COMPOSER_RADIUS_STYLE: CSSProperties & Record<`--${string}`, string> = {
  '--_chat-composer-radius': radiusVars['--radius-container'],
};

/* The picker's width is the Popover's, which the Popover clamps to the room
   beside its trigger; the picker fills whatever it gets. */

/* Clicks on these keep their own meaning inside the composer; a click anywhere
   else in it focuses the input. */
const COMPOSER_CONTROL_SELECTOR = [
  'a[href]',
  'button',
  'input',
  'label',
  'select',
  'textarea',
  '[contenteditable="true"]',
  '[role="button"]',
  '[role="link"]',
  '[role="menuitem"]',
  '[role="tab"]',
  '[role="textbox"]',
].join(', ');
/* A layer the composer opens (the picker, a tooltip) renders inside it but is
   not part of its typing surface. */
const COMPOSER_LAYER_SELECTOR = '[popover], [role="dialog"]';

const NO_TRIGGERS: ReadonlyArray<ChatComposerTrigger> = [];
const NO_AGENT_COMMANDS: ReadonlyArray<CommentAgentCommand> = [];

type AgentCommandItem = ChatComposerTriggerItem & {
  auxiliaryData: CommentAgentCommand;
};

function AgentCommandOption({agent}: {agent: CommentAgentCommand}) {
  const t = useComponentTranslator();
  return (
    <HStack gap={2} align="center">
      <Avatar
        name={agent.name}
        src={agent.logoUrl}
        size="sm"
        shape="rounded"
        tooltip={false}
      />
      <VStack gap={0.5}>
        <Text weight="semibold">
          {t('@astryx.commentComposer.agentCommandUsage', {
            command: agent.command,
          })}
        </Text>
        <Text type="supporting" color="secondary">
          {t('@astryx.commentComposer.agentCommandSummary', {
            name: agent.name,
            description: agent.description,
          })}
        </Text>
      </VStack>
    </HStack>
  );
}

function renderAgentCommandItem(item: ChatComposerTriggerItem): ReactNode {
  return (
    <AgentCommandOption agent={(item as AgentCommandItem).auxiliaryData} />
  );
}

/** The `/` menu of the agents a comment can address, or null for none. */
function useAgentCommandTrigger(
  agents: ReadonlyArray<CommentAgentCommand>,
): ChatComposerTrigger | null {
  const t = useComponentTranslator();
  const noAgentsText = t('@astryx.commentComposer.noAgents');
  const agentsLabel = t('@astryx.commentComposer.agents');
  return useMemo(() => {
    if (agents.length === 0) {
      return null;
    }
    const items: AgentCommandItem[] = agents.map(agent => ({
      id: agent.command,
      label: `/${agent.command}`,
      auxiliaryData: agent,
    }));
    return {
      character: '/',
      searchSource: createStaticSource(items, {
        keywords: item => [item.auxiliaryData.command, item.auxiliaryData.name],
      }),
      renderItem: renderAgentCommandItem,
      onSelect: item => agentToken((item as AgentCommandItem).auxiliaryData),
      emptySearchResultsText: noAgentsText,
      menuLabel: agentsLabel,
    };
  }, [agents, agentsLabel, noAgentsText]);
}

/** Props the family's threads and comments pass to their composers. */
export interface CommentComposerBaseProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (value: string) => void;
  placeholder: string;
  label?: string;
  isSubmitting: boolean;
  error?: string;
  /** Adds a Retry action to `error`'s Banner. */
  onRetryError?: () => void;
  onCancel?: () => void;
  contextLabel?: string;
  context: CommentComposerContext;
  anchor?: CommentAnchor;
  onAnchorDismiss?: () => void;
  highlightColor: CommentHighlightColor;
  onUploadImages?: (
    files: ReadonlyArray<File>,
  ) =>
    | ReadonlyArray<CommentUploadedImage>
    | Promise<ReadonlyArray<CommentUploadedImage>>;
  triggers: ReadonlyArray<ChatComposerTrigger>;
  agentCommands: ReadonlyArray<CommentAgentCommand>;
  /** The footer's content; the default footer holds the attach button. */
  children?: ReactNode;
  /** Product controls after the footer's content. */
  controls?: ReactNode;
  /** Focuses the input whenever it changes, e.g. when Reply opens it. */
  focusKey?: string;
  /** Reports an upload in flight, so a thread can hold its other actions. */
  onActionPendingChange?: (isPending: boolean) => void;
  rootRef?: Ref<HTMLElement>;
  rootProps?: Omit<BaseProps<HTMLElement>, 'onChange' | 'onSubmit'>;
}

/** The composer every Comments surface shares. */
export function CommentComposerBase({
  anchor,
  agentCommands,
  children,
  context,
  contextLabel,
  controls,
  error,
  focusKey,
  highlightColor,
  isSubmitting,
  label,
  onActionPendingChange,
  onAnchorDismiss,
  onCancel,
  onChange,
  onRetryError,
  onSubmit,
  onUploadImages,
  placeholder,
  rootProps,
  rootRef,
  triggers: hostTriggers,
  value,
}: CommentComposerBaseProps) {
  const t = useComponentTranslator();
  const agentCommandTrigger = useAgentCommandTrigger(agentCommands);
  const triggers = useMemo(
    () =>
      agentCommandTrigger == null
        ? [...hostTriggers]
        : [...hostTriggers, agentCommandTrigger],
    [agentCommandTrigger, hostTriggers],
  );
  // The host owns these props, so no handler here sees each change. Each ref
  // is written at commit: a render React discards must not leave its value.
  const latestValueRef = useRef(value);
  // Syncs the handlers' draft with the committed `value`.
  useLayoutEffect(() => {
    latestValueRef.current = value;
  });
  const isMountedRef = useRef(true);
  const actionPendingRef = useRef(false);
  // The latest callback, read when reporting. An inline callback is new on
  // every render; depending on it would re-run the unmount cleanup below on
  // each render and leave the composer busy after its upload ends.
  const onActionPendingChangeRef = useRef(onActionPendingChange);
  // Syncs the reporting callback with the committed prop.
  useLayoutEffect(() => {
    onActionPendingChangeRef.current = onActionPendingChange;
  });
  const isSubmittingRef = useRef(isSubmitting);
  // Syncs the busy guard with the committed `isSubmitting`.
  useLayoutEffect(() => {
    isSubmittingRef.current = isSubmitting;
  });
  const imageInputRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<ChatComposerInputHandle | null>(null);
  const composerRootRef = useRef<HTMLElement | null>(null);
  // The caret the viewer left in the input before a picker took focus.
  const savedCaretRef = useRef<Range | null>(null);
  // Focus lands once per `focusKey`, when the input attaches: the handle ref
  // re-attaches on commits, and the last key focused guards against a repeat.
  const focusedKeyRef = useRef<string | undefined>(undefined);
  const attachInput = useCallback(
    (handle: ChatComposerInputHandle | null) => {
      inputRef.current = handle;
      if (focusKey == null) {
        focusedKeyRef.current = undefined;
      } else if (handle != null && focusedKeyRef.current !== focusKey) {
        focusedKeyRef.current = focusKey;
        handle.focus();
      }
    },
    [focusKey],
  );
  const attachRoot = useCallback(
    (element: HTMLElement | null) => {
      composerRootRef.current = element;
      if (typeof rootRef === 'function') {
        rootRef(element);
      } else if (rootRef != null) {
        rootRef.current = element;
      }
    },
    [rootRef],
  );
  const [actionError, setActionError] = useState<ErrorBannerContent>();
  // Counts action failures so each one mounts its own Banner: a second failure
  // with the same words is a new occasion and is announced again.
  const [actionErrorSerial, setActionErrorSerial] = useState(0);
  const reportActionError = (content: ErrorBannerContent) => {
    setActionError(content);
    setActionErrorSerial(serial => serial + 1);
  };
  const [isActionPending, setIsActionPending] = useState(false);

  const updateActionPending = useCallback((nextPending: boolean) => {
    if (actionPendingRef.current === nextPending) {
      return;
    }
    actionPendingRef.current = nextPending;
    setIsActionPending(nextPending);
    onActionPendingChangeRef.current?.(nextPending);
  }, []);
  // Tracks mount for the upload's async completion, and on unmount releases
  // the host's pending-action hold, which the upload's finally skips once
  // unmounted.
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (actionPendingRef.current) {
        actionPendingRef.current = false;
        onActionPendingChangeRef.current?.(false);
      }
    };
  }, []);

  const uploadImages = async (files: ReadonlyArray<File>) => {
    if (onUploadImages == null || files.length === 0) {
      return;
    }
    setActionError(undefined);
    try {
      const uploaded = await onUploadImages(files);
      if (!isMountedRef.current) {
        return;
      }
      const markdown = imagesToMarkdown(
        uploaded,
        t('@astryx.commentComposer.imageAlt'),
      );
      if (markdown !== '') {
        onChange(appendDraftBlock(latestValueRef.current, markdown));
      }
    } catch {
      if (isMountedRef.current) {
        reportActionError({
          title: t('@astryx.commentComposer.uploadFailed'),
          actionLabel: t('@astryx.comments.retry'),
          onAction: () => beginImageUpload(files),
        });
      }
    } finally {
      if (isMountedRef.current) {
        updateActionPending(false);
      }
    }
  };

  // The picker, a paste, and a drop all arrive here. A busy composer starts
  // no upload, so none of them can add images to a draft in flight.
  const beginImageUpload = (files: ReadonlyArray<File>) => {
    if (
      onUploadImages == null ||
      files.length === 0 ||
      isSubmittingRef.current ||
      actionPendingRef.current
    ) {
      return;
    }
    const images = files.filter(file => file.type.startsWith('image/'));
    if (images.length !== files.length) {
      reportActionError({
        title: t('@astryx.commentComposer.imagesOnly'),
        actionLabel: t('@astryx.commentComposer.chooseImages'),
        onAction: () => {
          // The picker input is never natively disabled, so its click() would
          // open the file chooser while busy and the busy guard would drop
          // the pick.
          if (isSubmittingRef.current || actionPendingRef.current) {
            return;
          }
          imageInputRef.current?.click();
        },
      });
      return;
    }
    updateActionPending(true);
    void uploadImages(images);
  };

  // Busy states never disable the input: a disabled contenteditable drops
  // focus to <body> mid-submit. Duplicate submits are refused here instead.
  const isBusy = isSubmitting || isActionPending;
  const submitInput = (nextValue: string) => {
    if (isBusy || nextValue.trim() === '') {
      return;
    }
    onSubmit(nextValue);
  };

  const editableOf = () =>
    composerRootRef.current?.querySelector<HTMLElement>(
      '[contenteditable="true"]',
    ) ?? null;
  // eslint-disable-next-line @eslint-react/no-unstable-context-value -- the parts inside read this render's state
  const composerScope: ComposerScope = {
    value,
    setValue: onChange,
    insertText: text => {
      const editable = editableOf();
      const input = inputRef.current;
      const saved = savedCaretRef.current;
      savedCaretRef.current = null;
      if (editable == null || input == null) {
        onChange(appendDraftInline(latestValueRef.current, text));
        return;
      }
      // Put the caret back where the viewer left it, then insert there.
      if (saved != null && editable.contains(saved.startContainer)) {
        const selection = editable.ownerDocument.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(saved);
      }
      input.insertText(text);
    },
    submit: () => submitInput(latestValueRef.current),
    isSubmitting,
    isBusy,
    context,
    canUploadImages: onUploadImages != null,
    chooseImages: () => imageInputRef.current?.click(),
    rememberCaret: () => {
      const editable = editableOf();
      const selection = editable?.ownerDocument.getSelection();
      savedCaretRef.current =
        editable != null &&
        selection != null &&
        selection.rangeCount > 0 &&
        editable.contains(selection.getRangeAt(0).startContainer)
          ? selection.getRangeAt(0).cloneRange()
          : null;
    },
    focusInput: () => inputRef.current?.focus(),
  };

  const errorBanner: ErrorBannerContent | undefined =
    error != null
      ? {
          title: error,
          actionLabel:
            onRetryError != null ? t('@astryx.comments.retry') : undefined,
          onAction: onRetryError,
        }
      : actionError;

  const {
    xstyle,
    className,
    style,
    onClick: onRootClick,
    ...restRootProps
  } = rootProps ?? {};
  const isInThread = context.kind !== 'comment';
  return (
    <ComposerContext value={composerScope}>
      <VStack
        ref={attachRoot}
        gap={2}
        width="100%"
        aria-busy={isBusy || undefined}
        // A composer can sit inside a list's log. The viewer's own typing
        // must not reach the log's announcements, so the composer's error
        // Banner announces itself.
        aria-live="off"
        {...restRootProps}
        {...mergeProps(
          themeProps('comment-composer'),
          stylex.props(xstyle),
          className,
          style,
        )}
        onClick={event => {
          onRootClick?.(event);
          // Inside a thread, the click stays in the composer. A press on a
          // reply composer's empty space would otherwise reach the thread and
          // collapse it.
          if (isInThread) {
            event.stopPropagation();
          }
          const target = event.target as Element;
          if (
            target.closest(COMPOSER_CONTROL_SELECTOR) == null &&
            target.closest(COMPOSER_LAYER_SELECTOR) == null
          ) {
            inputRef.current?.focus();
          }
        }}>
        {context.kind === 'edit' && isRenderable(contextLabel) && (
          <HStack gap={1} align="center" wrap="wrap">
            <Text type="supporting" color="secondary">
              {contextLabel}
            </Text>
            {onCancel != null && (
              <>
                <MetadataSeparator type="supporting" />
                <MetadataActionLink
                  label={t('@astryx.commentComposer.cancel')}
                  isDisabled={isBusy}
                  onClick={onCancel}
                />
              </>
            )}
          </HStack>
        )}
        <VStack gap={1} width="100%" aria-busy={isBusy || undefined}>
          {errorBanner != null && (
            <ErrorBanner
              key={error != null ? 'error' : `action-${actionErrorSerial}`}
              content={errorBanner}
              announcesItself
              // The Banner unmounts once the retry starts; keep focus in the input.
              onBeforeAction={() => inputRef.current?.focus()}
            />
          )}
          <ChatComposer
            value={value}
            onChange={onChange}
            onSubmit={submitInput}
            placeholder={placeholder}
            density="compact"
            elevation="none"
            style={COMPOSER_RADIUS_STYLE}
            input={
              <VStack gap={1} width="100%">
                {/* The quoted passage leads the new comment, in a muted card. */}
                {anchor != null && (
                  <Card
                    variant="muted"
                    elevation="none"
                    padding={2}
                    width="100%"
                    xstyle={styles.quoteCard}>
                    <HStack gap={1} align="start" width="100%">
                      <StackItem size="fill">
                        <QuotedPassage
                          quote={anchor.quote}
                          highlightColor={highlightColor}
                        />
                      </StackItem>
                      {onAnchorDismiss != null && (
                        <IconButton
                          label={t('@astryx.commentComposer.removeQuote')}
                          tooltip={t('@astryx.commentComposer.removeQuote')}
                          variant="ghost"
                          size="sm"
                          icon={<Icon icon="close" />}
                          onClick={onAnchorDismiss}
                        />
                      )}
                    </HStack>
                  </Card>
                )}
                <ChatComposerInput
                  handleRef={attachInput}
                  value={value}
                  onChange={onChange}
                  onSubmit={submitInput}
                  placeholder={placeholder}
                  triggers={triggers}
                  hasHistory={false}
                  pasteAsToken={false}
                  maxRows={5}
                  onFiles={
                    onUploadImages != null ? beginImageUpload : undefined
                  }
                  label={label ?? placeholder}
                />
              </VStack>
            }
            footerActions={
              <>
                {onUploadImages != null && (
                  // FileInput has no icon-only trigger.
                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    hidden
                    onChange={event => {
                      const files = Array.from(event.currentTarget.files ?? []);
                      event.currentTarget.value = '';
                      if (isBusy) {
                        return;
                      }
                      beginImageUpload(files);
                    }}
                  />
                )}
                {children ?? <CommentComposerFooter />}
                {controls}
              </>
            }
            sendButton={
              <ChatSendButton
                size="sm"
                // While a post is in flight Post stays focusable and refuses a
                // second press (submitInput guards it); the composer reports
                // busy. It disables only for an empty draft.
                isDisabled={value.trim() === ''}
                onSend={() => {
                  // Post disables once the draft clears; keep focus in the input.
                  inputRef.current?.focus();
                  submitInput(latestValueRef.current);
                }}
              />
            }
          />
        </VStack>
      </VStack>
    </ComposerContext>
  );
}

export interface CommentComposerProps extends Omit<
  BaseProps<HTMLElement>,
  'onChange' | 'onSubmit'
> {
  /** Ref forwarded to the root element. */
  ref?: Ref<HTMLElement>;
  /**
   * The draft, controlled. Pass it with `onChange` and `onSubmit` for a
   * composer you run yourself. Omit it inside a `CommentsProvider` or
   * `CommentList`, which then owns the new-comment draft, or inside a
   * `CommentThread`, which owns the reply draft. Inside a provider, list or
   * thread, each other prop you pass wins over theirs for this composer, and
   * each one you omit is read from them.
   */
  value?: string;
  onChange?: (value: string) => void;
  /**
   * Posts the draft: Enter, or the Post button. Empty drafts never post.
   * Optional; read from a surrounding `CommentsProvider` (`onSubmit`) when
   * omitted.
   */
  onSubmit?: (value: string) => void;
  /**
   * Placeholder of the input. Optional; read from a surrounding
   * `CommentsProvider` (`composerPlaceholder`) when omitted, else the
   * localized "Write a comment…".
   */
  placeholder?: string;
  /** Accessible name of the input. Defaults to the placeholder. */
  label?: string;
  /**
   * Holds Post and the footer's buttons while a post is in flight. Optional;
   * read from a surrounding `CommentsProvider` when omitted.
   */
  isSubmitting?: boolean;
  /** Shows an error Banner above the composer. */
  error?: string;
  /** Adds Retry to the error Banner. */
  onRetry?: () => void;
  /**
   * The passage a new inline comment attaches to, quoted above the input.
   * A passage that arrives while the composer is on screen takes focus.
   */
  anchor?: CommentAnchor;
  /** Adds Remove quoted text to the quoted passage. */
  onAnchorDismiss?: () => void;
  /**
   * The palette color the host highlights passages in. Optional; read from a
   * surrounding `CommentsProvider` when omitted. @default 'yellow'
   */
  highlightColor?: CommentHighlightColor;
  /**
   * Uploads images attached, pasted, or dropped in the input, and appends the
   * stored images to the draft as Markdown. Adds the attach button.
   * Optional; read from a surrounding `CommentsProvider` when omitted.
   */
  onUploadImages?: (
    files: ReadonlyArray<File>,
  ) =>
    | ReadonlyArray<CommentUploadedImage>
    | Promise<ReadonlyArray<CommentUploadedImage>>;
  /**
   * Typeahead triggers, such as an `@` people search. Optional; read from a
   * surrounding `CommentsProvider` (`composerTriggers`) when omitted.
   */
  triggers?: ReadonlyArray<ChatComposerTrigger>;
  /**
   * Agents the comment can address: typing `/` lists them. Optional; read
   * from a surrounding `CommentsProvider` when omitted.
   */
  agentCommands?: ReadonlyArray<CommentAgentCommand>;
  /**
   * The composer's footer, usually a `CommentComposerFooter` with the pieces
   * you compose, such as an emoji button. Without it, the footer holds the
   * attach button alone.
   */
  children?: ReactNode;
  /**
   * Your own controls after the footer, before Post, such as a choice your
   * app reads when the comment posts. Keep it to one short control: the
   * footer does not wrap.
   */
  controls?: ReactNode;
}

function useMountedAnchorFocusKey(anchor: CommentAnchor | undefined) {
  // An anchor the composer mounts with is restored state, not a selection
  // the viewer just made, so it shows without moving focus; an anchor that
  // arrives while the composer is on screen takes focus.
  const [mountedAnchorQuote, setMountedAnchorQuote] = useState(anchor?.quote);
  if (mountedAnchorQuote != null && anchor?.quote !== mountedAnchorQuote) {
    setMountedAnchorQuote(undefined);
  }
  return anchor != null && anchor.quote !== mountedAnchorQuote
    ? `anchor:${anchor.quote}`
    : undefined;
}

/**
 * A comment composer: a growing input with typeahead triggers and image
 * paste, above its footer and Post. Standalone it is controlled: the host
 * owns the draft and clears it once the comment posts. Inside a
 * `CommentsProvider` or `CommentList` it writes new comments, and inside a
 * `CommentThread` it writes the thread's replies, with the draft and posting
 * theirs.
 *
 * @example
 * ```
 * <CommentComposer value={draft} onChange={setDraft} onSubmit={post} />
 * ```
 */
export function CommentComposer({
  value,
  onChange,
  onSubmit,
  placeholder,
  label,
  isSubmitting,
  error,
  onRetry,
  anchor,
  onAnchorDismiss,
  highlightColor,
  onUploadImages,
  triggers,
  agentCommands,
  children,
  controls,
  ref,
  xstyle,
  className,
  style,
  ...rest
}: CommentComposerProps) {
  const rootProps = {...rest, xstyle, className, style};
  const t = useComponentTranslator();
  const providerScope = useOptionalCommentsContext();
  const thread = useOptionalCommentThreadContext();
  const focusKey = useMountedAnchorFocusKey(anchor);
  const commentContext: CommentComposerContext =
    anchor != null ? {kind: 'comment', anchor} : {kind: 'comment'};
  // Each prop this composer gets wins over its provider's value for it.
  const ownBehavior: CommentsBehavior = {
    composerPlaceholder: placeholder,
    highlightColor,
    composerTriggers: triggers,
    agentCommands,
    isSubmitting,
    onUploadImages:
      onUploadImages == null ? undefined : async files => onUploadImages(files),
    onSubmit: onSubmit == null ? undefined : content => onSubmit(content),
  };
  const scope =
    providerScope != null && hasBehavior(ownBehavior)
      ? providerScope.withBehavior(ownBehavior)
      : providerScope;

  if (scope == null) {
    return (
      <CommentComposerBase
        value={value ?? ''}
        onChange={onChange ?? (() => {})}
        onSubmit={onSubmit ?? (() => {})}
        placeholder={placeholder ?? t('@astryx.commentComposer.placeholder')}
        label={label}
        isSubmitting={isSubmitting ?? false}
        error={error}
        onRetryError={onRetry}
        context={commentContext}
        anchor={anchor}
        onAnchorDismiss={onAnchorDismiss}
        highlightColor={highlightColor ?? 'yellow'}
        onUploadImages={onUploadImages}
        triggers={triggers ?? NO_TRIGGERS}
        agentCommands={agentCommands ?? NO_AGENT_COMMANDS}
        focusKey={focusKey}
        controls={controls}
        rootRef={ref}
        rootProps={rootProps}>
        {children}
      </CommentComposerBase>
    );
  }

  const placeholderFor = (fallback: string) =>
    scope.composerPlaceholder ?? fallback;
  const uploadImagesFor = (context: CommentComposerContext) =>
    scope.onUploadImages == null
      ? undefined
      : async (files: ReadonlyArray<File>) =>
          scope.onUploadImages?.(files, context) ?? [];

  if (value !== undefined) {
    // The host owns this draft; the provider gives what the composer lacks.
    return (
      <CommentComposerBase
        value={value}
        onChange={onChange ?? (() => {})}
        onSubmit={
          onSubmit ?? (next => scope.submitComment(next, commentContext))
        }
        placeholder={placeholderFor(t('@astryx.commentComposer.placeholder'))}
        label={label}
        isSubmitting={scope.isSubmitting}
        error={error}
        onRetryError={onRetry}
        context={commentContext}
        anchor={anchor}
        onAnchorDismiss={onAnchorDismiss}
        highlightColor={scope.highlightColor}
        onUploadImages={uploadImagesFor(commentContext)}
        triggers={scope.composerTriggers ?? NO_TRIGGERS}
        agentCommands={scope.agentCommands}
        focusKey={focusKey}
        controls={controls}
        rootRef={ref}
        rootProps={rootProps}>
        {children}
      </CommentComposerBase>
    );
  }

  if (scope.mode === 'read-only' || !scope.can.submit) {
    return null;
  }

  if (thread != null) {
    const target = scope.replyTarget;
    if (
      !thread.isOpen ||
      target == null ||
      target.parentId !== thread.thread.id
    ) {
      return null;
    }
    const replyContext: CommentComposerContext = {
      kind: 'reply',
      parentCommentId: thread.thread.id,
      repliedToCommentId: target.comment.id,
    };
    return (
      <HStack
        id={replyComposerId(thread.thread.id)}
        gap={2}
        align="start"
        width="100%"
        xstyle={styles.replyRow}>
        {scope.currentUser != null ? (
          <CommentAvatarFrame user={scope.currentUser} />
        ) : (
          <AvatarSpacer />
        )}
        <StackItem size="fill">
          <CommentComposerBase
            context={replyContext}
            value={scope.replyDraft}
            onChange={scope.changeReplyDraft}
            onSubmit={next => scope.submitReply(thread.thread.id, next)}
            placeholder={placeholderFor(
              t('@astryx.comments.replyPlaceholder', {
                name: target.comment.author.name,
              }),
            )}
            label={label}
            contextLabel={t('@astryx.comments.replyingContext', {
              name: target.comment.author.name,
            })}
            focusKey={
              target.focusRequestId == null
                ? undefined
                : `reply-${target.comment.id}-${target.focusRequestId}`
            }
            isSubmitting={scope.isSubmitting}
            error={error ?? scope.replyError}
            onRetryError={
              error != null
                ? onRetry
                : scope.replyError != null
                  ? () => scope.submitReply(thread.thread.id, scope.replyDraft)
                  : undefined
            }
            highlightColor={scope.highlightColor}
            triggers={scope.composerTriggers ?? NO_TRIGGERS}
            agentCommands={scope.agentCommands}
            onActionPendingChange={scope.composerActionPendingChange}
            onUploadImages={uploadImagesFor(replyContext)}
            controls={controls}
            rootRef={ref}
            rootProps={rootProps}>
            {children}
          </CommentComposerBase>
        </StackItem>
      </HStack>
    );
  }

  return (
    <CommentComposerBase
      context={commentContext}
      anchor={anchor}
      onAnchorDismiss={onAnchorDismiss}
      focusKey={focusKey}
      value={scope.commentDraft}
      onChange={next => scope.changeCommentDraft(next, commentContext)}
      onSubmit={next => scope.submitComment(next, commentContext)}
      placeholder={placeholderFor(t('@astryx.commentComposer.placeholder'))}
      label={label}
      isSubmitting={scope.isSubmitting}
      error={error ?? scope.commentError}
      onRetryError={
        error != null
          ? onRetry
          : scope.commentError != null
            ? () => scope.submitComment(scope.commentDraft, commentContext)
            : undefined
      }
      highlightColor={scope.highlightColor}
      triggers={scope.composerTriggers ?? NO_TRIGGERS}
      agentCommands={scope.agentCommands}
      onActionPendingChange={scope.composerActionPendingChange}
      onUploadImages={uploadImagesFor(commentContext)}
      controls={controls}
      rootRef={ref}
      rootProps={rootProps}>
      {children}
    </CommentComposerBase>
  );
}

CommentComposer.displayName = 'CommentComposer';
