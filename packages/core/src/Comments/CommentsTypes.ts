// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file types.ts
 * @input Uses React types, ChatComposerTrigger, Markdown plugin types, and
 *   Core's CommentUser
 * @output Exports the data, callback, and shared behavior types of the
 *   Comments family, and DEFAULT_COMMENT_REACTIONS
 * @position Type contract for the lab Comments family
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Comments/index.ts (exports)
 * - /packages/core/src/Comments/CommentList.doc.mjs
 * - /packages/core/src/Comments/CommentThread.doc.mjs
 */

import type {ReactNode} from 'react';
import type {ChatComposerTrigger} from '../Chat/ChatComposerInput';
import type {ChatMessageStatus} from '../Chat/ChatMessageMetadata';
import type {CommentUser} from '../CommentPin/CommentPin';
import type {MarkdownInlinePlugin} from '../Markdown/Markdown';
import type {MarkdownPluginEntry} from '../Markdown/plugins/protocol';

/**
 * `interactive` enables every permitted action; `non-editable` keeps create,
 * reply and react but removes edit and delete; `read-only` removes every
 * control that changes data.
 */
export type CommentMode = 'interactive' | 'non-editable' | 'read-only';

/**
 * Where a comment is in being posted, in Chat's message-status vocabulary:
 * `sending` while the post is in flight, `sent` once it has posted, and
 * `error` when it couldn't be posted.
 */
export type CommentStatus = Extract<
  ChatMessageStatus,
  'sending' | 'sent' | 'error'
>;

export type {CommentUser};

/** A selectable reaction. */
export interface CommentReactionOption {
  /** Stable key the host stores, such as `like`. */
  key: string;
  /** Emoji or compact glyph shown in the picker and on the reaction. */
  emoji: string;
  /**
   * Human-readable name, such as "Like", for the reaction's accessible label
   * and tooltip. Optional for the keys in DEFAULT_COMMENT_REACTIONS, which
   * take their localized names.
   */
  label?: string;
}

/** A reaction summary on a comment. */
export interface CommentReaction extends CommentReactionOption {
  count: number;
  /** Whether the viewer is one of the people who reacted. */
  isSelected?: boolean;
  /** Who reacted, named in the reaction's tooltip. */
  actors?: ReadonlyArray<Pick<CommentUser, 'id' | 'name'>>;
}

/**
 * The passage an inline comment discusses. The host owns anchoring (the text
 * selection, offsets, and re-resolving them after edits); the thread shows
 * the quote and its state.
 */
export interface CommentAnchor {
  /** The selected text, quoted above the comment. */
  quote: string;
  /**
   * `orphaned` when edits removed the passage: the thread stays, and its
   * quote shows with an Outdated badge.
   * @default 'anchored'
   */
  status?: 'anchored' | 'orphaned';
}

/**
 * A color of the Astryx palette, as a host highlights inline comments'
 * passages in it. Quotes draw their rule in its `--color-border-<color>`
 * token so a quote and its passage read as one.
 */
export type CommentHighlightColor =
  | 'blue'
  | 'cyan'
  | 'gray'
  | 'green'
  | 'orange'
  | 'pink'
  | 'purple'
  | 'red'
  | 'teal'
  | 'yellow';

/** An image the host's upload flow stored. */
export interface CommentUploadedImage {
  /** URL of the stored image. */
  url: string;
  /** Description used as the image's alt text. */
  alt: string;
}

/** One version of a comment in its edit history. */
export interface CommentVersion {
  id: string;
  body: string;
  editedAt: string | number;
  author?: CommentUser;
  isCurrent?: boolean;
}

/**
 * What a comment's author, typically an agent, is doing while it still writes
 * the comment, and where to watch the work.
 */
export interface CommentProgress {
  /** What the author is doing, as a reader would say it: "Reading the file…". */
  label: string;
  /** Where to watch the work, such as the agent's session. */
  link?: {label: string; href: string};
}

/** A comment: a thread's first comment or one of its replies. */
export interface CommentData {
  id: string;
  author: CommentUser;
  /** Markdown. */
  body: string;
  createdAt: string | number;
  /**
   * Shows Edited beside the time. With `loadVersions`, Edited also opens the
   * edit history.
   */
  isEdited?: boolean;
  /** Host-owned unread state. Shows a New badge that fades after five seconds. */
  isUnread?: boolean;
  reactions?: ReadonlyArray<CommentReaction>;
  /** @default 'sent' */
  status?: CommentStatus;
  /** Shown when `status` is `error`. */
  errorMessage?: string;
  /**
   * Marks a comment its author is still writing. The label shows in place of
   * the body, shimmering while motion is allowed, and is announced as a
   * polite status. The comment takes no reactions, replies, edits or
   * deletions, and has no link to copy, until it is written.
   */
  progress?: CommentProgress;
  /** Per-comment permission; the host stays authoritative. @default true */
  canReply?: boolean;
  /** @default true */
  canReact?: boolean;
  /** @default the viewer wrote it */
  canEdit?: boolean;
  /** @default the viewer wrote it */
  canDelete?: boolean;
}

