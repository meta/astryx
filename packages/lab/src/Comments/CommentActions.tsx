// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file CommentActions.tsx
 * @input Uses React, React DOM flushSync, StyleX, Core's internal
 *   useClipboardCopy, IconButton,
 *   Button, Tooltip, ToggleButton, OverflowList, DropdownMenu, Popover, Text
 * @output Exports CommentActions (a comment's header actions, with the
 *   product's own actions as children), ReactionSummary (its reaction
 *   toggles), and the action-lookup helpers parts use for focus hand-offs
 * @position Parts of a Comment in the Comments family
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/lab/src/Comments/index.ts (exports)
 * - /packages/lab/src/Comments/CommentActions.doc.mjs
 */

import {
  use,
  useCallback,
  useRef,
  useState,
  type ReactNode,
  type RefCallback,
} from 'react';
import {flushSync} from 'react-dom';
import * as stylex from '@stylexjs/stylex';
import type {BaseProps} from '@astryxdesign/core';
import {Button} from '@astryxdesign/core/Button';
import {
  DropdownMenu,
  type DropdownMenuOption,
} from '@astryxdesign/core/DropdownMenu';
import {Icon} from '@astryxdesign/core/Icon';
import {useClipboardCopy} from '@astryxdesign/core/internal/clipboard-copy';
import {IconButton} from '@astryxdesign/core/IconButton';
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout';
import {OverflowList, type OverflowItem} from '@astryxdesign/core/OverflowList';
import {Popover} from '@astryxdesign/core/Popover';
import {Text} from '@astryxdesign/core/Text';
import {ToggleButton} from '@astryxdesign/core/ToggleButton';
import {Tooltip} from '@astryxdesign/core/Tooltip';
import {spacingVars} from '@astryxdesign/core/theme/tokens.stylex';
import {useLocale, useTranslator} from '@astryxdesign/core/i18n';
import {mergeProps, themeProps} from '@astryxdesign/core/utils';
import {UnreadBadge} from './CommentParts';
import {CommentPartContext} from './CommentPartContext';
import {useCommentsContext} from './CommentsScope';
import {reactionDescription} from './i18n';
import {CommentIcon} from './icons';
import {commentAnchorId, type AnyComment} from './utils';
import type {CommentReaction, CommentReactionOption} from './types';

const MORE_MENU_MIN_WIDTH = `calc(${spacingVars['--spacing-8']} * 5)`;
/** One avatar tall (StyleX resolves only same-file constants). */
const HEADER_HEIGHT = `calc(${spacingVars['--spacing-6']} + ${spacingVars['--spacing-1']})`;

// The header actions reveal instantly, with no fade or dwell.
const INSTANT_REVEAL_STYLE = {transition: 'none'} as const;

const styles = stylex.create({
  actionsList: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    justifyContent: 'flex-end',
  },
  // The header line: the actions take whatever room the author line leaves,
  // and the line is one avatar tall so revealing the buttons never changes
  // the comment's height. Its bottom margin cancels the gap the line break
  // below adds, so the content sits one gap under the line.
  headerActions: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    height: HEADER_HEIGHT,
    marginBlockEnd: `calc(-1 * ${spacingVars['--spacing-1']})`,
  },
  actionsReveal: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
  },
  // Ends the header line, so what follows starts under it.
  lineBreak: {
    flexBasis: '100%',
    height: 0,
  },
  // Every reaction-row control carries one spacing step of inline padding.
  reactionToggle: {
    aspectRatio: 'auto',
    paddingInline: spacingVars['--spacing-2'],
  },
});

export type CommentActionId = 'resolve' | 'reopen' | 'react' | 'reply' | 'link';

/** Mark as resolved on an open thread, Reopen on a resolved one. */
export type ResolveAction = {
  kind: 'resolve' | 'reopen';
  onClick: () => void;
  /** Carries focus to the control that replaces a pressed one. */
  controlRef?: RefCallback<HTMLElement>;
};

/** One of a comment's action buttons, as it shows. OverflowList renders a
 *  hidden copy of every item to measure it; only the copy in the visible list
 *  can take focus. */
