// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {useState} from 'react';
import {createISOTimeString} from '@astryxdesign/core';
import {TimeInput, type ISOTimeString} from '@astryxdesign/core/TimeInput';
import {Stack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';

export default function TimeInputFormats() {
  const [time24h, setTime24h] = useState<ISOTimeString | undefined>(
    createISOTimeString('14:30') ?? undefined,
  );
  const [timeSec, setTimeSec] = useState<ISOTimeString | undefined>(
    createISOTimeString('14:30:45') ?? undefined,
  );

  return (
    <Stack direction="vertical" gap={4}>
      <Text type="supporting" color="secondary">
        Format variations for different contexts
      </Text>
      <Stack direction="vertical" gap={3}>
        <TimeInput
          label="24-hour"
          value={time24h}
          onChange={setTime24h}
          hourFormat="24h"
        />
        <TimeInput
          label="With seconds"
          value={timeSec}
          onChange={setTimeSec}
          hasSeconds
        />
      </Stack>
    </Stack>
  );
}