/** A thread: its first comment, which carries the thread's replies. */
export interface CommentThreadData extends CommentData {
  /**
   * Other people currently composing in this thread. Controlled, transient
   * state: update it from your collaboration layer and expire stale entries
   * there. `useCommentThread` gives each person once, without the viewer, to
   * the typing line you place in the thread.
   */
  typingUsers?: ReadonlyArray<CommentUser>;
  /** One level of replies, oldest first. */
  replies?: ReadonlyArray<CommentData>;
  /** Makes this an inline comment: the passage its thread discusses. */
  anchor?: CommentAnchor;
  /** A resolved thread: Resolved beside the time, muted text, and Reopen. */
  isResolved?: boolean;
  /** Who resolved the thread, named in the Resolved label's tooltip. */
  resolvedBy?: CommentUser;
  /**
   * Calls the thread out without selecting it, such as the comment a playing
   * video has reached: it takes the selected thread's muted fill, and nothing
   * expands, scrolls, or takes focus.
   */
  isHighlighted?: boolean;
  /**
   * Whether the viewer may resolve or reopen this thread when the host
   * handles it. Its Resolved label shows either way.
   * @default true
   */
  canResolve?: boolean;
}

/** A timeline row for a status change or other activity on the item. */
export interface CommentActivityEvent {
  id: string;
  /** What happened, as a sentence: "Status changed to Ready for review". */
  label: string;
  description?: string;
  createdAt: string | number;
  actor?: CommentUser;
  /** Where the event's time links. */
  href?: string;
}

/** Which composer a callback came from. */
export type CommentComposerContext =
  | {
      kind: 'comment';
      /** The passage a new inline comment will attach to, when there is one. */
      anchor?: CommentAnchor;
    }
  | {kind: 'edit'; commentId: string}
  | {kind: 'reply'; parentCommentId: string; repliedToCommentId: string};

/**
 * An agent a comment can address with a slash command: typing `/` in a
 * composer offers it, and a posted comment shows the command as its chip.
 */
export interface CommentAgentCommand {
  /** The command after the slash: `ask` for `/ask`. Letters, digits, `-` and `_`. */
  command: string;
  /** The agent's name, on its chip. */
  name: string;
  /** What asking it does, in the `/` menu. */
  description: string;
  /** Square agent logo; initials without one. */
  logoUrl?: string;
}

/** Uploads images for a composer and returns where they were stored. */
export type CommentImageUploader = (
  files: ReadonlyArray<File>,
  context: CommentComposerContext,
) =>
  | ReadonlyArray<CommentUploadedImage>
  | Promise<ReadonlyArray<CommentUploadedImage>>;

type MaybePromise = void | Promise<void>;

/**
 * The behavior every part of the family shares: the viewer, the mode, the
 * actions, drafts, selection, and edit history. `CommentsProvider` holds it.
 * Every prop is optional on every part. A `CommentList`, `CommentThread` or
 * `Comment` that no provider surrounds holds it from its own props and offers
 * only the behavior whose props it gets. Inside a provider, a part reads each
 * prop it does not get from the provider, and each prop it gets wins over the
 * provider's for that part, except selection: the provider alone owns
 * selection and drafts.
 */
