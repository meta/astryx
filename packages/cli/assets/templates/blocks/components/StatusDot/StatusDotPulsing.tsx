// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {StatusDot} from '@astryxdesign/core/StatusDot';
import {HStack} from '@astryxdesign/core/Layout';

export default function StatusDotPulsing() {
  return (
    <HStack gap={2} vAlign="center">
      <StatusDot variant="success" label="Live" isPulsing />
      <StatusDot variant="warning" label="Processing" isPulsing />
      <StatusDot variant="error" label="Error" isPulsing />
    </HStack>
  );
}
