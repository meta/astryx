// Copyright (c) Meta Platforms, Inc. and affiliates.

import {useState} from 'react';
import type {Meta, StoryObj} from '@storybook/react';
import {Card} from '@astryxdesign/core/Card';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {Popover} from '@astryxdesign/core/Popover';
import {Button} from '@astryxdesign/core/Button';
import {ChatTypingIndicator, EmojiPicker} from '@astryxdesign/lab';
import {
  Comment,
  CommentAvatarColumn,
  CommentComposer,
  CommentComposerEmojiButton,
  CommentComposerFooter,
  CommentLayout,
  CommentList,
  CommentsProvider,
  CommentThread,
  useCommentComposer,
  useCommentThread,
  type CommentThreadData,
  type CommentUser,
} from '@astryxdesign/core/Comments';
import CommentComposerShowcase from '../../../packages/cli/assets/templates/blocks/components/CommentComposer/CommentComposerShowcase';
import CommentShowcase from '../../../packages/cli/assets/templates/blocks/components/Comment/CommentShowcase';
import CommentThreadInPopover from '../../../packages/cli/assets/templates/blocks/components/CommentThread/CommentThreadInPopover';
import CommentThreadShowcase from '../../../packages/cli/assets/templates/blocks/components/CommentThread/CommentThreadShowcase';
import CommentsShowcase from '../../../packages/cli/assets/templates/blocks/components/CommentList/CommentsShowcase';

const meta: Meta = {
  title: 'Core/Comments',
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
  },
};

export default meta;

type Story = StoryObj;

const VIEWER: CommentUser = {id: 'avery', name: 'Avery Kim'};
const MAYA: CommentUser = {id: 'maya', name: 'Maya Chen'};
const JORDAN: CommentUser = {id: 'jordan', name: 'Jordan Lee'};
const SAM: CommentUser = {id: 'sam', name: 'Sam Rivera'};

const COMMENTS: readonly CommentThreadData[] = [
  {
    id: 'root',
    author: MAYA,
    body: 'The rollout plan is ready for review.',
    createdAt: '2026-09-30T19:00:00Z',
    reactions: [
      {
        key: 'like',
        emoji: '👍',
        count: 2,
        isSelected: true,
        actors: [VIEWER, MAYA],
      },
    ],
    replies: [
      {
        id: 'reply',
        author: VIEWER,
        body: 'Looks good to me.',
        createdAt: '2026-09-30T19:10:00Z',
      },
    ],
  },
  {
    id: 'second',
    author: VIEWER,
    body: 'I added the guardrail dashboard to the summary.',
    createdAt: '2026-09-30T19:20:00Z',
  },
];

function Picker() {
  const {insertText} = useCommentComposer();
  return <EmojiPicker onSelect={insertText} />;
}

/** The new-comment composer with the emoji picker composed in its footer. */
const COMPOSER = (
  <CommentComposer>
    <CommentComposerFooter>
      <CommentComposerEmojiButton>
        <Picker />
      </CommentComposerEmojiButton>
    </CommentComposerFooter>
  </CommentComposer>
);

function TypingLine() {
  const {isOpen, typingUsers} = useCommentThread();
  return isOpen && typingUsers.length > 0 ? (
    <ChatTypingIndicator names={typingUsers.map(user => user.name)} />
  ) : null;
}

/** Every feature, with working callbacks. */
export const Panel: Story = {
  render: () => (
    <VStack width={920} height={640}>
      <CommentsShowcase />
    </VStack>
  ),
};

/** Inside a card, threads are divider-bounded Sections so cards never nest. */
export const InsideACard: Story = {
  render: () => (
    <Card padding={0} width={380} height={440}>
      <CommentsProvider currentUser={VIEWER} onSubmit={() => {}}>
        <CommentLayout density="compact" composer={COMPOSER}>
          <CommentList comments={COMMENTS} />
        </CommentLayout>
      </CommentsProvider>
    </Card>
  ),
};

/** Readers see reactions and replies, and no control that changes data. */
export const ReadOnly: Story = {
  render: () => (
    <VStack width={560} height={320}>
      <CommentLayout density="compact">
        <CommentList comments={COMMENTS} mode="read-only" />
      </CommentLayout>
    </VStack>
  ),
};

export const Loading: Story = {
  render: () => (
    <VStack width={560} height={420}>
      <CommentsProvider currentUser={VIEWER} onSubmit={() => {}}>
        <CommentLayout density="compact" composer={COMPOSER}>
          <CommentList comments={[]} isLoading />
        </CommentLayout>
      </CommentsProvider>
    </VStack>
  ),
};

