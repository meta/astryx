// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {HoverCard} from '@astryxdesign/core/HoverCard';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Link} from '@astryxdesign/core/Link';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';

export default function HoverCardBylineRenderTrigger() {
  return (
    <Text type="body">
      Written by{' '}
      <HoverCard
        label="Ruby Cheung"
        placement="below"
        content={
          <VStack gap={2} style={{maxWidth: 240}}>
            <HStack gap={2} vAlign="center">
              <Avatar name="Ruby Cheung" size={32} />
              <Text type="label">Ruby Cheung</Text>
            </HStack>
            <Text type="body" color="secondary">
              Writes about accessible design systems.
            </Text>
            <Button label="Follow" size="sm" />
          </VStack>
        }
        renderTrigger={props => (
          <Link href="#ruby" {...props}>
            Ruby Cheung
          </Link>
        )}
      />{' '}
      and Alex Kim.
    </Text>
  );
}
