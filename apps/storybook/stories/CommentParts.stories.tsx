// Copyright (c) Meta Platforms, Inc. and affiliates.

import {useState} from 'react';
import type {Meta, StoryObj} from '@storybook/react';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Blockquote} from '@astryxdesign/core/Blockquote';
import {Button} from '@astryxdesign/core/Button';
import {
  Comment,
  CommentComposer,
  CommentLayout,
  CommentList,
  CommentThread,
} from '@astryxdesign/core/Comments';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {ChatTypingIndicator} from '@astryxdesign/lab';

const meta: Meta<typeof CommentList> = {
  title: 'Core/Comments',
  component: CommentList,
  parameters: {layout: 'padded'},
};

export default meta;

type Story = StoryObj<typeof meta>;

// Times relative to now, so the relative words read the same every day.
const NOW = Date.now();
const minutesAgo = (minutes: number) => NOW - minutes * 60_000;

const avatar = (name: string) => (
  <Avatar name={name} size={28} tooltip={false} />
);

export const Thread: Story = {
  render: () => (
    <CommentThread
      composer={
        <CommentComposer
          label="Reply"
          placeholder="Reply"
          submitLabel="Reply"
          onSubmit={() => {}}
        />
      }>
      <Comment
        name="Priya Raman"
        avatar={avatar('Priya Raman')}
        time={minutesAgo(80)}
        actions={<Button label="Resolve" variant="ghost" size="sm" />}>
        <Blockquote>Plans start at $12 per seat, billed yearly.</Blockquote>
        Can we show the monthly price too? People compare by month.
      </Comment>
      <Comment
        name="Jo Alvarez"
        avatar={avatar('Jo Alvarez')}
        time={minutesAgo(68)}>
        Good call. I’ll add “$15 billed monthly” under it.
      </Comment>
      <Comment name="Marcus Bell" time={minutesAgo(57)}>
        Keep the yearly price bigger so it stays the anchor.
      </Comment>
      <ChatTypingIndicator names={['Lena Okafor']} />
    </CommentThread>
  ),
};

export const LongName: Story = {
  render: () => (
    <div style={{width: 320}}>
      <CommentThread>
        <Comment
          name="Maximiliana Alexandra Constantinopoulou-Featherstonehaugh"
          avatar={avatar('Maximiliana Alexandra')}
          time={minutesAgo(5)}>
          A long name wraps onto more lines.
        </Comment>
        <Comment
          name="Jo Alvarez"
          avatar={avatar('Jo Alvarez')}
          time={minutesAgo(2)}>
          The line still reaches the next avatar.
        </Comment>
      </CommentThread>
    </div>
  ),
};

function Panel() {
  const [draft, setDraft] = useState('');
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: 480,
        maxWidth: 390,
      }}>
      <CommentLayout
        composer={
          <CommentComposer
            value={draft}
            onChange={setDraft}
            onSubmit={() => setDraft('')}
          />
        }>
        <CommentList
          emptyState={<EmptyState title="No comments yet" isCompact />}>
          <CommentThread>
            <Comment
              name="Lena Okafor"
              avatar={avatar('Lena Okafor')}
              time={minutesAgo(340)}>
              <Blockquote>Get started</Blockquote>
              “Start free trial” tested better last quarter.
            </Comment>
          </CommentThread>
        </CommentList>
      </CommentLayout>
    </div>
  );
}

export const Layout: Story = {render: () => <Panel />};

export const Empty: Story = {
  render: () => (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: 320,
        maxWidth: 390,
      }}>
      <CommentLayout composer={<CommentComposer onSubmit={() => {}} />}>
        <CommentList
          emptyState={<EmptyState title="No comments yet" isCompact />}
        />
      </CommentLayout>
    </div>
  ),
};

export const Composers: Story = {
  render: () => (
    <div style={{display: 'grid', gap: 16, maxWidth: 420}}>
      <CommentComposer onSubmit={() => {}} />
      <CommentComposer
        onSubmit={() => {}}
        density="balanced"
        value="Balanced padding"
      />
      <CommentComposer
        onSubmit={() => {}}
        submitLabel="Save"
        value="Edit in place"
      />
      <CommentComposer onSubmit={() => {}} isDisabled />
    </div>
  ),
};
