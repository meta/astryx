// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'Comments',
  displayName: 'Comments',
  group: 'Comments',
  category: 'Chat',
  keywords: [
    'comments',
    'comment',
    'thread',
    'reply',
    'discussion',
    'review',
    'composer',
  ],
  theming: {
    targets: [
      {className: 'astryx-comment'},
      {className: 'astryx-comment-thread'},
    ],
  },
  components: [
    {name: 'CommentLayout'},
    {name: 'CommentList'},
    {name: 'CommentThread'},
    {name: 'Comment'},
    {name: 'CommentComposer'},
  ],
  usage: {
    description:
      'Parts for a discussion: CommentLayout docks a CommentComposer below a scrolling CommentList, whose CommentThreads hold a first Comment, its replies and an optional reply box. The parts hold no data and no state: you map over your own comments, pass each part as React nodes, and own what posting, replying, editing, deleting and resolving do.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Pass the author as nodes: name as text, or as <HoverCard content={…}><Link type="inherit" href={…}>Name</Link></HoverCard> for a linked name with a profile card; avatar as <Avatar name={…} src={…} size={28} tooltip={false} />, since the name sits beside it.',
      },
      {
        guidance: true,
        description:
          'Quote with Blockquote in a comment\'s children. Edit in place with a CommentComposer in children, submitLabel="Save".',
      },
      {
        guidance: true,
        description:
          'Put Lab\'s ChatTypingIndicator as a thread\'s last child for "is typing": its dots sit in the avatar column. A typing row inside the list hides the empty state.',
      },
      {
        guidance: true,
        description:
          'After a delete, move focus to the thread (threadRef.current?.focus()); after posting, to the new comment or back to the box. Threads and comments take focus by script and add no Tab stop.',
      },
      {
        guidance: true,
        description:
          'Announce what the log cannot, such as a saved edit or a failed post, with useAnnounce.',
      },
      {
        guidance: false,
        description:
          "Don't wrap each Comment in your own element inside a CommentThread: the thread line reads each comment's next sibling.",
      },
      {
        guidance: false,
        description:
          'Don\'t put a badge or status inside name unless you want it read with the name: "Tomás Ruiz Editor 23h ago".',
      },
    ],
    anatomy: [
      {
        name: 'Layout',
        required: false,
        description:
          'CommentLayout: the list scrolls and the composer stays docked below it. The panel opens at the newest comment.',
      },
      {
        name: 'List',
        required: true,
        description:
          'CommentList: a polite log of threads, with emptyState and onLoadOlder.',
      },
      {
        name: 'Thread',
        required: true,
        description:
          'CommentThread: a group of comments joined by a line, with an optional reply box after them.',
      },
      {
        name: 'Comment',
        required: true,
        description:
          'Comment: avatar, name, time and actions, then the body. Named by the name and the time.',
      },
      {
        name: 'Composer',
        required: false,
        description:
          'CommentComposer: a box named "Comment" and a "Post" button.',
      },
    ],
  },
  examples: [
    {
      label: 'Comment panel',
      code: `const [draft, setDraft] = useState('');
<CommentLayout
composer={
  <CommentComposer value={draft} onChange={setDraft} onSubmit={text => { post(text); setDraft(''); }} />
}>
<CommentList emptyState={<Text color="secondary">No comments yet</Text>}>
  {threads.map(thread => (
    <CommentThread
      key={thread.id}
      composer={<CommentComposer label="Reply" placeholder="Reply" onSubmit={text => reply(thread.id, text)} />}>
      {thread.comments.map(comment => (
        <Comment
          key={comment.id}
          name={
            <HoverCard content={<ProfileCard user={comment.author} />}>
              <Link type="inherit" href={comment.author.url}>{comment.author.name}</Link>
            </HoverCard>
          }
          avatar={<Avatar name={comment.author.name} src={comment.author.photo} size={28} tooltip={false} />}
          time={comment.createdAt}
          actions={<IconButton icon="more" label="More actions" variant="ghost" size="sm" />}>
          {comment.text}
        </Comment>
      ))}
    </CommentThread>
  ))}
</CommentList>
</CommentLayout>`,
    },
  ],
};
