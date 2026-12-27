// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Code} from '@astryxdesign/core/CodeBlock';
import {Text} from '@astryxdesign/core/Text';
import {Heading} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/Stack';

export default function CodeAcrossTextSizes() {
  return (
    <VStack gap={3}>
      <Heading level={3}>
        Heading with <Code size="inherit">inline code</Code>
      </Heading>
      <Text type="body">
        Body text with <Code size="inherit">inline code</Code>
      </Text>
      <Text type="supporting">
        Supporting text with <Code size="inherit">inline code</Code>
      </Text>
      <Text type="label">
        Label text with <Code size="inherit">inline code</Code>
      </Text>
    </VStack>
  );
}