export function visibleCommentAction(
  root: HTMLElement | null,
  action: CommentActionId,
): HTMLElement | null {
  return (
    root?.querySelector<HTMLElement>(
      `[data-comment-actions-list] [data-comment-action="${action}"]`,
    ) ?? null
  );
}

export function commentMoreMenuTrigger(
  root: HTMLElement | null,
): HTMLElement | null {
  return (
    root?.querySelector<HTMLElement>('[data-comment-more-menu] button') ?? null
  );
}

/** Who reacted, under the emoji and count. */
function ReactionTooltipContent({reaction}: {reaction: CommentReaction}) {
  const t = useTranslator();
  const locale = useLocale();
  const names = (reaction.actors ?? []).map(actor => actor.name);
  const others = reaction.count - names.length;
  const people =
    names.length === 0
      ? reactionDescription(t, reaction)
      : new Intl.ListFormat(locale, {type: 'conjunction'}).format(
          others > 0
            ? [...names, t('@astryx.comments.otherReactors', {count: others})]
            : names,
        );
  return (
    <VStack gap={0.5} align="start">
      <HStack gap={1} align="center">
        <Text as="span" type="body" color="inherit">
          {reaction.emoji}
        </Text>
        <Text as="span" type="body" color="inherit">
          {reaction.count}
        </Text>
      </HStack>
      <Text type="supporting" color="inherit">
        {people}
      </Text>
    </VStack>
  );
}

/** A comment's reactions: a toggle for each, pressed where the viewer reacted. */
export function ReactionSummary({
  canReact,
  comment,
  isBusy,
  onReact,
}: {
  canReact: boolean;
  comment: AnyComment;
  isBusy: boolean;
  onReact: (comment: AnyComment, key: string) => void;
}) {
  const t = useTranslator();
  const reactions = comment.reactions ?? [];
  if (reactions.length === 0) {
    return null;
  }
  return (
    <HStack gap={1} align="center" data-comment-reactions="true">
      {reactions.map(reaction => (
        <Tooltip
          key={reaction.key}
          content={<ReactionTooltipContent reaction={reaction} />}>
          {/* A pending reaction stays enabled, so focus never drops to <body>
              mid-request; the press is refused instead. */}
          <ToggleButton
            label={t('@astryx.comments.reactionCount', {
              reaction: reactionDescription(t, reaction),
              count: reaction.count,
            })}
            size="sm"
            isPressed={reaction.isSelected === true}
            isDisabled={!canReact}
            data-comment-reaction={reaction.key}
            xstyle={styles.reactionToggle}
            onPressedChange={() => {
              if (!isBusy) {
                onReact(comment, reaction.key);
              }
            }}>
            <HStack gap={1} align="center">
              <Text as="span" type="body" color="primary" weight="normal">
                {reaction.emoji}
              </Text>
              <Text as="span" type="body" color="primary" weight="normal">
                {reaction.count}
              </Text>
            </HStack>
          </ToggleButton>
        </Tooltip>
      ))}
    </HStack>
  );
}

function ReactionPicker({
  isBusy,
  options,
  onPick,
}: {
  isBusy: boolean;
  options: readonly CommentReactionOption[];
  onPick: (option: CommentReactionOption) => void;
}) {
  const t = useTranslator();
  return (
    <HStack gap={0.5} align="center" data-reaction-picker="true">
      {options.map(option => (
        <IconButton
          key={option.key}
          label={reactionDescription(t, option)}
          tooltip={reactionDescription(t, option)}
          variant="ghost"
          data-reaction-option={option.key}
          icon={
            <Text as="span" type="large">
              {option.emoji}
            </Text>
          }
          isDisabled={isBusy}
          onClick={() => onPick(option)}
        />
      ))}
    </HStack>
  );
}

const NO_COLLAPSED_ACTIONS: ReadonlySet<CommentActionId> = new Set();

const COMMENT_ACTION_IDS: readonly CommentActionId[] = [
  'resolve',
  'reopen',
  'react',
  'reply',
  'link',
];

/**
 * The action an overflow item is: each item is keyed by its action id, and
 * `Children.toArray` prefixes that key.
 */
function commentActionOf(item: OverflowItem): CommentActionId | null {
  const key = String(item.child.key ?? '');
  return COMMENT_ACTION_IDS.find(action => key.endsWith(`$${action}`)) ?? null;
}

