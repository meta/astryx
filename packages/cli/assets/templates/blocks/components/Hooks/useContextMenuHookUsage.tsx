// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {useState} from 'react';
import {useContextMenu} from '@astryxdesign/core/hooks';
import {List, ListItem} from '@astryxdesign/core/List';

const MESSAGES = ['Quarterly report', 'Team offsite', 'Design review'];

function MessageRow({
  subject,
  onArchive,
}: {
  subject: string;
  onArchive: () => void;
}) {
  const menu = useContextMenu({
    label: `Actions for ${subject}`,
    items: [
      {label: 'Archive', onClick: onArchive},
      {label: 'Mark as unread', onClick: () => {}},
      {type: 'divider'},
      {label: 'Delete', variant: 'destructive', onClick: onArchive},
    ],
  });
  return (
    <ListItem
      {...menu.triggerProps}
      label={subject}
      style={{
        userSelect: 'none',
        // After a sheet fails to load, the browser takes the next long press.
        WebkitTouchCallout: menu.isSheetUnavailable ? undefined : 'none',
      }}
      endContent={
        <>
          {menu.anchor}
          {menu.menu}
        </>
      }
    />
  );
}

export default function UseContextMenuHookUsage() {
  const [messages, setMessages] = useState(MESSAGES);
  return (
    <List hasDividers>
      {messages.map(subject => (
        <MessageRow
          key={subject}
          subject={subject}
          onArchive={() =>
            setMessages(current => current.filter(item => item !== subject))
          }
        />
      ))}
    </List>
  );
}