/** No comments yet: the layout shows its localized empty state. */
export const Empty: Story = {
  render: () => (
    <VStack width={560} height={320}>
      <CommentsProvider currentUser={VIEWER} onSubmit={() => {}}>
        <CommentLayout composer={COMPOSER}>
          <CommentList comments={[]} />
        </CommentLayout>
      </CommentsProvider>
    </VStack>
  ),
};

/** The product's own empty state, through the layout's `emptyState`. */
export const CustomEmptyState: Story = {
  render: () => (
    <VStack width={560} height={320}>
      <CommentsProvider currentUser={VIEWER} onSubmit={() => {}}>
        <CommentLayout
          composer={COMPOSER}
          emptyState={
            <EmptyState
              title="No feedback yet"
              description="Ask a question about this design."
              isCompact
            />
          }>
          <CommentList comments={[]} />
        </CommentLayout>
      </CommentsProvider>
    </VStack>
  ),
};

/** One thread on its own: a margin comment beside a document. */
export const MarginComment: Story = {
  render: () => <CommentThreadShowcase />,
};

/**
 * A thread in a Popover that owns its dismissal: with an unsaved reply, the
 * first press outside or Escape shakes the thread and keeps the draft.
 */
export const InPopover: Story = {
  render: () => <CommentThreadInPopover />,
};

/** A lone thread a reader opened, with its replies showing. */
export const OpenThread: Story = {
  render: () => (
    <VStack width={480}>
      <CommentThread
        comment={COMMENTS[0]}
        currentUser={VIEWER}
        isSelected
        onSubmit={() => {}}
        onReact={() => {}}
      />
    </VStack>
  ),
};

const LIVE_THREAD: CommentThreadData = {
  ...COMMENTS[0],
  typingUsers: [JORDAN, SAM],
  replies: [
    {
      id: 'live-reply',
      author: VIEWER,
      body: 'The review notes are incorporated.',
      createdAt: '2026-09-30T19:10:00Z',
    },
  ],
};

/** Controlled typing, shown by a typing line composed into the thread. */
export const LiveState: Story = {
  render: () => (
    <VStack width={480}>
      <CommentThread
        comment={LIVE_THREAD}
        currentUser={VIEWER}
        isSelected
        onSubmit={() => {}}>
        <Comment comment={LIVE_THREAD} />
        {LIVE_THREAD.replies?.map(reply => (
          <Comment key={reply.id} comment={reply} />
        ))}
        <TypingLine />
        <CommentComposer />
      </CommentThread>
    </VStack>
  ),
};

/**
 * Pieces a product places in a thread: a row whose icon sits in the avatar
 * column and whose text lines up with the comment text, and a typing line.
 */
export const ComposedPieces: Story = {
  render: () => (
    <VStack width={480}>
      <CommentThread
        comment={LIVE_THREAD}
        currentUser={VIEWER}
        isSelected
        onSubmit={() => {}}>
        <Comment comment={LIVE_THREAD} />
        {LIVE_THREAD.replies?.map(reply => (
          <Comment key={reply.id} comment={reply} />
        ))}
        <HStack gap={2} align="center" data-testid="status-row">
          <CommentAvatarColumn>
            <Icon icon="info" color="secondary" size="sm" />
          </CommentAvatarColumn>
          <Text type="supporting" color="secondary">
            Waiting for a reviewer
          </Text>
        </HStack>
        <TypingLine />
        <CommentComposer />
      </CommentThread>
    </VStack>
  ),
};

/**
 * A Comment with no provider. With only its content it is read-only; it
 * offers only the actions whose props it gets, here reactions.
 */
export const CommentWithoutProvider: Story = {
  render: () => (
    <VStack width={480} gap={4}>
      <Comment comment={COMMENTS[1]} />
      <Comment comment={COMMENTS[0]} currentUser={VIEWER} onReact={() => {}} />
    </VStack>
  ),
};

/** One comment on its own, with a product action that opens its edit history. */
export const CommentOnItsOwn: Story = {
  render: () => <CommentShowcase />,
};

export const Composer: Story = {
  render: () => <CommentComposerShowcase />,
};

