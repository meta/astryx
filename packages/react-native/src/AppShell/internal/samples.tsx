// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/AppShell/internal/samples.tsx
 * @output Example-only stand-ins for TopNav and SideNav (B18 and B17, later batches) built from B03 stacks and text
 * @position Used by the AppShell and Layout examples; not exported.
 */
import React from 'react';
import {Heading} from '../../Heading/Heading';
import {HStack} from '../../HStack/HStack';
import {Text} from '../../Text/Text';
import {VStack} from '../../VStack/VStack';

export function TopNavSample({title}: {title: string}): React.JSX.Element {
  return (
    <HStack paddingInline={4} paddingBlock={3} vAlign="center">
      <Heading level={4}>{title}</Heading>
    </HStack>
  );
}

export function SideNavSample({
  items,
}: {
  items: readonly string[];
}): React.JSX.Element {
  return (
    <VStack padding={3} gap={2}>
      {items.map((item, index) => (
        <Text
          key={item}
          type="label"
          weight={index === 0 ? 'semibold' : 'normal'}
          color={index === 0 ? 'primary' : 'secondary'}>
          {item}
        </Text>
      ))}
    </VStack>
  );
}