// eslint-disable-next-line @astryx/require-base-props, @astryx/require-ref-prop -- the provider renders no element
export interface CommentsProviderProps {
  /** The parts that share this behavior. */
  children?: ReactNode;
  /**
   * The viewer: their own comments get Edit and Delete, and their avatar sits
   * beside the reply composer. Authorization stays with the host.
   */
  currentUser?: CommentUser;
  /** @default 'interactive' */
  mode?: CommentMode;
  /**
   * Placeholder of the new-comment composer. Defaults to the localized
   * "Write a comment…", with replies saying "Reply to <name>…"; a custom value
   * replaces both.
   */
  composerPlaceholder?: string;
  /**
   * The palette color the host highlights passages in.
   * @default 'yellow'
   */
  highlightColor?: CommentHighlightColor;
  /** @default DEFAULT_COMMENT_REACTIONS */
  reactionOptions?: ReadonlyArray<CommentReactionOption>;
  /** Agents a comment can address with a slash command. */
  agentCommands?: ReadonlyArray<CommentAgentCommand>;
  /** Typeahead triggers for every composer, such as an `@` people search. */
  composerTriggers?: ReadonlyArray<ChatComposerTrigger>;
  /** Markdown plugins for comment bodies, such as links for your own entities. */
  markdownPlugins?: ReadonlyArray<MarkdownPluginEntry>;
  /** Text-match renderers for comment bodies, such as the mentions your triggers insert. */
  markdownInlinePlugins?: ReadonlyArray<MarkdownInlinePlugin>;
  /**
   * Seeds a reply to a reply with a mention of its author, in whatever form
   * your mentions take. Return nothing to start the reply empty.
   */
  getReplyMention?: (author: CommentUser) => string | undefined;
  /** Host-controlled pending state for a post or reply. */
  isSubmitting?: boolean;
  /**
   * Reports every draft the family owns: new comments, replies, and edits.
   * Programmatic seeds report their initial value; submit, cancel, and target
   * changes report an empty value for the closing context. Use the context to
   * route the update. A `CommentComposer` with its own `value` reports through
   * its `onChange` instead.
   */
  onComposerDraftChange?: (
    value: string,
    context: CommentComposerContext,
  ) => void;
  /**
   * Posts a comment or a reply. Replies always receive their thread's first
   * comment as the parent, even when the viewer replied to a reply. A
   * rejected Promise restores the draft and shows an error with Retry.
   */
  onSubmit?: (content: string, parentCommentId?: string) => MaybePromise;
  onSaveEdit?: (commentId: string, content: string) => MaybePromise;
  /** Runs after the viewer confirms the deletion. */
  onDelete?: (commentId: string) => MaybePromise;
  /** Toggles the viewer's reaction. */
  onReact?: (
    commentId: string,
    reactionKey: string,
    option?: CommentReactionOption,
  ) => MaybePromise;
  /** Retries a comment whose `status` is `error`. */
  onRetryComment?: (commentId: string) => MaybePromise;
  /** Adds Mark as resolved to open threads. Update `isResolved` when it succeeds. */
  onResolveThread?: (commentId: string) => MaybePromise;
  /** Adds Reopen to resolved threads. */
  onReopenThread?: (commentId: string) => MaybePromise;
  /**
   * Returns a comment's full edit history, newest first, current version
   * included, at once or as a Promise. An edited comment opens its history
   * only when this is set.
   */
  loadVersions?: (
    commentId: string,
  ) => ReadonlyArray<CommentVersion> | Promise<ReadonlyArray<CommentVersion>>;
  /**
   * Uploads images attached, pasted, or dropped in a composer and appends
   * them to the draft as Markdown images. Your upload endpoint must
   * authorize the viewer and validate the files.
   */
  onUploadImages?: CommentImageUploader;
  /**
   * The selected thread's id, for hosts that sync selection with a document:
   * highlight the selected thread's passage, or select a thread from its
   * highlight. Host selection opens the body and replies and scrolls the
   * thread into view without moving focus or opening the reply composer. Omit
   * it to let the family own selection. A `CommentList` inside a
   * `CommentsProvider` ignores it, with a development warning: the provider
   * owns selection and drafts.
   */
  selectedThreadId?: string | null;
  /**
   * Called when the viewer selects (`threadId`) or deselects (`null`) a
   * thread. Ignored on a `CommentList` inside a `CommentsProvider`, like
   * `selectedThreadId`.
   */
  onSelectedThreadChange?: (threadId: string | null) => void;
}

/**
 * The shared behavior a part takes. Each prop is optional: it is read from a
 * surrounding `CommentsProvider` when omitted.
 */
export type CommentsBehaviorProps = Omit<
  CommentsProviderProps,
  'children' | 'selectedThreadId' | 'onSelectedThreadChange'
>;

/**
 * The reactions a thread offers when the host passes none: Like, Love, Haha,
 * Wow, Sad, and Celebrate, named in the viewer's language.
 */
export const DEFAULT_COMMENT_REACTIONS: ReadonlyArray<CommentReactionOption> =
  Object.freeze([
    {key: 'like', emoji: '👍'},
    {key: 'love', emoji: '❤️'},
    {key: 'laugh', emoji: '😂'},
    {key: 'wow', emoji: '😮'},
    {key: 'sad', emoji: '😢'},
    {key: 'celebrate', emoji: '🎉'},
  ]);
