// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';

export function HeatmapScale({
  colors,
  domain: [min, max],
  unit,
}: {
  colors: string[];
  domain: [number, number];
  unit: string;
}) {
  return (
    <VStack gap={1} role="group" aria-label="Heatmap color scale">
      <div
        aria-hidden="true"
        style={{
          height: 12,
          background: `linear-gradient(90deg in srgb, ${colors.join(', ')})`,
        }}
      />
      <HStack justify="between">
        {[min, (min + max) / 2, max].map(value => (
          <Text key={value} type="supporting">
            {value} {unit}
          </Text>
        ))}
      </HStack>
    </VStack>
  );
}
