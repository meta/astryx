// Copyright (c) Meta Platforms, Inc. and affiliates.

import {useState} from 'react';
import {createReorderable} from '@astryxdesign/core';
import type {ISODateString} from '@astryxdesign/core/Calendar';
import {DateInput} from '@astryxdesign/core/DateInput';
import {List, ListItem} from '@astryxdesign/core/List';
import {createSwipe} from '@astryxdesign/core/Swipe';
import {defineTheme} from '@astryxdesign/core/theme';

function archive(itemKey: string | number | undefined) {
  void itemKey;
}

const mail = createSwipe({
  trailing: [
    {
      id: 'archive',
      label: 'Archive',
      onActivate: ({itemKey}) => archive(itemKey),
    },
  ],
});

export function SwipeRow({message}: {message: {id: string}}) {
  return <ListItem label="Inbox" itemKey={message.id} swipe={mail} />;
}

function moveTask(key: string | number, to: number) {
  void key;
  void to;
}

export function ReorderableTasks({
  tasks,
}: {
  tasks: ReadonlyArray<{id: string; title: string}>;
}) {
  const reorderable = createReorderable({
    onReorder: ({key, to}) => moveTask(key, to),
  });

  return (
    <List reorderable={reorderable}>
      {tasks.map(task => (
        <ListItem key={task.id} itemKey={task.id} label={task.title} />
      ))}
    </List>
  );
}

export function PersianStartDate() {
  const [start, setStart] = useState<ISODateString | undefined>();
  return (
    <DateInput
      label="Start date"
      calendar="persian"
      value={start}
      onChange={setStart}
    />
  );
}

export const brandTheme = defineTheme({
  name: 'brand',
  components: {
    card: {
      base: {
        '@dark': {boxShadow: 'none'},
      },
    },
  },
});
