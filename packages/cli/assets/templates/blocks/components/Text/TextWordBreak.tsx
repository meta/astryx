// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Card} from '@astryxdesign/core/Card';
import {VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';

export default function TextWordBreak() {
  return (
    <VStack gap={4} maxWidth={400}>
      <VStack gap={2}>
        <Text type="label">Break-word (default for all truncation)</Text>
        <Card width={200}>
          <Text type="body" maxLines={2} wordBreak="break-word">
            This is a verylongunbreakableword for a break-word example
          </Text>
        </Card>
      </VStack>
      <VStack gap={2}>
        <Text type="label">Break-all (explicit opt-in)</Text>
        <Card width={200}>
          <Text type="body" maxLines={2} wordBreak="break-all">
            Breaks anywhere: abcdefghijklmnopqrstuvwxyz0123456789
          </Text>
        </Card>
      </VStack>
    </VStack>
  );
}
