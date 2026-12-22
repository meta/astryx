// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @input Controlled comments and a post callback
 * @output A compact comment list filling a Card, its threads divider-bounded
 *   Sections so cards never nest
 * @position Copyable Lab CommentList example
 */

import {useState} from 'react';
import {Card} from '@astryxdesign/core/Card';
import {
  CommentComposer,
  CommentComposerEmojiButton,
  CommentLayout,
  CommentList,
  EmojiPicker,
  useCommentComposer,
  type CommentThreadData,
  type CommentUser,
} from '@astryxdesign/lab';

const VIEWER: CommentUser = {id: 'avery', name: 'Avery Kim'};
const MAYA: CommentUser = {id: 'maya', name: 'Maya Chen'};

const INITIAL_COMMENTS: readonly CommentThreadData[] = [
  {
    id: 'kickoff',
    author: MAYA,
    body: 'Can you review the rollout plan before Friday?',
    createdAt: '2026-09-30T19:00:00Z',
    replies: [
      {
        id: 'kickoff-reply',
        author: VIEWER,
        body: 'On it. I will leave notes on the final cohort.',
        createdAt: '2026-09-30T19:12:00Z',
      },
    ],
  },
  {
    id: 'dashboard',
    author: VIEWER,
    body: 'I added the guardrail dashboard to the summary.',
    createdAt: '2026-09-30T19:20:00Z',
  },
];

function Picker() {
  const {insertText} = useCommentComposer();
  return <EmojiPicker onSelect={insertText} />;
}

export default function CommentsInCard() {
  const [comments, setComments] = useState(INITIAL_COMMENTS);
  const post = (body: string, parentId?: string) => {
    const comment = {
      id: `comment-${Date.now()}`,
      author: VIEWER,
      body,
      createdAt: new Date().toISOString(),
    };
    setComments(current =>
      parentId == null
        ? [...current, comment]
        : current.map(root =>
            root.id === parentId
              ? {...root, replies: [...(root.replies ?? []), comment]}
              : root,
          ),
    );
  };

  return (
    <Card padding={0} width={380} height={460}>
      <CommentLayout
        composer={
          <CommentComposer
            footerActions={
              <CommentComposerEmojiButton>
                <Picker />
              </CommentComposerEmojiButton>
            }
          />
        }>
        <CommentList
          label="Rollout plan"
          comments={comments}
          currentUser={VIEWER}
          density="compact"
          onSubmit={post}
        />
      </CommentLayout>
    </Card>
  );
}