/**
 * A comment's built-in actions: Mark as resolved or Reopen, Add reaction,
 * Reply, and Copy link as icon buttons, then the more menu. When the header
 * runs out of room the buttons collapse into the more menu, Copy link first,
 * beside Edit and Delete where the viewer may use them.
 */
function CommentActionCluster({
  additionalActions,
  canCopyLink,
  canReact,
  canReply,
  comment,
  isBusy,
  menuItems,
  menuLabel,
  onOpenChange,
  onReact,
  onReply,
  options,
  resolveAction,
}: {
  additionalActions?: ReactNode;
  canCopyLink: boolean;
  canReact: boolean;
  canReply: boolean;
  comment: AnyComment;
  isBusy: boolean;
  /** Edit and Delete, where the viewer may use them. */
  menuItems: readonly DropdownMenuOption[];
  menuLabel: string;
  /** Pins the revealed actions while the picker or the menu is open. */
  onOpenChange: (isOpen: boolean) => void;
  onReact: (
    comment: AnyComment,
    key: string,
    option?: CommentReactionOption,
  ) => void;
  onReply: () => void;
  options: readonly CommentReactionOption[];
  resolveAction?: ResolveAction;
}) {
  const t = useTranslator();
  const linkCopyFailedLabel = t('@astryx.comments.linkCopyFailed');
  const {
    copy: copyToClipboard,
    isCopied: isLinkCopied,
    isFailed: isLinkCopyFailed,
  } = useClipboardCopy({announceFailure: linkCopyFailedLabel});
  const [isLinkTooltipOpen, setIsLinkTooltipOpen] = useState(false);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(NO_COLLAPSED_ACTIONS);
  const clusterRef = useRef<HTMLElement | null>(null);
  const resolveControlRef = resolveAction?.controlRef;
  const href = `#${commentAnchorId(comment.id)}`;
  const linkLabel = isLinkCopyFailed
    ? linkCopyFailedLabel
    : isLinkCopied
      ? t('@astryx.comments.linkCopied')
      : t('@astryx.comments.copyLink');
  const resolveLabel = t('@astryx.comments.resolve');
  const reopenLabel = t('@astryx.comments.reopen');
  const replyLabel = t('@astryx.comments.reply');
  const addReactionLabel = t('@astryx.comments.addReaction');
  const linkIcon = isLinkCopyFailed ? (
    <Icon icon="close" color="secondary" />
  ) : isLinkCopied ? (
    <Icon icon="check" color="secondary" />
  ) : (
    <CommentIcon name="copyLink" />
  );

  const copyCommentLink = async () =>
    copyToClipboard(new URL(href, window.location.href).href);

  const changePicker = (isOpen: boolean) => {
    setIsPickerOpen(isOpen);
    onOpenChange(isOpen);
  };
  const pickReaction = (option: CommentReactionOption) => {
    onReact(comment, option.key, option);
    // Closing the picker remounts Add reaction because its tooltip becomes
    // available again. Commit that handler-owned state before restoring focus
    // to the replacement control (architecture:react-component-runtime/INV2).
    flushSync(() => changePicker(false));
    const root = clusterRef.current;
    (
      visibleCommentAction(root, 'react') ?? commentMoreMenuTrigger(root)
    )?.focus();
  };
  const changeOverflow = useCallback((items: OverflowItem[]) => {
    const next = new Set(
      items.flatMap(item => {
        const action = commentActionOf(item);
        return action == null ? [] : [action];
      }),
    );
    setCollapsed(next);
  }, []);
  const collapsedItems: DropdownMenuOption[] = [];
  if (resolveAction != null && collapsed.has(resolveAction.kind)) {
    collapsedItems.push({
      id: resolveAction.kind,
      label: resolveAction.kind === 'resolve' ? resolveLabel : reopenLabel,
      icon:
        resolveAction.kind === 'resolve' ? (
          <CommentIcon name="resolve" />
        ) : undefined,
      isDisabled: isBusy,
      onClick: resolveAction.onClick,
    });
  }
  if (canReply && collapsed.has('reply')) {
    collapsedItems.push({
      id: 'reply',
      label: replyLabel,
      icon: <CommentIcon name="reply" />,
      isDisabled: isBusy,
      onClick: onReply,
    });
  }
  // A comment that already has a more menu keeps Copy link in it; elsewhere
  // Copy link is a header button until the header runs out of room.
  const isLinkInMenu = menuItems.length > 0;
  const copyLinkItem: DropdownMenuOption = {
    id: 'copy-link',
    label: linkLabel,
    icon: linkIcon,
    onClick: () => void copyCommentLink(),
  };
  if (canCopyLink && !isLinkInMenu && collapsed.has('link')) {
    collapsedItems.push(copyLinkItem);
  }
  if (canReact && collapsed.has('react')) {
    collapsedItems.push({
      type: 'section',
      id: 'react',
      title: addReactionLabel,
      items: options.map(option => ({
        id: `react-${option.key}`,
        label: reactionDescription(t, option),
        icon: (
          <Text as="span" type="body">
            {option.emoji}
          </Text>
        ),
        isDisabled: isBusy,
        onClick: () => onReact(comment, option.key, option),
      })),
    });
  }
  const ownItems: DropdownMenuOption[] = [
    ...(canCopyLink && isLinkInMenu ? [copyLinkItem] : []),
    ...menuItems,
  ];
  const items: DropdownMenuOption[] = [
    ...collapsedItems,
    ...(collapsedItems.length > 0 && ownItems.length > 0
      ? [{type: 'divider' as const}]
      : []),
    ...ownItems,
  ];

  const renderCluster = (anchorRef?: (element: HTMLElement | null) => void) => (
    <HStack
      ref={(element: HTMLElement | null) => {
        clusterRef.current = element;
        anchorRef?.(element);
      }}
      gap={0.5}
      align="center"
      width="100%"
      data-comment-actions="header">
      <OverflowList
        gap={0.5}
        collapseFrom="end"
        onOverflowChange={changeOverflow}
        xstyle={styles.actionsList}
        data-comment-actions-list="true">
        {/* First, so it is the last to collapse. */}
        {resolveAction?.kind === 'resolve' ? (
          <IconButton
            key="resolve"
            ref={resolveControlRef}
            label={resolveLabel}
            tooltip={resolveLabel}
            variant="ghost"
            size="sm"
            data-comment-action="resolve"
            icon={<CommentIcon name="resolve" />}
            isDisabled={isBusy}
            onClick={resolveAction.onClick}
          />
        ) : resolveAction?.kind === 'reopen' ? (
          <Button
            key="reopen"
            ref={resolveControlRef}
            label={reopenLabel}
            variant="ghost"
            size="sm"
            data-comment-action="reopen"
            isDisabled={isBusy}
            onClick={resolveAction.onClick}
          />
        ) : null}
        {canReact ? (
          <IconButton
            key="react"
            label={addReactionLabel}
            // The Popover returns focus to this button while it hides, and
            // a tooltip shown then collides with it, so the tooltip rests
            // while the picker is open.
            tooltip={isPickerOpen ? undefined : addReactionLabel}
            variant="ghost"
            size="sm"
            data-comment-action="react"
            aria-haspopup="dialog"
            aria-expanded={isPickerOpen}
            icon={<CommentIcon name="addReaction" />}
            isDisabled={isBusy}
            onClick={() => changePicker(!isPickerOpen)}
          />
        ) : null}
        {canReply ? (
          <IconButton
            key="reply"
            label={replyLabel}
            tooltip={replyLabel}
            variant="ghost"
            size="sm"
            data-comment-action="reply"
            icon={<CommentIcon name="reply" />}
            isDisabled={isBusy}
            onClick={onReply}
          />
        ) : null}
        {canCopyLink && !isLinkInMenu ? (
          <Tooltip
            key="link"
            content={linkLabel}
            // A press hides a hover tooltip. This one stays open while the
            // link reads as copied or failed, so the press visibly did
            // something.
            isOpen={isLinkCopied || isLinkCopyFailed || isLinkTooltipOpen}
            onOpenChange={setIsLinkTooltipOpen}>
            <IconButton
              label={linkLabel}
              variant="ghost"
              size="sm"
              data-comment-action="link"
              data-link-copied={
                isLinkCopied && !isLinkCopyFailed ? 'true' : undefined
              }
              icon={linkIcon}
              onClick={() => void copyCommentLink()}
            />
          </Tooltip>
        ) : null}
      </OverflowList>
      {additionalActions}
      {items.length > 0 && (
        // The more menu joins the resolve control's focus swap, so a first
        // collapse that mounts it hands focus to its trigger.
        <HStack ref={resolveControlRef} data-comment-more-menu="true">
          <DropdownMenu
            items={items}
            menuWidth={MORE_MENU_MIN_WIDTH}
            alignment="end"
            presentation="adaptive"
            hasChevron={false}
            button={{
              label: menuLabel,
              variant: 'ghost',
              size: 'sm',
              isIconOnly: true,
              icon: <Icon icon="moreHorizontal" color="secondary" />,
              isDisabled: isBusy,
              tooltip: menuLabel,
            }}
            onOpenChange={onOpenChange}
          />
        </HStack>
      )}
    </HStack>
  );
  if (!canReact) {
    return renderCluster();
  }
  return (
    <Popover
      isOpen={isPickerOpen}
      onOpenChange={changePicker}
      placement="above"
      alignment="end"
      label={t('@astryx.comments.chooseReaction')}
      // Hugs its emoji: without a width the Popover is as wide as its trigger,
      // which here is the header's whole action cluster.
      width="fit-content"
      // Only while open: a closed picker leaves no buttons in the page.
      content={
        isPickerOpen ? (
          <ReactionPicker
            isBusy={isBusy}
            options={options}
            onPick={pickReaction}
          />
        ) : null
      }>
      {triggerProps => renderCluster(triggerProps.ref)}
    </Popover>
  );
}

