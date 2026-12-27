// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {useState} from 'react';
import {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';
import {Button} from '@astryxdesign/core/Button';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {useAnnounce} from '@astryxdesign/core/hooks';

const columns = ['Backlog', 'In progress', 'Done'] as const;

export default function VisuallyHiddenLiveRegion() {
  const [column, setColumn] = useState(0);
  const announce = useAnnounce();
  const current = columns[column];

  function move() {
    const next = (column + 1) % columns.length;
    setColumn(next);
    // VisuallyHidden is not a live region. useAnnounce speaks the change.
    announce(`Task moved to ${columns[next]}`);
  }

  return (
    <VStack gap={4} hAlign="start">
      <Text type="supporting" color="secondary">
        Drag-and-drop and other visual-only changes are silent to screen
        readers. useAnnounce narrates them.
      </Text>
      <HStack gap={3} vAlign="center">
        <Button label="Move task" variant="secondary" onClick={move} />
        <Text type="body">
          Task is in{' '}
          <Text as="span" weight="bold">
            {current}
          </Text>
          <VisuallyHidden>, of {columns.length} columns</VisuallyHidden>
        </Text>
      </HStack>
    </VStack>
  );
}
