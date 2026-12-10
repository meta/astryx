// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file CommentComposer.tsx
 * @input Uses React, StyleX, ChatComposer, ChatComposerInput, ChatSendButton,
 *   Popover, IconButton, Card, EmojiPicker, Typeahead's static source
 * @output Exports CommentComposer, CommentComposerFooter,
 *   CommentComposerEmojiButton, useCommentComposer and their types, and the
 *   internal CommentComposerBase the family's threads and comments use
 * @position A comment's two-row composer: the input (growing to five lines,
 *   with typeahead triggers and pasted or dropped images) above its footer
 *   and Post. Standalone it is controlled; inside a CommentsProvider it is
 *   the new-comment composer, and inside a CommentThread the reply composer.
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/lab/src/Comments/index.ts (exports)
 * - /packages/lab/src/Comments/CommentComposer.doc.mjs
 * - /packages/lab/src/Comments/CommentComposerFooter.doc.mjs
 * - /packages/lab/src/Comments/CommentComposerEmojiButton.doc.mjs
 */

import {
  createContext,
  use,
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
import * as stylex from '@stylexjs/stylex';
import type {BaseProps} from '@astryxdesign/core';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Card} from '@astryxdesign/core/Card';
import {
  ChatComposer,
  ChatComposerInput,
  ChatSendButton,
  type ChatComposerInputHandle,
  type ChatComposerTrigger,
  type ChatComposerTriggerItem,
} from '@astryxdesign/core/Chat';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout';
import {Popover} from '@astryxdesign/core/Popover';
import {Text} from '@astryxdesign/core/Text';
import {createStaticSource} from '@astryxdesign/core/Typeahead';
import {radiusVars, spacingVars} from '@astryxdesign/core/theme/tokens.stylex';
import {mergeProps, themeProps} from '@astryxdesign/core/utils';
import {useTranslator} from '@astryxdesign/core/i18n';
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
import {useOptionalCommentsContext} from './CommentsScope';
import {useOptionalCommentThreadContext} from './CommentThreadContext';
import {CommentIcon} from './icons';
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
} from './types';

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
const PICKER_WIDTH = `calc(${spacingVars['--spacing-8']} * 11)`;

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

const NO_TRIGGERS: readonly ChatComposerTrigger[] = [];
const NO_AGENT_COMMANDS: readonly CommentAgentCommand[] = [];

type AgentCommandItem = ChatComposerTriggerItem & {
  auxiliaryData: CommentAgentCommand;
};

