// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {useState} from 'react';
import {createISOTimeString} from '@astryxdesign/core';
import {TimeInput, type ISOTimeString} from '@astryxdesign/core/TimeInput';
import {Stack} from '@astryxdesign/core/Layout';

export default function TimeInputIncrement() {
  const [slot, setSlot] = useState<ISOTimeString | undefined>(
    createISOTimeString('09:00') ?? undefined,
  );

  return (
    <Stack direction="vertical" gap={3}>
      <TimeInput
        label="Appointment slot"
        increment={15}
        description="Use arrow keys to change by 15 minutes"
        value={slot}
        onChange={setSlot}
        hasClear
      />
    </Stack>
  );
}