export interface CommentActionsProps extends BaseProps<HTMLElement> {
  /**
   * Your own actions, such as a Flag button, after the built-in buttons and
   * before the more menu. Keep each one a small ghost button.
   */
  children?: ReactNode;
}

/**
 * A comment's actions, in its header's top-end corner, revealed while the
 * pointer or focus is on the thread. A `Comment` with no children shows them
 * on its own; a `Comment` with children takes them as its first child, with
 * your own actions inside.
 *
 * @example
 * ```
 * <Comment comment={comment}>
 *   <CommentActions>
 *     <IconButton label="Flag" icon={<Icon icon="flag" />} variant="ghost" size="sm" />
 *   </CommentActions>
 * </Comment>
 * ```
 */
export function CommentActions({
  children,
  xstyle,
  className,
  style,
  ...rest
}: CommentActionsProps) {
  const t = useTranslator();
  const scope = useCommentsContext();
  const part = use(CommentPartContext);
  if (part == null) {
    throw new Error('Render CommentActions inside a Comment.');
  }
  return (
    <>
      <HStack
        gap={1}
        align="center"
        {...rest}
        {...mergeProps(
          themeProps('comment-actions'),
          stylex.props(styles.headerActions, xstyle),
          className,
          style,
        )}>
        {part.hasActions ? (
          <HStack
            align="center"
            xstyle={styles.actionsReveal}
            className={part.revealProps.className}
            style={{...part.revealProps.style, ...INSTANT_REVEAL_STYLE}}
            data-comment-actions-reveal="hover-focus">
            <CommentActionCluster
              comment={part.comment}
              canReact={part.canReact}
              canReply={part.canReply}
              canCopyLink={part.canCopyLink}
              resolveAction={part.resolveAction}
              isBusy={part.isBusy}
              menuItems={part.menuItems}
              menuLabel={t('@astryx.comments.actionsLabel', {
                name: part.comment.author.name,
              })}
              options={scope.reactionOptions}
              onReact={scope.react}
              onReply={part.onReply}
              onOpenChange={part.onMenuOpenChange}
              additionalActions={children}
            />
          </HStack>
        ) : (
          <StackItem size="fill">{null}</StackItem>
        )}
        {part.isUnread && <UnreadBadge />}
      </HStack>
      <span {...stylex.props(styles.lineBreak)} aria-hidden="true" />
    </>
  );
}

CommentActions.displayName = 'CommentActions';