/** Loading failed: an error Banner with Retry above the threads. */
export const LoadError: Story = {
  render: () => (
    <VStack width={560} height={360}>
      <CommentsProvider currentUser={VIEWER} onSubmit={() => {}}>
        <CommentLayout density="compact" composer={COMPOSER}>
          <CommentList
            comments={COMMENTS}
            loadError="Check your connection and try again."
            onRetryLoad={() => new Promise(resolve => setTimeout(resolve, 800))}
            hasOlderComments
            onLoadOlder={() => Promise.reject(new Error('offline'))}
          />
        </CommentLayout>
      </CommentsProvider>
    </VStack>
  ),
};

const LONG_NAME: CommentUser = {
  id: 'long',
  name: 'Maximiliana Alejandra Rodríguez-Vanderberg',
};

/** Long names, unbroken words, and long bodies wrap rather than overflow. */
export const LongContent: Story = {
  render: () => (
    <VStack width={420} height={560}>
      <CommentsProvider
        currentUser={VIEWER}
        selectedThreadId="long-root"
        onSelectedThreadChange={() => {}}
        onSubmit={() => {}}>
        <CommentLayout density="compact" composer={COMPOSER}>
          <CommentList
            comments={[
              {
                id: 'long-root',
                author: LONG_NAME,
                body: 'Supercalifragilisticexpialidocious-configuration-flag-name-that-never-breaks is still on in the canary. The rollout notes say the final cohort completes in two days, but the dashboard shows three, and the guardrail metrics have not settled for the last two regions, so I would hold the next step until the on-call confirms the numbers and the review queue is clear.',
                createdAt: '2026-09-30T19:00:00Z',
                isEdited: true,
                anchor: {
                  quote:
                    'The final cohort completes rollout in two days, after the guardrail metrics settle in every region and the review queue is clear.',
                },
                replies: [
                  {
                    id: 'long-reply',
                    author: VIEWER,
                    body: 'https://example.com/a/very/long/link/that/keeps/going/and/going/without/any/spaces/at/all',
                    createdAt: '2026-09-30T19:10:00Z',
                  },
                ],
              },
            ]}
          />
        </CommentLayout>
      </CommentsProvider>
    </VStack>
  ),
};

/** At 320 CSS pixels the header actions collapse into the more menu. */
export const Narrow: Story = {
  render: () => (
    <VStack width={320} height={520}>
      <CommentsProvider
        currentUser={VIEWER}
        onSubmit={() => {}}
        onReact={() => {}}
        onResolveThread={() => {}}
        onSaveEdit={() => {}}
        onDelete={() => {}}>
        <CommentLayout density="compact" composer={COMPOSER}>
          <CommentList comments={COMMENTS} />
        </CommentLayout>
      </CommentsProvider>
    </VStack>
  ),
};

/** Saving an edit that has not finished: the editor stays busy. */
export const SavingAnEdit: Story = {
  render: () => (
    <VStack width={480} height={520}>
      <CommentsProvider
        currentUser={VIEWER}
        onSubmit={() => {}}
        onSaveEdit={() => new Promise<void>(() => {})}
        onDelete={() => {}}>
        <CommentLayout composer={COMPOSER}>
          <CommentList comments={COMMENTS} />
        </CommentLayout>
      </CommentsProvider>
    </VStack>
  ),
};

/**
 * A list alone takes its content height, as inside a popover: no scroll
 * area or dock. The product places the composer after the list.
 */
export const EmbeddedInAPopover: Story = {
  render: () => (
    <Popover
      label="Comments"
      width={380}
      padding={0}
      content={
        <CommentsProvider currentUser={VIEWER} onSubmit={() => {}}>
          <VStack gap={3} width="100%">
            <CommentList comments={COMMENTS} />
            {COMPOSER}
          </VStack>
        </CommentsProvider>
      }>
      <Button label="Show comments" />
    </Popover>
  ),
};

function ComposerBeforeTheListExample() {
  const [threads, setThreads] =
    useState<readonly CommentThreadData[]>(COMMENTS);
  return (
    <VStack width={480}>
      <CommentList
        comments={threads}
        currentUser={VIEWER}
        onSubmit={body =>
          setThreads(current => [
            ...current,
            {
              id: `posted-${current.length}`,
              author: VIEWER,
              body,
              createdAt: '2026-09-30T20:00:00Z',
            },
          ])
        }>
        {COMPOSER}
        {threads.map(thread => (
          <CommentThread key={thread.id} comment={thread} />
        ))}
      </CommentList>
    </VStack>
  );
}

/**
 * A composer before the threads, as the list's first child. The list is a
 * log: a posted comment is announced, and the viewer's typing is not.
 */
export const ComposerBeforeTheList: Story = {
  render: () => <ComposerBeforeTheListExample />,
};
