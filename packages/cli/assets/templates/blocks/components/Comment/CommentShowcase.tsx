// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @input One edited comment, its versions, and a reaction callback
 * @output A comment on its own with a product action that opens its edit
 *   history, and the history's versions listed under it
 * @position Comment docsite showcase and copyable CLI block
 */

import {useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {
  Comment,
  CommentActions,
  CommentHistoryVersion,
  CommentsProvider,
  useCommentHistory,
  type CommentData,
  type CommentVersion,
} from '@astryxdesign/core/Comments';
import {VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';

const VERSIONS: readonly CommentVersion[] = [
  {
    id: 'v2',
    body: 'The rollout plan is ready. Avery, could you check the final cohort?',
    editedAt: '2026-09-30T19:30:00Z',
    isCurrent: true,
  },
  {
    id: 'v1',
    body: 'The rollout plan is ready for review.',
    editedAt: '2026-09-30T19:10:00Z',
  },
];

function HistoryAction({comment}: {comment: CommentData}) {
  const {canOpen, open} = useCommentHistory();
  return canOpen ? (
    <Button
      label="History"
      variant="ghost"
      size="sm"
      onClick={() => open(comment)}
    />
  ) : null;
}

export default function CommentShowcase() {
  const [comment, setComment] = useState<CommentData>({
    id: 'plan',
    author: {id: 'maya', name: 'Maya Chen'},
    body: VERSIONS[0].body,
    createdAt: '2026-09-30T19:10:00Z',
    isEdited: true,
    reactions: [{key: 'like', emoji: '👍', label: 'Like', count: 1}],
  });

  return (
    <CommentsProvider
      loadVersions={() => VERSIONS}
      onReact={(_id, key) =>
        setComment(current => ({
          ...current,
          reactions: current.reactions?.map(reaction =>
            reaction.key === key
              ? {
                  ...reaction,
                  isSelected: !reaction.isSelected,
                  count: reaction.count + (reaction.isSelected ? -1 : 1),
                }
              : reaction,
          ),
        }))
      }>
      <VStack gap={4} width={420}>
        <Comment comment={comment}>
          <CommentActions>
            <HistoryAction comment={comment} />
          </CommentActions>
          <Text type="body">{comment.body}</Text>
        </Comment>
        <VStack gap={1}>
          <Text type="label">Earlier versions</Text>
          {VERSIONS.slice(1).map(version => (
            <CommentHistoryVersion key={version.id} version={version} />
          ))}
        </VStack>
      </VStack>
    </CommentsProvider>
  );
}
