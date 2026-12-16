// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {VStack} from '@astryxdesign/core/Layout';
import {HeatmapScale} from './HeatmapScale';
import {HeatmapValues} from './HeatmapValues';
import ResponseTimeHeatmap, {
  responseTimeDays,
  responseTimeDomain,
  responseTimeWindows,
  useResponseTimeRamp,
} from './ResponseTimeHeatmap';

export default function ResponseTimeHeatmapPreview() {
  const colors = useResponseTimeRamp();
  return (
    <VStack gap={3}>
      <ResponseTimeHeatmap />
      <HeatmapScale colors={colors} domain={responseTimeDomain} unit="ms" />
      <HeatmapValues
        label="View exact response times"
        tableLabel="Sample median response times in milliseconds by day and time of day"
        columns={responseTimeDays}
        rows={responseTimeWindows.map(({time, medians}) => ({
          label: time,
          values: medians,
        }))}
      />
    </VStack>
  );
}
