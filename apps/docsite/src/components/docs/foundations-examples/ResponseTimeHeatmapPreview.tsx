// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {VStack} from '@astryxdesign/core/Layout';
import {HeatmapScale} from './HeatmapScale';
import ResponseTimeHeatmap, {
  responseTimeDomain,
  useResponseTimeRamp,
} from './ResponseTimeHeatmap';

export default function ResponseTimeHeatmapPreview() {
  const colors = useResponseTimeRamp();
  return (
    <VStack gap={3}>
      <ResponseTimeHeatmap />
      <HeatmapScale colors={colors} domain={responseTimeDomain} unit="ms" />
    </VStack>
  );
}