function AgentCommandOption({agent}: {agent: CommentAgentCommand}) {
  const t = useTranslator();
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
  agents: readonly CommentAgentCommand[],
): ChatComposerTrigger | null {
  const t = useTranslator();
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

/** What the parts inside a composer, and `useCommentComposer`, read. */
interface ComposerScope {
  value: string;
  setValue: (value: string) => void;
  insertText: (text: string) => void;
  submit: () => void;
  isSubmitting: boolean;
  isBusy: boolean;
  context: CommentComposerContext;
  canUploadImages: boolean;
  chooseImages: () => void;
  rememberCaret: () => void;
  focusInput: () => void;
}

const ComposerContext = createContext<ComposerScope | null>(null);

/** Set by an emoji button around its picker: an insert closes the picker. */
const PickerInsertContext = createContext<((text: string) => void) | null>(
  null,
);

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
    files: readonly File[],
  ) =>
    readonly CommentUploadedImage[] | Promise<readonly CommentUploadedImage[]>;
  triggers: readonly ChatComposerTrigger[];
  agentCommands: readonly CommentAgentCommand[];
  /** The footer's content; the default footer holds the attach button. */
  children?: ReactNode;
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
  const t = useTranslator();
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

  const uploadImages = async (files: readonly File[]) => {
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
  const beginImageUpload = (files: readonly File[]) => {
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
        {context.kind === 'edit' && contextLabel != null && (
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
              // The Banner unmounts once the retry starts; keep focus in the input.
              onBeforeAction={() => inputRef.current?.focus()}
              data-composer-error="banner"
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
                    xstyle={styles.quoteCard}
                    data-composer-anchor="quote">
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

export interface CommentComposerFooterProps extends BaseProps<HTMLDivElement> {
  /**
   * Your own controls after the attach button, such as an emoji button or a
   * choice the host reads when the comment posts. Keep them short: the footer
   * does not wrap.
   */
  children?: ReactNode;
}

/**
 * A comment composer's footer, before Post: the attach button when the
 * composer uploads images, then your own controls. Place it as the
 * `CommentComposer`'s child.
 *
 * @example
 * ```
 * <CommentComposer>
 *   <CommentComposerFooter>
 *     <Switch label="Notify the team" value={notify} onChange={setNotify} />
 *   </CommentComposerFooter>
 * </CommentComposer>
 * ```
 */
export function CommentComposerFooter({
  children,
  xstyle,
  className,
  style,
  ...rest
}: CommentComposerFooterProps) {
  const t = useTranslator();
  const composer = use(ComposerContext);
  if (composer == null) {
    throw new Error('Render CommentComposerFooter inside a CommentComposer.');
  }
  return (
    <HStack
      gap={0.5}
      align="center"
      {...rest}
      {...mergeProps(
        themeProps('comment-composer-footer'),
        stylex.props(xstyle),
        className,
        style,
      )}>
      {composer.canUploadImages && (
        <IconButton
          label={t('@astryx.commentComposer.attachImages')}
          tooltip={t('@astryx.commentComposer.attachImages')}
          variant="ghost"
          size="sm"
          icon={<CommentIcon name="attach" color="inherit" />}
          isDisabled={composer.isBusy}
          onClick={composer.chooseImages}
        />
      )}
      {children}
    </HStack>
  );
}

CommentComposerFooter.displayName = 'CommentComposerFooter';

export interface CommentComposerEmojiButtonProps {
  /**
   * Your emoji picker, shown in a popover while the button is pressed. Insert
   * its pick with `useCommentComposer().insertText`, which closes the
   * popover. The popover is a fixed width with no padding, so the picker
   * brings its own.
   */
  children: ReactNode;
}

/**
 * The Add emoji button of a comment composer: it opens your emoji picker in
 * a popover above it, and inserts the picked emoji at the viewer's caret.
 * Place it in a `CommentComposerFooter`.
 *
 * @example
 * ```
 * function Picker() {
 *   const {insertText} = useCommentComposer();
 *   return <EmojiPicker onSelect={insertText} />;
 * }
 *
 * <CommentComposerEmojiButton><Picker /></CommentComposerEmojiButton>
 * ```
 */
export function CommentComposerEmojiButton({
  children,
}: CommentComposerEmojiButtonProps) {
  const t = useTranslator();
  const composer = use(ComposerContext);
  const [isOpen, setIsOpen] = useState(false);
  if (composer == null) {
    throw new Error(
      'Render CommentComposerEmojiButton inside a CommentComposer.',
    );
  }
  const insertAndClose = (text: string) => {
    composer.insertText(text);
    setIsOpen(false);
    composer.focusInput();
  };
  return (
    <Popover
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      placement="above"
      alignment="start"
      label={t('@astryx.commentComposer.addEmoji')}
      // The Popover's own autofocus lands on the picker's first control once
      // the Popover shows.
      width={PICKER_WIDTH}
      // The picker brings its own padding, so its content runs edge to edge.
      padding={0}
      content={
        isOpen ? (
          <PickerInsertContext value={insertAndClose}>
            {children}
          </PickerInsertContext>
        ) : null
      }>
      {triggerProps => (
        <IconButton
          ref={element => triggerProps.ref(element)}
          label={t('@astryx.commentComposer.addEmoji')}
          tooltip={t('@astryx.commentComposer.addEmoji')}
          variant="ghost"
          size="sm"
          icon={<CommentIcon name="emoji" color="inherit" />}
          isDisabled={composer.isBusy}
          aria-haspopup={triggerProps['aria-haspopup']}
          aria-expanded={triggerProps['aria-expanded']}
          aria-controls={triggerProps['aria-controls']}
          onPointerDown={composer.rememberCaret}
          onKeyDown={composer.rememberCaret}
          onClick={event => {
            if (!composer.isBusy) {
              triggerProps.onClick(event);
            }
          }}
        />
      )}
    </Popover>
  );
}

CommentComposerEmojiButton.displayName = 'CommentComposerEmojiButton';

/** What `useCommentComposer` gives a piece inside a composer. */
export interface UseCommentComposerReturn {
  /** The draft. */
  value: string;
  /** Replaces the draft. */
  setValue: (value: string) => void;
  /**
   * Inserts text at the viewer's caret, or after the draft when the caret is
   * gone. Inside an emoji button's popover it also closes the popover.
   */
  insertText: (text: string) => void;
  /** Posts the draft; an empty or busy draft never posts. */
  submit: () => void;
  /** Whether a post is in flight. */
  isSubmitting: boolean;
  /** Which composer this is: a new comment, a reply, or an edit. */
  context: CommentComposerContext;
}

/**
 * The composer around the caller: its draft, an insert at the caret, and
 * posting. Call it from a piece you place in a `CommentComposer`, such as
 * the emoji picker inside its emoji button. Outside a composer but inside a
 * `CommentsProvider` or `CommentList`, it gives the new-comment draft, for an
 * input you draw yourself.
 *
 * @example
 * ```
 * const {insertText} = useCommentComposer();
 * ```
 */
export function useCommentComposer(): UseCommentComposerReturn {
  const composer = use(ComposerContext);
  const pickerInsert = use(PickerInsertContext);
  const scope = useOptionalCommentsContext();
  if (composer != null) {
    return {
      value: composer.value,
      setValue: composer.setValue,
      insertText: pickerInsert ?? composer.insertText,
      submit: composer.submit,
      isSubmitting: composer.isSubmitting,
      context: composer.context,
    };
  }
  if (scope == null) {
    throw new Error(
      'Call useCommentComposer inside a CommentComposer or a CommentsProvider.',
    );
  }
  const context: CommentComposerContext = {kind: 'comment'};
  return {
    value: scope.commentDraft,
    setValue: value => scope.changeCommentDraft(value, context),
    insertText: text =>
      scope.changeCommentDraft(
        appendDraftInline(scope.commentDraft, text),
        context,
      ),
    submit: () => scope.submitComment(scope.commentDraft, context),
    isSubmitting: scope.isSubmitting,
    context,
  };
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
   * `CommentThread`, which owns the reply draft.
   */
  value?: string;
  onChange?: (value: string) => void;
  /** Posts the draft: Enter, or the Post button. Empty drafts never post. */
  onSubmit?: (value: string) => void;
  /** Placeholder of the input. Defaults to the localized "Write a comment…". */
  placeholder?: string;
  /** Accessible name of the input. Defaults to the placeholder. */
  label?: string;
  /** Holds Post and the footer's buttons while a post is in flight. */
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
  /** The palette color the host highlights passages in. @default 'yellow' */
  highlightColor?: CommentHighlightColor;
  /**
   * Uploads images attached, pasted, or dropped in the input, and appends the
   * stored images to the draft as Markdown. Adds the attach button.
   */
  onUploadImages?: (
    files: readonly File[],
  ) =>
    readonly CommentUploadedImage[] | Promise<readonly CommentUploadedImage[]>;
  /** Typeahead triggers, such as an `@` people search. */
  triggers?: readonly ChatComposerTrigger[];
  /** Agents the comment can address: typing `/` lists them. */
  agentCommands?: readonly CommentAgentCommand[];
  /**
   * The composer's footer, usually a `CommentComposerFooter` with your own
   * controls. Without it, the footer holds the attach button alone.
   */
  children?: ReactNode;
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
  isSubmitting = false,
  error,
  onRetry,
  anchor,
  onAnchorDismiss,
  highlightColor,
  onUploadImages,
  triggers,
  agentCommands,
  children,
  ref,
  ...rootProps
}: CommentComposerProps) {
  const t = useTranslator();
  const scope = useOptionalCommentsContext();
  const thread = useOptionalCommentThreadContext();
  const focusKey = useMountedAnchorFocusKey(anchor);
  const commentContext: CommentComposerContext =
    anchor != null ? {kind: 'comment', anchor} : {kind: 'comment'};

  if (value !== undefined || scope == null) {
    return (
      <CommentComposerBase
        value={value ?? ''}
        onChange={onChange ?? (() => {})}
        onSubmit={onSubmit ?? (() => {})}
        placeholder={placeholder ?? t('@astryx.commentComposer.placeholder')}
        label={label}
        isSubmitting={isSubmitting}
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
        xstyle={styles.replyRow}
        data-reply-composer="true">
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
            placeholder={
              placeholder ??
              scope.composerPlaceholder ??
              t('@astryx.comments.replyPlaceholder', {
                name: target.comment.author.name,
              })
            }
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
              scope.replyError != null
                ? () => scope.submitReply(thread.thread.id, scope.replyDraft)
                : onRetry
            }
            highlightColor={highlightColor ?? scope.highlightColor}
            triggers={triggers ?? scope.composerTriggers ?? NO_TRIGGERS}
            agentCommands={agentCommands ?? scope.agentCommands}
            onActionPendingChange={scope.composerActionPendingChange}
            onUploadImages={
              scope.onUploadImages == null
                ? onUploadImages
                : files => scope.onUploadImages?.(files, replyContext) ?? []
            }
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
      placeholder={
        placeholder ??
        scope.composerPlaceholder ??
        t('@astryx.commentComposer.placeholder')
      }
      label={label}
      isSubmitting={scope.isSubmitting}
      error={scope.commentError ?? error}
      onRetryError={
        scope.commentError != null
          ? () => scope.submitComment(scope.commentDraft, commentContext)
          : onRetry
      }
      highlightColor={highlightColor ?? scope.highlightColor}
      triggers={triggers ?? scope.composerTriggers ?? NO_TRIGGERS}
      agentCommands={agentCommands ?? scope.agentCommands}
      onActionPendingChange={scope.composerActionPendingChange}
      onUploadImages={
        scope.onUploadImages == null
          ? onUploadImages
          : files => scope.onUploadImages?.(files, commentContext) ?? []
      }
      rootRef={ref}
      rootProps={rootProps}>
      {children}
    </CommentComposerBase>
  );
}

CommentComposer.displayName = 'CommentComposer';
